import { useCallback, useEffect, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { Globe, Lock, ShieldCheck } from 'lucide-react';
import { ActionDrawer } from './components/ActionDrawer';
import { ChannelShowcase } from './components/ChannelShowcase';
import { DarkPodChapter } from './components/DarkPodChapter';
import { EditorialHero } from './components/EditorialHero';
import { FooterGeometricStrip } from './components/FooterGeometricStrip';
import { GuidanceAccordion } from './components/GuidanceAccordion';
import { Header } from './components/Header';
import { PatternCylinder, PatternSplit } from './components/InteractivePatterns';
import { RevealLine, ScrollProgressBar } from './components/MotionPrimitives';
import { OrbitalGalaxy } from './components/OrbitalGalaxy';
import { ScopedPrivacyCard } from './components/ScopedPrivacyCard';
import { StickyShowcaseSection } from './components/StickyShowcaseSection';
import { StoryCarousel } from './components/StoryCarousel';
import { PRIVACY_SCOPES, SCENARIO_PRESETS } from './config/domain';
import { COPY } from './config/i18n';
import { runAnalysis } from './lib/apiClient';
import { initHoverTicks } from './lib/hoverTicks';
import type { AnalysisResult, LanguageCode, MediaAttachment } from './types/analysis';

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const [isChecking, setIsChecking] = useState(false);
  const [checkingStep, setCheckingStep] = useState(1);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [cooldownPaused, setCooldownPaused] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [privacyScopes, setPrivacyScopes] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PRIVACY_SCOPES.map((s) => [s.id, s.defaultEnabled])),
  );

  const t = COPY[language];

  useEffect(() => {
    document.documentElement.lang =
      language === 'hi' ? 'hi' : language === 'hinglish' ? 'en-IN' : 'en';
  }, [language]);

  useEffect(() => {
    const cleanup = initHoverTicks();
    return cleanup;
  }, []);

  useEffect(() => {
    if (!result || result.cooldownSeconds <= 0 || cooldownPaused || cooldownLeft <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [result, cooldownPaused, cooldownLeft]);

  const handleRecordingStateChange = useCallback((rec: boolean, secs: number) => {
    setIsRecording(rec);
    setRecordingSec(secs);
  }, []);

  const handleSubmit = async (overrideText?: string) => {
    const activeText = typeof overrideText === 'string' ? overrideText : text;
    setErrorMessage(null);
    setResult(null);
    setIsChecking(true);
    setCheckingStep(1);

    const stepTimer1 = window.setTimeout(() => setCheckingStep(2), 320);
    const stepTimer2 = window.setTimeout(() => setCheckingStep(3), 680);

    try {
      const [analysis] = await Promise.all([
        runAnalysis({
          text: activeText,
          language,
          attachments,
          privacyScopes,
        }),
        new Promise((resolve) => window.setTimeout(resolve, 950)),
      ]);
      setCheckingStep(4);
      setResult(analysis);
      setCooldownLeft(analysis.cooldownSeconds);
      setCooldownPaused(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to complete check');
    } finally {
      window.clearTimeout(stepTimer1);
      window.clearTimeout(stepTimer2);
      setIsChecking(false);
    }
  };

  const handleTriggerHeroSample = () => {
    const sample = SCENARIO_PRESETS[0].text[language];
    setText(sample);
    document.getElementById('check')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    handleSubmit(sample);
  };

  const handleClearAll = () => {
    setText('');
    setAttachments([]);
    setResult(null);
    setErrorMessage(null);
    setCooldownLeft(0);
    setDrawerOpen(false);
    setFocusOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-white text-[#2A3241]">
        <ScrollProgressBar />

        <Header language={language} onLanguageChange={setLanguage} />

        <main>
          <EditorialHero language={language} onTriggerSample={handleTriggerHeroSample} />

          <DarkPodChapter
            language={language}
            text={text}
            onTextChange={setText}
            attachments={attachments}
            onAddAttachment={(att) => setAttachments((prev) => [...prev, att])}
            onRemoveAttachment={(id) =>
              setAttachments((prev) => prev.filter((item) => item.id !== id))
            }
            onClearAll={handleClearAll}
            onSubmit={handleSubmit}
            isChecking={isChecking}
            checkingStep={checkingStep}
            result={result}
            errorMessage={errorMessage}
            isRecording={isRecording}
            recordingSec={recordingSec}
            onRecordingStateChange={handleRecordingStateChange}
            cooldownLeft={cooldownLeft}
            cooldownPaused={cooldownPaused}
            onToggleCooldownPause={() => setCooldownPaused((p) => !p)}
            onResetCooldown={() => {
              if (result) {
                setCooldownLeft(result.cooldownSeconds);
                setCooldownPaused(false);
              }
            }}
            onOpenDrawer={() => setDrawerOpen(true)}
            onOpenFocus={() => setFocusOpen(true)}
            onTriggerSample={handleTriggerHeroSample}
          />

          <StickyShowcaseSection
            language={language}
            onTriggerSample={handleTriggerHeroSample}
          />

          <ChannelShowcase language={language} />

          <GuidanceAccordion language={language} />

          <ScopedPrivacyCard
            language={language}
            scopeStates={privacyScopes}
            onToggleScope={(id, locked) => {
              if (locked) return;
              setPrivacyScopes((prev) => ({ ...prev, [id]: !prev[id] }));
            }}
          />

          <OrbitalGalaxy language={language} />

          <StoryCarousel language={language} />

          {/* Pre-Footer Flanked Interactive Bauhaus Pattern Tiles */}
          <section className="overflow-x-clip border-t border-black/10 bg-white py-16 sm:py-24">
            <div className="mx-auto max-w-6xl px-4 text-center sm:px-8">
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.5 }}
                className="font-serif-editorial text-2xl text-[#2A3241] sm:text-4xl"
              >
                <span>{t.ctaTopA} </span>
                <span className="italic">{t.ctaTopBItalic}</span>
              </motion.p>

              <div className="mt-6 flex flex-col items-center justify-center gap-6 lg:flex-row lg:gap-8">
                {/* Left 2x2 Interactive c-pattern Pair */}
                <motion.div
                  initial={{ opacity: 0, x: -32, rotate: -4 }}
                  whileInView={{ opacity: 1, x: 0, rotate: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                  className="hidden grid-cols-2 gap-3 lg:grid"
                  aria-hidden="true"
                >
                  <PatternSplit variant="blue" size={66} />
                  <PatternCylinder variant="navy" size={66} />
                  <PatternCylinder variant="amber" size={66} />
                  <PatternSplit variant="green" size={66} />
                </motion.div>

                <h2 className="font-serif-editorial text-5xl leading-[1.02] tracking-[-0.02em] text-[#2A3241] sm:text-7xl">
                  <RevealLine delay={0.08}>
                    <span>{t.ctaBigA} </span>
                    <span className="italic">{t.ctaBigBItalic}</span>
                  </RevealLine>
                </h2>

                {/* Right 2x2 Interactive c-pattern Pair */}
                <motion.div
                  initial={{ opacity: 0, x: 32, rotate: 4 }}
                  whileInView={{ opacity: 1, x: 0, rotate: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                  className="hidden grid-cols-2 gap-3 lg:grid"
                  aria-hidden="true"
                >
                  <PatternSplit variant="pink" size={66} />
                  <PatternCylinder variant="vermilion" size={66} />
                  <PatternCylinder variant="navy" size={66} />
                  <PatternSplit variant="blue" size={66} />
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, delay: 0.14 }}
                className="mt-8"
              >
                <a
                  href="#check"
                  data-tick-hover="arcade"
                  className="dust-btn dust-btn-primary touch-target px-7 py-3.5"
                >
                  <span className="dust-btn-track">
                    <span className="dust-btn-main">{t.ctaBtn}</span>
                    <span className="dust-btn-alt" aria-hidden="true">
                      {t.ctaBtn}
                    </span>
                  </span>
                </a>
              </motion.div>
            </div>
          </section>
        </main>

        {/* Minimal Editorial Footer + Pill Nav Links + 3D Scroll-Unfolding Geometric Strip */}
        <footer className="overflow-hidden border-t border-black/10 bg-white pt-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="flex flex-col justify-between gap-6 pb-8 sm:flex-row sm:items-end">
              <div className="space-y-3">
                <p className="font-serif-editorial text-3xl leading-tight text-[#2A3241] sm:text-4xl">
                  <span>{t.footerHeading} </span>
                  <span className="italic text-[#757A85]">{t.footerSub}</span>
                </p>
                <p className="font-mono-meta text-xs uppercase tracking-wider text-[#757A85]">
                  {t.footerNote}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#364153]">
                  <a href="#check" data-tick-hover="arcade" className="dust-footer-pill-link">
                    {t.navLiveCheck}
                  </a>
                  <a href="#channels" data-tick-hover="arcade" className="dust-footer-pill-link">
                    {t.navHowItWorks}
                  </a>
                  <a href="#guidance" data-tick-hover="arcade" className="dust-footer-pill-link">
                    {t.navGuide}
                  </a>
                  <a href="#privacy" data-tick-hover="arcade" className="dust-footer-pill-link">
                    {t.navPrivacy}
                  </a>
                </nav>

                <div className="flex items-center gap-2">
                  <a
                    href="#check"
                    data-tick-hover="arcade"
                    aria-label={t.navLiveCheck}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-black/10 text-[#364153] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] hover:border-transparent hover:bg-[#E2F78C] hover:text-[#418B5C]"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <a
                    href="#privacy"
                    data-tick-hover="arcade"
                    aria-label={t.navPrivacy}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-black/10 text-[#364153] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] hover:border-transparent hover:bg-[#E2F78C] hover:text-[#418B5C]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <a
                    href="#top"
                    data-tick-hover="arcade"
                    aria-label="Top"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-black/10 text-[#364153] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] hover:border-transparent hover:bg-[#E2F78C] hover:text-[#418B5C]"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            <FooterGeometricStrip />
          </div>
        </footer>

        <ActionDrawer
          language={language}
          result={result}
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
          focusOpen={focusOpen}
          onCloseFocus={() => setFocusOpen(false)}
          cooldownLeft={cooldownLeft}
        />
      </div>
    </MotionConfig>
  );
}
