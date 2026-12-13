// CJK web fonts (#57). Each CJK weight adds ~100 unicode-range @font-face rules, which made
// the render-blocking entry CSS ~168 KiB gzip. main.tsx imports this module dynamically so
// Vite emits the rules as a separate stylesheet that loads after first paint; until then
// Chinese text uses the system fallbacks in --font-sans / --font-serif.
// Body CJK stays on three static weights (700 falls back to 600), whose per-weight subsets
// download far fewer bytes than the variable CJK files.
import '@fontsource-variable/noto-serif-sc/wght.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-sc/600.css';
