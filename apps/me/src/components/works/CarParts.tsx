/**
 * 晴空线 · 车厢编组的车辆部件（纯 SVG/CSS，原创涂装）。
 *
 * 车厢本体是一张内容卡片（高度随内容变化），这里的部件都按「顶部固定 + 中段拉伸 + 底部固定」
 * 拼装，保证车头、车尾在任何卡片高度下都和车身的腰带/裙板对齐。
 *
 * 车身底部涂装高度（与 TrainFormation 的卡片底部保持一致）：
 *   金色细线 BELT_GOLD + 晴空青腰带 BELT_BAND + 裙板 SKIRT
 */

export const BELT_GOLD = 2;
export const BELT_BAND = 28;
export const SKIRT = 12;
/** 车头/车尾端盖向外伸出的宽度 */
export const CAB_W = 64;
/** 转向架一层（车轮 + 构架）的高度，轨面在其底部 */
export const UNDERFRAME_H = 26;

/** 车轮转角由滚动位置驱动：TrainFormation 在滚动容器上写入 --wheel-rot */
const wheelStyle: React.CSSProperties = {
  transform: 'rotate(var(--wheel-rot, 0deg))',
  transformBox: 'fill-box',
  transformOrigin: 'center',
};

/**
 * 车头端盖：流线车鼻 + 驾驶室风挡 + 前照灯 + 排障器。
 * tail=true 时镜像到右侧作为尾车，灯换成红色尾灯。
 */
