import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CompanionScript,
  MePublicPayload,
  NowPublicPayload,
  SpotlightPublicPayload,
  WeatherPublicPayload,
} from '@viikly/shared';
import { BackToTopButton } from '../components/anime/BackToTopButton';
import { SpotlightModal } from '../components/anime/SpotlightModal';
import { LobbyDeck } from '../components/decks/LobbyDeck';
import { GuestbookDeck } from '../components/decks/GuestbookDeck';
import { LogDeck } from '../components/decks/LogDeck';
import { NotesDeck } from '../components/decks/NotesDeck';
import { RadarDeck } from '../components/decks/RadarDeck';
import { WorksDeck } from '../components/decks/WorksDeck';
import { BroadcastToast } from '../components/line/BroadcastToast';
import { MobileRouteBar } from '../components/line/MobileRouteBar';
import { RouteBar } from '../components/line/RouteBar';
import { RouteMapOverlay } from '../components/line/RouteMapOverlay';
import { StampToast } from '../components/line/StampToast';
import { StationGuide } from '../components/line/StationGuide';
import { StationSignFooter } from '../components/line/StationSignFooter';
import { STATION_TRANSITION_TIMING, StationTransition } from '../components/line/StationTransition';
import { SkyStage } from '../components/sky/SkyStage';
import { DEFAULT_ME_PAYLOAD } from '../defaults';
import { useCompanionDirector } from '../hooks/useCompanionDirector';
import { usePublicJson } from '../hooks/usePublicJson';
import { useStampRally } from '../hooks/useStampRally';
import { useSoundscape } from '../hooks/useSoundscape';
import { apiUrl } from '../lib/api';
import {
  playArrivalChime,
  playDepartureMelody,
  playTicketPunch,
} from '../lib/lineAudio';
import { STATIONS } from '../lib/lineConfig';
import { emitSound, persistSoundMix, readSoundMix, type SoundMix } from '../lib/soundBus';
import { getAdjacentStations, type ObservatoryDeck, useObservatoryRouter } from '../lib/router';
import {
  getLocalHour,
  isWeatherManual,
  mapLiveCondition,
  persistWeather,
  readInitialWeather,
  readSkyOverrideFromUrl,
  setWeatherManual,
  type Weather,
} from '../lib/skyClock';

const STATION_CONTENT_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
};

/**
 * #119：声音默认开启，只有访客自己关过（存了 '0'）才保持静音。
 * 浏览器拦截自动播放时，useSoundscape 会在访客第一次点击 / 按键 / 触摸时立刻开始播放。
 */
function readInitialSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem('viikly_me_sound') !== '0';
  } catch {
    return true;
  }
}

