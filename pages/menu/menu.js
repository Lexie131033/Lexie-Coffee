// 点单页：左分类竖导航 + 右商品列表，售罄商品置灰但保留展示（体验项，不是验收判据）
const { getProducts } = require('../../services/product')
const cart = require('../../services/cart')
const session = require('../../utils/session')
const { CATEGORIES, formatPrice } = require('../../utils/constants')

// 多分类判断：优先读 categories 数组，兼容旧数据的单 category 字段。
function inCategory(product, key) {
  if (Array.isArray(product.categories)) return product.categories.indexOf(key) >= 0
  return product.category === key
}

Page({
  data: {
    categories: [],
    activeCategory: 'signature',
    products: [],
    visibleProducts: [],
    orderType: 'dine_in',
    cartCount: 0,
    cartTotalText: '¥0.00',
    loading: true,
    tip: ''
  },

  onLoad() {
    this.setData({ orderType: session.getOrderType() })
    this.loadProducts()
  },

  onShow() {
    this.setData({ orderType: session.getOrderType() })
    this.refreshCart()
  },

  async loadProducts() {
    this.setData({ loading: true, tip: '' })
    try {
      const r = await getProducts()
      if (!r.ok) {
        this.setData({ loading: false, tip: '商品读取失败：' + (r.hint || r.code) })
        return
      }
      const products = (r.products || []).map((p) => ({
        ...p,
        priceText: formatPrice(p.price),
        soldOut: Number(p.stock) <= 0
      }))
      const categories = CATEGORIES.map((c) => ({
        ...c,
        count: products.filter((p) => inCategory(p, c.key)).length
      }))
      this.setData({
        products,
        categories,
        visibleProducts: products.filter((p) => inCategory(p, this.data.activeCategory)),
        loading: false
      })
    } catch (e) {
      this.setData({ loading: false, tip: '商品读取异常：' + (e.message || e) })
    }
  },

  refreshCart() {
    this.setData({
      cartCount: cart.count(),
      cartTotalText: formatPrice(cart.total())
    })
  },

  switchCategory(e) {
    const key = e.currentTarget.dataset.key
    this.setData({
      activeCategory: key,
      visibleProducts: this.data.products.filter((p) => inCategory(p, key))
    })
  },

  switchType(e) {
    this.setData({ orderType: session.setOrderType(e.currentTarget.dataset.type) })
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

  goCart() {
    wx.navigateTo({ url: '/pkgOrder/cart/cart' })
  }
})
