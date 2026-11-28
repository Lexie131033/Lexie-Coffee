// 编辑个人信息：昵称即时保存，性别选择后保存；出生日期本轮不做。
const profile = require('../../utils/profile')

Page({
  data: {
    nickname: '',
    gender: '',
    avatarLetter: 'L',
    genderOptions: profile.GENDERS
  },

  onLoad() {
    const p = profile.getProfile()
    this.setData({
      nickname: p.nickname,
      gender: p.gender,
      avatarLetter: profile.avatarLetter(p.nickname)
    })
  },

  onNicknameInput(e) {
    const nickname = e.detail.value
    profile.saveProfile({ nickname })
    this.setData({
      nickname,
      avatarLetter: profile.avatarLetter(nickname)
    })
  },

  chooseGender() {
    wx.showActionSheet({
      itemList: this.data.genderOptions,
      success: (res) => {
        const picked = this.data.genderOptions[res.tapIndex]
        const gender = picked === '不设置' ? '' : picked
        profile.saveProfile({ gender })
        this.setData({ gender })
        wx.showToast({ title: '已保存', icon: 'success', duration: 800 })
      }
    })
  }
})
