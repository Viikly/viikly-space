import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import type { MePublicPayload, SpotlightPublicPayload } from '@viikly/shared';
import { BackToTopButton } from '../components/anime/BackToTopButton';
import { ObservatorySkyCanvas } from '../components/anime/ObservatorySkyCanvas';
import { SpotlightModal } from '../components/anime/SpotlightModal';
import { ComplianceFooter } from '../components/bento/ComplianceFooter';
import { LobbyDeck } from '../components/decks/LobbyDeck';
import { LogDeck } from '../components/decks/LogDeck';
import { NotesDeck } from '../components/decks/NotesDeck';
import { RadarDeck } from '../components/decks/RadarDeck';
import { WorksDeck } from '../components/decks/WorksDeck';
import { MobileDeckDock } from '../components/shell/MobileDeckDock';
import { ObservatoryMenuOverlay } from '../components/shell/ObservatoryMenuOverlay';
import { ObservatoryNav } from '../components/shell/ObservatoryNav';
import { DEFAULT_ME_PAYLOAD } from '../defaults';
import { apiUrl } from '../lib/api';
import { playDeckSwitch, playMascotChime, playMenuToggle } from '../lib/observatoryAudio';
import { DECK_META, type ObservatoryDeck, useObservatoryRouter } from '../lib/router';
import {
  persistSkyPreference,
  readInitialSkyPreference,
  resolveEffectiveSkyMode,
  SKY_MODES,
  type SkyPreference,
} from '../lib/skyTheme';

const DECK_TRANSITION = {
  duration: 0.22,
  ease: [0.22, 1, 0.36, 1] as const,
};

function readInitialSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem('viikly_me_sound') === '1';
  } catch {
    return false;
  }
}

