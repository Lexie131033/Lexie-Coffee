// pages/index/index.js — 第 3 步联调版首页
// 保留原型结构（品牌头 / 双入口 / 爆品横滑）；底部「联调区」是临时的，
// 目的是在页面还没做完之前就能验证云函数与两条验收清单；第 4 步验收后移除。
const { call } = require('../../utils/cloud')
const { genRequestId, createOrder } = require('../../services/order')
const { getProducts } = require('../../services/product')
const session = require('../../utils/session')
const { ORDER_TYPE, errorText, formatPrice } = require('../../utils/constants')

Page({
  data: {
    orderType: ORDER_TYPE.DINE_IN,
    products: [],
    log: '尚未运行。请先填 config/env.js、部署云函数，再点「初始化商品」。',
    busy: false
  },

  onLoad() {
    this.setData({ orderType: session.getOrderType() })
  },

  onShow() {
    this.setData({ orderType: session.getOrderType() })
    this.refreshProducts()
  },

  setLog(text) {
    this.setData({ log: text })
  },

  switchType(e) {
    this.setData({ orderType: session.setOrderType(e.currentTarget.dataset.type) })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    const p = this.data.products.find((x) => x._id === id)
    if (!p) return
    if (p.soldOut) {
      wx.showToast({ title: '已售罄，暂不可选', icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/pkgOrder/detail/detail?id=' + id })
  },

  async refreshProducts() {
    try {
      const r = await getProducts()
      const products = (r.products || []).map((p) => ({
        ...p,
        priceText: formatPrice(p.price),
        soldOut: Number(p.stock) <= 0
      }))
      this.setData({ products })
      if (!r.ok) this.setLog('商品读取失败：' + (r.hint || r.code))
    } catch (e) {
      this.setLog('商品读取异常：' + (e.message || e) + '\n请确认 config/env.js 已填环境 ID、云函数已上传部署。')
    }
  },

  async onSeed() {
    this.setData({ busy: true })
    try {
      const r = await call('seedProducts', {})
      this.setLog(
        r.ok
          ? `已写入 ${r.count} 款商品：13 款库存 50，P09 焦糖拿铁 = 0（售罄演示）`
          : '初始化失败：' + (r.hint || r.code)
      )
      if (r.ok) await this.refreshProducts()
    } catch (e) {
      this.setLog('初始化异常：' + (e.message || e))
    } finally {
      this.setData({ busy: false })
    }
  },

  async onOrder() {
    this.setData({ busy: true })
    try {
      const r = await createOrder({
        items: [{ productId: 'P01', quantity: 1, specs: { cup: '中杯', temp: '热', sugar: '少糖' } }],
        orderType: this.data.orderType,
        requestId: genRequestId()
      })
      this.setLog(
        r.ok
          ? `下单成功 → 取餐号 ${r.order.pickupNo}${r.repeated ? '（幂等命中）' : ''}\n金额 ${formatPrice(r.order.totalAmount)}，pickupKey = ${r.order.pickupKey}`
          : `下单被拒：${r.code} / ${errorText(r.code)}`
      )
      if (r.ok) await this.refreshProducts()
    } catch (e) {
      this.setLog('下单异常：' + (e.message || e))
    } finally {
      this.setData({ busy: false })
    }
  },

  // 验收②：绕过前端置灰，直接发一个 stock = 0 的商品，服务端必须拒绝
  async onSoldOut() {
    this.setData({ busy: true })
    try {
      const r = await createOrder({
        items: [{ productId: 'P09', quantity: 1, specs: {} }],
        orderType: this.data.orderType,
        requestId: genRequestId()
      })
      this.setLog(
        r.ok
          ? '⚠️ 异常：售罄商品竟然下单成功，请检查 createOrder 的库存校验'
          : `售罄拦截 ${r.code === 'SOLD_OUT' ? '✅ 通过' : '❌ 未通过'}：返回 ${r.code} / ${errorText(r.code)}`
      )
    } catch (e) {
      this.setLog('售罄测试异常：' + (e.message || e))
    } finally {
      this.setData({ busy: false })
    }
  },

  // 验收①：并发 20 笔，看取餐号是否重复（判据最终仍以查库为准，这里只是快速自测）
  async onConcurrent() {
    this.setData({ busy: true })
    this.setLog('并发 20 单执行中…')
    const N = 20
    try {
      const tasks = Array.from({ length: N }, () =>
        createOrder({
          items: [{ productId: 'P01', quantity: 1, specs: {} }],
          orderType: this.data.orderType,
          requestId: genRequestId()
        }).catch((e) => ({ ok: false, code: 'FAILED', msg: e.message }))
      )
      const results = await Promise.all(tasks)
      const okList = results.filter((r) => r.ok)
      const nos = okList.map((r) => r.order.pickupNo)
      const unique = new Set(nos).size === nos.length
      const codes = results.filter((r) => !r.ok).map((r) => r.code)
      this.setLog(
        `并发 ${N} 单：成功 ${okList.length}，失败 ${N - okList.length}\n` +
          `取餐号 ${nos.length} 个，${unique ? '无重复 ✅' : '有重复 ❌'}\n` +
          `${nos.join(' ')}\n` +
          (codes.length ? `失败码：${[...new Set(codes)].join(', ')}` : '')
      )
      await this.refreshProducts()
    } catch (e) {
      this.setLog('并发测试异常：' + (e.message || e))
    } finally {
      this.setData({ busy: false })
    }
  }
})
