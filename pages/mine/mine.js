// 我的：会员信息 + 卡券/地址入口 + 真实订单驱动的咖啡日历
const { getOrders } = require('../../services/order')
const profile = require('../../utils/profile')

const pad = (n) => String(n).padStart(2, '0')

// createdAt 回到前端是 ISO 字符串，固定按 UTC+8 取自然日，
// 与 createOrder 的 serverDay() 和订单时间展示同一口径。
function dayKey(value) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const bj = new Date(d.getTime() + 8 * 3600 * 1000)
  return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())}`
}

Page({
  data: {
    nickname: 'Lexie 会员',
    avatarLetter: 'L',
    coffeeCount: 0,
    orderCount: 0,
    monthTitle: '',
    weekdays: ['一', '二', '三', '四', '五', '六', '日'],
    days: [],
    canNext: false,
    tip: ''
  },

  _year: 0,
  _month: 0,
  _todayKey: '',
  _orderDayMap: {},

  onLoad() {
    const now = new Date(Date.now() + 8 * 3600 * 1000)
    this._year = now.getUTCFullYear()
    this._month = now.getUTCMonth() + 1
    this._todayKey = dayKey(Date.now())
    this.buildCalendar()
  },

  onShow() {
    this.loadProfile()
    this.loadOrders()
  },

  loadProfile() {
    const p = profile.getProfile()
    this.setData({
      nickname: p.nickname,
      avatarLetter: profile.avatarLetter(p.nickname)
    })
  },

  goProfile() {
    wx.navigateTo({ url: '/pages/profile/profile' })
  },

  async loadOrders() {
    try {
      const r = await getOrders()
      if (!r.ok) {
        this.setData({ tip: '日历读取失败：' + (r.hint || r.code) })
        return
      }
      const map = {}
      const orders = r.orders || []
      orders.forEach((o) => {
        const k = dayKey(o.createdAt)
        if (k) map[k] = (map[k] || 0) + 1
      })
      this._orderDayMap = map
      // 累计杯数取服务端 count()；云函数未重新部署时回退到列表长度（最多 50）。
      const total = typeof r.total === 'number' ? r.total : orders.length
      this.setData({ coffeeCount: total, orderCount: total, tip: '' })
      this.buildCalendar()
    } catch (e) {
      this.setData({ tip: '日历读取异常：' + (e.message || e) })
    }
  },

  // 生成当前月网格：周一开头，前置空格补位；有订单的日期打标记。
  buildCalendar() {
    const year = this._year
    const month = this._month
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() // 0=周日
    const lead = (firstDow + 6) % 7 // 转为周一开头
    const total = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const days = []

    for (let i = 0; i < lead; i++) days.push({ key: 'e' + i, empty: true })
    for (let d = 1; d <= total; d++) {
      const key = `${year}-${pad(month)}-${pad(d)}`
      days.push({
        key,
        day: d,
        hasOrder: !!this._orderDayMap[key],
        isToday: key === this._todayKey
      })
    }

    const now = new Date(Date.now() + 8 * 3600 * 1000)
    const currentKey = now.getUTCFullYear() * 12 + now.getUTCMonth()
    const viewKey = year * 12 + (month - 1)

    this.setData({
      days,
      monthTitle: `${year}年${pad(month)}月`,
      canNext: viewKey < currentKey
    })
  },

  prevMonth() {
    this._month -= 1
    if (this._month < 1) {
      this._month = 12
      this._year -= 1
    }
    this.buildCalendar()
  },

  nextMonth() {
    if (!this.data.canNext) return
    this._month += 1
    if (this._month > 12) {
      this._month = 1
      this._year += 1
    }
    this.buildCalendar()
  },

  onDemoTap() {
    wx.showToast({ title: '演示版暂未开放', icon: 'none' })
  }
})
