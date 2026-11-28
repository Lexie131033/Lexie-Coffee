// 订单列表：只经 getOrders 云函数读取，openid 由云端上下文过滤，前端不传身份。
// 品牌占位统一使用 Lexie Coffee，不沿用参考图的门店名与营销标签。
const { getOrders } = require('../../services/order')
const { formatPrice, formatTime, specsText } = require('../../utils/constants')

const STATUS_TEXT = { created: '已下单' }

Page({
  data: {
    orders: [],
    loading: true,
    tip: ''
  },

  onShow() {
    this.load()
  },

  async load() {
    this.setData({ loading: true, tip: '' })
    try {
      const r = await getOrders()
      if (!r.ok) {
        this.setData({ loading: false, tip: '订单读取失败：' + (r.hint || r.code) })
        return
      }
      const orders = (r.orders || []).map((o) => {
        const items = o.items || []
        return {
          ...o,
          createdText: formatTime(o.createdAt),
          amountText: formatPrice(o.totalAmount),
          typeText: o.orderType === 'delivery' ? '外带' : '自取',
          statusText: STATUS_TEXT[o.status] || o.status || '已下单',
          storeName: 'Lexie Coffee',
          count: items.reduce((n, it) => n + (Number(it.quantity) || 0), 0),
          itemLines: items.map((it) => ({
            name: it.name || '',
            quantity: it.quantity,
            specsText: specsText(it.specs),
            initial: String(it.name || '').slice(0, 1)
          }))
        }
      })
      this.setData({ orders, loading: false })
    } catch (e) {
      this.setData({ loading: false, tip: '订单读取异常：' + (e.message || e) })
    }
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pkgOrder/order-detail/order-detail?id=' + e.currentTarget.dataset.id })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  }
})
