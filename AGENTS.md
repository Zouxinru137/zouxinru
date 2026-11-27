# AGENTS.md —— 项目工程规范

## 项目概述
仿腾讯视频 AI 视频平台：前后端分离架构调用大语言模型 API，包含 AI 观影助手（多轮对话 + 历史压缩）与影评情感分析（结构化 JSON 输出）两大 AI 功能。

## 目录结构
```
├── frontend/            前端（原生 HTML/CSS/JavaScript，禁止引入第三方框架与 CDN）
│   ├── index.html       首页（影片推荐）
│   ├── chat.html        AI 观影助手聊天页
│   ├── review.html      影评情感分析页
│   ├── css/             样式
│   └── js/              脚本
├── backend/             后端（Node.js + Express）
│   ├── server.js        入口，托管前端静态资源
│   ├── db.js            MySQL 连接池
│   ├── routes/          路由（所有接口以 /api/ 为前缀）
│   ├── .env             环境变量（不入库）
│   ├── yuan_interface.md 接口清单
│   └── yuan_database.md  数据表结构文档
├── database.sql         建表 SQL 与测试数据
└── yuanlei_prompt.md    AI 开发指令记录
```

## 工程约定
1. 后端端口固定为 **8217**（学号 24002120217 后三位）。
2. 所有后端接口以 `/api/` 为前缀，统一响应格式：`{ "code": 0, "msg": "提示信息", "data": { } }`，code=0 成功，非 0 失败。
3. API Key 等凭据只保存在 `backend/.env`，不得出现在任何代码、文档与 git 提交中；`.env` 与 `node_modules` 必须加入 `.gitignore`。
4. 前端仅使用原生 HTML/CSS/JavaScript，通过 fetch 调用后端接口，所有请求与响应均 `console.log` 输出到控制台留证。
5. 每次向 AI 发出开发指令后，向根目录 `yuanlei_prompt.md` 追加：时间 | 提示词全文 | 大模型名称。
6. 接口与数据库每次变更须同步追加到 `backend/yuan_interface.md` 与 `backend/yuan_database.md`。
7. 数据库密码、API Key 等敏感信息不得写入本文件。
