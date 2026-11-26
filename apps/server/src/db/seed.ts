import {
  DEFAULT_YUI_DIALOGUES,
  type PortalConfig,
  type ProfileConfig,
  type SiteComplianceConfig,
} from '@viikly/shared';
import {
  createNote,
  createProject,
  createSkill,
  createSocial,
  createTimeline,
  db,
  getConfigValue,
  hasAnyConfig,
  hasAnyNotes,
  hasMetaFlag,
  setConfigValue,
  setMetaFlag,
} from './database.js';

export function ensureNotesSeeded(): void {
  if (hasAnyNotes()) return;

  const seedNotes = [
    {
      slug: 'aliyun-2c2g-sqlite-wal-tuning',
      title: '阿里云 2核2G 轻量全栈实践：Node 24 内置 node:sqlite + WAL 与 Nginx 泛域名配置手记',
      summary:
        '记录如何用单进程 Node 24 + 原生 node:sqlite 替代重型 MySQL/Redis，在 2C2G 小内存 ECS 上稳定支撑双站与泛域名矩阵。',
      category: 'Architecture',
      tags: ['Node 24', 'SQLite WAL', 'Nginx', '2C2G'],
      published: true,
      sortOrder: 10,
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
| \`me.viikly.com\` | 个人档案、手记与隐身管理 | \`auth_basic\` 第一重门禁 + Hono HMAC Cookie 第二重校验 |

### 3. 一键热备份与灾难恢复

借助 \`node:sqlite\` 原生 \`backup()\` API，无需停服即可导出一致性完整的 \`.db\` 快照文件；即便重装系统，只需挂载 \`/var/lib/viikly\` 目录即可分钟级拉起全部配置、作品与学习手记。`,
    },
    {
      slug: 'webgl-daylight-water-mirror-shader',
      title: '新海诚风白昼晴空水镜：WebGL 片元着色器折射波与高分屏锐化调优笔记',
      summary:
        '拆解 viikly.com 首屏全画幅晴空水镜的 GLSL 着色器细节：上半屏积雨云 4-Tap 微锐化、下半屏透视湖面波纹与局部点击光学色散。',
      category: 'Graphics',
      tags: ['WebGL', 'GLSL', 'Canvas 2D', 'Motion'],
      published: true,
      sortOrder: 20,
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
\`\`\`

### 2. 克制的光学色散与水花微粒物理

* **零静态色偏**：静止状态下 RGB 通道完全对齐，只在鼠标点击波峰经过的区域（\`crestIntensity\`）产生极轻微的棱镜折射闪光。
* **时间步长归一化**：前景 2D Canvas 的抛物线水珠按 \`dtFactor = clamp((now - prev) / 16.667, 0.2, 2.5)\` 更新速度，保证 60Hz 与 144Hz 屏幕下的水花抛物线手感一致。
* **节能守则**：监听 \`document.hidden\` 自动暂停 \`requestAnimationFrame\`，切回标签页再恢复帧循环，不空耗笔记本电量。`,
    },
  ];

  for (const note of seedNotes) {
    createNote(note);
  }
}

function upgradeLegacyPlaceholderCompliance(): void {
  const existing = getConfigValue<SiteComplianceConfig>('compliance');
  const legacyPlaceholderMask = 'X'.repeat(8);
  if (existing && existing.icpNumber.includes(legacyPlaceholderMask)) {
    const cleanedPsb = existing.psbNumber.includes(legacyPlaceholderMask) ? '' : existing.psbNumber;
    const cleanedPsbCode = Number(existing.psbCode) === 11010502000000 ? '' : existing.psbCode;
    setConfigValue('compliance', {
      ...existing,
      siteName: 'Viikly的学习笔记',
      icpNumber: '闽ICP备2026046989号-1',
      icpUrl: 'https://beian.miit.gov.cn/',
      psbNumber: cleanedPsb,
      psbCode: cleanedPsbCode,
      showPsb: Boolean(cleanedPsb),
    });
  }

  const existingPortal = getConfigValue<PortalConfig>('portal');
  if (existingPortal && existingPortal.headline === 'Viikly 的个人数字空间') {
    setConfigValue('portal', {
      ...existingPortal,
      headline: 'Viikly的学习笔记',
    });
  }
}

function reconcileV1Placeholders(): void {
  if (hasMetaFlag('v1_placeholder_cleanup_done')) return;

  db.prepare(
    `UPDATE projects
     SET status = 'DEV', updated_at = datetime('now')
     WHERE slug = 'kit' AND status = 'LIVE' AND subdomain_url = 'https://kit.viikly.com'`
  ).run();

  db.prepare(
    `DELETE FROM social_links
     WHERE (platform = 'Bilibili' AND url_or_value = 'https://space.bilibili.com/')
        OR (platform = 'X / Twitter' AND url_or_value = 'https://x.com/')`
  ).run();

  setMetaFlag('v1_placeholder_cleanup_done');
}

