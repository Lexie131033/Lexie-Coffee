// app.js — Lexie Coffee 全局入口
// 官方要求 wx.cloud.init 必须明确传 env（不传 env 已废弃），环境 ID 由本地 config/env.js 提供。
const { ENV_ID } = require('./config/env')

App({
  globalData: {
    orderType: 'dine_in',
    lastOrder: null
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('[Lexie Coffee] 当前基础库不支持云能力，请在开发者工具里调高调试基础库版本')
      return
    }
    if (!ENV_ID) {
      console.error('[Lexie Coffee] 请先在 config/env.js 填入环境 ID（云开发控制台 → 设置 → 环境信息）')
      return
    }
    wx.cloud.init({ env: ENV_ID, traceUser: true })
  }
})
