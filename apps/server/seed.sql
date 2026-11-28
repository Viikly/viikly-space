-- Idempotent D1 Seed Script for viikly-space (safe to re-run without overwriting user edits)
-- Contains NO secrets, NO real personal names/IDs, and NO filing placeholders.

INSERT OR IGNORE INTO site_config (key, value) VALUES
  (
    'compliance',
    '{"siteName":"Viikly Space","icpNumber":"","icpUrl":"","psbNumber":"","psbCode":"","showPsb":false,"copyrightOwner":"Viikly","siteLaunchDate":"2026-11-25","openSourceUrl":"https://github.com/Viikly/viikly-space","showOpenSourceLinks":false}'
  ),
  (
    'portal',
    '{"eyebrow":"VIIKLY // CLEAR SKY GATEWAY","headline":"Viikly Space","subheadline":"晴空与水波之下，收容关于设计、全栈工程与独立实验的子域名航线。","ambientNote":"每一枚子域名，都是一座在白昼光影里独立运转的小型观测站。","coordLabel":"DOMAIN INDEX · VIIKLY.COM"}'
  ),
  (
    'profile',
    '{"name":"Viikly","handle":"@viikly","codeId":"OP-VIIKLY // 01","roles":["SE Student","Web & AI Tinkerer","Anime Lover"],"bio":"软件工程在读，喜欢写代码、看番，也爱折腾各种奇怪又好玩的小项目。平时在 Web 全栈、AI 应用和环境排坑之间反复横跳，偶尔把灵光一现的想法做成能直接点开的独立站点。","avatarUrl":"","mascotEnabled":true,"mascotName":"Observatory Guide","mascotImageUrl":"","statusText":"刚刚迁移至 Cloudflare 边缘架构，继续折腾有趣的小项目","statusState":"ONLINE","location":"Solar System · UTC+1 / UTC+8","motto":"Coding, anime, and building random little things.","dialogues":["晴空与风速正常，今天也适合安静写点有趣的代码 ✦","欢迎来到这座白昼数字观测站！试试按 Ctrl+K 检索全站内容吧。","在管理后台可以随时上传自定义立绘、修改名称与互动台词哦～","每一枚子域名，都是正在运转的小型数字实验。","偶尔也要抬头看看窗外的云，休息片刻再继续前行 ✦"]}'
  );

INSERT OR IGNORE INTO projects (
  slug, title, subdomain_url, subdomain_label, summary, description,
  cover_url, accent_color, category, tech_tags, status,
  show_on_portal, show_on_me, sort_order
) VALUES
  (
    'me',
    'Personal Archive // 个人主页',
    'https://me.viikly.com',
    'me.viikly.com',
    '白昼机能风个人档案中枢、技能矩阵、履历时间轴与独立项目展示墙。',
    '采用洁净白昼二次元 FUI 与 Bento 网格构建的个人空间主站，集成弹簧阻尼物理交互与全站动态接管能力。',
    '',
    '#0EA5E9',
    'Portal',
    '["React 19","TypeScript","Framer Motion","Hono"]',
    'LIVE',
    1,
    0,
    10
  ),
  (
    'aster',
    'Project Aster',
    'https://aster.viikly.com',
    'aster.viikly.com',
    '正在构建中的核心子域名实验项目，聚焦轻量智能体工作流与高响应界面。',
    '独立部署于 *.viikly.com 子域名矩阵的旗舰实验项目，当前持续迭代中，可在后台随时切换封面、状态灯与简介。',
    '',
    '#F59E0B',
    'Web App',
    '["TypeScript","Edge UI","D1","SSE"]',
    'DEV',
    1,
    1,
    20
  ),
  (
    'kit',
    'Skyline UI Kit',
    'https://kit.viikly.com',
    'kit.viikly.com',
    '白昼系二次元 FUI 组件与精密矢量刻度装饰参考规范。',
    '提炼自日常开发中的卡片边框、状态胶囊、分段能量条与微交互弹簧参数模板，助力子站保持统一视觉语言。',
    '',
    '#0284C7',
    'Tool',
    '["Tailwind v4","Motion","Design Tokens"]',
    'DEV',
    0,
    1,
    30
  ),
  (
    'notes',
    'Field Notes // 技术手记',
    'https://notes.viikly.com',
    'notes.viikly.com',
    '记录边缘架构实践、前端渲染调优与日常折腾切片。',
    '以极简方式沉淀开发过程中遇到的工程陷阱、Cloudflare Workers + D1 + R2 调优与着色器实验笔记。',
    '',
    '#10B981',
    'Experiment',
    '["Vite","Markdown","Cloudflare","WebGL"]',
    'DEV',
    0,
    1,
    40
  );

CREATE TABLE IF NOT EXISTS _viikly_seed_lock (
  name TEXT PRIMARY KEY,
  should_seed INTEGER NOT NULL
);

