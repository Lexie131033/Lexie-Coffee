// 订单服务：封装 createOrder / getOrders
// 幂等关键：一次「点击提交」只生成一个 requestId，失败重试必须复用同一个，
// 否则服务端会当成两笔新单，取餐号也会被取两次。
const { call } = require('../utils/cloud')

function genRequestId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function createOrder({ items, orderType, requestId }) {
  return call('createOrder', {
    items,
    orderType,
    requestId: requestId || genRequestId()
  })
}

function getOrders() {
  return call('getOrders', {})
}

module.exports = { genRequestId, createOrder, getOrders }
