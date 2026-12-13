import { Download, Stamp } from 'lucide-react';
import { useState } from 'react';
import { LINE } from '../../lib/lineConfig';
import {
  formatStampDate,
  STAMPS,
  stampDataUrl,
  STATION_STAMP_COUNT,
  type StampDef,
  type StampRecord,
} from '../../lib/stampRally';

interface StampBookProps {
  stamps: StampRecord;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** 全線制覇纪念卡：客户端 Canvas 生成 PNG，不经过服务器（#33） */
async function downloadCompletionCard(stamps: StampRecord): Promise<void> {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 白昼点阵底
  ctx.fillStyle = '#F2F5F9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(14,165,233,0.16)';
  for (let y = 18; y < H; y += 24) {
    for (let x = 18; x < W; x += 24) ctx.fillRect(x, y, 2, 2);
  }
  // 白色切角面板
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(40, 40);
  ctx.lineTo(W - 72, 40);
  ctx.lineTo(W - 40, 72);
  ctx.lineTo(W - 40, H - 40);
  ctx.lineTo(72, H - 40);
  ctx.lineTo(40, H - 72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = LINE.color;
  ctx.fillRect(40, 40, W - 112, 8);

  const sans = "'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
  ctx.fillStyle = LINE.colorDeep;
  ctx.font = `700 18px ui-monospace,'JetBrains Mono',monospace`;
  ctx.fillText(`${LINE.code} · ${LINE.en} · STAMP RALLY`, 88, 104);
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 52px ${sans}`;
  ctx.fillText(`${LINE.zh} 全線制覇`, 88, 170);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 20px ${sans}`;
  const finished = Object.values(stamps)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);
  ctx.fillText(`全部 ${STATION_STAMP_COUNT} 站印章集齐 · ${finished ? formatStampDate(finished) : ''}`, 88, 210);

  const regular = STAMPS.filter((s) => !s.hidden);
  const size = 150;
  const gap = (W - 176 - size * regular.length) / Math.max(regular.length - 1, 1);
  const images = await Promise.all(
    STAMPS.filter((s) => stamps[s.id]).map(async (s) => [s, await loadImage(stampDataUrl(s, stamps[s.id]))] as const)
  );
  const byId = new Map(images);
  regular.forEach((s, i) => {
    const img = byId.get(s);
    if (img) ctx.drawImage(img, 88 + i * (size + gap), 250, size, size);
  });
  const hidden = STAMPS.filter((s) => s.hidden && byId.has(s));
  hidden.forEach((s, i) => {
    const img = byId.get(s);
    if (img) ctx.drawImage(img, 88 + i * 96, 440, 84, 84);
  });

  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 18px ui-monospace,'JetBrains Mono',monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('me.viikly.com', W - 88, H - 78);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'seiku-line-stamp-rally.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function StampSlot({ stamp, at }: { stamp: StampDef; at: string | undefined }) {
  if (at) {
    return (
      <li className="flex flex-col items-center text-center">
        <img src={stampDataUrl(stamp, at)} alt={`${stamp.name} 印章，${formatStampDate(at)} 盖`} className="h-20 w-20 sm:h-24 sm:w-24" />
        <span className="mt-1 line-clamp-2 text-[11px] leading-tight text-slate-500">{stamp.caption}</span>
      </li>
    );
  }
  return (
    <li className="flex flex-col items-center text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50/70 sm:h-24 sm:w-24">
        <span className="text-[13px] font-bold text-slate-300">{stamp.hidden ? '？？？' : stamp.name}</span>
      </span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-tight text-slate-400">{stamp.hint}</span>
    </li>
  );
}

/** 路线图里的印章本：站台章一排，隐藏章一排；集齐站台章后可下载纪念卡（#33） */
export function StampBook({ stamps }: StampBookProps) {
  const [busy, setBusy] = useState(false);
  const regular = STAMPS.filter((s) => !s.hidden);
  const hidden = STAMPS.filter((s) => s.hidden);
  const collected = regular.filter((s) => stamps[s.id]).length;
  const hiddenCollected = hidden.filter((s) => stamps[s.id]).length;
  const complete = collected === regular.length;

  return (
    <section aria-label="印章本" className="mt-6 rounded-2xl border border-slate-200 bg-white/80 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <span className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-700">
          <Stamp className="h-3.5 w-3.5" />
          <span>スタンプ帳 · 印章本</span>
        </span>
        <span className="font-mono-tech text-[11px] text-slate-500">
          站台 {collected}/{regular.length} · 隐藏 {hiddenCollected}/{hidden.length}
        </span>
      </div>

      <ol className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6">
        {regular.map((s) => (
          <StampSlot key={s.id} stamp={s} at={stamps[s.id]} />
        ))}
      </ol>
      <ol aria-label="隐藏印章" className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-dashed border-slate-200 pt-4 sm:grid-cols-4">
        {hidden.map((s) => (
          <StampSlot key={s.id} stamp={s} at={stamps[s.id]} />
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-[11px] text-slate-500">
          {complete
            ? '全線制覇！感谢一路乘车。'
            : '在每个站台停留片刻就会盖章。印章只存在这台设备的浏览器里，不会上传。'}
        </p>
        {complete ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void downloadCompletionCard(stamps).finally(() => setBusy(false));
            }}
            className="anime-btn-sweep anime-skew inline-flex items-center rounded-lg border border-sky-400 bg-sky-50/75 px-3.5 py-1.5 text-xs font-semibold text-sky-700 disabled:opacity-60"
          >
            <span className="anime-unskew inline-flex items-center gap-1">
              <Download className="h-3.5 w-3.5" />
              <span>{busy ? '生成中…' : '下载全線制覇纪念卡'}</span>
            </span>
          </button>
        ) : null}
      </div>
    </section>
  );
}
