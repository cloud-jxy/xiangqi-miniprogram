# 中国象棋小程序（腾讯云 CloudBase 版）

一个基于原生微信小程序 + 腾讯云 CloudBase（PostgreSQL）的人机对弈中国象棋小程序。一个人跟内置 AI 下棋，对局战绩保存在自己的 CloudBase 云数据库中，可在腾讯云控制台直接查看和维护。

## 功能特性

- **完整中国象棋规则**：合法走子、吃子、将军 / 将死 / 困毙判定、将帅照面、蹩马腿、塞象眼、炮隔子吃子、兵卒过河
- **三档 AI 对手**：入门 / 进阶 / 高手，采用 negamax + alpha-beta 剪枝搜索
- **对局辅助**：悔棋、重新开局、切换难度、将军提示、走子高亮、棋谱记录
- **云端战绩**：胜 / 负 / 和 / 连胜统计，历史对局回看
- **数据安全**：PostgreSQL 行级安全策略（RLS），每个用户只能读写自己的战绩

## 技术栈

- 原生微信小程序（WXML / WXSS / JS，无框架）
- 腾讯云 CloudBase · PostgreSQL 数据库 + 匿名/微信登录
- `@cloudbase/js-sdk`（v3，`app.rdb()` 访问 PG 表）

## 目录结构

```
.
├── app.js / app.json / app.wxss       # 小程序入口与全局配置
├── pages/
│   ├── index/                         # 对局页（棋盘、AI、交互）
│   └── history/                       # 战绩历史页
├── utils/
│   ├── xiangqi.js                     # 规则引擎与 AI 搜索
│   ├── cloud.js                       # CloudBase 客户端与兼容层
│   ├── game-store.js                  # 战绩读写封装
│   └── workbuddy-data-access.js       # 通用表访问封装（兼容 rdb）
├── cloudbase/migrations/              # 数据库迁移脚本（可回放）
│   └── 20261217092500_create_chess_games.sql
├── project.config.json
└── package.json
```

## 云数据库

在腾讯云云开发控制台（`https://tcb.cloud.tencent.com/dev`）管理，当前环境：`protestant-booby-d9et6ng2f17f7a2`。

- 表：`chess_games`（建表脚本见 `cloudbase/migrations/`）
- 权限：已开启 RLS，`owner_id DEFAULT auth.uid()`，4 条 owner-only 策略
- 登录：已启用匿名登录；微信静默登录需在控制台「身份认证 → 登录方式」配置小程序 appid/secret 后启用

## 本地运行

1. 用微信开发者工具「导入项目」，选择本目录， AppID 需与 CloudBase 环境绑定的小程序一致（`wxc2e4d2755a3fa5b3`）。
2. 安装依赖：`npm install`（可加 `--registry=https://registry.npmmirror.com` 加速）。
3. 微信开发者工具中执行「工具 → 构建 npm」生成 `miniprogram_npm`（必做，否则真机无法加载 SDK）。
4. 编译预览。H5 预览无法完成真实微信登录，真机/体验版才可验证登录与云端读写。

> 说明：`utils/cloud.js` 中的 `env` 和 `publishableKey` 均为**前端可公开配置**（Publishable Key 本身无权限，权限由 RLS 与登录身份决定），可以放进小程序源码。服务端密钥/API Key 不要写入前端。

## 仓库说明

源码公开用于分享与学习交流。小程序正式发布需在微信公众平台提交审核。
