// 我的订单：openid 一律取云上下文，不信前端传值
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async () => {
  try {
    const { OPENID } = cloud.getWXContext()
    const where = { openid: OPENID || '' }
    const res = await db.collection('orders')
      .where(where)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
    // 累计数走 count()，不受上面的 limit(50) 截断；日历仍只用最近 50 单。
    // 顺序执行：先取列表再计数，保证 total 不会小于已返回的列表条数。
    const counted = await db.collection('orders').where(where).count()
    return { ok: true, orders: res.data, total: counted.total || 0 }
  } catch (err) {
    console.error('[getOrders]', err)
    return {
      ok: false,
      code: 'FAILED',
      orders: [],
      hint: '请确认已创建 orders 集合及其索引'
    }
  }
}
