import type { MePublicPayload, NowPublicPayload, WeatherNow } from '@viikly/shared';
import type { CompanionLine } from '../../hooks/useCompanionDirector';
import type { ObservatoryDeck } from '../../lib/router';
import type { Weather } from '../../lib/skyClock';
import { DailyTicket } from '../lobby/DailyTicket';
import { LiveDepartures } from '../lobby/LiveDepartures';
import { NowPanel } from '../lobby/NowPanel';
import { PlatformHero } from '../lobby/PlatformHero';
import { StopsGuide } from '../lobby/StopsGuide';
import { TodayOperations } from '../lobby/TodayOperations';

interface LobbyDeckProps {
  data: MePublicPayload;
  emailAddress?: string;
  hour: number;
  isLive: boolean;
  onChangeHour: (hour: number) => void;
  onRestoreLive: () => void;
  weather: Weather;
  onSelectWeather: (weather: Weather) => void;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  onOpenNote: (slug: string) => void;
  onMascotReact?: () => void;
  onPunchTicket: () => void;
  nowPayload: NowPublicPayload | null;
  liveWeather: WeatherNow | null;
  weatherManual: boolean;
  onRestoreLiveWeather: () => void;
  companionLine: CompanionLine | null;
  onDismissCompanion: () => void;
}

export function LobbyDeck({
  data,
  emailAddress,
  hour,
  isLive,
  onChangeHour,
  onRestoreLive,
  weather,
  onSelectWeather,
  onSelectDeck,
  onOpenNote,
  onMascotReact,
  onPunchTicket,
  nowPayload,
  liveWeather,
  weatherManual,
  onRestoreLiveWeather,
  companionLine,
  onDismissCompanion,
}: LobbyDeckProps) {
  return (
    <div className="flex flex-col gap-10 sm:gap-12">
      {/* Screen 1: Platform Hero Direct on Living Sky */}
      <PlatformHero
        profile={data.profile}
        emailAddress={emailAddress}
        onExploreWorks={() => onSelectDeck('works')}
        onMascotReact={onMascotReact}
        hour={hour}
        now={nowPayload?.now}
        companionLine={companionLine}
        onDismissCompanion={onDismissCompanion}
      />

      {/* Row 2: Daily Ticket (7 cols) + Today's Operations (5 cols) */}
      <section data-guide="今日切符" aria-label="今日切符与运行状态" className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="flex items-center lg:col-span-7">
          <div className="w-full">
            <DailyTicket onPunchSound={onPunchTicket} />
          </div>
        </div>

        <div className="lg:col-span-5">
          <TodayOperations
            hour={hour}
            isLive={isLive}
            onChangeHour={onChangeHour}
            onRestoreLive={onRestoreLive}
            weather={weather}
            onSelectWeather={onSelectWeather}
            liveWeather={liveWeather}
            weatherManual={weatherManual}
            onRestoreLiveWeather={onRestoreLiveWeather}
          />
        </div>
      </section>

      {/* Row 3: 発車標 Departures + NOW / GitHub (hidden when backends are off) */}
      <LiveDepartures now={nowPayload?.now} onOpenNote={onOpenNote} />
      <NowPanel payload={nowPayload} />

      {/* Row 4: Stops Guide (VK01 - VK04) */}
      <StopsGuide data={data} onSelectDeck={onSelectDeck} onOpenNote={onOpenNote} />
    </div>
  );
}