INSERT OR REPLACE INTO _viikly_seed_lock (name, should_seed) VALUES
  ('skills', CASE WHEN EXISTS (SELECT 1 FROM skills) THEN 0 ELSE 1 END),
  ('timeline', CASE WHEN EXISTS (SELECT 1 FROM timeline) THEN 0 ELSE 1 END),
  ('social_links', CASE WHEN EXISTS (SELECT 1 FROM social_links) THEN 0 ELSE 1 END);

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Frontend', 'TypeScript / JavaScript', 4, '常用语言', 10
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Frontend', 'Vue / React', 4, '双框架', 20
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Frontend', 'Tailwind CSS & 交互动效', 4, '白昼系 UI', 30
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Backend', 'Python / REST API', 4, 'API-First', 40
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Backend', 'Node.js / Hono', 4, '轻量服务', 50
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Backend', 'SQLite / D1 数据建模', 4, '单文件库', 60
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Infra & Ops', 'Docker / 容器化部署', 4, '环境隔离', 70
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'Infra & Ops', 'Cloudflare / Linux / SSL', 4, '边缘运维', 80
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'AI & Robotics', 'AI 应用与 Agent 折腾', 4, '兴趣实验', 90
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO skills (category, name, level, badge_text, sort_order)
SELECT 'AI & Robotics', '具身仿真与推理部署', 3, '排坑向', 100
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'skills') = 1;

INSERT INTO timeline (period, title, subtitle, content, tag, sort_order)
SELECT '2026.11 - PRESENT', '点亮 viikly.com 个人空间', '边缘架构全面升级 · 全栈上线', '完成主站晴空水镜传送门与白昼机能风个人主页上线，基于 Cloudflare Pages + Workers + D1 + R2 实现全球直连与零冷启动扩展。', 'MILESTONE', 10
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'timeline') = 1;

INSERT INTO timeline (period, title, subtitle, content, tag, sort_order)
SELECT '2026.05 - 2026.11', '全栈 Web 与 AI 小项目实验', 'Python / Vue / Agent 折腾期', '完成 API-First 架构的 Python + Vue 应用开发与容器化实践，并尝试搭建 AI 伙伴对话桥接、记忆机制与轻量互动页面。', 'WORK', 20
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'timeline') = 1;

INSERT INTO timeline (period, title, subtitle, content, tag, sort_order)
SELECT '2026.01', '具身仿真与推理环境排坑记录', 'Docker / NVIDIA / 模型部署', '整理并开源 Genie Sim v2.0 与智元 X1 的驱动、容器化与推理训练部署指南，把踩过的环境坑沉淀成可复现文档。', 'EDU', 30
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'timeline') = 1;

INSERT INTO timeline (period, title, subtitle, content, tag, sort_order)
SELECT '2024.05 - 2025', '开启软件工程学习与开源折腾之路', '从写代码到独立造轮子', '在 GitHub 持续记录学习与日常实验，打下前后端开发、Linux 运维与工程化协作基础。', 'MILESTONE', 40
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'timeline') = 1;

INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order)
SELECT 'GitHub', '@viikly', 'https://github.com/viikly', 'LINK', 'github', 10
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'social_links') = 1;

INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order)
SELECT 'Email', 'hello@viikly.com', 'hello@viikly.com', 'COPY', 'mail', 20
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'social_links') = 1;

INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order)
SELECT 'Bilibili', '曦晨契', 'https://space.bilibili.com/67803528', 'LINK', 'bilibili', 30
WHERE (SELECT should_seed FROM _viikly_seed_lock WHERE name = 'social_links') = 1;

DROP TABLE IF EXISTS _viikly_seed_lock;

