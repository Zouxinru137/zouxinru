# 数据库文档 yuan_database.md

> 数据库：`tencent_video_ai`（MySQL 8.0，utf8mb4）。建表 SQL 与全部测试数据见根目录 `database.sql`，仅凭本文件与 SQL 脚本即可完整重建数据库。

## 表结构

### 1. sessions 会话表
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INT | PK, AUTO_INCREMENT | 会话ID |
| title | VARCHAR(30) | NOT NULL | 会话标题（默认取首条消息前15字） |
| summary | TEXT | NULL | 早期对话压缩后的摘要（上下文管理） |
| created_at | DATETIME | 默认 CURRENT_TIMESTAMP | 创建时间 |

### 2. messages 消息表
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INT | PK, AUTO_INCREMENT | 消息ID |
| session_id | INT | NOT NULL, FK→sessions.id, ON DELETE CASCADE | 所属会话 |
| role | ENUM('user','assistant') | NOT NULL | 角色 |
| content | TEXT | NOT NULL | 消息内容 |
| created_at | DATETIME | 默认 CURRENT_TIMESTAMP | 发送时间 |

索引：`idx_session(session_id)`。

### 3. movies 影片表
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INT | PK, AUTO_INCREMENT | 影片ID |
| title | VARCHAR(100) | NOT NULL | 片名 |
| category | VARCHAR(20) | NOT NULL | 分类：电视剧/电影/动漫/综艺 |
| description | TEXT | NULL | 简介 |
| rating | DECIMAL(3,1) | NOT NULL, 默认 0 | 评分 0~10 |
| poster | VARCHAR(500) | NULL | 海报图片地址 |
| tags | VARCHAR(200) | NULL | 标签，逗号分隔 |
| created_at | DATETIME | 默认 CURRENT_TIMESTAMP | 收录时间 |

### 4. reviews 影评分析表
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INT | PK, AUTO_INCREMENT | 记录ID |
| comment | TEXT | NOT NULL | 原始评论 |
| sentiment | VARCHAR(10) | NOT NULL | positive / neutral / negative |
| confidence | DECIMAL(4,3) | NOT NULL | 置信度 0~1 |
| aspects | JSON | NULL | 评论维度数组 |
| entities | JSON | NULL | 实体数组 |
| summary | VARCHAR(100) | NULL | 一句话摘要 |
| need_review | TINYINT(1) | 默认 0 | 低置信度需人工复核 |
| success | TINYINT(1) | 默认 1 | 是否分析成功（0 为兜底结果） |
| created_at | DATETIME | 默认 CURRENT_TIMESTAMP | 分析时间 |

## 测试数据

- **movies**：10 条（庆余年第二季、三体、狂飙、流浪地球2、长安三万里、星际穿越、火影忍者、鬼灭之刃、脱口秀大会、向往的生活）
- **sessions**：2 条（"周末看什么好"、"科幻片推荐"）
- **messages**：4 条（上述 2 个会话各 2 条，便于直接演示历史回放）
- **reviews**：3 条（正面/负面/中性各一条，其中中性低置信度演示 need_review）

共 19 条测试数据，满足不少于 8 条的要求。

## 变更记录
- 2026-11-27 初版：建立 sessions、messages、movies、reviews 四张表及测试数据。