export function HomePage() {
  const [data, setData] = useState<MePublicPayload>(DEFAULT_ME_PAYLOAD);
  const [spotlightExtraNotes, setSpotlightExtraNotes] = useState<SpotlightPublicPayload['notes']>([]);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [skyPreference, setSkyPreference] = useState<SkyPreference>(readInitialSkyPreference);
  const [autoTick, setAutoTick] = useState<number>(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readInitialSoundEnabled);

  const { route, navigateDeck, navigateNote } = useObservatoryRouter();
  const skyMode = resolveEffectiveSkyMode(skyPreference, new Date(autoTick));

  useEffect(() => {
    if (skyPreference !== 'auto') return;
    const timer = window.setInterval(() => setAutoTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [skyPreference]);

  const handleSelectSkyPreference = useCallback((pref: SkyPreference) => {
    setSkyPreference(pref);
    persistSkyPreference(pref);
  }, []);

  const handleCycleSky = useCallback(() => {
    const idx = SKY_MODES.findIndex((item) => item.id === skyMode);
    const next = SKY_MODES[(idx + 1) % SKY_MODES.length];
    handleSelectSkyPreference(next.id);
    playDeckSwitch(next.id, soundEnabled);
  }, [skyMode, handleSelectSkyPreference, soundEnabled]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('viikly_me_sound', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        playMenuToggle(true);
      }
      return next;
    });
  }, []);

  const handleSelectDeck = useCallback(
    (deck: ObservatoryDeck) => {
      if (deck !== route.deck) {
        playDeckSwitch(skyMode, soundEnabled);
      }
      navigateDeck(deck);
    },
    [route.deck, skyMode, soundEnabled, navigateDeck]
  );

  const handleToggleMenu = useCallback(() => {
    setMenuOpen((prev) => {
      const next = !prev;
      playMenuToggle(soundEnabled);
      return next;
    });
  }, [soundEnabled]);

  const handleOpenNoteFromAnywhere = useCallback(
    (slug: string | null) => {
      if (slug) {
        playDeckSwitch(skyMode, soundEnabled);
      }
      navigateNote(slug);
    },
    [skyMode, soundEnabled, navigateNote]
  );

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
        setMenuOpen(false);
        setSpotlightOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);
      if (isTyping || spotlightOpen || route.noteSlug) return;

      const lower = e.key.toLowerCase();
      if (lower === 'm') {
        e.preventDefault();
        handleToggleMenu();
        return;
      }
      if (lower === 's') {
        e.preventDefault();
        handleCycleSky();
        return;
      }
      if (e.key >= '1' && e.key <= '5') {
        const deckItem = DECK_META[Number(e.key) - 1];
        if (deckItem) {
          e.preventDefault();
          setMenuOpen(false);
          handleSelectDeck(deckItem.deck);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spotlightOpen, route.noteSlug, handleToggleMenu, handleCycleSky, handleSelectDeck]);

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
    const deckLabelMap: Record<ObservatoryDeck, string> = {
      lobby: '',
      works: '造物工坊 · ',
      notes: '观测手记 · ',
      radar: '能力星盘 · ',
      log: '航行日志 · ',
    };
    document.title = `${deckLabelMap[route.deck]}${data.profile.name} // ${data.compliance.siteName}`;
  }, [route.deck, data.profile.name, data.compliance.siteName]);

  const emailSocial = data.socials.find(
    (s) => s.actionType === 'COPY' && (s.iconKey === 'mail' || s.urlOrValue.includes('@'))
  );
  const openSourceUrl = data.compliance.showOpenSourceLinks ? data.compliance.openSourceUrl : '';

  return (
    <div
      data-sky={skyMode}
      className="relative flex min-h-screen flex-col justify-between overflow-x-clip"
    >
      <ObservatorySkyCanvas skyMode={skyMode} soundEnabled={soundEnabled} />

      <ObservatoryNav
        siteName={data.profile.name}
        activeDeck={route.deck}
        onSelectDeck={handleSelectDeck}
        skyMode={skyMode}
        skyPreference={skyPreference}
        onSelectSkyPreference={handleSelectSkyPreference}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenSearch={() => setSpotlightOpen(true)}
        onOpenMenu={handleToggleMenu}
        scrollBarScale={scrollBarScale}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-6 sm:px-6 sm:pt-7 sm:pb-10 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={route.deck}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={DECK_TRANSITION}
          >
            {route.deck === 'lobby' ? (
              <LobbyDeck
                data={data}
                emailAddress={emailSocial?.urlOrValue}
                skyMode={skyMode}
                skyPreference={skyPreference}
                onCycleSky={handleCycleSky}
                onSelectDeck={handleSelectDeck}
                onOpenNote={(slug) => handleOpenNoteFromAnywhere(slug)}
                onMascotReact={() => playMascotChime(skyMode, soundEnabled)}
                onOpenMenu={handleToggleMenu}
              />
            ) : null}

            {route.deck === 'works' ? (
              <WorksDeck
                projects={data.projects}
                onBackToLobby={() => handleSelectDeck('lobby')}
              />
            ) : null}

            {route.deck === 'notes' ? (
              <NotesDeck
                notes={data.notes}
                activeSlug={route.noteSlug}
                onActiveSlugChange={handleOpenNoteFromAnywhere}
                onBackToLobby={() => handleSelectDeck('lobby')}
              />
            ) : null}

            {route.deck === 'radar' ? (
              <RadarDeck
                skills={data.skills}
                onBackToLobby={() => handleSelectDeck('lobby')}
              />
            ) : null}

            {route.deck === 'log' ? (
              <LogDeck
                timeline={data.timeline}
                socials={data.socials}
                openSourceUrl={openSourceUrl}
                onBackToLobby={() => handleSelectDeck('lobby')}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      <ComplianceFooter compliance={data.compliance} skyMode={skyMode} />

      <MobileDeckDock activeDeck={route.deck} onSelectDeck={handleSelectDeck} />

      <BackToTopButton />

      <ObservatoryMenuOverlay
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeDeck={route.deck}
        onSelectDeck={handleSelectDeck}
        skyMode={skyMode}
        skyPreference={skyPreference}
        onSelectSkyPreference={handleSelectSkyPreference}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenSearch={() => setSpotlightOpen(true)}
        counts={{
          projects: data.projects.length,
          notes: data.notes.length,
          skills: data.skills.length,
          timeline: data.timeline.length,
        }}
      />

      <SpotlightModal
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        skyMode={skyMode}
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
        onOpenNote={(slug) => handleOpenNoteFromAnywhere(slug)}
        onSelectDeck={handleSelectDeck}
        onSelectSkyPreference={handleSelectSkyPreference}
      />
    </div>
  );
}
