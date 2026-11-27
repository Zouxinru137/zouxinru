# 仿腾讯视频 AI 视频平台

《高级网页设计I》LLM应用设计实验项目。前后端分离架构调用大语言模型 API，包含 **AI 观影助手**（多轮对话 + 历史压缩）与 **影评情感分析**（结构化 JSON 输出）两大 AI 功能。

- 学号：24002120217
- 姓名：邹欣茹
- 后端端口：8217（学号后三位）

## 功能清单

| 页面 | 功能 |
|------|------|
| index.html | 仿腾讯视频首页，影片库分类浏览（电视剧/电影/动漫/综艺），影片数据来自 MySQL |
| chat.html | AI 观影助手：多轮对话、会话列表/重命名/删除、历史回放、超长上下文自动压缩为摘要 |
| review.html | 影评情感分析：情感极性、置信度、评论维度、实体抽取、一句话摘要、低置信度人工复核标记，结果结构化 JSON 并落库 |

## 技术架构

- **前端**：原生 HTML/CSS/JavaScript（无框架、无 CDN），fetch 调用后端接口
- **后端**：Node.js 24 + Express 中间层，API Key 仅保存在服务端 `.env`，统一响应 `{ code, msg, data }`
- **数据库**：MySQL 8.0（会话表、消息表、影片表、影评分析表）
- **大模型**：硅基流动 SiliconFlow，默认模型 `deepseek-ai/DeepSeek-V4-Flash`

系统数据流：浏览器 → fetch `/api/ai/chat` → Express 中间层（校验、拼接提示词、转发）→ 大模型 API → 返回文本/JSON → 前端渲染并写入会话记录表。

## 环境要求

- Node.js 24 及以上
- MySQL 8.0
- 硅基流动等大模型平台的 API Key

## 启动步骤

1. **初始化数据库**：在 MySQL 中执行根目录 [database.sql](database.sql)（自动建库 `tencent_video_ai`、建表并插入测试数据）。

2. **配置后端**：编辑 `backend/.env`，填入本机 MySQL 密码与大模型 API Key：
   ```
   PORT=8217
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=你的MySQL密码
   DB_NAME=tencent_video_ai
   LLM_API_KEY=你的硅基流动APIKey
   LLM_BASE_URL=https://api.siliconflow.cn/v1
   LLM_MODEL=deepseek-ai/DeepSeek-V4-Flash
   ```

3. **安装依赖并启动**：
   ```bash
   cd backend
   npm install     # 或 cnpm install
   npm start
   ```

4. **访问**：浏览器打开 <http://localhost:8217/index.html>

## API Key 申请

1. 注册 [硅基流动](https://siliconflow.cn) 并完成实名认证；
2. 在「API 密钥」页面新建密钥；
3. 将密钥填入 `backend/.env` 的 `LLM_API_KEY`。`.env` 已加入 `.gitignore`，不会被提交。

## 项目文档

- 接口清单：[backend/yuan_interface.md](backend/yuan_interface.md)
- 数据表结构：[backend/yuan_database.md](backend/yuan_database.md)
- AI 开发指令记录：[yuanlei_prompt.md](yuanlei_prompt.md)
- 工程规范：[AGENTS.md](AGENTS.md)