export function ensureSeeded(): void {
  ensureNotesSeeded();
  if (hasAnyConfig()) {
    upgradeLegacyPlaceholderCompliance();
    reconcileV1Placeholders();
    return;
  }

  const compliance: SiteComplianceConfig = {
    siteName: 'Viikly的学习笔记',
    icpNumber: '闽ICP备2026046989号-1',
    icpUrl: 'https://beian.miit.gov.cn/',
    psbNumber: '',
    psbCode: '',
    showPsb: false,
    copyrightOwner: 'Viikly',
    siteLaunchDate: new Date().toISOString().slice(0, 10),
  };

  const portal: PortalConfig = {
    eyebrow: 'VIIKLY // CLEAR SKY GATEWAY',
    headline: 'Viikly的学习笔记',
    subheadline: '晴空与水波之下，收容关于设计、全栈工程与独立实验的子域名航线。',
    ambientNote: '每一枚子域名，都是一座在白昼光影里独立运转的小型观测站。',
    coordLabel: 'DOMAIN INDEX · VIIKLY.COM',
  };

  const profile: ProfileConfig = {
    name: 'Viikly',
    handle: '@viikly',
    codeId: 'OP-VIIKLY // 01',
    roles: ['Full-Stack Builder', 'Design Engineer', 'FUI Enthusiast'],
    bio: '专注于现代 Web 架构、洁净白昼感界面设计与轻量化全栈工程。喜欢把零散的灵感打磨成上线即用的独立子域名作品，追求秩序、通透感与恰到好处的弹簧阻尼交互。',
    avatarUrl: '',
    statusText: '正在打磨 aster.viikly.com 与前端交互实验',
    statusState: 'ONLINE',
    location: 'Earth · UTC+8',
    motto: 'Clarity in structure, warmth in motion.',
    dialogues: DEFAULT_YUI_DIALOGUES,
  };

  setConfigValue('compliance', compliance);
  setConfigValue('portal', portal);
  setConfigValue('profile', profile);

  const projects = [
    {
      slug: 'me',
      title: 'Personal Archive // 个人主页',
      subdomainUrl: 'https://me.viikly.com',
      subdomainLabel: 'me.viikly.com',
      summary: '白昼机能风个人档案中枢、技能矩阵、履历时间轴与独立项目展示墙。',
      description: '采用洁净白昼二次元 FUI 与 Bento 网格构建的个人空间主站，集成弹簧阻尼物理交互与全站动态接管能力。',
      coverUrl: '',
      accentColor: '#0EA5E9',
      category: 'Portal',
      techTags: ['React 19', 'TypeScript', 'Framer Motion', 'Hono'],
      status: 'LIVE' as const,
      showOnPortal: true,
      showOnMe: false,
      sortOrder: 10,
    },
    {
      slug: 'aster',
      title: 'Project Aster',
      subdomainUrl: 'https://aster.viikly.com',
      subdomainLabel: 'aster.viikly.com',
      summary: '正在构建中的核心子域名实验项目，聚焦轻量智能体工作流与高响应界面。',
      description: '独立部署于 *.viikly.com 子域名矩阵的旗舰实验项目，当前持续迭代中，可在后台随时切换封面、状态灯与简介。',
      coverUrl: '',
      accentColor: '#F59E0B',
      category: 'Web App',
      techTags: ['TypeScript', 'Edge UI', 'SQLite', 'SSE'],
      status: 'DEV' as const,
      showOnPortal: true,
      showOnMe: true,
      sortOrder: 20,
    },
    {
      slug: 'kit',
      title: 'Skyline UI Kit',
      subdomainUrl: 'https://kit.viikly.com',
      subdomainLabel: 'kit.viikly.com',
      summary: '白昼系二次元 FUI 组件与精密矢量刻度装饰参考规范。',
      description: '提炼自日常开发中的卡片边框、状态胶囊、分段能量条与微交互弹簧参数模板，助力子站保持统一视觉语言。',
      coverUrl: '',
      accentColor: '#0284C7',
      category: 'Tool',
      techTags: ['Tailwind v4', 'Motion', 'Design Tokens'],
      status: 'DEV' as const,
      showOnPortal: false,
      showOnMe: true,
      sortOrder: 30,
    },
    {
      slug: 'notes',
      title: 'Field Notes // 技术手记',
      subdomainUrl: 'https://notes.viikly.com',
      subdomainLabel: 'notes.viikly.com',
      summary: '记录阿里云 2C2G 运维实践、前端渲染调优与日常折腾切片。',
      description: '以极简静态归档方式沉淀开发过程中遇到的工程陷阱、Nginx 泛域名调优与着色器实验笔记。',
      coverUrl: '',
      accentColor: '#10B981',
      category: 'Experiment',
      techTags: ['Vite', 'Markdown', 'Linux', 'Nginx'],
      status: 'DEV' as const,
      showOnPortal: false,
      showOnMe: true,
      sortOrder: 40,
    },
  ];
  for (const project of projects) {
    createProject(project);
  }

  const skills = [
    { category: 'Frontend', name: 'TypeScript / React 19', level: 5, badgeText: '主力栈', sortOrder: 10 },
    { category: 'Frontend', name: 'Tailwind CSS & Design Systems', level: 5, badgeText: '精密排版', sortOrder: 20 },
    { category: 'Frontend', name: 'Framer Motion / Spring Physics', level: 4, badgeText: '微交互', sortOrder: 30 },
    { category: 'Frontend', name: 'WebGL / GLSL Shaders', level: 4, badgeText: '光影水波', sortOrder: 40 },
    { category: 'Backend', name: 'Node.js / Hono / REST API', level: 5, badgeText: '轻量服务', sortOrder: 50 },
    { category: 'Backend', name: 'SQLite (WAL) / Data Modeling', level: 4, badgeText: '单文件库', sortOrder: 60 },
    { category: 'Backend', name: 'Python / FastAPI', level: 4, badgeText: '自动化', sortOrder: 70 },
    { category: 'Infra & DevOps', name: 'Nginx / 泛域名 SSL / Reverse Proxy', level: 4, badgeText: '生产运维', sortOrder: 80 },
    { category: 'Infra & DevOps', name: 'GitHub Actions CI/CD', level: 4, badgeText: '自动发布', sortOrder: 90 },
    { category: 'Infra & DevOps', name: 'Linux / systemd / 2C2G 调优', level: 4, badgeText: '低内存', sortOrder: 100 },
    { category: 'Design & Motion', name: 'Anime FUI / Swiss Grid', level: 4, badgeText: '白昼机能', sortOrder: 110 },
    { category: 'Design & Motion', name: 'Figma / Prototyping', level: 4, badgeText: '视觉统筹', sortOrder: 120 },
  ];
  for (const skill of skills) {
    createSkill(skill);
  }

  const timeline = [
    {
      period: '2026.11 - PRESENT',
      title: '点亮 viikly.com 个人数字矩阵',
      subtitle: '独立域名备案落成 · 全栈重构',
      content: '完成主域名合规传送门与白昼机能风个人主页上线，建立 *.viikly.com 泛域名与 GitHub Actions 自动化发布流。',
      tag: 'MILESTONE' as const,
      sortOrder: 10,
    },
    {
      period: '2026.05 - 2026.10',
      title: '启动 Project Aster 子站孵化',
      subtitle: '独立产品设计 & 全栈开发',
      content: '围绕轻量化 Web 应用与高响应交互体验展开原型验证，沉淀出一套低开销的 TypeScript + SQLite 生产模板。',
      tag: 'WORK' as const,
      sortOrder: 20,
    },
    {
      period: '2025.01 - 2026.04',
      title: '深入现代前端工程与图形学交互',
      subtitle: 'Design Engineering 探索阶段',
      content: '系统研究 Framer Motion 弹簧物理、WebGL 片元着色器与瑞士网格 FUI 信息层级设计。',
      tag: 'EDU' as const,
      sortOrder: 30,
    },
    {
      period: '2024.03 - 2024.12',
      title: '构建首批全栈自动化工具与个人脚本',
      subtitle: '从工具使用者到独立创造者',
      content: '开始在云服务器实践 Nginx 反代、容器隔离与轻量数据库选型，奠定全栈工程基础。',
      tag: 'MILESTONE' as const,
      sortOrder: 40,
    },
  ];
  for (const item of timeline) {
    createTimeline(item);
  }

  const socials = [
    {
      platform: 'GitHub',
      handle: '@viikly',
      urlOrValue: 'https://github.com/viikly',
      actionType: 'LINK' as const,
      iconKey: 'github',
      sortOrder: 10,
    },
    {
      platform: 'Email',
      handle: 'hello@viikly.com',
      urlOrValue: 'hello@viikly.com',
      actionType: 'COPY' as const,
      iconKey: 'mail',
      sortOrder: 20,
    },
    {
      platform: 'Bilibili',
      handle: '曦晨契',
      urlOrValue: 'https://space.bilibili.com/67803528',
      actionType: 'LINK' as const,
      iconKey: 'bilibili',
      sortOrder: 30,
    },
  ];
  for (const social of socials) {
    createSocial(social);
  }

  setMetaFlag('v1_placeholder_cleanup_done');
}
