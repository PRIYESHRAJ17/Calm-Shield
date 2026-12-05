import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock } from 'lucide-react';
import { PRIVACY_SCOPES } from '../config/domain';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { PatternCylinder, PatternSplit } from './InteractivePatterns';
import { PopCard, RevealLine } from './MotionPrimitives';

interface ScopedPrivacyCardProps {
  language: LanguageCode;
  scopeStates?: Record<string, boolean>;
  onToggleScope?: (id: string, locked?: boolean) => void;
}

export function ScopedPrivacyCard({
  language,
  scopeStates,
  onToggleScope,
}: ScopedPrivacyCardProps) {
  const t = COPY[language];
  const [localStates, setLocalStates] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PRIVACY_SCOPES.map((s) => [s.id, s.defaultEnabled])),
  );
  const states = scopeStates ?? localStates;

  const toggleScope = (id: string, locked?: boolean) => {
    if (locked) return;
    if (onToggleScope) {
      onToggleScope(id, locked);
    } else {
      setLocalStates((prev) => ({ ...prev, [id]: !prev[id] }));
    }
  };

  const columns = [
    {
      title: t.trustCol1Title,
      bullets: t.trustCol1Bullets,
      icon: <PatternSplit variant="green" size={48} />,
    },
    {
      title: t.trustCol2Title,
      bullets: t.trustCol2Bullets,
      icon: <PatternCylinder variant="amber" size={48} />,
    },
    {
      title: t.trustCol3Title,
      bullets: t.trustCol3Bullets,
      icon: <PatternSplit variant="blue" size={48} />,
    },
  ];

  return (
    <section id="privacy" aria-labelledby="privacy-heading" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-8">
        {/* Split Header */}
        <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-12">
          <h2
            id="privacy-heading"
            className="font-serif-editorial text-4xl leading-[1.06] tracking-[-0.02em] text-[#2A3241] sm:text-5xl md:col-span-6"
          >
            <RevealLine>
              <span>{t.trustHeadingA} </span>
              <span className="italic text-[#757A85]">{t.trustHeadingBItalic}</span>
            </RevealLine>
          </h2>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="space-y-3 md:col-span-6"
          >
            <p className="text-base leading-relaxed text-[#364153]">{t.trustSub}</p>
            <a
              href="#check"
              data-tick-hover="arcade"
              className="dust-link-underline text-sm font-medium text-[#418B5C] hover:text-[#1D6C3A]"
            >
              <span>{t.trustLink}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </motion.div>
        </div>

        {/* 3 Hairline-Divided Geometric Trust Columns */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-0">
          {columns.map((col, idx) => (
            <PopCard
              key={col.title}
              delay={idx * 0.09}
              className={`space-y-5 ${
                idx > 0 ? 'md:border-l md:border-black/10 md:pl-8' : 'md:pr-8'
              } ${idx === 1 ? 'md:pr-8' : ''}`}
            >
              <div className="inline-block">{col.icon}</div>
              <h3 className="font-serif-editorial text-3xl leading-tight text-[#2A3241]">
                {col.title}
              </h3>
              <ul className="space-y-2.5">
                {col.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-[#364153]">
                    <span className="mt-1.5 h-2 w-2 shrink-0 bg-[#418B5C]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </PopCard>
          ))}
        </div>

        {/* Interactive Scoped Access Switches Strip */}
        <PopCard
          delay={0.12}
          className="rounded-[16px] border border-black/10 bg-[#F7F7F7] p-4 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {PRIVACY_SCOPES.map((item) => {
              const enabled = Boolean(states[item.id]);
              const badge = enabled ? item.badgeActive[language] : item.badgeOff[language];

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-[12px] border border-black/8 bg-white p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#2A3241]">{item.title[language]}</p>
                      <span
                        className={`font-mono-meta rounded-[6px] px-2 py-0.5 text-[10px] uppercase ${
                          enabled
                            ? 'bg-[#EAF6EE] text-[#16522C]'
                            : 'bg-[#EEEEEF] text-[#757A85]'
                        }`}
                      >
                        {badge}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#757A85]">
                      {item.description[language]}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-black/8 pt-3">
                    {item.locked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#757A85]">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.privacyLockedHint}
                      </span>
                    ) : (
                      <span className="font-mono-meta text-[10px] uppercase text-[#418B5C]">
                        {badge}
                      </span>
                    )}

                    <button
                      type="button"
                      role="switch"
                      data-tick-hover="arcade"
                      aria-checked={enabled}
                      aria-label={item.title[language]}
                      disabled={item.locked}
                      onClick={() => toggleScope(item.id, item.locked)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                        item.locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                      } ${
                        enabled
                          ? 'justify-end border-[#418B5C] bg-[#418B5C]'
                          : 'justify-start border-black/15 bg-[#EEEEEF]'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                        className="inline-block h-4 w-4 rounded-full bg-white"
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </PopCard>
      </div>
    </section>
  );
}
