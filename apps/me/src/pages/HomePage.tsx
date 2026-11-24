import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowLeft, Compass } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MePublicPayload } from '@viikly/shared';
import { ChronicleTimeline } from '../components/bento/ChronicleTimeline';
import { CommLinkBar } from '../components/bento/CommLinkBar';
import { ComplianceFooter } from '../components/bento/ComplianceFooter';
import { HeroIdentityCard } from '../components/bento/HeroIdentityCard';
import { ProjectsMatrix } from '../components/bento/ProjectsMatrix';
import { SkillsMatrix } from '../components/bento/SkillsMatrix';
import { StatusTelemetryCard } from '../components/bento/StatusTelemetryCard';
import { InteractiveGridCanvas } from '../components/fui/InteractiveGridCanvas';
import { BENTO_CONTAINER, SPRING_SNAPPY } from '../components/fui/MotionTokens';
import { DEFAULT_ME_PAYLOAD } from '../defaults';

const NAV_SECTIONS = [
  { id: 'identity', label: '档案' },
  { id: 'projects', label: '项目矩阵' },
  { id: 'skills', label: '技能栈' },
  { id: 'chronicle', label: '时间线' },
  { id: 'comm', label: '联系' },
] as const;

export function HomePage() {
  const [data, setData] = useState<MePublicPayload>(DEFAULT_ME_PAYLOAD);
  const [activeSection, setActiveSection] = useState<string>('identity');

  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/public/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: MePublicPayload | null) => {
        if (active && payload) {
          setData(payload);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.title = `${data.profile.name} // ${data.compliance.siteName}`;
  }, [data.profile.name, data.compliance.siteName]);

  useEffect(() => {
    const elements = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.35, 0.65] }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [data]);

  const emailSocial = data.socials.find(
    (s) => s.actionType === 'COPY' && (s.iconKey === 'mail' || s.urlOrValue.includes('@'))
  );

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-clip">
      <InteractiveGridCanvas />

      {/* Top Daylight FUI HUD Navigation Strip (strictly public, zero admin references) */}
      <nav className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="fui-chamfer-sm flex h-7 w-7 items-center justify-center bg-sky-500 text-xs font-bold text-white shadow-xs">
              V
            </span>
            <div className="leading-tight">
              <p className="font-mono-tech text-xs font-bold tracking-wider text-slate-900">
                ME.VIIKLY.COM
              </p>
              <p className="font-mono-tech text-[10px] text-slate-400">
                {data.profile.codeId}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/80 p-1 md:flex">
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveSection(sec.id)}
                  className={`relative rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    isActive ? 'text-sky-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-md bg-white shadow-xs ring-1 ring-slate-200/80"
                    />
                  ) : null}
                  <span className="relative z-10">{sec.label}</span>
                </a>
              );
            })}
          </div>

          <a
            href="https://viikly.com"
            className="fui-btn-sweep fui-chamfer-sm font-mono-tech inline-flex items-center gap-1.5 border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>viikly.com</span>
            <Compass className="h-3 w-3 text-sky-500" />
          </a>
        </div>

        {/* 2px Live Scroll Progress Rail */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollBarScale }}
          className="h-[2px] w-full origin-left bg-gradient-to-r from-sky-400 via-sky-500 to-cyan-400"
        />
      </nav>

      {/* 12-Column Swiss Bento Grid */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <motion.div
          variants={BENTO_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          <HeroIdentityCard
            profile={data.profile}
            emailAddress={emailSocial?.urlOrValue}
          />
          <StatusTelemetryCard
            profile={data.profile}
            compliance={data.compliance}
            projectCount={data.projects.length}
          />
          <ProjectsMatrix projects={data.projects} />
          <SkillsMatrix skills={data.skills} />
          <ChronicleTimeline timeline={data.timeline} />
          <CommLinkBar socials={data.socials} />
        </motion.div>
      </main>

      <ComplianceFooter compliance={data.compliance} />
    </div>
  );
}
