// 商品规格页：3 组规格单选 + 加购。规格只做订单留档，不参与价格与库存。
// 售罄商品在此置灰不可加购（体验项）；服务端不信任前端，下单时仍会二次校验。
const { getProducts } = require('../../services/product')
const cart = require('../../services/cart')
const { SPEC_GROUPS, formatPrice } = require('../../utils/constants')

Page({
  data: {
    product: null,
    groups: [],
    specs: {},
    quantity: 1,
    soldOut: false,
    stockText: '',
    totalText: '¥0.00',
    tip: ''
  },

  onLoad(options) {
    this.productId = options.id || ''
  },

  onShow() {
    this.loadProduct()
  },

  async loadProduct() {
    try {
      const r = await getProducts()
      const p = (r.products || []).find((x) => x._id === this.productId)
      if (!p) {
        this.setData({ product: null, tip: '商品不存在或已下架，请返回点单页刷新' })
        return
      }
      const groups = SPEC_GROUPS.map((g) => ({ ...g, selected: g.options[0] }))
      const specs = {}
      groups.forEach((g) => { specs[g.key] = g.selected })
      const soldOut = Number(p.stock) <= 0
      this.setData({
        product: { ...p, priceText: formatPrice(p.price), tagsText: (p.tags || []).join(' / ') },
        groups,
        specs,
        quantity: 1,
        soldOut,
        stockText: soldOut ? '已售罄' : '库存 ' + p.stock,
        tip: ''
      })
      this.updateTotal()
    } catch (e) {
      this.setData({ tip: '商品读取异常：' + (e.message || e) })
    }
  },

  updateTotal() {
    const p = this.data.product
    if (!p) return
    this.setData({ totalText: formatPrice(Number(p.price) * this.data.quantity) })
  },

  selectSpec(e) {
    const { key, value } = e.currentTarget.dataset
    const groups = this.data.groups.map((g) => (g.key === key ? { ...g, selected: value } : g))
    const specs = { ...this.data.specs, [key]: value }
    this.setData({ groups, specs })
  },

  changeQty(e) {
    const qty = Math.min(99, Math.max(1, this.data.quantity + Number(e.currentTarget.dataset.delta)))
    this.setData({ quantity: qty })
    this.updateTotal()
  },

  onAdd() {
    const p = this.data.product
    if (!p || this.data.soldOut) return
    cart.add({
      productId: p._id,
      name: p.name,
      price: Number(p.price),
      specs: this.data.specs,
      quantity: this.data.quantity
    })
    wx.showToast({ title: '已加入购物车', icon: 'success' })
  },

  goCart() {
    wx.navigateTo({ url: '/pkgOrder/cart/cart' })
  }
})
