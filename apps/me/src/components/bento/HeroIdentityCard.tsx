import { ArrowDown, Check, Copy, Sparkles, Terminal } from 'lucide-react';
import { useState } from 'react';
import type { ProfileConfig } from '@viikly/shared';
import { FuiPanel } from '../fui/FuiPanel';
import { ScrambleText } from '../fui/ScrambleText';

interface HeroIdentityCardProps {
  profile: ProfileConfig;
  emailAddress?: string;
}

export function HeroIdentityCard({ profile, emailAddress }: HeroIdentityCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    if (!emailAddress) return;
    try {
      await navigator.clipboard.writeText(emailAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <FuiPanel
      id="identity"
      code="00 // IDENTITY"
      title="OPERATOR ARCHIVE"
      className="lg:col-span-8"
      rightSlot={
        <span className="font-mono-tech hidden text-[11px] text-slate-400 sm:inline">
          {profile.codeId}
        </span>
      }
    >
      {/* Oversized Low-Opacity Italic Background Watermark */}
      <div
        aria-hidden="true"
        className="font-mono-tech pointer-events-none absolute right-4 bottom-2 select-none text-5xl font-black italic tracking-tighter text-slate-900/[0.035] sm:text-7xl"
      >
        {profile.name.toUpperCase()} // 01
      </div>

      <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-start">
        {/* Dual Counter-Rotating Orbital Reticle + Avatar Viewfinder */}
        <div className="group/avatar relative shrink-0 self-start p-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 140 140"
            className="pointer-events-none absolute inset-0 h-full w-full text-sky-400/65"
            fill="none"
          >
            <g className="origin-center animate-orbit-cw">
              <circle
                cx="70"
                cy="70"
                r="66"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="10 6 2 6"
              />
              <circle cx="70" cy="4" r="2.2" fill="#0EA5E9" />
            </g>
            <g className="origin-center animate-orbit-ccw">
              <circle
                cx="70"
                cy="70"
                r="58"
                stroke="rgba(148, 163, 184, 0.45)"
                strokeWidth="1"
                strokeDasharray="24 12"
              />
            </g>
          </svg>

          {/* Hover corner lock-on brackets */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t-2 border-l-2 border-sky-500 transition-transform duration-300 group-hover/avatar:translate-x-1 group-hover/avatar:translate-y-1"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t-2 border-r-2 border-sky-500 transition-transform duration-300 group-hover/avatar:-translate-x-1 group-hover/avatar:translate-y-1"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-sky-500 transition-transform duration-300 group-hover/avatar:translate-x-1 group-hover/avatar:-translate-y-1"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 h-2.5 w-2.5 border-r-2 border-b-2 border-sky-500 transition-transform duration-300 group-hover/avatar:-translate-x-1 group-hover/avatar:-translate-y-1"
          />

          <div className="relative h-24 w-24 overflow-hidden rounded-lg border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-sky-100 p-1 shadow-xs sm:h-28 sm:w-28">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                className="h-full w-full rounded-md object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center rounded-md bg-gradient-to-br from-sky-500 via-sky-400 to-cyan-400 text-white">
                <span className="text-3xl font-bold tracking-tight">
                  {profile.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="font-mono-tech mt-0.5 text-[9px] tracking-widest opacity-90">
                  SCHALE // ID
                </span>
              </div>
            )}
          </div>

          <span className="font-mono-tech absolute -bottom-1 left-1/2 -translate-x-1/2 border border-sky-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-sky-700 shadow-xs">
            {profile.handle}
          </span>
        </div>

        {/* Identity Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {profile.name}
            </h1>
            <span className="font-mono-tech inline-flex items-center gap-1.5 border border-sky-200 bg-sky-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
              <Terminal className="h-3 w-3 text-sky-500" />
              <ScrambleText
                phrases={
                  profile.roles.length > 0
                    ? profile.roles.map((r) => r.toUpperCase())
                    : ['FULL-STACK BUILDER']
                }
              />
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {profile.roles.map((role) => (
              <span
                key={role}
                className="inline-flex items-center gap-1 border border-slate-200 bg-slate-50/90 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <Sparkles className="h-3 w-3 text-sky-500" />
                {role}
              </span>
            ))}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
            {profile.bio}
          </p>

          {profile.motto ? (
            <div className="mt-4 flex items-center gap-2 border-l-2 border-sky-500 pl-3 text-xs italic text-slate-500">
              <span>“{profile.motto}”</span>
            </div>
          ) : null}

          {/* Endfield-style Diagonal Sweep Action Buttons */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href="#projects"
              className="fui-btn-sweep fui-chamfer-sm font-mono-tech inline-flex items-center gap-2 border border-sky-500 bg-sky-50/60 px-4 py-2 text-xs font-semibold tracking-wider text-sky-700"
            >
              <span>浏览子域名项目</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </a>

            {emailAddress ? (
              <button
                type="button"
                onClick={handleCopyEmail}
                className="fui-btn-sweep fui-btn-sweep-dark fui-chamfer-sm font-mono-tech inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-semibold tracking-wider text-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>已复制 {emailAddress}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>复制联系邮箱</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </FuiPanel>
  );
}