INSERT OR IGNORE INTO notes (slug, title, summary, content_md, category, tags, published, sort_order) VALUES
  (
    'cloudflare-pages-workers-d1-r2-migration',
    '从 ECS 迁移至 Cloudflare 全家桶：Pages + Workers + D1 + R2 架构重构手记',
    '记录如何将 Hono + SQLite 单体工程无痛重构为双 Pages 前端、同源隔离 Workers API、D1 关系库与 R2 自定义域名图床。',
    '## 为什么要迁往 Cloudflare 边缘全栈？

当个人主页不再绑定单台固定虚机时，**Cloudflare Pages + Workers + D1 + R2** 可以做到全球边缘就近直连、零服务器运维与免费额度内稳定运转。

### 1. 同源隔离的后台认证设计

* 主域名 `viikly.com` 仅开放只读公开接口，访问 `/api/admin/*` 与 `/api/upload` 直接返回 `404`；
* 个人页 `me.viikly.com` 通过同源路由 `/api/admin/*` 与 Worker 通信，管理员登录 Cookie 坚持 **Host-only（不设置 `Domain=.viikly.com`）** + `HttpOnly` + `SameSite=Strict` + `Secure`，并配合 Web Crypto HMAC-SHA256 与严格 `Origin` 校验，确保兄弟子域名无法触碰后台会话。

### 2. R2 图床写入一致性与防孤儿机制

1. 服务端先做二进制魔数校验（PNG/JPEG/WebP/GIF）与 `≤ 5MB` 限制；
2. 写入 `BUCKET` 成功后，再写入 D1 `media_assets`；若数据库写入失败，捕获异常并立即回滚删除 R2 对象。',
    'Architecture',
    '["Cloudflare","Workers","D1","R2"]',
    1,
    10
  ),
  (
    'aliyun-2c2g-sqlite-wal-tuning',
    '阿里云 2核2G 轻量全栈实践：Node 24 内置 node:sqlite + WAL 与 Nginx 泛域名配置手记',
    '记录如何用单进程 Node 24 + 原生 node:sqlite 替代重型 MySQL/Redis，在 2C2G 小内存 ECS 上稳定支撑双站与泛域名矩阵。',
    '## 为什么放弃 MySQL，选择内置 `node:sqlite`？

在一台只有 **2 核 2GB 内存** 的阿里云轻量 / ECS 上运行个人站点，如果同时拉起 MySQL、Redis 和多个容器，光常驻内存就吃掉一半以上。Node.js 24 内置的 `node:sqlite`（`DatabaseSync`）省去了 C++ 原生编译与独立数据库守护进程开销，配合 **WAL（Write-Ahead Logging）** 模式，读并发互不阻塞，内存占用常年控制在 **60MB 左右**。

### 1. `tsup` / `esbuild` 打包避坑指南

`esbuild` 默认会剥离标准库前缀，将 `import { DatabaseSync } from ''node:sqlite''` 编译为 `from "sqlite"`——而 Node 运行时强制要求保留 `node:` 前缀。最稳妥的写法是通过 `createRequire` 显式加载：

```ts
import { createRequire } from ''node:module'';
import type * as NodeSqlite from ''node:sqlite'';

const require = createRequire(import.meta.url);
const { DatabaseSync, backup } = require(''node:sqlite'') as typeof NodeSqlite;

export const db = new DatabaseSync(''/var/lib/viikly/viikly.db'');
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
`);
```

### 2. 双域名分流与隐藏控制台隔离

| 域名 | 职责边界 | 管理路径隔离策略 |
| :--- | :--- | :--- |
| `viikly.com` | 晴空水镜门户与合规页 | Nginx 直接拦截 `/manage-portal` 与 `/api/admin/` 返回 `404` |
| `me.viikly.com` | 个人档案、手记与隐身管理 | `auth_basic` 第一重门禁 + Hono HMAC Cookie 第二重校验 |

### 3. 一键热备份与灾难恢复

借助 `node:sqlite` 原生 `backup()` API，无需停服即可导出一致性完整的 `.db` 快照文件；即便重装系统，只需挂载 `/var/lib/viikly` 目录即可分钟级拉起全部配置、作品与学习手记。',
    'Architecture',
    '["Node 24","SQLite WAL","Nginx","2C2G"]',
    1,
    20
  ),
  (
    'webgl-daylight-water-mirror-shader',
    '新海诚风白昼晴空水镜：WebGL 片元着色器折射波与高分屏锐化调优笔记',
    '拆解 viikly.com 首屏全画幅晴空水镜的 GLSL 着色器细节：上半屏积雨云 4-Tap 微锐化、下半屏透视湖面波纹与局部点击光学色散。',
    '## 让静止的二次元壁纸「活在晴空里」

想做出《你的名字》或《天气之子》海报那种清澈的白昼光影感，关键不是堆砌厚重的模糊遮罩，而是把**上半片天空的锐利云边**与**下半片湖面的微澜倒影**精确拆分开来。

### 1. 地平线分界：上半屏微锐化 + 下半屏透视波纹

在片元着色器中以 `horizonY = 0.395` 作为天际线分割：

```glsl
// 上半屏积雨云 4-Tap Micro-Sharpen
if (uv.y >= horizonY) {
  vec2 texel = 1.0 / max(u_imgSize, vec2(1.0));
  vec3 blurAvg = (
    texture2D(u_tex, clamp(baseUvG + vec2(texel.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(u_tex, clamp(baseUvG - vec2(texel.x, 0.0), 0.001, 0.999)).rgb +
    texture2D(u_tex, clamp(baseUvG + vec2(0.0, texel.y), 0.001, 0.999)).rgb +
    texture2D(u_tex, clamp(baseUvG - vec2(0.0, texel.y), 0.001, 0.999)).rgb
  ) * 0.25;
  color = clamp(color + (color - blurAvg) * 0.24, 0.0, 1.0);
}
```

### 2. 克制的光学色散与水花微粒物理

* **零静态色偏**：静止状态下 RGB 通道完全对齐，只在鼠标点击波峰经过的区域（`crestIntensity`）产生极轻微的棱镜折射闪光。
* **时间步长归一化**：前景 2D Canvas 的抛物线水珠按 `dtFactor = clamp((now - prev) / 16.667, 0.2, 2.5)` 更新速度，保证 60Hz 与 144Hz 屏幕下的水花抛物线手感一致。
* **节能守则**：监听 `document.hidden` 自动暂停 `requestAnimationFrame`，切回标签页再恢复帧循环，不空耗笔记本电量。',
    'Graphics',
    '["WebGL","GLSL","Canvas 2D","Motion"]',
    1,
    30
  );