export function CabEnd({ tail = false }: { tail?: boolean }) {
  const lamp = tail
    ? 'bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.75)]'
    : 'bg-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.95)]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 bottom-0 flex flex-col ${
        tail ? 'left-full -scale-x-100' : 'right-full'
      }`}
      style={{ width: CAB_W }}
    >
      {/* 车鼻上部：车顶圆弧滑向前端，带驾驶室风挡 */}
      <svg viewBox="0 0 64 170" width={CAB_W} height={170} className="block shrink-0">
        <defs>
          <linearGradient id="cab-body" gradientUnits="userSpaceOnUse" x1="5" y1="0" x2="27" y2="0">
            <stop offset="0" stopColor="#E8EEF5" />
            <stop offset="1" stopColor="#FFFFFF" />
          </linearGradient>
          <linearGradient id="cab-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1E3A5F" />
            <stop offset="0.6" stopColor="#0C4A6E" />
            <stop offset="1" stopColor="#0E7490" />
          </linearGradient>
        </defs>
        <path
          d="M64 0 C44 1 30 12 20 34 C10 58 6 100 5 170 L64 170 Z"
          fill="url(#cab-body)"
        />
        {/* 车顶高光延续 */}
        <path d="M64 0 C44 1 30 12 20 34" stroke="#FFFFFF" strokeWidth={2} fill="none" />
        <path
          d="M64 0 C44 1 30 12 20 34 C10 58 6 100 5 170"
          stroke="#CBD5E1"
          strokeWidth={1}
          fill="none"
        />
        {/* 驾驶室风挡（侧视为一条弧形玻璃） */}
        <path d="M58 14 C44 17 34 28 27 44 L25 62 C33 46 44 35 60 30 Z" fill="url(#cab-glass)" />
        <path d="M54 17 C45 20 38 27 33 36" stroke="#7DD3FC" strokeWidth={1.2} fill="none" opacity={0.7} />
        {/* 晴空青细线：沿风挡下方掠过车鼻 */}
        <path d="M64 46 C44 50 28 70 18 104" stroke="#0EA5E9" strokeWidth={2.2} fill="none" />
        {/* 车头标志 */}
        <circle cx={40} cy={84} r={5} fill="#FFFFFF" stroke="#0EA5E9" strokeWidth={1.4} />
        <path d="M37.5 84 h5 M40 81.5 v5" stroke="#0EA5E9" strokeWidth={1.2} />
      </svg>

      {/* 车鼻中段：随车身高度拉伸，前缘带一点立体阴影 */}
      <div
        className="relative flex-1"
        style={{
          marginLeft: 5,
          background: 'linear-gradient(90deg, #E8EEF5 0, #FFFFFF 22px)',
          boxShadow: 'inset 1px 0 0 #CBD5E1',
        }}
      >
        <span
          className={`absolute bottom-4 left-[3px] h-[9px] w-[22px] -rotate-[8deg] rounded-full ${lamp}`}
        />
        <span className="absolute bottom-[14px] left-[30px] h-[5px] w-[12px] rounded-full bg-slate-200" />
      </div>

      {/* 腰带 + 裙板：与车身底部同高，前端收成排障器 */}
      <div style={{ height: BELT_GOLD, marginLeft: 5 }} className="bg-amber-300/90" />
      <div
        style={{ height: BELT_BAND, marginLeft: 4 }}
        className="relative bg-[#0EA5E9] shadow-[inset_1px_0_0_rgba(255,255,255,0.35)]"
      >
        <span className="absolute top-[5px] right-0 left-[6px] h-px bg-white/45" />
      </div>
      <div
        style={{
          height: SKIRT,
          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 16px 100%)',
          marginLeft: 4,
        }}
        className="bg-gradient-to-b from-slate-200 to-slate-400"
      />
    </div>
  );
}

/** 车顶：空调机组 + 低矮导流罩受电弓。受电弓的滑板顶到接触网。 */
export function RoofGear({ pantograph }: { pantograph: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10">
      {/* 空调机组：两只扁平罩壳 */}
      {[0.58, 0.8].map((pos) => (
        <span
          key={pos}
          className="absolute -top-[7px] h-[8px] w-[64px] -translate-x-1/2 rounded-t-[6px] border border-b-0 border-slate-300 bg-gradient-to-b from-white to-slate-200"
          style={{ left: `${pos * 100}%` }}
        >
          <span className="absolute inset-x-2 top-[3px] h-px bg-[repeating-linear-gradient(90deg,#94A3B8_0_2px,transparent_2px_4px)]" />
        </span>
      ))}
      {pantograph ? (
        <svg
          viewBox="0 0 96 32"
          width="96"
          height="32"
          fill="none"
          className="absolute -top-[31px] left-[22%]"
        >
          {/* 导流罩 */}
          <path d="M10 32 Q15 24 28 23 L68 23 Q81 24 86 32 Z" fill="#CBD5E1" />
          <path d="M14 30 Q19 25.5 28 25 L68 25 Q77 25.5 82 30" stroke="#FFFFFF" strokeWidth={1} />
          {/* 绝缘子 */}
          <rect x={30} y={19} width={5} height={5} rx={1} fill="#94A3B8" />
          <rect x={60} y={19} width={5} height={5} rx={1} fill="#94A3B8" />
          {/* 单臂架 */}
          <path
            d="M33 20 L58 11 L44 3"
            stroke="#334155"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path d="M62 20 L58 11" stroke="#475569" strokeWidth={1.4} strokeLinecap="round" />
          <circle cx={58} cy={11} r={2.2} fill="#334155" />
          {/* 滑板 */}
          <rect x={29} y={0.5} width={30} height={3} rx={1.5} fill="#1E293B" />
        </svg>
      ) : null}
    </div>
  );
}

function Wheel({ cx }: { cx: number }) {
  return (
    <g style={wheelStyle}>
      <circle cx={cx} cy={17} r={9} fill="#1E293B" />
      <circle cx={cx} cy={17} r={7} fill="#64748B" />
      <circle cx={cx} cy={17} r={2.2} fill="#CBD5E1" />
      <path
        d={`M${cx - 6.5} 17 H${cx + 6.5} M${cx} 10.5 V23.5`}
        stroke="#334155"
        strokeWidth={1.4}
      />
    </g>
  );
}

/** 转向架：侧架 + 轴箱 + 弹簧 + 两条轮对。 */
function Bogie() {
  return (
    <svg viewBox="0 0 92 26" width={92} height={UNDERFRAME_H} className="block">
      <Wheel cx={21} />
      <Wheel cx={71} />
      {/* 侧架 */}
      <path d="M8 6 H84 Q88 6 88 10 L86 13 H6 L4 10 Q4 6 8 6 Z" fill="#334155" />
      <rect x={36} y={4} width={20} height={11} rx={2} fill="#475569" />
      <rect x={40} y={8} width={12} height={2} rx={1} fill="#0EA5E9" />
      {/* 轴箱 + 轴箱弹簧 */}
      {[21, 71].map((x) => (
        <g key={x}>
          <rect x={x - 5} y={11} width={10} height={7} rx={1.5} fill="#94A3B8" />
          <rect x={x - 2} y={13} width={4} height={3} rx={0.8} fill="#F5B83D" />
          <path
            d={`M${x - 3} 5 l6 1.5 l-6 1.5 l6 1.5`}
            stroke="#94A3B8"
            strokeWidth={1.2}
            fill="none"
          />
        </g>
      ))}
    </svg>
  );
}

/** 车底：两台转向架 + 中间的车下设备箱。 */
export function CarriageUnderframe() {
  return (
    <div aria-hidden="true" className="relative" style={{ height: UNDERFRAME_H }}>
      <div className="absolute inset-x-[24%] top-0 flex h-[11px] gap-[6px]">
        {[3, 2, 4, 2].map((grow, i) => (
          <span
            key={i}
            className="block h-full rounded-b-[3px] border border-t-0 border-slate-400/70 bg-gradient-to-b from-slate-300 to-slate-400"
            style={{ flexGrow: grow }}
          />
        ))}
      </div>
      {[0.15, 0.85].map((pos) => (
        <div key={pos} className="absolute top-0 -translate-x-1/2" style={{ left: `${pos * 100}%` }}>
          <Bogie />
        </div>
      ))}
    </div>
  );
}

/** 车厢之间：贯通道折棚风挡 + 下方车钩。 */
export function Gangway() {
  return (
    <div aria-hidden="true" className="relative w-4 shrink-0 self-stretch sm:w-5">
      <div
        className="absolute inset-x-0 top-[14%] rounded-[3px] border-y-[3px] border-slate-500"
        style={{
          bottom: UNDERFRAME_H + BELT_GOLD + BELT_BAND + SKIRT + 18,
          background:
            'repeating-linear-gradient(90deg, #E2E8F0 0 3px, #94A3B8 3px 4px), #E2E8F0',
        }}
      />
      {/* 车钩 */}
      <div
        className="absolute -inset-x-3 h-[6px] rounded-full bg-slate-600"
        style={{ bottom: UNDERFRAME_H + 2 }}
      >
        <span className="absolute top-1/2 left-1/2 h-[10px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-[2px] bg-slate-700" />
      </div>
    </div>
  );
}

/**
 * 高架线：接触网（承力索 + 吊弦 + 接触线）与轨道桥（钢轨、枕木、箱梁、桥墩）。
 * 两者都放在随编组一起变宽的容器里，所以滚动到哪里都铺满。
 */
export function Catenary() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[40px] h-[10px]">
      <div className="absolute inset-x-0 top-0 h-px bg-slate-500/40" />
      <div className="absolute inset-x-0 top-px h-[8px] bg-[repeating-linear-gradient(90deg,rgba(100,116,139,0.45)_0_1px,transparent_1px_60px)]" />
      <div className="absolute inset-x-0 top-[9px] h-px bg-slate-600/60" />
    </div>
  );
}

export function Viaduct() {
  return (
    <div aria-hidden="true" className="w-full">
      {/* 钢轨 */}
      <div className="h-[4px] w-full border-t border-slate-200 bg-slate-500" />
      {/* 枕木 + 道床 */}
      <div className="h-[6px] w-full bg-[repeating-linear-gradient(90deg,#94A3B8_0_10px,#E2E8F0_10px_22px)]" />
      {/* 箱梁：护栏线 + 梁体 */}
      <div className="relative h-[22px] w-full border-t border-white bg-gradient-to-b from-white to-slate-200 shadow-[0_6px_14px_-8px_rgba(15,23,42,0.35)]">
        <div className="absolute inset-x-0 top-[5px] h-px bg-slate-300/80" />
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-sky-200/80" />
      </div>
      {/* 桥墩：每隔一段一根，向下淡出到天空里 */}
      <div
        className="h-[56px] w-full"
        style={{
          background:
            'repeating-linear-gradient(90deg, transparent 0 200px, rgba(226,232,240,0.95) 200px 236px, rgba(203,213,225,0.95) 236px 244px, transparent 244px 520px)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
    </div>
  );
}
