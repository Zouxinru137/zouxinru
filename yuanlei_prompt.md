# AI 开发指令记录 yuanlei_prompt.md

> 格式：时间 | 提示词全文 | 大模型名称

2026-11-27 13:30 | 请帮我设计一个仿腾讯视频的 AI 视频平台项目，前后端分离：前端用原生 HTML/CSS/JavaScript，后端用 Node.js + Express，端口 8217，数据库 MySQL 8.0。AI 功能包括：1) AI 观影助手，支持多轮对话上下文管理，历史记录超预算时压缩为摘要存入会话表；2) 影评情感分析，将自然语言评论转化为结构化 JSON（sentiment/confidence/aspects/entities/summary/need_review），要求后端做 JSON 解析、字段校验、失败重试与兜底。所有接口以 /api/ 为前缀，统一响应格式 {code, msg, data}，API Key 只保存在服务端 .env。 | GLM-5.3-Flash (Trae)

2026-11-27 13:35 | 请创建数据库脚本 database.sql：会话表 sessions（含 summary 摘要字段）、消息表 messages（外键级联删除）、影片表 movies、影评分析表 reviews（aspects/entities 用 JSON 类型），并插入 10 条影片测试数据、2 个演示会话与 3 条影评分析记录。 | GLM-5.3-Flash (Trae)

2026-11-27 13:42 | 请编写仿腾讯视频风格的前端页面：深色主题 + 橙色强调色。首页含 Hero 横幅、分类标签与影片卡片网格；聊天页含左侧会话列表（重命名/删除）与右侧消息气泡区，支持 Enter 发送、Shift+Enter 换行、加载动画；影评分析页含输入区、结果面板（情感徽章、置信度进度条、维度标签、实体标签、人工复核标记）与历史记录。所有请求与响应均 console.log 留证。 | GLM-5.3-Flash (Trae)
