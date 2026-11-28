// 下单成功页：取餐号展示位（验收①的可见结果），最终判据仍是查库。
const session = require('../../utils/session')
const { formatPrice, formatTime } = require('../../utils/constants')

Page({
  data: {
    order: null,
    pickupNo: '',
    pickupKey: '',
    amountText: '',
    typeText: '',
    createdText: '',
    itemLines: [],
    tip: ''
  },

  onLoad() {
    const order = session.getLastOrder()
    if (!order) {
      this.setData({ tip: '没有找到最近订单，请回到点单页重新下单' })
      return
    }
    this.setData({
      order,
      pickupNo: order.pickupNo || '',
      pickupKey: order.pickupKey || '',
      amountText: formatPrice(order.totalAmount),
      typeText: order.orderType === 'delivery' ? '外卖配送' : '到店自取',
      createdText: formatTime(order.createdAt),
      itemLines: (order.items || []).map((it) => ({
        name: it.name,
        quantity: it.quantity,
        priceText: formatPrice(it.price)
      }))
    })
  },

  goOrders() {
    wx.switchTab({ url: '/pages/orders/orders' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  }
})
