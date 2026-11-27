-- ============================================================
-- 仿腾讯视频 AI 视频平台 数据库脚本
-- 数据库：tencent_video_ai（MySQL 8.0，utf8mb4）
-- 依据 backend/yuan_database.md 可完整重建数据库
-- ============================================================

CREATE DATABASE IF NOT EXISTS tencent_video_ai DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tencent_video_ai;

-- ---------- 会话表 ----------
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS movies;

CREATE TABLE sessions (
  id          INT AUTO_INCREMENT PRIMARY KEY COMMENT '会话ID',
  title       VARCHAR(30)  NOT NULL COMMENT '会话标题（默认取首条消息前15字）',
  summary     TEXT         NULL COMMENT '早期对话压缩后的摘要（上下文管理）',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI观影助手会话表';

-- ---------- 消息表 ----------
CREATE TABLE messages (
  id          INT AUTO_INCREMENT PRIMARY KEY COMMENT '消息ID',
  session_id  INT NOT NULL COMMENT '所属会话',
  role        ENUM('user','assistant') NOT NULL COMMENT '角色：user 用户 / assistant 模型',
  content     TEXT NOT NULL COMMENT '消息内容',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '发送时间',
  INDEX idx_session (session_id),
  CONSTRAINT fk_msg_session FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='对话消息表';

-- ---------- 影片表（模拟影片库） ----------
CREATE TABLE movies (
  id          INT AUTO_INCREMENT PRIMARY KEY COMMENT '影片ID',
  title       VARCHAR(100) NOT NULL COMMENT '片名',
  category    VARCHAR(20)  NOT NULL COMMENT '分类：电视剧/电影/动漫/综艺',
  description TEXT         NULL COMMENT '简介',
  rating      DECIMAL(3,1) NOT NULL DEFAULT 0 COMMENT '评分 0~10',
  poster      VARCHAR(500) NULL COMMENT '海报图片地址',
  tags        VARCHAR(200) NULL COMMENT '标签，逗号分隔',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '收录时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='影片库';

-- ---------- 影评分析表 ----------
CREATE TABLE reviews (
  id          INT AUTO_INCREMENT PRIMARY KEY COMMENT '记录ID',
  comment     TEXT NOT NULL COMMENT '原始评论',
  sentiment   VARCHAR(10) NOT NULL COMMENT '情感极性 positive/neutral/negative',
  confidence  DECIMAL(4,3) NOT NULL COMMENT '置信度 0~1',
  aspects     JSON NULL COMMENT '涉及的评论维度',
  entities    JSON NULL COMMENT '抽取的实体',
  summary     VARCHAR(100) NULL COMMENT '一句话摘要',
  need_review TINYINT(1) DEFAULT 0 COMMENT '低置信度需人工复核',
  success     TINYINT(1) DEFAULT 1 COMMENT '是否分析成功（0为兜底结果）',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '分析时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='影评情感分析记录';

-- ---------- 影片测试数据（10 条） ----------
INSERT INTO movies(title, category, description, rating, poster, tags) VALUES
('庆余年第二季', '电视剧', '身世神秘的少年范闲历经家族、江湖、庙堂的种种考验与锤炼，书写了一段传奇人生。', 8.9,
 '/images/poster1.jpg',
 '古装,剧情,传奇'),
('三体', '电视剧', '根据刘慈欣同名科幻小说改编，讲述地球文明与三体文明的生死博弈。', 8.7,
 '/images/poster2.jpg',
 '科幻,悬疑,剧集'),
('狂飙', '电视剧', '跨越二十年的正邪较量，刑警安欣与黑恶势力斗争到底的扫黑题材剧。', 8.5,
 '/images/poster3.jpg',
 '犯罪,悬疑,剧情'),
('流浪地球2', '电影', '太阳危机即将来袭，人类在地球表面建造出巨大的推进器，开启流浪地球计划。', 9.1,
 '/images/poster4.jpg',
 '科幻,灾难,冒险'),
('长安三万里', '电影', '安史之乱后，高适回忆起自己与李白的一生往事，展现大唐诗歌的璀璨群像。', 8.3,
 '/images/poster5.jpg',
 '动画,历史,唐诗'),
('星际穿越', '电影', '在人类面临粮食危机的未来，一队探险家穿越虫洞为人类寻找新家园。', 9.4,
 '/images/poster6.jpg',
 '科幻,剧情,太空'),
('火影忍者', '动漫', '吊车尾少年鸣人立志成为火影，与伙伴们一同经历忍界风云的热血物语。', 9.2,
 '/images/poster7.jpg',
 '热血,冒险,忍者'),
('鬼灭之刃', '动漫', '少年炭治郎为拯救变成鬼的妹妹，加入猎鬼组织踏上斩鬼之旅。', 9.0,
 '/images/poster8.jpg',
 '热血,奇幻,战斗'),
('脱口秀大会', '综艺', '幽默脱口秀演员同台竞技，用段子吐槽生活，笑点密集的喜剧竞技节目。', 8.0,
 '/images/poster9.jpg',
 '喜剧,竞技,综艺'),
('向往的生活', '综艺', '三位常驻嘉宾在田园小院接待好友，种田做饭聊天，慢节奏治愈系生活真人秀。', 8.2,
 '/images/poster10.jpg',
 '慢综艺,治愈,生活');

-- ---------- 会话与消息测试数据（2 个会话，便于直接演示历史回放） ----------
INSERT INTO sessions(id, title, summary, created_at) VALUES
(1, '周末看什么好', '', NOW()),
(2, '科幻片推荐', '', NOW());

INSERT INTO messages(session_id, role, content, created_at) VALUES
(1, 'user', '周末想看点轻松的，有什么综艺推荐吗？', NOW()),
(1, 'assistant', '周末放松的话，推荐两部治愈系综艺：\n1. 《向往的生活》——慢节奏田园真人秀，看他们种田做饭聊天特别解压；\n2. 《脱口秀大会》——笑点密集，一集十几分钟的小段子，很适合碎片时间刷。祝你周末愉快~', NOW()),
(2, 'user', '最近有什么高分科幻片？', NOW()),
(2, 'assistant', '高分科幻推荐：\n1. 《星际穿越》——评分 9.4 的太空史诗，黑洞视觉震撼，父女情催泪；\n2. 《流浪地球2》——国产科幻天花板，行星发动机名场面绝对值得大屏观看。', NOW());

-- ---------- 影评分析测试数据（3 条） ----------
INSERT INTO reviews(comment, sentiment, confidence, aspects, entities, summary, need_review, success) VALUES
('这部剧剧情紧凑，主角演技炸裂，就是广告有点多。', 'positive', 0.900, '["剧情","演技","广告"]', '[]', '剧情演技出色，广告略多', 0, 1),
('看完只想退款，浪费我两个小时。', 'negative', 0.950, '["剧情"]', '[]', '观影体验极差', 0, 1),
('画面还行吧，剧情说不清好坏。', 'neutral', 0.550, '["画面","剧情"]', '[]', '评价较为模糊', 1, 1);
