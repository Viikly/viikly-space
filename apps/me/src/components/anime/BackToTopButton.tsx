import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.85, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 12 }}
          transition={SPRING_SNAPPY}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="回到页面顶部"
          title="回到顶部"
          className="fixed right-4 bottom-24 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-sky-200/90 bg-white/90 text-sky-600 shadow-[0_12px_28px_-10px_rgba(14,165,233,0.4)] backdrop-blur-md transition-colors hover:border-sky-400 hover:bg-sky-50 md:right-5 md:bottom-16"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 44 44"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="22"
              cy="22"
              r="19"
              fill="none"
              stroke="rgba(186,230,253,0.5)"
              strokeWidth="2"
            />
            <motion.circle
              cx="22"
              cy="22"
              r="19"
              fill="none"
              stroke="#0EA5E9"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ pathLength: smoothProgress }}
            />
          </svg>
          <ArrowUp className="relative z-10 h-4 w-4" />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
