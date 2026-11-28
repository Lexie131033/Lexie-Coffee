// 全局常量：分类、取餐方式、规格、错误码文案
// 只用于前端展示与参数枚举；价格 / 库存 / 取餐号一律由服务端产生。

// 点单页左侧 4 个分类。商品通过 categories 数组归到多个分类，
// 因此一个商品可同时出现在「招牌推荐」和「经典咖啡」等分类下。
const CATEGORIES = [
  { key: 'signature', name: '招牌推荐' },
  { key: 'classic', name: '经典咖啡' },
  { key: 'milk', name: '醇香奶咖' },
  { key: 'fruit', name: '活力果咖' }
]

const ORDER_TYPE = {
  DINE_IN: 'dine_in',
  DELIVERY: 'delivery'
}

// 3 组规格，仅供渲染与订单留档；不参与价格与库存计算
const SPEC_GROUPS = [
  { key: 'cup', name: '杯型', options: ['中杯', '大杯'] },
  { key: 'temp', name: '温度', options: ['热', '冰'] },
  { key: 'sugar', name: '糖度', options: ['无糖', '少糖', '标准糖'] }
]

const ERROR_TEXT = {
  EMPTY_ITEMS: '购物车是空的',
  BAD_QUANTITY: '商品数量不合法',
  MISSING_REQUEST_ID: '下单参数缺失，请重试',
  BAD_ORDER_TYPE: '取餐方式不合法',
  PRODUCT_NOT_FOUND: '商品已下架，请刷新后重试',
  SOLD_OUT: '商品已售罄，请移除后重试',
  CONFLICT: '下单太频繁，请再试一次',
  FAILED: '下单失败，请稍后重试'
}

function errorText(code) {
  return ERROR_TEXT[code] || ERROR_TEXT.FAILED
}

function formatPrice(cent) {
  return '¥' + (Number(cent) / 100).toFixed(2)
}

// 云函数写入的 createdAt 是服务端真实下单时刻（new Date() 的绝对时刻），
// 回到前端是 ISO 字符串。统一按 UTC+8（北京时间）展示，与 createOrder 的
// serverDay() 取日口径一致；不依赖客户端本地时区，避免显示成 UTC 时间差 8 小时。
function formatTime(value) {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const bj = new Date(d.getTime() + 8 * 3600 * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${bj.getUTCFullYear()}-${p(bj.getUTCMonth() + 1)}-${p(bj.getUTCDate())} ${p(bj.getUTCHours())}:${p(bj.getUTCMinutes())}`
}

function specsText(specs) {
  if (!specs || typeof specs !== 'object') return ''
  return Object.keys(specs)
    .map((k) => specs[k])
    .filter(Boolean)
    .join(' / ')
}

module.exports = { CATEGORIES, ORDER_TYPE, SPEC_GROUPS, ERROR_TEXT, errorText, formatPrice, formatTime, specsText }
