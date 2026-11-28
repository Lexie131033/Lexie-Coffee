// 本地购物车（V1 不建 carts 集合）
// 只存展示所需字段；价格、库存、取餐号一律在下单时由 createOrder 云函数重新计算。
// 同一商品 + 同一组规格才合并，规格不同视为两行。
const KEY = 'lexie_cart_v1'

function specKey(productId, specs) {
  const s = specs && typeof specs === 'object' && !Array.isArray(specs) ? specs : {}
  const parts = Object.keys(s)
    .sort()
    .map((k) => `${k}:${s[k]}`)
  return `${productId}|${parts.join(',')}`
}

function read() {
  try {
    const raw = wx.getStorageSync(KEY)
    if (!Array.isArray(raw)) return []
    return raw
      .filter((x) => x && /^P(0[1-9]|10)$/.test(String(x.productId)))
      .map((x) => ({
        key: x.key || specKey(x.productId, x.specs),
        productId: x.productId,
        name: String(x.name || ''),
        price: Number(x.price) || 0, // 分
        specs: x.specs && typeof x.specs === 'object' ? x.specs : {},
        quantity: Math.max(1, Math.min(99, Number(x.quantity) || 1))
      }))
  } catch (e) {
    return []
  }
}

function write(list) {
  try {
    wx.setStorageSync(KEY, list)
  } catch (e) {
    // 存储写失败不抛给页面；下次读取仍以内存视图为准
  }
  return list
}

function add({ productId, name, price, specs, quantity = 1 }) {
  const list = read()
  const key = specKey(productId, specs)
  const qty = Math.max(1, Math.min(99, Number(quantity) || 1))
  const found = list.find((x) => x.key === key)
  if (found) {
    found.quantity = Math.min(99, found.quantity + qty)
    found.name = String(name || found.name)
    found.price = Number(price) || found.price
    found.specs = specs || found.specs
  } else {
    list.push({ key, productId, name: String(name || ''), price: Number(price) || 0, specs: specs || {}, quantity: qty })
  }
  return write(list)
}

function change(key, delta) {
  const list = read()
  const line = list.find((x) => x.key === key)
  if (!line) return list
  line.quantity += Number(delta) || 0
  if (line.quantity <= 0) return remove(key)
  line.quantity = Math.min(99, line.quantity)
  return write(list)
}

function remove(key) {
  return write(read().filter((x) => x.key !== key))
}

function clear() {
  return write([])
}

function count() {
  return read().reduce((sum, x) => sum + x.quantity, 0)
}

function total() {
  return read().reduce((sum, x) => sum + x.price * x.quantity, 0)
}

function toItems(list = read()) {
  return list.map((x) => ({ productId: x.productId, quantity: x.quantity, specs: x.specs }))
}

module.exports = { read, add, change, remove, clear, count, total, toItems, specKey }
