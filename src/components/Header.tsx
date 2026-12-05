import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { APP_CONFIG } from '../config/domain';
import { COPY } from '../config/i18n';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const lastYRef = useRef(0);
  const t = COPY;

  useEffect(() => {
    let ticking = false;
    lastYRef.current = window.scrollY;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const delta = currentY - lastYRef.current;

        if (currentY < 90) {
          setHiddenOnScroll(false);
        } else if (delta > 6) {
          setHiddenOnScroll(true);
        } else if (delta < -6) {
          setHiddenOnScroll(false);
        }
        lastYRef.current = currentY;
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const shouldHide = hiddenOnScroll && !mobileOpen && !focusInside;

  return (
    <header
      onFocus={() => setFocusInside(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusInside(false);
        }
      }}
      className={`sticky top-4 z-40 mx-auto max-w-2xl px-4 transition-all duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
        shouldHide ? 'pointer-events-none -translate-y-[145%] opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex items-center justify-between gap-2 rounded-[16px] border border-white bg-[#f5f5f5]/75 px-3.5 py-2.5 shadow-[0_8px_28px_-12px_rgba(0,0,0,0.08)] backdrop-blur-md">
        <a
          href="#top"
          data-tick-hover="arcade"
          className="flex shrink-0 items-center gap-2 rounded-md pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#418B5C]"
        >
          {/* Original 4-block Bauhaus geometric brand mark */}
          <svg width="52" height="22" viewBox="0 0 52 22" fill="none" aria-hidden="true">
            <rect x="0" y="2" width="9" height="18" fill="#418B5C" />
            <circle cx="17" cy="11" r="7" fill="#FFC3DF" />
            <path d="M26 2H37V20C30.9 20 26 15.1 26 9V2Z" fill="#9FDBFF" />
            <rect x="39" y="6" width="12" height="14" rx="2" fill="#FE9C1A" />
          </svg>
          <span className="font-serif-editorial whitespace-nowrap text-xl tracking-tight text-[#2A3241]">
            {APP_CONFIG.brandName}
          </span>
        </a>

        <div className="flex items-center gap-2">
          <a
            href="#check"
            data-tick-hover="arcade"
            className="dust-btn dust-btn-primary hidden px-3.5 py-2.5 text-xs sm:inline-flex"
          >
            <span className="dust-btn-track">
              <span className="dust-btn-main">{t.navLiveCheck}</span>
              <span className="dust-btn-alt" aria-hidden="true">
                {t.navLiveCheck}
              </span>
            </span>
          </a>

          <a
            href="#channels"
            data-tick-hover="arcade"
            className="dust-btn dust-btn-secondary hidden px-3.5 py-2.5 text-xs md:inline-flex"
          >
            <span className="dust-btn-track">
              <span className="dust-btn-main">{t.navHowItWorks}</span>
              <span className="dust-btn-alt" aria-hidden="true">
                {t.navHowItWorks}
              </span>
            </span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.menuClose : t.menuOpen}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-black/10 bg-white text-[#2A3241] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* 100% Opaque Mobile Menu */}
      {mobileOpen && (
        <div className="mt-2 rounded-[16px] border border-black/10 bg-white p-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <a
              href="#check"
              onClick={() => setMobileOpen(false)}
              className="touch-target flex items-center rounded-[8px] px-3 text-sm font-medium text-[#2A3241] hover:bg-[#F7F7F7]"
            >
              {t.navLiveCheck}
            </a>
            <a
              href="#channels"
              onClick={() => setMobileOpen(false)}
              className="touch-target flex items-center rounded-[8px] px-3 text-sm font-medium text-[#2A3241] hover:bg-[#F7F7F7]"
            >
              {t.navHowItWorks}
            </a>
            <a
              href="#guidance"
              onClick={() => setMobileOpen(false)}
              className="touch-target flex items-center rounded-[8px] px-3 text-sm font-medium text-[#2A3241] hover:bg-[#F7F7F7]"
            >
              {t.navGuide}
            </a>
            <a
              href="#privacy"
              onClick={() => setMobileOpen(false)}
              className="touch-target flex items-center rounded-[8px] px-3 text-sm font-medium text-[#2A3241] hover:bg-[#F7F7F7]"
            >
              {t.navPrivacy}
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
