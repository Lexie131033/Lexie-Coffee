// 开发用：写入 P01~P14 初始数据。
// 用 doc(id).set() 整体覆盖 → 重复调用会「重置现场」（库存回到初始值），
// 第 4 步每轮验收前跑一次即可，不用手工清库。
// ⚠️ 仅开发 / 演示环境可用；若将来上线必须移除或加管理员鉴权。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const SPEC_GROUPS = [
  { key: 'cup', name: '杯型', options: ['中杯', '大杯'] },
  { key: 'temp', name: '温度', options: ['热', '冰'] },
  { key: 'sugar', name: '糖度', options: ['无糖', '少糖', '标准糖'] }
]

// 价格单位：分。库存：13 款 50，P09 焦糖拿铁 = 0 作售罄演示。
// categories 为多分类数组：一个商品可同时出现在招牌推荐 / 经典咖啡 / 醇香奶咖 / 活力果咖。
// category 保留为主分类（数组第一项），兼容可能仍读单值的旧代码。
const PRODUCTS = [
  { id: 'P01', name: '精品美式', price: 1200, categories: ['signature', 'classic'], desc: '浓缩咖啡加热水，干净利落', tags: ['招牌', '经典'], stock: 50 },
  { id: 'P02', name: '生椰拿铁', price: 1800, categories: ['signature', 'milk'], desc: '椰浆与浓缩咖啡，热带风味', tags: ['招牌', '椰香'], stock: 50 },
  { id: 'P03', name: '茉莉拿铁', price: 1800, categories: ['signature', 'milk'], desc: '茉莉茶香与牛奶的柔和组合', tags: ['招牌', '花香'], stock: 50 },
  { id: 'P04', name: '经典拿铁', price: 1600, categories: ['classic'], desc: '浓缩咖啡与蒸煮牛奶', tags: ['经典', '顺滑'], stock: 50 },
  { id: 'P05', name: '精品浓缩', price: 1000, categories: ['classic'], desc: '单份意式浓缩，香气集中', tags: ['经典', '浓郁'], stock: 50 },
  { id: 'P06', name: '卡布奇诺', price: 1600, categories: ['classic'], desc: '浓缩、牛奶与奶泡的经典比例', tags: ['经典', '奶泡'], stock: 50 },
  { id: 'P07', name: '黄油拿铁', price: 2000, categories: ['milk'], desc: '黄油香气融入奶咖，醇厚顺滑', tags: ['奶香', '醇厚'], stock: 50 },
  { id: 'P08', name: '燕麦拿铁', price: 1800, categories: ['milk'], desc: '燕麦奶替代牛奶，谷物香明显', tags: ['植物基', '谷物'], stock: 50 },
  { id: 'P09', name: '焦糖拿铁', price: 2000, categories: ['milk'], desc: '焦糖酱与奶泡分层', tags: ['甜感', '焦糖'], stock: 0 },
  { id: 'P10', name: '橙C美式', price: 1600, categories: ['fruit'], desc: '鲜橙与浓缩咖啡，酸甜明亮', tags: ['果咖', '橙香'], stock: 50 },
  { id: 'P11', name: '菠萝美式', price: 1600, categories: ['fruit'], desc: '菠萝果香与浓缩咖啡', tags: ['果咖', '菠萝'], stock: 50 },
  { id: 'P12', name: '葡萄美式', price: 1600, categories: ['fruit'], desc: '葡萄果香与浓缩咖啡', tags: ['果咖', '葡萄'], stock: 50 },
  { id: 'P13', name: '苹果美式', price: 1600, categories: ['fruit'], desc: '苹果果香与浓缩咖啡', tags: ['果咖', '苹果'], stock: 50 },
  { id: 'P14', name: '桃子美式', price: 1600, categories: ['fruit'], desc: '桃子果香与浓缩咖啡', tags: ['果咖', '桃香'], stock: 50 }
]

exports.main = async () => {
  try {
    const now = new Date()
    for (const p of PRODUCTS) {
      await db.collection('products').doc(p.id).set({
        data: {
          name: p.name,
          price: p.price,
          category: p.categories[0],
          categories: p.categories,
          desc: p.desc,
          tags: p.tags,
          imageUrl: '', // 云存储 fileID 字段预留，图片确认后再填
          specGroups: SPEC_GROUPS,
          stock: p.stock,
          status: 'on_sale',
          createdAt: now,
          updatedAt: now
        }
      })
    }
    return { ok: true, count: PRODUCTS.length }
  } catch (err) {
    console.error('[seedProducts]', err)
    return { ok: false, code: 'FAILED', hint: '请确认已在云开发控制台创建 products 集合' }
  }
}
