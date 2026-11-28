import { DEFAULT_MASCOT_DIALOGUES, type MePublicPayload } from '@viikly/shared';

export const DEFAULT_ME_PAYLOAD: MePublicPayload = {
  compliance: {
    siteName: 'Viikly Space',
    icpNumber: '',
    icpUrl: '',
    psbNumber: '',
    psbCode: '',
    showPsb: false,
    copyrightOwner: 'Viikly',
    siteLaunchDate: '2026-11-26',
    openSourceUrl: 'https://github.com/Viikly/viikly-space',
    showOpenSourceLinks: false,
  },
  profile: {
    name: 'Viikly',
    handle: '@viikly',
    codeId: 'OP-VIIKLY // 01',
    roles: ['SE Student', 'Web & AI Tinkerer', 'Anime Lover'],
    bio: '软件工程在读，喜欢写代码、看番，也爱折腾各种奇怪又好玩的小项目。平时在 Web 全栈、AI 应用和环境排坑之间反复横跳，偶尔把灵光一现的想法做成能直接点开的独立站点。',
    avatarUrl: '',
    mascotEnabled: true,
    mascotName: 'Observatory Guide',
    mascotImageUrl: '',
    statusText: '刚刚迁移至 Cloudflare 边缘架构，继续折腾有趣的小项目',
    statusState: 'ONLINE',
    location: 'Solar System · UTC+1 / UTC+8',
    motto: 'Coding, anime, and building random little things.',
    dialogues: DEFAULT_MASCOT_DIALOGUES,
  },
  projects: [
    {
      id: 2,
      slug: 'aster',
      title: 'Project Aster',
      subdomainUrl: 'https://aster.viikly.com',
      subdomainLabel: 'aster.viikly.com',
      summary: '正在构建中的核心子域名实验项目，聚焦轻量智能体工作流与高响应界面。',
      description: '独立部署于 *.viikly.com 子域名矩阵的旗舰实验项目，持续迭代中。',
      coverUrl: '',
      accentColor: '#F59E0B',
      category: 'Web App',
      techTags: ['TypeScript', 'Edge UI', 'SQLite', 'SSE'],
      status: 'DEV',
      showOnPortal: true,
      showOnMe: true,
      sortOrder: 20,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 3,
      slug: 'kit',
      title: 'Skyline UI Kit',
      subdomainUrl: 'https://kit.viikly.com',
      subdomainLabel: 'kit.viikly.com',
      summary: '白昼系二次元 FUI 组件与精密矢量刻度装饰参考规范。',
      description: '卡片边框、状态胶囊、分段能量条与微交互弹簧参数模板。',
      coverUrl: '',
      accentColor: '#0284C7',
      category: 'Tool',
      techTags: ['Tailwind v4', 'Motion', 'Design Tokens'],
      status: 'DEV',
      showOnPortal: false,
      showOnMe: true,
      sortOrder: 30,
      createdAt: '',
      updatedAt: '',
    },
  ],
  notes: [
    {
      id: 1,
      slug: 'aliyun-2c2g-sqlite-wal-tuning',
      title: '阿里云 2核2G 轻量全栈实践：Node 24 内置 node:sqlite + WAL 与 Nginx 泛域名配置手记',
      summary:
        '记录如何用单进程 Node 24 + 原生 node:sqlite 替代重型 MySQL/Redis，在 2C2G 小内存 ECS 上稳定支撑双站与泛域名矩阵。',
      category: 'Architecture',
      tags: ['Node 24', 'SQLite WAL', 'Nginx', '2C2G'],
      published: true,
      sortOrder: 10,
      readingMinutes: 3,
      createdAt: '2026-11-24 10:00:00',
      updatedAt: '2026-11-24 10:00:00',
      contentMd: `## 为什么放弃 MySQL，选择内置 \`node:sqlite\`？

在一台只有 **2 核 2GB 内存** 的阿里云轻量 / ECS 上运行个人站点，如果同时拉起 MySQL、Redis 和多个容器，光常驻内存就吃掉一半以上。Node.js 24 内置的 \`node:sqlite\`（\`DatabaseSync\`）省去了 C++ 原生编译与独立数据库守护进程开销，配合 **WAL（Write-Ahead Logging）** 模式，读并发互不阻塞，内存占用常年控制在 **60MB 左右**。

### 1. \`tsup\` / \`esbuild\` 打包避坑指南

\`esbuild\` 默认会剥离标准库前缀，将 \`import { DatabaseSync } from 'node:sqlite'\` 编译为 \`from "sqlite"\`——而 Node 运行时强制要求保留 \`node:\` 前缀。最稳妥的写法是通过 \`createRequire\` 显式加载：

\`\`\`ts
import { createRequire } from 'node:module';
import type * as NodeSqlite from 'node:sqlite';

const require = createRequire(import.meta.url);
const { DatabaseSync, backup } = require('node:sqlite') as typeof NodeSqlite;

export const db = new DatabaseSync('/var/lib/viikly/viikly.db');
db.exec(\`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
\`);
\`\`\`

### 2. 双域名分流与隐藏控制台隔离

| 域名 | 职责边界 | 管理路径隔离策略 |
| :--- | :--- | :--- |
| \`viikly.com\` | 晴空水镜门户与合规页 | Nginx 直接拦截 \`/manage-portal\` 与 \`/api/admin/\` 返回 \`404\` |
| \`me.viikly.com\` | 个人档案、手记与隐身管理 | \`auth_basic\` 第一重门禁 + Hono HMAC Cookie 第二重校验 |`,
    },
    {
      id: 2,
      slug: 'webgl-daylight-water-mirror-shader',
      title: '新海诚风白昼晴空水镜：WebGL 片元着色器折射波与高分屏锐化调优笔记',
      summary:
        '拆解 viikly.com 首屏全画幅晴空水镜的 GLSL 着色器细节：上半屏积雨云 4-Tap 微锐化、下半屏透视湖面波纹与局部点击光学色散。',
      category: 'Graphics',
      tags: ['WebGL', 'GLSL', 'Canvas 2D', 'Motion'],
      published: true,
      sortOrder: 20,
      readingMinutes: 3,
      createdAt: '2026-11-24 12:00:00',
      updatedAt: '2026-11-24 12:00:00',
      contentMd: `## 让静止的二次元壁纸「活在晴空里」

想做出《你的名字》或《天气之子》海报那种清澈的白昼光影感，关键不是堆砌厚重的模糊遮罩，而是把**上半片天空的锐利云边**与**下半片湖面的微澜倒影**精确拆分开来。

### 1. 地平线分界：上半屏微锐化 + 下半屏透视波纹

在片元着色器中以 \`horizonY = 0.395\` 作为天际线分割：

\`\`\`glsl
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
\`\`\``,
    },
  ],
  skills: [
    { id: 1, category: 'Frontend', name: 'TypeScript / React 19', level: 5, badgeText: '主力栈', sortOrder: 10 },
    { id: 2, category: 'Frontend', name: 'Tailwind CSS & Design Systems', level: 5, badgeText: '精密排版', sortOrder: 20 },
    { id: 3, category: 'Backend', name: 'Node.js / Hono / REST API', level: 5, badgeText: '轻量服务', sortOrder: 30 },
    { id: 4, category: 'Infra & DevOps', name: 'Nginx / 泛域名 SSL', level: 4, badgeText: '生产运维', sortOrder: 40 },
  ],
  timeline: [
    {
      id: 1,
      period: '2026.11 - PRESENT',
      title: '点亮 viikly.com 个人数字矩阵',
      subtitle: '边缘架构上线 · 全栈重构',
      content: '完成晴空水镜传送门与白昼机能风个人主页上线。',
      tag: 'MILESTONE',
      sortOrder: 10,
    },
  ],
  socials: [
    {
      id: 1,
      platform: 'GitHub',
      handle: '@viikly',
      urlOrValue: 'https://github.com/viikly',
      actionType: 'LINK',
      iconKey: 'github',
      sortOrder: 10,
    },
    {
      id: 2,
      platform: 'Email',
      handle: 'hello@viikly.com',
      urlOrValue: 'hello@viikly.com',
      actionType: 'COPY',
      iconKey: 'mail',
      sortOrder: 20,
    },
    {
      id: 3,
      platform: 'Bilibili',
      handle: '曦晨契',
      urlOrValue: 'https://space.bilibili.com/67803528',
      actionType: 'LINK',
      iconKey: 'bilibili',
      sortOrder: 30,
    },
  ],
};
