import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import type { SkillItem } from '@viikly/shared';
import { SectionHeading } from '../anime/SectionHeading';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface SkillsMatrixProps {
  skills: SkillItem[];
}

export function SkillsMatrix({ skills }: SkillsMatrixProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(skills.map((s) => s.category)));
    return ['All', ...unique];
  }, [skills]);

  const [activeCategory, setActiveCategory] = useState('All');

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return skills;
    return skills.filter((s) => s.category === activeCategory);
  }, [skills, activeCategory]);

  return (
    <section id="skills" className="flex scroll-mt-24 flex-col lg:col-span-7">
      <SectionHeading index="03" enTitle="SKILLS" zhTitle="能力图鉴" />

      <div className="flex-1 rounded-3xl border border-sky-100/90 bg-white/95 p-5 shadow-[0_14px_34px_-24px_rgba(14,165,233,0.24)] sm:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-full border border-sky-100 bg-sky-50/55 p-1">
          {categories.map((cat) => {
            const isActive = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`relative rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive ? 'text-white' : 'text-slate-600 hover:text-sky-700'
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="skills-filter-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-sky-500 shadow-xs"
                  />
                ) : null}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((skill) => (
            <motion.div
              key={skill.id}
              layout
              transition={SPRING_SNAPPY}
              whileHover={{ y: -2, transition: SPRING_SNAPPY }}
              className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/65 p-4 transition-colors hover:border-sky-200 hover:bg-white"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono-tech text-[10px] font-medium tracking-wider text-sky-600/80 uppercase">
                    {skill.category}
                  </span>
                  <p className="mt-0.5 text-[13.5px] leading-snug font-semibold text-slate-900">
                    {skill.name}
                  </p>
                </div>
                {skill.badgeText ? (
                  <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                    {skill.badgeText}
                  </span>
                ) : null}
              </div>

              {/* 5 rounded-skewed crystal energy bars */}
              <div className="mt-3.5 flex items-center justify-between gap-3">
                <div className="grid flex-1 grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((segment) => {
                    const active = segment <= skill.level;
                    return (
                      <motion.span
                        key={segment}
                        initial={{ scaleX: 0.3, opacity: 0.35 }}
                        whileInView={{ scaleX: 1, opacity: 1 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ ...SPRING_SNAPPY, delay: segment * 0.04 }}
                        className={`anime-skew h-2 origin-left rounded-xs ${
                          active
                            ? 'bg-gradient-to-r from-sky-400 to-sky-500'
                            : 'bg-slate-200/75'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono-tech text-[11px] font-semibold text-slate-400">
                  {skill.level}/5
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
