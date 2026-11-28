# Lexie Coffee · 扫码点单小程序

微信原生小程序 + 云开发（CloudBase）的点单演示项目。个人主体、不接支付、不提审上线，用于学习与作品展示。

## 技术栈

- 微信原生小程序：WXML / WXSS / JS，无框架
- 微信云开发：云函数 + 云数据库 + 云存储
- 4 项 tabBar（首页 / 点单 / 订单 / 我的）+ `pkgOrder` 分包
- 服务端事务保证取号唯一性，服务端二次校验拦截售罄商品

## 两个核心设计点

### 1. 并发下单不撞号

取餐号按日重置（堂食 A001…、外卖 B001…），唯一性由服务端保证：

- 云函数 `createOrder` 在事务内完成「取号 + 库存校验/扣减 + 写订单」
- 计数器文档 `_id = 日期_类型`，`doc().set()` 自增，天然按日重置；`padStart(3,'0')` 在 A999 后自然进位到 A1000
- 事务冲突由 `runTransaction` 自动重试；外层再加随机退避重试避免惊群
- 唯一索引建在 `pickupKey = 日期_编号`（不是显示号 `pickupNo`，因为显示号跨天重复）

> 注意：云数据库事务是**快照隔离**，不是串行化，write skew 无法靠事务本身避免。因此用「写锁 + 冲突重试 + 唯一索引兜底」组合，而不是宣称事务串行。

验证：并发提交 20 单，确认 20 单全部成功且取餐号无重复。实测 **成功 20 / 失败 0**，取餐号 A069~A088 共 20 个无重复（下面这张图拍摄于开发联调阶段，当时首页有临时联调按钮；验收通过后按钮已移除，最终判据是查库 `pickupKey` 唯一索引）。

![并发 20 单验证：成功20失败0、取餐号无重复](docs/verify-concurrent-20.png)

### 2. 售罄商品不能进购物车

- 前端：售罄商品置灰 + 「已售罄」文案（体验项，**不是验收判据**）
- 服务端：`createOrder` 在事务内重新查 `stock`，不足则抛 `SOLD_OUT`，事务回滚

验证：绕过前端直接调用云函数下单售罄商品（P09 焦糖拿铁，`stock=0`），服务端必须返回 `SOLD_OUT`。前端置灰不算通过。实测返回 `SOLD_OUT / 商品已售罄，请移除后重试`，事务回滚，未生成订单。

![售罄拦截验证：绕过前端返回 SOLD_OUT](docs/verify-sold-out.png)

## 目录结构

```
app.js / app.json / app.wxss   全局配置与视觉 token
pages/
  index/        首页（到店自取 / 外卖配送 双入口、爆品横滑）
  menu/         点单页（左分类 + 右商品列表，多分类）
  orders/       订单列表（可滚动卡片，点击进详情）
  mine/         我的（资料、咖啡日历，日历按真实下单日打标）
  profile/      编辑个人信息（昵称 / 性别自动存本机）
pkgOrder/       订单相关分包
  detail/       规格选择（杯型 / 温度 / 糖度）
  cart/         购物车
  success/      下单成功（取餐号展示）
  order-detail/ 订单详情
cloudfunctions/
  createOrder/  下单：事务取号 + 库存校验 + 写订单
  getProducts/  商品列表
  getOrders/    订单列表 + 累计杯数（count 不受 50 单上限影响）
  seedProducts/ 初始化 14 款商品（P09 库存 0 作售罄演示）
  setProductStock/ 改库存
services/       云函数调用与本地购物车
utils/          会话、时间格式化、视觉常量、本机资料存储
config/         云环境 ID（本地填写，不入库）
assets/products/ 商品图（未入库，风格待定）
```

## 本地运行

1. 复制 `project.config.example.json` 为 `project.config.json`，把 `appid` 改成你自己的小程序 AppID
2. 复制 `config/env.example.js` 为 `config/env.js`，填入完整云环境 ID（不是别名 `cloud1`）
3. 微信开发者工具导入项目目录；云开发环境需自行开通
4. 右键 `cloudfunctions/` 下每个函数 →「上传并部署：云端安装依赖」
5. 云数据库建集合 `products` / `counters` / `orders`，按下方建索引
6. 云开发控制台 → 云函数 → `seedProducts` → 测试调用，写入 14 款商品（**会重置库存**，不要在验收中途调用）

### 数据库索引

| 集合 | 索引 | 用途 |
|---|---|---|
| orders | `pickupKey` 唯一 | 取号唯一性兜底 |
| orders | `requestId` 唯一 | 下单幂等 |
| orders | `openid` 升序 + `createdAt` 降序（复合） | 我的订单列表 |
| products | `status` 升序 + `category` 升序（复合） | 商品列表 |

## 合规边界

- 个人主体小程序，V1 不接微信支付，仅开发 / 演示 / 体验版
- 不采集手机号、定位等敏感信息；昵称和性别只存本机 storage
- 真上线经营需个体工商户及以上主体 + 食品经营许可证 + 微信认证 + 支付商户号

## 已知限制

- 日历只读取最近 50 单，更早的下单日不会打标；累计杯数走服务端 `count()`，不受此限制
- `seedProducts` 用 `doc().set()` 整体覆盖，重跑会重置库存
- 商品图尚未接入，当前用首字色块占位
