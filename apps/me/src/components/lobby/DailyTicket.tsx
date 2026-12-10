import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Scissors } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LINE, STATIONS, TICKET_MESSAGES } from '../../lib/lineConfig';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface DailyTicketProps {
  onPunchSound: () => void;
}

function hashSeed(input: number): number {
  let x = (input ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function DailyTicket({ onPunchSound }: DailyTicketProps) {
  const [variant, setVariant] = useState(0);
  const [punched, setPunched] = useState(false);

  const today = useMemo(() => new Date(), []);
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const dateCompact = `${yyyy}.${mm}.${dd}`;
  const shortDate = `${mm}.${dd}`;

  const seedNum = Number(`${yyyy}${mm}${dd}`) + variant * 131;
  const h = hashSeed(seedNum);

  const destIndex = 1 + (h % 4);
  const destStation = STATIONS[destIndex] ?? STATIONS[1];
  const message = TICKET_MESSAGES[h % TICKET_MESSAGES.length];
  const serial = String((h % 8999) + 1000);

  const handlePunch = () => {
    if (!punched) {
      setPunched(true);
      onPunchSound();
    }
  };

  const handleNextTicket = () => {
    setVariant((prev) => prev + 1);
    setPunched(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="font-mono-tech text-[11px] font-bold tracking-[0.2em] text-slate-700">
          TODAY'S TICKET // 今日の切符
        </span>
        <button
          type="button"
          onClick={handleNextTicket}
          className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-700"
        >
          <RefreshCw className="h-3 w-3" />
          <span>换一张</span>
        </button>
      </div>

      {/* Horizontal Ticket Face */}
      <div className="ticket-paper relative flex w-full max-w-[600px] overflow-hidden rounded-[10px] border border-[#7DD3FC] shadow-[0_14px_30px_-18px_rgba(14,165,233,0.4)]">
        {/* Main Ticket Section */}
        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[10px] font-bold tracking-[0.18em] text-sky-700">
                {LINE.zh} 乘车券 · SEIKŪ LINE TICKET
              </span>
              <span className="font-mono-tech text-[10px] font-bold text-sky-800/70">
                No.{serial}-A
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
              <span className="font-editorial text-xl font-extrabold text-slate-900 sm:text-2xl">
                VK00 晴空 → {destStation.code} {destStation.zh}
              </span>
              <span className="text-xs font-medium text-sky-800/80">
                （{destStation.romaji}）
              </span>
            </div>

            <div className="font-mono-tech mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
              <span>{dateCompact} 当日限り有効 · 当日有效</span>
              <span>·</span>
              <span>运费 ¥0 · 心情票价</span>
            </div>
          </div>

          {/* Daily Message (Blurred until Punched) */}
          <div className="relative mt-4 rounded-lg border border-sky-200/90 bg-white/75 px-3.5 py-2.5">
            <p
              className={`text-[13.5px] leading-relaxed font-semibold text-slate-800 transition-all duration-500 ${
                punched ? 'blur-0 select-text' : 'blur-[5px] select-none'
              }`}
            >
              {message}
            </p>
            {!punched ? (
              <span className="font-mono-tech pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold text-sky-700">
                点击右侧「剪票」查看今日寄语 ✂
              </span>
            ) : null}
          </div>
        </div>

        {/* Perforation Divider with Top & Bottom Semicircular Notches */}
        <div aria-hidden="true" className="relative flex w-4 shrink-0 justify-center">
          <span
            className="absolute -top-2 h-4 w-4 rounded-full border border-[#7DD3FC]"
            style={{ backgroundColor: '#F2F5F9' }}
          />
          <span className="my-3 block h-[calc(100%-24px)] border-l-2 border-dashed border-sky-300/90" />
          <span
            className="absolute -bottom-2 h-4 w-4 rounded-full border border-[#7DD3FC]"
            style={{ backgroundColor: '#F2F5F9' }}
          />
        </div>

        {/* Right Ticket Stub + Punch Button + Stamp */}
        <div className="relative flex w-28 shrink-0 flex-col items-center justify-between p-3 sm:w-32 sm:p-4">
          <span className="font-mono-tech text-[10px] font-bold tracking-wider text-sky-800">
            副券 STUB
          </span>

          {/* Circular Punch Hole Animation on Right Edge */}
          <AnimatePresence>
            {punched ? (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="absolute top-1/2 -right-2.5 h-5 w-5 -translate-y-1/2 rounded-full border border-[#7DD3FC] bg-[#F2F5F9]"
              />
            ) : null}
          </AnimatePresence>

          {/* Center Punch Action OR Stamped Seal */}
          {!punched ? (
            <button
              type="button"
              onClick={handlePunch}
              className="inline-flex flex-col items-center gap-1 rounded-xl border border-sky-500 bg-sky-500 px-3 py-2 text-xs font-bold text-white shadow-xs transition-transform hover:scale-105 hover:bg-sky-600"
            >
              <Scissors className="h-4 w-4" />
              <span>剪票</span>
            </button>
          ) : (
            <motion.div
              initial={{ scale: 1.5, opacity: 0, rotate: -26 }}
              animate={{ scale: 1, opacity: 1, rotate: -12 }}
              transition={SPRING_SNAPPY}
              className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-red-500/85 bg-red-50/45 text-red-600 select-none"
            >
              <span className="text-[10px] font-extrabold tracking-widest">改札済</span>
              <span className="my-0.5 h-px w-10 bg-red-500/60" />
              <span className="font-mono-tech text-[9px] font-bold">{shortDate}</span>
            </motion.div>
          )}

          <span className="font-mono-tech text-[9px] text-sky-800/70">
            {punched ? 'VERIFIED' : 'WAIT PUNCH'}
          </span>
        </div>
      </div>
    </div>
  );
}
