import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowLeft, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MePublicPayload, SpotlightPublicPayload } from '@viikly/shared';
import { AmbientSkyBackdrop } from '../components/anime/AmbientSkyBackdrop';
import { BackToTopButton } from '../components/anime/BackToTopButton';
import { SpotlightModal } from '../components/anime/SpotlightModal';
import { ChronicleTimeline } from '../components/bento/ChronicleTimeline';
import { CommLinkBar } from '../components/bento/CommLinkBar';
import { ComplianceFooter } from '../components/bento/ComplianceFooter';
import { HeroIdentityCard } from '../components/bento/HeroIdentityCard';
import { ProjectsMatrix } from '../components/bento/ProjectsMatrix';
import { SkillsMatrix } from '../components/bento/SkillsMatrix';
import { StudyNotesSection } from '../components/bento/StudyNotesSection';
import { SPRING_SNAPPY } from '../components/fui/MotionTokens';
import { DEFAULT_ME_PAYLOAD } from '../defaults';
import { apiUrl } from '../lib/api';

const NAV_SECTIONS = [
  { id: 'identity', label: '档案' },
  { id: 'works', label: '作品' },
  { id: 'notes', label: '手记' },
  { id: 'skills', label: '技能' },
  { id: 'chronicle', label: '物语' },
  { id: 'comm', label: '联系' },
] as const;

function parseHashNoteSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (hash.startsWith('#note-')) {
    return decodeURIComponent(hash.slice('#note-'.length)) || null;
  }
  return null;
}

export function HomePage() {
  const [data, setData] = useState<MePublicPayload>(DEFAULT_ME_PAYLOAD);
  const [activeSection, setActiveSection] = useState<string>('identity');
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightExtraNotes, setSpotlightExtraNotes] = useState<SpotlightPublicPayload['notes']>([]);
  const [activeNoteSlug, setActiveNoteSlug] = useState<string | null>(parseHashNoteSlug);

  useEffect(() => {
    const syncHash = () => {
      const slug = parseHashNoteSlug();
      if (slug) setActiveNoteSlug(slug);
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const handleActiveNoteChange = (slug: string | null) => {
    setActiveNoteSlug(slug);
    if (slug) {
      window.history.replaceState(null, '', `#note-${encodeURIComponent(slug)}`);
    } else if (window.location.hash.startsWith('#note-')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/public/me'))
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: MePublicPayload | null) => {
        if (active && payload) {
          setData(payload);
        }
      })
      .catch(() => undefined);

    fetch(apiUrl('/api/public/spotlight'))
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: SpotlightPublicPayload | null) => {
        if (active && payload?.notes) {
          setSpotlightExtraNotes(payload.notes);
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

    const onScrollEdge = () => {
      if (window.scrollY < 90) {
        setActiveSection('identity');
      } else if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40
      ) {
        setActiveSection('comm');
      }
    };

    for (const el of elements) observer.observe(el);
    window.addEventListener('scroll', onScrollEdge, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScrollEdge);
    };
  }, [data]);

  const emailSocial = data.socials.find(
    (s) => s.actionType === 'COPY' && (s.iconKey === 'mail' || s.urlOrValue.includes('@'))
  );

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-clip">
      <AmbientSkyBackdrop />

      {/* Top Luminous Daylight Navigation Bar (z-40 so scrolling cleanly glides above pop-out character) */}
      <nav className="sticky top-0 z-40 border-b border-sky-100/90 bg-white/88 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#identity" className="flex items-center gap-2.5">
            <span className="anime-skew flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-sky-500 to-cyan-400 text-xs font-bold text-white shadow-xs">
              <span className="anime-unskew">{data.profile.name.slice(0, 1).toUpperCase()}</span>
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-slate-900">
                {data.profile.name}
              </p>
              <p className="font-mono-tech text-[10px] text-sky-600/80">ME.VIIKLY.COM</p>
            </div>
          </a>

          <div className="hidden items-center gap-1 rounded-full border border-sky-100 bg-sky-50/70 p-1 md:flex">
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveSection(sec.id)}
                  className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                    isActive ? 'text-sky-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full bg-white shadow-xs ring-1 ring-sky-100"
                    />
                  ) : null}
                  <span className="relative z-10">{sec.label}</span>
                </a>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSpotlightOpen(true)}
              aria-label="打开快捷指令搜索"
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-white/90 px-3 py-1.5 text-[11px] font-medium text-sky-800 shadow-2xs transition-colors hover:border-sky-400 hover:bg-sky-50"
            >
              <Search className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">搜索</span>
              <kbd className="hidden rounded border border-sky-200 bg-sky-50 px-1.5 text-[9px] text-sky-700 sm:inline-block">
                ⌘K
              </kbd>
            </button>

            <a
              href="https://viikly.com"
              className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-200 bg-sky-50/75 px-3.5 py-1.5 text-xs font-semibold text-sky-700"
            >
              <span className="anime-unskew inline-flex items-center gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>viikly.com</span>
              </span>
            </a>
          </div>
        </div>

        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollBarScale }}
          className="h-0.5 w-full origin-left bg-gradient-to-r from-sky-400 via-sky-500 to-cyan-400"
        />
      </nav>

      {/* Clean Japanese Anime Official-Site Vertical Rhythm across all viewports */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-9 px-4 pt-6 pb-8 sm:gap-11 sm:px-6 sm:pt-8 sm:pb-12 lg:gap-12 lg:px-8">
        <HeroIdentityCard profile={data.profile} emailAddress={emailSocial?.urlOrValue} />

        <ProjectsMatrix projects={data.projects} />

        <StudyNotesSection
          notes={data.notes}
          activeSlug={activeNoteSlug}
          onActiveSlugChange={handleActiveNoteChange}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <SkillsMatrix skills={data.skills} />
          <ChronicleTimeline timeline={data.timeline} />
        </div>

        <CommLinkBar
          socials={data.socials}
          openSourceUrl={data.compliance.showOpenSourceLinks ? data.compliance.openSourceUrl : ''}
        />
      </main>

      <ComplianceFooter compliance={data.compliance} />

      <BackToTopButton />

      <SpotlightModal
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        spotlightData={{
          projects: data.projects,
          notes:
            spotlightExtraNotes.length > 0
              ? spotlightExtraNotes
              : data.notes.map((n) => ({
                  id: n.id,
                  slug: n.slug,
                  title: n.title,
                  category: n.category,
                  tags: n.tags,
                  excerpt: n.summary,
                  readingMinutes: n.readingMinutes,
                  publishedAt: n.updatedAt || n.createdAt,
                })),
          socials: data.socials,
        }}
        onOpenNote={(slug) => handleActiveNoteChange(slug)}
      />
    </div>
  );
}
