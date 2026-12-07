import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { LanguageToggle, LockMark } from '@/components/ui';
import { DepthGauge } from '@/components/DepthGauge';
import { useTranslation } from '@/lib/i18n/provider';
import { APP_NAME } from '@/lib/i18n/strings';
import '@/styles/landing.css';

const TECH_ZONES = [
  { href: '#fog', label: 'tech.zoneServer' },
  { href: '#stack', label: 'tech.zoneStack' },
  { href: '#diagrams', label: 'tech.zoneDiagrams' },
  { href: '#verify', label: 'tech.zoneVerifier' },
] as const;

const DIAGRAMS = [
  {
    src: '/diagrams/01-data-flow.svg',
    tab: 'landing.diagramTab1',
    title: 'landing.diagram1Title',
    body: 'landing.diagram1Body',
  },
  {
    src: '/diagrams/02-key-hierarchy.svg',
    tab: 'landing.diagramTab2',
    title: 'landing.diagram2Title',
    body: 'landing.diagram2Body',
  },
  {
    src: '/diagrams/03-csrf.svg',
    tab: 'landing.diagramTab3',
    title: 'landing.diagram3Title',
    body: 'landing.diagram3Body',
  },
  {
    src: '/diagrams/04-cors.svg',
    tab: 'landing.diagramTab4',
    title: 'landing.diagram4Title',
    body: 'landing.diagram4Body',
  },
] as const;

export default function TechPage() {
  const { t } = useTranslation();
  const [activeDiagram, setActiveDiagram] = useState(0);

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    setActiveDiagram((current) => (current + delta + DIAGRAMS.length) % DIAGRAMS.length);
  };

  return (
    <div className="landing">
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
            <Link to="/">{t('tech.back')}</Link>
          </nav>
          <div className="row" style={{ gap: 10 }}>
            <LanguageToggle />
            <Link className="btn btn-secondary" to="/login">
              {t('landing.signIn')}
            </Link>
          </div>
        </div>
      </header>

      <DepthGauge zones={TECH_ZONES} ariaLabel={t('landing.gaugeAria')} />

      <main id="content">
        <section className="zone tech-intro">
          <div className="container tech-intro-inner">
            <p className="overline overline-accent">{t('tech.overline')}</p>
            <h1 className="hero-title tech-title">{t('tech.title')}</h1>
            <p className="lead">{t('tech.lead')}</p>
          </div>
        </section>

        <section className="zone" id="fog">
          <div className="container grid-2">
            <div className="stack zone-copy">
              <p className="overline">{t('landing.cantSeeOverline')}</p>
              <h2 className="h2">{t('landing.cantSeeTitle')}</h2>
              <p className="lead">{t('landing.cantSeeLead')}</p>
              <ul className="facts">
                <li>
                  <span className="mono">01</span>
                  <span>{t('landing.cantSee1')}</span>
                </li>
                <li>
                  <span className="mono">02</span>
                  <span>{t('landing.cantSee2')}</span>
                </li>
                <li>
                  <span className="mono">03</span>
                  <span>{t('landing.cantSee3')}</span>
                </li>
              </ul>
            </div>

            <div className="fog-box" role="img" aria-label={t('landing.fogAria')}>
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

        <section className="zone" id="stack">
          <div className="container grid-2">
            <div className="stack zone-copy">
              <p className="overline">{t('landing.cryptoOverline')}</p>
              <h2 className="h2">{t('landing.cryptoTitle')}</h2>
              <p className="lead">{t('landing.cryptoLead')}</p>
              <div className="trust">
                <span className="pill pill-moss">Argon2id</span>
                <span className="pill pill-moss">HKDF-SHA256</span>
                <span className="pill pill-moss">AES-256-GCM</span>
              </div>
            </div>
            <div className="card-panel stack" style={{ gap: 14 }}>
              <div className="row-between">
                <span className="muted">{t('landing.cryptoKeyDerivation')}</span>
                <span className="cipher">Argon2id → HKDF-SHA256</span>
              </div>
              <hr className="hairline" />
              <div className="row-between">
                <span className="muted">{t('landing.cryptoSealing')}</span>
                <span className="cipher">AES-256-GCM</span>
              </div>
              <hr className="hairline" />
              <div className="row-between">
                <span className="muted">{t('landing.cryptoVisibility')}</span>
                <span className="cipher">{t('landing.ciphertextOnly')}</span>
              </div>
              <hr className="hairline" />
              <div className="row-between">
                <span className="muted">{t('landing.cryptoMaster')}</span>
                <span className="pill pill-lime">
                  <span className="pill-dot" />
                  {t('landing.neverSent')}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="zone" id="diagrams">
          <div className="container">
            <div className="zone-head">
              <p className="overline">{t('landing.diagramsOverline')}</p>
              <h2 className="h2">{t('landing.diagramsTitle')}</h2>
              <p className="lead">{t('landing.diagramsLead')}</p>
            </div>
            <div className="tabs2" role="tablist" aria-label={t('landing.diagramsTabsAria')}>
              {DIAGRAMS.map((diagram, index) => (
                <button
                  key={diagram.src}
                  type="button"
                  className="tab2"
                  role="tab"
                  id={`tab-${index + 1}`}
                  aria-selected={index === activeDiagram}
                  aria-controls={`panel-${index + 1}`}
                  tabIndex={index === activeDiagram ? 0 : -1}
                  onClick={() => setActiveDiagram(index)}
                  onKeyDown={onTabKeyDown}
                >
                  0{index + 1} · {t(diagram.tab)}
                </button>
              ))}
            </div>
            {DIAGRAMS.map((diagram, index) => (
              <figure
                key={diagram.src}
                className="tablet"
                role="tabpanel"
                id={`panel-${index + 1}`}
                aria-labelledby={`tab-${index + 1}`}
                hidden={index !== activeDiagram}
              >
                <div className="tablet-scroll">
                  <img src={diagram.src} alt={`${t(diagram.title)} ${t(diagram.body)}`} />
                </div>
                <figcaption>
                  <span className="mono">0{index + 1}</span>
                  <span>
                    <b>{t(diagram.title)}</b> {t(diagram.body)}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="zone" id="verify">
          <div className="container">
            <div className="zone-head">
              <h2 className="h2">{t('tech.verifierTitle')}</h2>
              <p className="lead">{t('tech.verifierBody')}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="pagefoot">
        <div className="container row-between">
          <span>{t('landing.copyright', { year: new Date().getFullYear() })}</span>
          <span className="row" style={{ gap: 16 }}>
            <Link className="foot-link mono" to="/">
              {t('tech.back')}
            </Link>
            <span className="mono">{t('landing.footerNote')}</span>
          </span>
        </div>
      </footer>

      <div className="grain" aria-hidden="true" />
    </div>
  );
}
