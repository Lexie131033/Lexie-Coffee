// 云函数调用统一封装：所有读写都经云函数，前端不直连数据库
function call(name, data = {}) {
  return wx.cloud.callFunction({ name, data }).then((res) => {
    if (!res || !res.result) {
      throw new Error('EMPTY_RESULT')
    }
    return res.result
  })
}

module.exports = { call }
