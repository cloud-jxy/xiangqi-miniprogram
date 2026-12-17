# 中国象棋小程序（CloudBase 云函数中转版）

一个基于原生微信小程序 + 腾讯云 CloudBase（PostgreSQL）的人机对弈中国象棋小程序。一个人跟内置 AI 下棋，对局战绩保存在自己的 CloudBase 云数据库中，可在腾讯云控制台直接查看和维护。

## 功能特性

- **完整中国象棋规则**：合法走子、吃子、将军 / 将死 / 困毙判定、将帅照面、蹩马腿、塞象眼、炮隔子吃子、兵卒过河
- **三档 AI 对手**：入门 / 进阶 / 高手，采用 negamax + alpha-beta 剪枝搜索
- **对局辅助**：悔棋、重新开局、切换难度、将军提示、走子高亮、棋谱记录
- **云端战绩**：胜 / 负 / 和 / 连胜统计，历史对局回看
- **数据安全**：每个用户只能读写自己的战绩（由云函数按服务端注入的 openid 隔离）

## 架构：为什么用云函数中转

小程序前端不直连数据库，而是通过 `wx.cloud.callFunction` 调用 `games` 云函数，由云函数在服务端读写 PostgreSQL：

```
小程序  --wx.cloud.callFunction(免域名)-->  games 云函数  --@cloudbase/node-sdk rdb-->  CloudBase PG
```

这样做的关键原因：`wx.cloud` 调用走微信内部通道，**不需要配置 request 合法域名**。这适配了本小程序「服务器域名已托管给第三方平台、无法自行配置白名单」的场景；同时也免去了前端暴露 Publishable Key 和依赖 npm SDK 构建的需要。

- 身份隔离：`owner_id` 由云函数从服务端注入的 openid 决定，前端无法伪造；拿不到 openid 时用前端传入的稳定 clientId 兜底。
- 云函数运行在服务端（function_v2，Node.js 24），用 `@cloudbase/node-sdk` 4.x 访问 PG。

## 技术栈

- 原生微信小程序（WXML / WXSS / JS，无框架、无前端 npm 依赖）
- 腾讯云 CloudBase · PostgreSQL 数据库
- 云函数 `games`（Node.js 24 + `@cloudbase/node-sdk` 4.x）

## 目录结构

```
.
├── app.js / app.json / app.wxss       # 小程序入口与全局配置
├── pages/
│   ├── index/                         # 对局页（棋盘、AI、交互）
│   └── history/                       # 战绩历史页
├── utils/
│   ├── xiangqi.js                     # 规则引擎与 AI 搜索
│   ├── cloud.js                       # wx.cloud.callFunction 客户端
│   ├── game-store.js                  # 战绩读写封装
│   └── workbuddy-data-access.js       # 通用表访问封装
├── cloudfunctions/
│   └── games/                         # 云函数：战绩读写（服务端）
│       ├── index.js
│       └── package.json
├── cloudbase/migrations/              # 数据库迁移脚本（可回放）
│   └── 20261217092500_create_chess_games.sql
├── project.config.json
└── package.json
```

## 云数据库与云函数

在腾讯云云开发控制台（`https://tcb.cloud.tencent.com/dev`）管理，环境：`protestant-booby-d9et6ng2f17f7a2`。

- 表：`chess_games`（建表脚本见 `cloudbase/migrations/`）
- 云函数：`games`（已部署，function_v2 / Node.js 24），服务端 API Key 通过函数环境变量（`CB_KEY_A` + `CB_KEY_B` 两段拼接）注入，**不在代码、不在前端、不进仓库**
- 权限：所有读写经云函数，按调用方 openid 强制隔离

## 本地运行与部署

1. 用微信开发者工具「导入项目」，选择本目录，AppID 需与 CloudBase 环境绑定的小程序一致（`wxc2e4d2755a3fa5b3`）。
2. 前端**无需 npm install / 构建 npm**（已不依赖任何前端 SDK）。
3. 编译、真机调试或上传。战绩读写在真机 / 体验版上生效。

### 云函数重新部署（如需修改后端逻辑）

环境为 function_v2，微信开发者工具的云函数部署不适用（会报 `ResourceNotFound.Namespace`）。请通过 CloudBase MCP / CLI 部署 `cloudfunctions/games`：

- 代码包：`cloudfunctions/games/`（index.js + package.json，`@cloudbase/node-sdk` 4.x）
- 运行时：`Nodejs24.11`，安装依赖：`installDependency=true`
- 服务端 API Key：由平台签发的 `api_key`（service_role），通过函数环境变量 `CB_KEY_A` / `CB_KEY_B` 注入（代码里 `(CB_KEY_A + CB_KEY_B)` 拼接）。**密钥不在代码仓库中**；换环境部署时需重新创建 API Key 并拆两段写入函数环境变量。

> 安全说明：云函数用 service_role 密钥以管理员身份访问数据库，身份隔离完全依赖云函数内的 openid 过滤逻辑。密钥只存于云端函数配置，不下发小程序前端，也不进公开仓库。

## 分享体验

在微信公众平台（`https://mp.weixin.qq.com`）把上传的开发版本「选为体验版」，添加体验成员后扫码即可试玩。因服务器域名被第三方平台托管，本小程序用 `wx.cloud` 通道免域名配置，体验版可正常读写战绩。

## 仓库说明

源码公开用于分享与学习交流。小程序正式发布需在微信公众平台提交审核。
