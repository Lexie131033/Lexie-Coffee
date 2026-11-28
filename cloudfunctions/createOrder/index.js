// cloudfunctions/createOrder/index.js
// ★ 核心：原子取号 + 库存二次校验 + 写单，全部在同一个事务内完成。
// 唯一可写方。前端不算号、不传价格、不传 openid、不传 day。
//
// 官方硬约束（已核实，勿改）：
//  - 事务仅云函数端可用，wx-server-sdk >= 1.7.0
//  - cloud.database({ throwOnNotFound: false })：否则当天第一单读计数器会抛错
//  - runTransaction 自动提交 + 写冲突立即重试；快照隔离，不是串行化
//  - 事务内只支持单记录操作（doc / add），不支持 where 批量 → 幂等检查必须放事务外
//  - doc(id).set() 在文档不存在时自动创建 → 计数器不需要单独初始化
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database({ throwOnNotFound: false })
const MAX_RETRY_HINT = 'CONFLICT'

// 外层退避重试参数。教训（2026-11-23 实测）：
// runTransaction 内部重试是「立即重试、无退避」，20 并发同抢一个计数器时会形成惊群，
// 把 times 从 3 提到 40 反而让成功率从 8/20 掉到 5/20。
// 正解 = 内层保持小 times + 外层冲突后随机 sleep，把重试时刻打散。
const INNER_TIMES = 3
const OUTER_RETRY = 6
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const jitter = () => 50 + Math.floor(Math.random() * 250) // 50~300ms 随机抖动

function bizError(code) {
  const e = new Error(`BIZ:${code}`)
  e.code = code
  return e
}

