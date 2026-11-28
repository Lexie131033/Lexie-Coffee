// 商品读取：只经 getProducts 云函数，前端不直连 products 集合
const { call } = require('../utils/cloud')

function getProducts() {
  return call('getProducts', {})
}

module.exports = { getProducts }
