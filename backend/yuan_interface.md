# 接口清单 yuan_interface.md

> 约定：所有接口以 `/api/` 为前缀；统一响应格式 `{ "code": 0, "msg": "提示信息", "data": {} }`，code=0 成功，非 0 失败。
> 服务地址：`http://localhost:8217`

## 1. AI 对话

### POST /api/ai/chat
AI 观影助手：多轮对话，自动管理上下文，历史超 3000 字符时将早期消息压缩为摘要。

**请求参数**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| sessionId | number | 否 | 会话ID，不传则自动创建新会话 |
| message | string | 是 | 用户消息（≤2000字） |

**响应示例**
```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "sessionId": 3,
    "reply": "周末放松的话，推荐两部治愈系综艺：……"
  }
}
```

**错误码**：1001 消息为空 / 1002 消息过长 / 1003 会话不存在 / 5001 大模型调用失败

## 2. 会话管理

### GET /api/ai/sessions
获取会话列表（最近 50 条）。

**响应示例**
```json
{
  "code": 0, "msg": "ok",
  "data": [
    { "id": 3, "title": "周末看什么好", "summary": "", "created_at": "2026-11-27T10:00:00.000Z" }
  ]
}
```

### GET /api/ai/sessions/:id/messages
获取指定会话的全部历史消息（历史回放）。

**响应示例**
```json
{
  "code": 0, "msg": "ok",
  "data": [
    { "id": 1, "role": "user", "content": "周末想看点轻松的", "created_at": "..." },
    { "id": 2, "role": "assistant", "content": "推荐两部治愈系综艺……", "created_at": "..." }
  ]
}
```

### PUT /api/ai/sessions/:id
重命名会话。**请求体**：`{ "title": "新标题" }`（≤30字）。错误码：1004 标题为空。

### DELETE /api/ai/sessions/:id
删除会话并连带删除其全部消息。

## 3. 影评情感分析（结构化 JSON）

### POST /api/ai/review
将自然语言影评分析为结构化 JSON。模型输出连续 3 次校验失败时返回兜底结果（code=2003）。

**请求参数**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| comment | string | 是 | 影评原文（≤1000字） |

**响应示例**
```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "sentiment": "positive",
    "confidence": 0.93,
    "aspects": ["剧情", "演技", "广告"],
    "entities": [{ "name": "某某品牌", "type": "brand" }],
    "summary": "整体满意，广告略多。",
    "need_review": false
  }
}
```

**字段说明**
| 字段 | 类型 | 说明 |
|------|------|------|
| sentiment | string | 情感极性：positive / neutral / negative |
| confidence | number | 置信度 0~1 |
| aspects | string[] | 涉及的评论维度（剧情、演技、画面等） |
| entities | object[] | 实体列表，name + type（movie/person/brand） |
| summary | string | 一句话摘要 |
| need_review | boolean | confidence < 0.6 时为 true，标记人工复核 |

**错误码**：2001 评论为空 / 2002 评论过长 / 2003 三次校验失败返回兜底 / 5006 大模型调用失败

### GET /api/ai/reviews
获取最近 20 条影评分析记录。

## 4. 影片库

### GET /api/movies
影片列表。**查询参数**（均可选）：`category`（电视剧/电影/动漫/综艺）、`keyword`（标题/简介模糊搜索）。

**响应示例**
```json
{
  "code": 0, "msg": "ok",
  "data": [
    { "id": 4, "title": "流浪地球2", "category": "电影", "description": "太阳危机即将来袭……", "rating": "9.1", "poster": "https://...", "tags": "科幻,灾难,冒险" }
  ]
}
```

### GET /api/movies/:id
影片详情，影片不存在返回 6002。

## 变更记录
- 2026-11-27 初版：建立 AI 对话、会话管理、影评分析、影片库共 8 个接口。