// 服务端时间 UTC+8 自然日：Date.now() + 8h 后用 UTC 方法取年月日，
// 不依赖云函数运行时本地时区（客户端时间不可信，跨天临界会算错分区）。
function serverDay(now = Date.now()) {
  const d = new Date(now + 8 * 3600 * 1000)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${y}${m}${dd}`
}

function readBizCode(err) {
  if (!err) return 'FAILED'
  if (err.code) return err.code
  const msg = String(err.message || err.errMsg || '')
  const hit = msg.match(/BIZ:([A-Z_]+)/)
  return hit ? hit[1] : 'FAILED'
}

function isConflictError(err) {
  const msg = String((err && (err.message || err.errMsg)) || '')
  const code = String((err && err.code) || '')
  // 两类都归为「可重试冲突」：① 唯一索引兜底命中；② 事务写冲突重试耗尽
  // （官方 runTransaction 默认 times=3，超出后抛错，原文含 conflict / 冲突）
  return /duplicate|E11000|unique|already exists|已存在|conflict|DATABASE_TRANSACTION_CONFLICT|冲突/i.test(
    msg + ' ' + code
  )
}

// 输入校验：白名单 + 范围，前端传 price / name / totalAmount / pickupNo / openid / day 一律忽略。
function normalize(items, orderType, requestId) {
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{6,64}$/.test(requestId)) {
    throw bizError('MISSING_REQUEST_ID')
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) {
    throw bizError('EMPTY_ITEMS')
  }
  if (orderType !== 'dine_in' && orderType !== 'delivery') {
    throw bizError('BAD_ORDER_TYPE')
  }

  // 同一商品合并数量，避免事务内对同一文档多次 update 造成写冲突。
  const merged = new Map()
  for (const it of items) {
    if (!it || !/^P(0[1-9]|10)$/.test(String(it.productId))) {
      throw bizError('PRODUCT_NOT_FOUND')
    }
    const qty = Number(it.quantity)
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw bizError('BAD_QUANTITY')
    }
    if (it.specs !== undefined && (it.specs === null || typeof it.specs !== 'object' || Array.isArray(it.specs))) {
      throw bizError('BAD_QUANTITY')
    }
    const prev = merged.get(it.productId)
    if (prev) {
      prev.quantity += qty
      if (prev.quantity > 99) throw bizError('BAD_QUANTITY')
    } else {
      merged.set(it.productId, { productId: it.productId, quantity: qty, specs: it.specs || {} })
    }
  }
  return Array.from(merged.values())
}

exports.main = async (event = {}) => {
  let safeItems
  try {
    safeItems = normalize(event.items, event.orderType, event.requestId)
  } catch (e) {
    return { ok: false, code: readBizCode(e) }
  }

  const { OPENID } = cloud.getWXContext()
  const openid = OPENID || '' // 云函数本地测试时可能为空；真实调用一定来自微信上下文
  const requestId = event.requestId
  const orderType = event.orderType
  const day = serverDay()
  const prefix = orderType === 'delivery' ? 'B' : 'A'
  const counterId = `${day}_${prefix}`

  // 外层重试：每次先查幂等，再跑事务；冲突后随机退避，打散惊群。
  // 幂等检查放循环内是关键：若上一次事务其实已提交、只是返回时遇到冲突/超时，
  // 重试时能查到已写入的订单并直接返回，不会重复扣号或重复写单。
  for (let attempt = 0; attempt < OUTER_RETRY; attempt++) {
    try {
      // 1. 幂等检查（事务外：事务内不支持 where）
      // 集合尚未创建时查询会抛错，此时视为「未命中」，继续进事务。
      let existed = null
      try {
        const found = await db.collection('orders').where({ requestId }).limit(1).get()
        existed = (found.data && found.data[0]) || null
      } catch (e) {
        existed = null
      }
      if (existed) return { ok: true, repeated: true, order: existed }

      // 2~3. 事务：读计数器 → 逐件查库存 → 写回计数器/库存 → 写订单
      // 内层只留 INNER_TIMES 次快速重试；真正打散并发靠外层随机退避，
      // 而不是把 times 调到很大（实测 40 次反而让 20 并发成功率从 8 降到 5）。
      const order = await db.runTransaction(async (transaction) => {
        const counters = transaction.collection('counters')
        const products = transaction.collection('products')
        const orders = transaction.collection('orders')

        // 3.1 取号；throwOnNotFound:false 时不存在返回 data:null
        const counterRes = await counters.doc(counterId).get()
        const seq = counterRes.data ? Number(counterRes.data.seq) + 1 : 1
        const pickupNo = prefix + String(seq).padStart(3, '0') // 999→A999, 1000→A1000
        const pickupKey = `${day}_${pickupNo}` // 唯一索引建在它上面，不是 pickupNo

        // 3.2 逐件重查库存：不信任前端任何状态（前端置灰可被绕过）
        const orderItems = []
        const stockSnapshot = [] // 本次事务读到的库存快照，供 3.3 写回
        let totalAmount = 0
        for (const it of safeItems) {
          const res = await products.doc(it.productId).get()
          const p = res.data
          if (!p || p.status === 'off_shelf') throw bizError('PRODUCT_NOT_FOUND')
          if (Number(p.stock) < it.quantity) throw bizError('SOLD_OUT') // 抛错 → 整个事务回滚
          const price = Number(p.price) // 价格以库为准，不信前端
          orderItems.push({
            productId: it.productId,
            name: p.name,
            price,
            quantity: it.quantity,
            specs: it.specs
          })
          stockSnapshot.push({ productId: it.productId, before: Number(p.stock), quantity: it.quantity })
          totalAmount += price * it.quantity
        }

        // 3.3 扣库存 + 写回计数器（直接写计算值，不用 inc：快照隔离下基于本次读到的值）
        for (const s of stockSnapshot) {
          await products.doc(s.productId).update({
            data: { stock: s.before - s.quantity, updatedAt: new Date() }
          })
        }
        await counters.doc(counterId).set({
          data: { day, prefix, seq, updatedAt: new Date() }
        })

        // 3.4 写订单；必须带齐 pickupKey 与 requestId（唯一索引对缺字段按 null 处理）
        const newOrder = {
          requestId,
          openid,
          orderType,
          day,
          pickupNo,
          pickupKey,
          items: orderItems,
          totalAmount,
          status: 'created',
          createdAt: new Date()
        }
        const added = await orders.add({ data: newOrder })
        newOrder._id = added._id
        return newOrder
      }, INNER_TIMES)

      return { ok: true, order }
    } catch (err) {
      const code = readBizCode(err)
      // 业务错误（SOLD_OUT / PRODUCT_NOT_FOUND / 参数错）：直接返回，不重试
      if (code !== 'FAILED') return { ok: false, code }
      // 事务冲突 / 唯一索引冲突：随机退避后重开整个事务（含幂等复查）
      if (isConflictError(err)) {
        if (attempt < OUTER_RETRY - 1) {
          await sleep(jitter())
          continue
        }
        return { ok: false, code: MAX_RETRY_HINT }
      }
      console.error('[createOrder] unexpected error:', err)
      return { ok: false, code: 'FAILED' }
    }
  }
  return { ok: false, code: MAX_RETRY_HINT } // 兜底：循环内各分支均已 return
}
