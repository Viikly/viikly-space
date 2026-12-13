// CJK web fonts (#57). Each CJK weight adds ~100 unicode-range @font-face rules; seven
// weights made the render-blocking entry CSS ~367 KiB gzip. main.tsx imports this module
// dynamically so Vite emits the rules as a separate stylesheet that loads after first
// paint; until then Chinese text uses the system fallbacks in --font-sans / --font-serif.
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-sc/600.css';
import '@fontsource/noto-sans-sc/700.css';
import '@fontsource/noto-serif-sc/500.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/700.css';
