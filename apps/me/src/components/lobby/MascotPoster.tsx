/**
 * 站台广告灯箱 · 看板娘立绘。
 *
 * 立绘素材四周被裁切（左侧吉他、右侧琴头、底部鞋子），
 * 因此把它装进一块站台广告灯箱里：灯箱的左右与下边框遮住裁切边，
 * 头部则“破框”而出，压过上边框，既自然又有立体感。
 * 框内叠一层玻璃反光，只作用在框内部分，进一步强化破框层次。
 */

interface MascotPosterProps {
  src: string;
  alt: string;
  label: string;
  onError: () => void;
}

const POLE_STYLE: React.CSSProperties = {
  background: 'linear-gradient(90deg, #8A9AAE 0%, #E7EDF4 35%, #B4C1D0 60%, #7D8DA3 100%)',
  boxShadow: '2px 0 6px rgba(15, 40, 80, 0.12)',
};

const FRAME_METAL =
  'linear-gradient(135deg, #FFFFFF 0%, #CBD5E1 30%, #F1F5F9 52%, #94A3B8 78%, #E2E8F0 100%)';

export function MascotPoster({ src, alt, label, onError }: MascotPosterProps) {
  return (
    <div
      className="relative mr-[4%] ml-auto"
      style={{ width: 'clamp(220px, 22vw, 300px)', aspectRatio: '260 / 400' }}
    >
      {/* 灯箱立柱：落到高架桥面 */}
      <div aria-hidden="true" className="absolute top-[70%] bottom-[-120px] left-[16%] w-[6px]" style={POLE_STYLE} />
      <div aria-hidden="true" className="absolute top-[70%] bottom-[-120px] right-[16%] w-[6px]" style={POLE_STYLE} />

      {/* 灯箱背板：浅晴空渐变 + 点阵 + 竖排假名 */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden rounded-[10px]"
        style={{
          background:
            'radial-gradient(120% 70% at 50% 30%, rgba(255,255,255,0.98) 0%, rgba(224,242,254,0.96) 55%, rgba(186,230,253,0.95) 100%)',
          boxShadow: '0 22px 40px -18px rgba(14, 60, 110, 0.45), inset 0 0 40px rgba(255,255,255,0.8)',
        }}
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(14,165,233,0.22) 1px, transparent 1.2px)',
            backgroundSize: '9px 9px',
          }}
        />
        <div className="writing-vertical font-display absolute top-6 right-3 text-[34px] leading-none font-extrabold tracking-[0.12em] text-sky-500/12 select-none">
          ヴィークリー
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-sky-300/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-[9%] h-[3px] bg-[#0EA5E9]/70" />
        <div className="absolute inset-x-0 bottom-[calc(9%-6px)] h-[1.5px] bg-[#F5B83D]/80" />
      </div>

      {/* 上边框：在立绘之后绘制会挡住头部，因此放在立绘之前 */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[11px] rounded-t-[10px]"
        style={{ background: FRAME_METAL }}
      />

      {/* 立绘：左右与底部被灯箱裁切，顶部允许破框 */}
      <div
        className="absolute inset-0"
        style={{ clipPath: 'polygon(-2% -60%, 102% -60%, 102% 0, 100% 0, 100% 100%, 0 100%, 0 0, -2% 0)' }}
      >
        <img
          data-hero-tachie="true"
          src={src}
          alt={alt}
          onError={onError}
          draggable={false}
          className="animate-tachie-breathe absolute bottom-[-4%] left-1/2 h-[132%] w-auto max-w-none -translate-x-1/2 select-none"
          style={{ filter: 'drop-shadow(0 10px 18px rgba(14, 60, 110, 0.25))' }}
        />
      </div>

      {/* 玻璃反光（只覆盖框内） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[11px] overflow-hidden rounded-[4px]"
      >
        <div
          className="absolute -inset-x-1/2 top-0 h-full"
          style={{
            background:
              'linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.32) 44%, rgba(255,255,255,0.06) 52%, transparent 58%)',
          }}
        />
        <div className="absolute inset-0 shadow-[inset_0_0_18px_rgba(15,40,80,0.18)]" />
      </div>

      {/* 左、右、下边框（压在立绘之上，遮住裁切边） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[10px]"
        style={{
          borderStyle: 'solid',
          borderWidth: '0 11px 14px 11px',
          borderImage: `${FRAME_METAL} 1`,
          borderRadius: 10,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[10px] ring-1 ring-slate-400/50"
      />

      {/* 铭牌 */}
      <div className="absolute -bottom-[30px] left-1/2 -translate-x-1/2 rounded-[4px] border border-slate-300/80 bg-white/95 px-3 py-1 whitespace-nowrap shadow-sm">
        <span className="font-mono-tech text-[9px] font-bold tracking-[0.22em] text-sky-600">
          看板娘 · {label}
        </span>
      </div>
    </div>
  );
}