export function HomePage() {
  const [data, setData] = useState<MePublicPayload>(DEFAULT_ME_PAYLOAD);
  const [spotlightExtraNotes, setSpotlightExtraNotes] = useState<SpotlightPublicPayload['notes']>(
    []
  );

  const [overrideHour, setOverrideHour] = useState<number | null>(readSkyOverrideFromUrl);
  const [liveHour, setLiveHour] = useState<number>(() => getLocalHour());
  const [weather, setWeather] = useState<Weather>(readInitialWeather);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readInitialSoundEnabled);
  const [soundMix, setSoundMix] = useState<SoundMix>(readSoundMix);

  const [routeMapOpen, setRouteMapOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [transition, setTransition] = useState<{
    key: number;
    to: ObservatoryDeck;
  } | null>(null);

  const nowPayload = usePublicJson<NowPublicPayload>('/api/public/now');
  const weatherPayload = usePublicJson<WeatherPublicPayload>('/api/public/weather');
  const companionScript = usePublicJson<CompanionScript>('/api/public/companion-script');
  const liveWeather = weatherPayload?.enabled ? weatherPayload.weather : null;
  const [weatherManual, setWeatherManualState] = useState<boolean>(isWeatherManual);

  const timersRef = useRef<number[]>([]);
  const { route, navigateDeck, navigateNote, navigateNotesView } = useObservatoryRouter();
  const hour = overrideHour ?? liveHour;

  const activeStation = STATIONS.find((s) => s.deck === route.deck);
  const readingNote = route.noteSlug ? data.notes.find((n) => n.slug === route.noteSlug) : undefined;
  const companion = useCompanionDirector({
    script: companionScript,
    enabled: data.profile.mascotEnabled !== false,
    ownerName: data.profile.name,
    sectionName: activeStation && activeStation.deck !== 'lobby' ? activeStation.zh : null,
    readingNoteTitle: readingNote?.title ?? null,
    weatherCondition: liveWeather?.condition,
  });
  const isLive = overrideHour === null;

  // 駅スタンプラリー（#33）：站台停留盖章 + 隐藏章，只存本机
  const stampRally = useStampRally({ deck: route.deck, hour, weather, paused: transition !== null });

  // 音景（#91）：背景音乐跟天空时段，雨声跟天气，开启后才懒加载
  const { nowPlaying } = useSoundscape({
    enabled: soundEnabled,
    hour,
    weather,
    heavyRain: !weatherManual && liveWeather?.condition === 'heavy-rain',
    mix: soundMix,
  });

  const handleChangeSoundMix = useCallback((mix: SoundMix) => {
    setSoundMix(mix);
    persistSoundMix(mix);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveHour(getLocalHour());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  // 实况天气：没有手动选过时跟随真实天气（雨 → 太阳雨场景）
  useEffect(() => {
    if (liveWeather && !weatherManual) setWeather(mapLiveCondition(liveWeather.condition));
  }, [liveWeather, weatherManual]);

  const handleSelectWeather = useCallback((nextWeather: Weather) => {
    setWeather(nextWeather);
    persistWeather(nextWeather);
    setWeatherManual(true);
    setWeatherManualState(true);
  }, []);

  const handleRestoreLiveWeather = useCallback(() => {
    setWeatherManual(false);
    setWeatherManualState(false);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('viikly_me_sound', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        playArrivalChime(true);
      }
      return next;
    });
  }, []);

  const handleSelectDeck = useCallback(
    (targetDeck: ObservatoryDeck) => {
      if (targetDeck === route.deck || transition !== null) return;

      const key = Date.now();
      setTransition({ key, to: targetDeck });
      playDepartureMelody(soundEnabled);

      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const timing = reduced ? STATION_TRANSITION_TIMING.reduced : STATION_TRANSITION_TIMING.full;

      if (soundEnabled) emitSound({ type: 'train-transit', duration: timing.doneMs / 1000 });

      const navTimer = window.setTimeout(() => {
        navigateDeck(targetDeck);
        window.scrollTo({ top: 0 });
      }, timing.navigateMs);

      const clearTimer = window.setTimeout(() => {
        setTransition(null);
        playArrivalChime(soundEnabled);
      }, timing.doneMs);

      timersRef.current.push(navTimer, clearTimer);
    },
    [route.deck, transition, soundEnabled, navigateDeck]
  );

  const handleOpenRouteMap = useCallback(() => {
    setRouteMapOpen((prev) => {
      const next = !prev;
      if (next) playArrivalChime(soundEnabled);
      return next;
    });
  }, [soundEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setRouteMapOpen(false);
        setSpotlightOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      // Ignore single-key shortcuts while typing, searching, or reading a note drawer
      if (isTyping || spotlightOpen || route.noteSlug) return;

      const lower = e.key.toLowerCase();
      if (lower === 'm') {
        e.preventDefault();
        handleOpenRouteMap();
        return;
      }

      if (e.key.length === 1 && e.key >= '1' && e.key <= String(STATIONS.length)) {
        const station = STATIONS[Number(e.key) - 1];
        if (station) {
          e.preventDefault();
          setRouteMapOpen(false);
          handleSelectDeck(station.deck);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const { prev, next } = getAdjacentStations(route.deck);
        const dest = e.key === 'ArrowLeft' ? prev : next;
        if (dest) {
          e.preventDefault();
          setRouteMapOpen(false);
          handleSelectDeck(dest.deck);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spotlightOpen, route.noteSlug, route.deck, handleOpenRouteMap, handleSelectDeck]);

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
    const station = STATIONS.find((s) => s.deck === route.deck);
    const prefix = station && station.deck !== 'lobby' ? `${station.code} ${station.zh} · ` : '';
    // 与边缘 SEO（#3，apps/server/src/services/noteSeo.ts）注入的文章标题保持同一格式
    const notesLabel = `${station?.code ?? 'VK02'} ${station?.zh ?? '手记'}`;
    document.title = readingNote
      ? `${readingNote.title} · ${notesLabel} // ${data.compliance.siteName}`
      : route.notesView === 'map'
        ? `手记线网图 · ${notesLabel} // ${data.compliance.siteName}`
        : `${prefix}${data.profile.name} // ${data.compliance.siteName}`;
  }, [route.deck, route.notesView, readingNote, data.profile.name, data.compliance.siteName]);

  const emailSocial = data.socials.find(
    (s) => s.actionType === 'COPY' && (s.iconKey === 'mail' || s.urlOrValue.includes('@'))
  );
  const openSourceUrl = data.compliance.showOpenSourceLinks ? data.compliance.openSourceUrl : '';

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-clip">
      <SkyStage hour={hour} weather={weather} soundEnabled={soundEnabled} />

      <RouteBar
        activeDeck={route.deck}
        onSelectDeck={handleSelectDeck}
        hour={hour}
        weather={weather}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        soundMix={soundMix}
        onChangeSoundMix={handleChangeSoundMix}
        nowPlaying={nowPlaying}
        onOpenSearch={() => setSpotlightOpen(true)}
        onOpenRouteMap={handleOpenRouteMap}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-6 sm:px-6 sm:pt-7 sm:pb-10 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={route.deck}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={STATION_CONTENT_TRANSITION}
          >
            {route.deck === 'lobby' ? (
              <LobbyDeck
                data={data}
                emailAddress={emailSocial?.urlOrValue}
                hour={hour}
                isLive={isLive}
                onChangeHour={(h) => setOverrideHour(h)}
                onRestoreLive={() => setOverrideHour(null)}
                weather={weather}
                onSelectWeather={handleSelectWeather}
                onSelectDeck={handleSelectDeck}
                onOpenNote={(slug) => navigateNote(slug)}
                onPunchTicket={() => playTicketPunch(soundEnabled)}
                nowPayload={nowPayload}
                liveWeather={liveWeather}
                weatherManual={weatherManual}
                onRestoreLiveWeather={handleRestoreLiveWeather}
                companionLine={companion.line}
                onDismissCompanion={companion.dismiss}
              />
            ) : null}

            {route.deck === 'works' ? (
              <WorksDeck projects={data.projects} onSelectDeck={handleSelectDeck} />
            ) : null}

            {route.deck === 'notes' ? (
              <NotesDeck
                notes={data.notes}
                activeSlug={route.noteSlug}
                view={route.noteSlug ? null : route.notesView === 'map' ? 'map' : 'board'}
                onActiveSlugChange={(slug) => navigateNote(slug)}
                onViewChange={navigateNotesView}
                onSelectDeck={handleSelectDeck}
              />
            ) : null}

            {route.deck === 'radar' ? (
              <RadarDeck skills={data.skills} onSelectDeck={handleSelectDeck} />
            ) : null}

            {route.deck === 'guestbook' ? (
              <GuestbookDeck onSelectDeck={handleSelectDeck} />
            ) : null}

            {route.deck === 'log' ? (
              <LogDeck
                timeline={data.timeline}
                socials={data.socials}
                openSourceUrl={openSourceUrl}
                hour={hour}
                onSelectDeck={handleSelectDeck}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      <StationSignFooter profileName={data.profile.name} compliance={data.compliance} hour={hour} />

      <StationGuide deck={route.deck} hidden={Boolean(route.noteSlug) || transition !== null} />

      <MobileRouteBar activeDeck={route.deck} onSelectDeck={handleSelectDeck} />

      <StationTransition transition={transition} />

      {route.deck !== 'lobby' ? (
        <BroadcastToast
          line={companion.line}
          speaker={(data.profile.mascotName || '').trim() || 'Observatory Guide'}
          onDismiss={companion.dismiss}
        />
      ) : null}

      <RouteMapOverlay
        open={routeMapOpen}
        onClose={() => setRouteMapOpen(false)}
        activeDeck={route.deck}
        onSelectDeck={handleSelectDeck}
        hour={hour}
        isLive={isLive}
        onChangeHour={(h) => setOverrideHour(h)}
        onRestoreLive={() => setOverrideHour(null)}
        weather={weather}
        onSelectWeather={handleSelectWeather}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        showOpenSourceLinks={Boolean(data.compliance.showOpenSourceLinks)}
        openSourceUrl={data.compliance.openSourceUrl}
        stamps={stampRally.stamps}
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
        hour={hour}
        onOpenNote={(slug) => navigateNote(slug)}
        onSelectDeck={handleSelectDeck}
        onSelectWeather={handleSelectWeather}
        onSelectHour={(h) => setOverrideHour(h)}
      />

      <StampToast
        latest={routeMapOpen ? null : stampRally.latest}
        stamps={stampRally.stamps}
        onDismiss={stampRally.dismissLatest}
        onOpenBook={() => setRouteMapOpen(true)}
      />

      <BackToTopButton />
    </div>
  );
}
