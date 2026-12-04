# zou-video — 腾讯视频移动端模仿网站

《高级网页设计I》三级项目（大连东软信息学院）
姓名：邹欣茹　学号：24002120217

## 项目概况
以腾讯视频移动端（m.video.qq.com）为模仿对象的影视资讯网站，包含首页轮播推荐、频道列表、
视频详情、搜索、短剧精选、登录注册、个人中心、会员专区、好物商城等 10 个前台页面，以及一个后台管理系统
（视频 / 分类 / 用户三实体的增删改查、搜索、分页 + ECharts 仪表盘）。

## 技术架构
- 前台：HTML5 + CSS3 + 原生 JavaScript（ES6+），移动端 rem + Flex 布局
- 后端：路径 A —— Node.js 内置 http 模块（零第三方依赖）+ SQLite（node:sqlite 内置模块）
- 数据：接口返回统一 `{ code, message, data }` JSON，前端 fetch 数据驱动渲染
- 图标：自制 zou-iconfont 字体图标（fontTools 生成，本地 fonts/ 目录）
- 图表：Canvas 2D 手绘柱状图与折线图（零第三方库）
- LLM：后端接入大模型，实现"AI 剧情简介"与"AI 智能客服"功能
- 安全：密码 sha256 + 盐值加密存储；token 登录态保持；后台接口鉴权拦截

## 本地运行步骤
1. 安装 Node.js（≥22，需内置 node:sqlite 模块）
2. 在项目根目录执行（零依赖，无需 npm install）：
   ```
   node backend/zou-seed.js    # 首次运行：建库并写入测试数据
   node backend/server.js      # 启动服务，端口 8217
   ```
3. 浏览器访问 `http://localhost:8217/index.html`（建议 Chrome DevTools 手机模拟 375px）
4. 后台管理：`http://localhost:8217/admin.html`（管理员账号 admin / 密码 zou123456）
5. 测试账号：zoulin / 123456（普通用户，已注册）

## 发布链接
- 仓库主页（Git 发布，公开可 clone）：https://github.com/Zouxinru137/zouxinru
- 网页访问（GitHub Pages 静态演示，接口需本地启动）：https://zouxinru137.github.io/zouxinru/zou-video/index.html

## 页面清单
| 页面 | 文件 | 说明 |
| ---- | ---- | ---- |
| 首页 | index.html | 轮播图、频道导航、推荐列表、canvas 粒子 |
| 频道列表 | list.html | 分类 tab、卡片列表、分页 |
| 视频详情 | detail.html | URL 传参 id、播放区、AI 简介、评论 |
| 搜索 | search.html | 关键词搜索、搜索历史（localStorage） |
| 排行榜 | rank.html | 短剧精选：三列海报网格、换一换、热播/热搜双卡、完整榜单 |
| 登录 | login.html | 表单校验、图形验证码（canvas）、token 保持、三色 Logo |
| 注册 | register.html | 正则校验、sha256 加密注册 |
| 个人中心 | profile.html | 用户信息、快捷操作、观看历史、观看统计 |
| 会员专区 | vip.html | VIP 权益卡三 tab、子 tab 面板、TODAY 日期卡 |
| 好物商城 | goods.html | 本地商品数组、分类过滤、排序重渲染、促销 banner |
| 后台管理 | admin.html | 三实体 CRUD、搜索、分页、仪表盘 |
