import { CloudFog, CloudRain, Snowflake, Sparkles, Sun } from 'lucide-react';
import type { Weather } from '../../lib/skyClock';

/** 天气选择按钮共用的小图标 */
export function WeatherIcon({ weather, className = 'h-3.5 w-3.5' }: { weather: Weather; className?: string }) {
  switch (weather) {
    case 'rain':
      return <CloudRain className={className} />;
    case 'petals':
      return <Sparkles className={className} />;
    case 'snow':
      return <Snowflake className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    default:
      return <Sun className={className} />;
  }
}
