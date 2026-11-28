// pages/index/index.js — 首页：品牌头 / 双入口 / 爆品横滑原型结构
const { getProducts } = require('../../services/product')
const session = require('../../utils/session')
const { ORDER_TYPE, formatPrice } = require('../../utils/constants')

Page({
  data: {
    orderType: ORDER_TYPE.DINE_IN,
    products: []
  },

  onLoad() {
    this.setData({ orderType: session.getOrderType() })
  },

  onShow() {
    this.setData({ orderType: session.getOrderType() })
    this.refreshProducts()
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
    } catch (e) {
      wx.showToast({ title: '商品加载失败', icon: 'none' })
    }
  }
})
