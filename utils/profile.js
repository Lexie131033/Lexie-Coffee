// 个人资料：仅存本机 storage。个人主体演示版不做账号体系，不上传云端。
const KEY = 'lexie_profile'
const DEFAULT_NICKNAME = 'Lexie 会员'

const GENDERS = ['男', '女', '保密', '不设置']

function getProfile() {
  try {
    const raw = wx.getStorageSync(KEY)
    if (raw && typeof raw === 'object') {
      return {
        nickname: typeof raw.nickname === 'string' && raw.nickname.trim()
          ? raw.nickname
          : DEFAULT_NICKNAME,
        gender: typeof raw.gender === 'string' ? raw.gender : ''
      }
    }
  } catch (e) {
    // storage 不可用时静默回退到默认值
  }
  return { nickname: DEFAULT_NICKNAME, gender: '' }
}

function saveProfile(patch) {
  let current = {}
  try {
    current = wx.getStorageSync(KEY) || {}
  } catch (e) {
    // 读取失败时直接写入新值
  }
  const next = Object.assign({}, current, patch || {})
  try {
    wx.setStorageSync(KEY, next)
  } catch (e) {
    // 写入失败不阻断编辑体验
  }
  return next
}

// 头像字母：中文取首字，英文转大写，空值回退 L
function avatarLetter(nickname) {
  const name = (nickname || '').trim()
  if (!name) return 'L'
  const first = Array.from(name)[0]
  return /[a-z]/i.test(first) ? first.toUpperCase() : first
}

module.exports = { getProfile, saveProfile, avatarLetter, GENDERS, DEFAULT_NICKNAME }
