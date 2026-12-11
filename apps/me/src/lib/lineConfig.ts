import type { ObservatoryDeck } from './router';

/**
 * 晴空线 · Seikū Line 站点与车票寄语配置
 * 自托管部署者可直接修改此文件中的线路名、站名、假名与今日切符寄语列表。
 */
export const LINE = {
  code: 'VK',
  zh: '晴空线',
  en: 'SEIKŪ LINE',
  kana: 'ヴィークリー',
  color: '#0EA5E9',
  colorDeep: '#0369A1',
} as const;

export interface StationMeta {
  deck: ObservatoryDeck;
  path: string;
  code: string;
  number: string;
  zh: string;
  kana: string;
  romaji: string;
  tagline: string;
}

export const STATIONS: StationMeta[] = [
  {
    deck: 'lobby',
    path: '/',
    code: 'VK00',
    number: '00',
    zh: '晴空',
    kana: 'せいくう',
    romaji: 'Seikū',
    tagline: '始发站 · 个人档案',
  },
  {
    deck: 'works',
    path: '/works',
    code: 'VK01',
    number: '01',
    zh: '造物',
    kana: 'ぞうぶつ',
    romaji: 'Zōbutsu',
    tagline: '车厢编组 · 作品企划',
  },
  {
    deck: 'notes',
    path: '/notes',
    code: 'VK02',
    number: '02',
    zh: '手记',
    kana: 'しゅき',
    romaji: 'Shuki',
    tagline: '发车案内 · 学习手记',
  },
  {
    deck: 'radar',
    path: '/radar',
    code: 'VK03',
    number: '03',
    zh: '星盘',
    kana: 'せいばん',
    romaji: 'Seiban',
    tagline: '路线网 · 能力图谱',
  },
  {
    deck: 'guestbook',
    path: '/guestbook',
    code: 'VK04',
    number: '04',
    zh: '留言',
    kana: 'でんごん',
    romaji: 'Dengon',
    tagline: '駅ノート · 访客留言',
  },
  {
    deck: 'log',
    path: '/log',
    code: 'VK05',
    number: '05',
    zh: '终点',
    kana: 'しゅうてん',
    romaji: 'Shūten',
    tagline: '沿线历程 · 乘换联络',
  },
];

/**
 * 今日切符寄语（按日期 + 换一张序号确定性抽取）
 */
export const TICKET_MESSAGES: string[] = [
  '今日宜：重构一个过长函数；忌：凌晨三点 force push。',
  '今日宜：把 TODO 变成 DONE；忌：相信「这次肯定一次过」。',
  '今日宜：抬头看天边的积雨云；忌：盯着同一行报错超过十分钟。',
  '今日宜：给公共接口补一个边界单测；忌：跳过本地校验直接部署。',
  '今日宜：关掉多余标签页专心写完一个组件；忌：同时开启五个重构坑。',
  '今日宜：听着窗外列车声喝一杯冰美式；忌：用 any 糊弄过去的自己。',
  '今日宜：先跑通最小闭环再打磨动效；忌：在构建还没过时纠结圆角像素。',
  '今日宜：顺手清理两条陈旧依赖；忌：在周五傍晚动生产数据库。',
  '今日宜：记录一篇简短踩坑笔记；忌：以为一个月后还记得当时为什么这样写。',
  '今日宜：把复杂状态拆回纯函数；忌：在一个 useEffect 里塞三层异步分支。',
  '今日宜：趁太阳正好出门散步十五分钟；忌：把灵感全留到「有空再说」。',
  '今日宜：删掉比留下更勇敢的一百行废代码；忌：为了「万一以后用到」囤积死分支。',
  '今日宜：检查一眼暗影与字体对比度；忌：只在高亮度显示器上自我满意。',
  '今日宜：点开一首轻音吉他曲写点小实验；忌：把折腾个人小站当成 KPI。',
  '今日宜：趁风速正好发车去下一个站台；忌：停在原地反复重写同一段配置。',
  '今日宜：在晴空之下把一个奇思妙想变成网页；忌：被「别人都在用什么框架」焦虑。',
];
