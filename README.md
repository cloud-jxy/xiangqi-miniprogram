# 中国象棋小程序（CloudBase 版）

一个基于原生微信小程序 + CloudBase 的人机对弈中国象棋小程序。可以一个人跟内置 AI 下棋，对局战绩保存到云端，支持多设备查看自己的历史战绩。

## 功能特性

- **完整中国象棋规则**：合法走子、吃子、将军 / 将死 / 困毙判定、将帅照面、蹩马腿、塞象眼、炮隔子吃子、兵卒过河
- **三档 AI 对手**：入门 / 进阶 / 高手，采用 negamax + alpha-beta 剪枝搜索
- **对局辅助**：悔棋、重新开局、切换难度、将军提示、走子高亮、棋谱记录
- **微信一键登录**：`wx.login` + 云服务端登录，无需手机号
- **云端战绩**：胜 / 负 / 和 / 连胜统计，历史对局回看
- **数据安全**：云数据库行级安全策略（RLS），每个用户只能读写自己的战绩

## 技术栈

- 原生微信小程序（WXML / WXSS / JS，无框架）
- CloudBase 云数据库 + 微信登录
- `@tencent-ai/workbuddy-cloud-sdk/miniprogram`
- `@tencent-ai/workbuddy-analytics` 访问统计

## 目录结构

```
.
├── app.js / app.json / app.wxss    # 小程序入口与全局配置
├── pages/
│   ├── index/                      # 对局页（棋盘、AI、交互）
│   └── history/                    # 战绩历史页
├── utils/
│   ├── xiangqi.js                  # 规则引擎与 AI 搜索
│   ├── cloud.js                    # 云服务客户端初始化
│   ├── game-store.js               # 战绩读写封装
│   ├── workbuddy-data-access.js    # 云数据库访问层
│   └── workbuddy-cloud-diagnostics.js
├── project.config.json             # 微信开发者工具项目配置
└── package.json
```

## 本地运行

1. 用微信开发者工具「导入项目」，选择本目录，填入你自己的小程序 AppID。
2. 在项目根目录执行依赖安装：
   ```bash
   npm install
   ```
3. 在微信开发者工具中执行「工具 → 构建 npm」，生成 `miniprogram_npm`（这一步不能跳过，否则真机无法加载云端 SDK）。
4. 在 `utils/cloud.js` 中把 `publicConfig` 替换为你自己开通的 CloudBase 应用配置。
5. 云数据库需创建 `chess_games` 表并开启 RLS，字段：`owner_id`、`owner_name`、`result`、`difficulty`、`player_side`、`moves`、`move_count`、`duration_seconds`、`created_at`。

> 说明：`utils/cloud.js` 中的 `publishableKey` 是云端 SDK 的**前端可公开配置**（小程序包内本身就包含），不是服务端密钥。若你公开部署此仓库，建议自行开通云服务并替换为自己的配置，以避免他人调用你的云端资源。

## 仓库说明

本仓库用于源码分享与学习交流。小程序正式发布需在微信公众平台提交审核。
