// 验收用：改库存造售罄 / 恢复库存。
// ⚠️ 仅开发 / 演示环境可用；若将来上线必须移除或加管理员鉴权。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event = {}) => {
  const { productId, stock } = event
  if (typeof productId !== 'string' || !/^P(0[1-9]|10)$/.test(productId)) {
    return { ok: false, code: 'PRODUCT_NOT_FOUND' }
  }
  const next = Number(stock)
  if (!Number.isInteger(next) || next < 0 || next > 9999) {
    return { ok: false, code: 'BAD_QUANTITY' }
  }
  try {
    await db.collection('products').doc(productId).update({
      data: { stock: next, updatedAt: new Date() }
    })
    return { ok: true, productId, stock: next }
  } catch (err) {
    console.error('[setProductStock]', err)
    return { ok: false, code: 'PRODUCT_NOT_FOUND' }
  }
}
