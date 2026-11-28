// 跨页共享的轻量会话：取餐方式（A/B 序列）与最近一笔订单
// 不存任何账号标识；openid 只由云函数从微信上下文获取。
const TYPE_KEY = 'lexie_order_type'
const ORDER_KEY = 'lexie_last_order'

function getOrderType() {
  try {
    const app = getApp()
    if (app && app.globalData && app.globalData.orderType) return app.globalData.orderType
  } catch (e) {
    // 在非页面上下文调用时 getApp() 可能不可用，走本地缓存兜底
  }
  try {
    const v = wx.getStorageSync(TYPE_KEY)
    if (v === 'dine_in' || v === 'delivery') return v
  } catch (e) {
    // 忽略
  }
  return 'dine_in'
}

function setOrderType(value) {
  const v = value === 'delivery' ? 'delivery' : 'dine_in'
  try {
    const app = getApp()
    if (app && app.globalData) app.globalData.orderType = v
  } catch (e) {
    // 忽略
  }
  try {
    wx.setStorageSync(TYPE_KEY, v)
  } catch (e) {
    // 忽略
  }
  return v
}

function setLastOrder(order) {
  try {
    const app = getApp()
    if (app && app.globalData) app.globalData.lastOrder = order || null
    wx.setStorageSync(ORDER_KEY, order || null)
  } catch (e) {
    // 忽略
  }
}

function getLastOrder() {
  try {
    const app = getApp()
    if (app && app.globalData && app.globalData.lastOrder) return app.globalData.lastOrder
    return wx.getStorageSync(ORDER_KEY) || null
  } catch (e) {
    return null
  }
}

module.exports = { getOrderType, setOrderType, setLastOrder, getLastOrder }
