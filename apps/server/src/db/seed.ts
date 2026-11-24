import type { PortalConfig, ProfileConfig, SiteComplianceConfig } from '@viikly/shared';
import {
  createProject,
  createSkill,
  createSocial,
  createTimeline,
  hasAnyConfig,
  setConfigValue,
} from './database.js';

export function ensureSeeded(): void {
  if (hasAnyConfig()) return;

  const compliance: SiteComplianceConfig = {
    siteName: 'Viikly 的个人数字空间',
    icpNumber: '京ICP备XXXXXXXX号-1',
    icpUrl: 'https://beian.miit.gov.cn/',
    psbNumber: '京公网安备XXXXXXXXXXXXXX号',
    psbCode: '11010502000000',
    showPsb: true,
    copyrightOwner: 'Viikly',
    siteLaunchDate: new Date().toISOString().slice(0, 10),
  };

  const portal: PortalConfig = {
    eyebrow: 'VIIKLY // CLEAR SKY GATEWAY',
    headline: 'Viikly 的个人数字空间',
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
      status: 'LIVE' as const,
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
      handle: 'Viikly_Space',
      urlOrValue: 'https://space.bilibili.com/',
      actionType: 'LINK' as const,
      iconKey: 'tv',
      sortOrder: 30,
    },
    {
      platform: 'X / Twitter',
      handle: '@viikly_dev',
      urlOrValue: 'https://x.com/',
      actionType: 'LINK' as const,
      iconKey: 'globe',
      sortOrder: 40,
    },
  ];
  for (const social of socials) {
    createSocial(social);
  }
}
