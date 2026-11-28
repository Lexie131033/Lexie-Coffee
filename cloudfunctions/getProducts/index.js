// 商品列表：服务端过滤下架商品；前端完全不直连 products 集合
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async () => {
  try {
    const res = await db.collection('products')
      .where({ status: 'on_sale' })
      .limit(100)
      .get()
    return { ok: true, products: res.data }
  } catch (err) {
    console.error('[getProducts]', err)
    return {
      ok: false,
      code: 'FAILED',
      products: [],
      hint: '请确认已在云开发控制台创建 products 集合，并运行过 seedProducts'
    }
  }
}
