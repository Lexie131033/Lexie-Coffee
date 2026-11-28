// 订单详情：取餐号回显位。按 _id 从 getOrders 结果里定位，不直连数据库。
// V1 不接支付，不展示优惠券 / 营销模块；品牌统一 Lexie Coffee。
const { getOrders } = require('../../services/order')
const session = require('../../utils/session')
const { formatPrice, formatTime, specsText } = require('../../utils/constants')

const STATUS_TEXT = { created: '已下单' }

Page({
  data: {
    order: null,
    pickupNo: '',
    pickupKey: '',
    amountText: '',
    typeText: '',
    statusText: '',
    createdText: '',
    count: 0,
    itemLines: [],
    tip: ''
  },

  onLoad(options) {
    this.orderId = options.id || ''
    this.load()
  },

  async load() {
    try {
      const r = await getOrders()
      let order = (r.orders || []).find((o) => o._id === this.orderId)
      if (!order) {
        const last = session.getLastOrder()
        if (last && last._id === this.orderId) order = last
      }
      if (!order) {
        this.setData({ tip: '订单不存在，请返回订单列表刷新' })
        return
      }
      const items = order.items || []
      this.setData({
        order,
        pickupNo: order.pickupNo || '',
        pickupKey: order.pickupKey || '',
        amountText: formatPrice(order.totalAmount),
        typeText: order.orderType === 'delivery' ? '外带' : '自取',
        statusText: STATUS_TEXT[order.status] || order.status || '已下单',
        createdText: formatTime(order.createdAt),
        count: items.reduce((n, it) => n + (Number(it.quantity) || 0), 0),
        itemLines: items.map((it) => ({
          name: it.name || '',
          quantity: it.quantity,
          specsText: specsText(it.specs),
          priceText: formatPrice(it.price),
          initial: String(it.name || '').slice(0, 1)
        }))
      })
    } catch (e) {
      this.setData({ tip: '订单读取异常：' + (e.message || e) })
    }
  },

  goList() {
    wx.navigateBack({ delta: 1 })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  }
})
