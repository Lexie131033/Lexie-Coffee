// 购物车 / 确认页：本地清单 + 服务端二次校验结果回显。
// 提交时复用同一个 requestId：CONFLICT 重试不会产生第二笔单、不会多扣一个号。
const { getProducts } = require('../../services/product')
const { genRequestId, createOrder } = require('../../services/order')
const cart = require('../../services/cart')
const session = require('../../utils/session')
const { formatPrice, specsText, errorText } = require('../../utils/constants')

Page({
  data: {
    lines: [],
    count: 0,
    totalText: '¥0.00',
    orderType: 'dine_in',
    hasSoldOut: false,
    submitting: false,
    requestId: '',
    tip: ''
  },

  onLoad() {
    this.setData({ orderType: session.getOrderType() })
    this.loadCart()
    this.refreshStock()
  },

  onShow() {
    this.setData({ orderType: session.getOrderType() })
    this.loadCart()
    this.refreshStock()
  },

  loadCart() {
    const lines = cart.read().map((x) => ({
      ...x,
      specsText: specsText(x.specs),
      priceText: formatPrice(x.price),
      soldOut: false,
      soldOutText: ''
    }))
    this.setData({
      lines,
      count: cart.count(),
      totalText: formatPrice(cart.total())
    })
  },

  async refreshStock() {
    try {
      const r = await getProducts()
      const stockMap = {}
      ;(r.products || []).forEach((p) => { stockMap[p._id] = Number(p.stock) })
      const lines = this.data.lines.map((x) => {
        if (!(x.productId in stockMap)) return { ...x, soldOut: true, soldOutText: '已下架' }
        const soldOut = stockMap[x.productId] <= 0
        return { ...x, soldOut, soldOutText: soldOut ? '已售罄' : '' }
      })
      this.setData({ lines, hasSoldOut: lines.some((x) => x.soldOut) })
    } catch (e) {
      // 读取失败不阻断提交；服务端下单时仍会逐件二次校验库存
    }
  },

  switchType(e) {
    this.setData({ orderType: session.setOrderType(e.currentTarget.dataset.type) })
  },

  onRemove(e) {
    cart.remove(e.currentTarget.dataset.key)
    this.setData({ requestId: '' }) // 清单变了，旧幂等号作废
    this.loadCart()
  },

  onChangeQty(e) {
    cart.change(e.currentTarget.dataset.key, Number(e.currentTarget.dataset.delta))
    this.setData({ requestId: '' })
    this.loadCart()
    this.refreshStock()
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  async onSubmit() {
    if (this.data.submitting) return
    if (this.data.lines.length === 0) return
    if (this.data.hasSoldOut) {
      wx.showToast({ title: '请先移除售罄商品', icon: 'none' })
      return
    }

    // 一次提交 = 一个 requestId；失败重试必须复用，否则服务端当成两笔新单。
    const requestId = this.data.requestId || genRequestId()
    this.setData({ requestId, submitting: true, tip: '提交中…' })
    try {
      const r = await createOrder({
        items: cart.toItems(cart.read()),
        orderType: this.data.orderType,
        requestId
      })
      if (r.ok) {
        session.setLastOrder(r.order)
        cart.clear()
        wx.redirectTo({ url: '/pkgOrder/success/success' })
        return
      }
      if (r.code === 'SOLD_OUT' || r.code === 'PRODUCT_NOT_FOUND') {
        await this.refreshStock()
        this.setData({ tip: errorText(r.code) + '，请移除标红商品后重试' + (r.repeated ? '（幂等命中）' : '') })
      } else {
        this.setData({ tip: errorText(r.code) })
      }
    } catch (e) {
      this.setData({ tip: '下单异常：' + (e.message || e) })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
