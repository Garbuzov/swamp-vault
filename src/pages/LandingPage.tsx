import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LanguageToggle, LockMark } from '@/components/ui';
import { DepthGauge } from '@/components/DepthGauge';
import type { GaugeZone } from '@/components/DepthGauge';
import { PeatScene, SiltScene, SurfaceScene, WaterScene } from '@/components/LandingScene';
import { SoundWidget } from '@/components/SoundWidget';
import { useTranslation } from '@/lib/i18n/provider';
import { APP_NAME } from '@/lib/i18n/strings';
import { reportDepth } from '@/lib/landing/depth';
import '@/styles/landing.css';

const LANDING_ZONES: readonly GaugeZone[] = [
  { href: '#surface', label: 'landing.gaugeSurface' },
  { href: '#water', label: 'landing.gaugeWater' },
  { href: '#silt', label: 'landing.gaugeSilt' },
  { href: '#floor', label: 'landing.gaugeBottom' },
];

const FACTS = ['landing.cantSee1', 'landing.cantSee2', 'landing.cantSee3'] as const;

const STEPS = [
  { title: 'landing.step1Title', body: 'landing.step1Body' },
  { title: 'landing.step2Title', body: 'landing.step2Body' },
  { title: 'landing.step3Title', body: 'landing.step3Body' },
  { title: 'landing.step4Title', body: 'landing.step4Body' },
] as const;

export default function LandingPage() {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);

  // Scroll-in appearance: elements start hidden only because the root carries
  // `js`, and the class is added here (not from CSS animation) so a missing
  // observer can fall back to visible content instead of a blank page.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const items = [...root.querySelectorAll<HTMLElement>('.reveal, .gfx-reveal')];
    if (
      !('IntersectionObserver' in globalThis) ||
      globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      for (const item of items) item.classList.add('in');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.18, rootMargin: '0px 0px -8% 0px' },
    );
    for (const item of items) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="landing js" ref={rootRef}>
      <a className="skip" href="#content">
        {t('landing.skip')}
      </a>

      <header className="topnav">
        <div className="container topnav-inner">
          <Link className="brand" to="/" aria-label={APP_NAME}>
            <LockMark className="mark" />
            <span className="brand-name">
              Swamp<b>Vault</b>
            </span>
          </Link>
          <nav aria-label={APP_NAME}>
            <a href="#silt">{t('landing.cantSeeOverline')}</a>
            <a href="#water">{t('landing.navHow')}</a>
            <a href="#peat">{t('landing.navPeat')}</a>
          </nav>
          <div className="row" style={{ gap: 10 }}>
            <LanguageToggle />
            <Link className="btn btn-secondary" to="/login">
              {t('landing.signIn')}
            </Link>
          </div>
        </div>
      </header>

      <DepthGauge
        zones={LANDING_ZONES}
        ariaLabel={t('landing.gaugeAria')}
        readout
        onProgress={reportDepth}
      />

      <main id="content">
        <section className="zone z-surface" id="surface">
          <SurfaceScene />
          <div className="hero-inner">
            <p className="overline overline-accent reveal">{t('landing.overline')}</p>
            <h1 className="hero-title reveal">
              {t('landing.heroLine1')}
              <br />
              {t('landing.heroLine2')}
            </h1>
            <p className="lead reveal">{t('landing.heroLead')}</p>
            <div className="hero-cta reveal">
              <Link className="btn btn-primary" to="/login">
                {t('landing.open')}
              </Link>
              <a className="btn btn-ghost" href="#water">
                {t('landing.seeHow')}
              </a>
            </div>
            <div className="trust reveal">
              <span className="pill pill-subtle">{t('landing.pillE2E')}</span>
              <span className="pill pill-subtle">{t('landing.pillZero')}</span>
              <span className="pill pill-subtle">{t('landing.pillClient')}</span>
            </div>
          </div>

          <div className="waterline" aria-hidden="true">
            <span className="wl-line"></span>
            <span className="wl-label mono">{t('landing.waterline')}</span>
            <span className="wl-line"></span>
          </div>
          <p className="wl-note mono">{t('landing.waterlineNote')}</p>
        </section>

        <section className="zone z-water" id="water">
          <WaterScene />
          <div className="container">
            <div className="zone-head reveal">
              <p className="overline">{t('landing.howOverline')}</p>
              <h2 className="h2">
                {t('landing.howTitle')}
                <br />
                {t('landing.howTitle2')}
              </h2>
            </div>
            <div className="steps2">
              {STEPS.map((step, index) => (
                <div className="step2 reveal" key={step.title}>
                  <span className="n">0{index + 1}</span>
                  <h3>{t(step.title)}</h3>
                  <p>{t(step.body)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="zone z-silt" id="silt">
          <SiltScene />
          <div className="container grid-2">
            <div className="stack zone-copy reveal">
              <p className="overline">{t('landing.cantSeeOverline')}</p>
              <h2 className="h2">{t('landing.cantSeeTitle')}</h2>
              <p className="lead">{t('landing.cantSeeLead')}</p>
              <ul className="facts">
                {FACTS.map((fact, index) => (
                  <li key={fact}>
                    <span className="mono">0{index + 1}</span>
                    <span>{t(fact)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="fog-box reveal" role="img" aria-label={t('landing.fogAria')}>
              <div className="fog-head">
                <span>GET /api/vault · 200</span>
                <span>{t('landing.fogCount', { n: 5 })}</span>
              </div>
              <div className="fog-body">
                <div className="blob">
                  <span className="id">7c1a…e9f2</span>
                  <span className="blurline"></span>
                  <span className="sz">1.2 KB</span>
                </div>
                <div className="blob">
                  <span className="id">4f2a…c81e</span>
                  <span className="blurline"></span>
                  <span className="sz">0.8 KB</span>
                </div>
                <div className="blob">
                  <span className="id">b93d…07a4</span>
                  <span className="blurline"></span>
                  <span className="sz">2.1 KB</span>
                </div>
                <div className="fog-empty">
                  <span className="muted-2">{t('landing.fogEmpty')}</span>
                </div>
              </div>
              <div className="fog-foot">
                <span className="pill pill-lime">
                  <span className="pill-dot" />
                  {t('landing.fogKeys')}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="zone z-peat" id="peat">
          <PeatScene />
          <div className="container finale">
            <div className="finale-art reveal">
              <img className="chest-img" src="/gfx/chest.webp" alt="" aria-hidden="true" />
            </div>
            <div className="stack finale-copy reveal">
              <p className="overline">{t('landing.peatOverline')}</p>
              <h2 className="h2">
                {t('landing.readyTitle')}
                <br />
                {t('landing.readyTitle2')}
              </h2>
              <p className="lead">{t('landing.readyLead')}</p>
              <div className="hero-cta">
                <Link className="btn btn-primary" to="/login">
                  {t('landing.open')}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="z-floor" id="floor">
        <div className="container floor-copy">
          <p className="pagefoot-line mono">
            {t('landing.copyright', { year: new Date().getFullYear() })}
          </p>
          <a className="foot-link mono" href="/recover.html">
            {t('landing.recoverOpen')}
          </a>
        </div>
      </footer>

      <SoundWidget />

      <div className="grain" aria-hidden="true" />
    </div>
  );
}
