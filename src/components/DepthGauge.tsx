import { useEffect, useRef } from 'react';
import { useTranslation } from '@/lib/i18n/provider';
import { MAX_DEPTH_METERS } from '@/lib/landing/depth';
import type { TermKey } from '@/lib/i18n/strings';

export interface GaugeZone {
  href: string;
  label: TermKey;
}

interface DepthGaugeProps {
  zones: readonly GaugeZone[];
  ariaLabel: string;
  /** Show the live depth readout under the track. */
  readout?: boolean;
  /** Called on every scroll frame with page progress 0..1, for consumers like sound. */
  onProgress?: (progress: number) => void;
}

/** Fixed depth gauge: the dot snaps to the active zone, the readout tracks scroll. */
export function DepthGauge({
  zones,
  ariaLabel,
  readout = false,
  onProgress,
}: Readonly<DepthGaugeProps>) {
  const { t } = useTranslation();
  const dotRef = useRef<HTMLSpanElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const readRef = useRef<HTMLSpanElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  useEffect(() => {
    const dot = dotRef.current;
    const track = trackRef.current;
    if (!dot || !track) return;

    const links = linkRefs.current.filter((el): el is HTMLAnchorElement => el !== null);
    const targets = links.map((a) =>
      document.querySelector<HTMLElement>(a.getAttribute('href') ?? ''),
    );
    let zoneTops: number[] = [];
    let linkY: number[] = [];

    // offsetTop and rects are read on resize and font load only: touching them
    // on every scroll frame forces layout.
    const measure = () => {
      zoneTops = targets.map((target) => (target ? target.offsetTop : 0));
      const trackTop = track.getBoundingClientRect().top;
      linkY = links.map((link) => {
        const box = link.getBoundingClientRect();
        return box.top + box.height / 2 - trackTop - 3.5;
      });
    };

    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

      let active = 0;
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
        // A short last section may never cross the midline; near the bottom it is last.
        active = links.length - 1;
      } else {
        const mid = window.scrollY + window.innerHeight * 0.42;
        for (const [index, top] of zoneTops.entries()) {
          if (top <= mid) active = index;
        }
      }

      for (const [index, link] of links.entries())
        link.classList.toggle('active', index === active);
      dot.style.transform = `translateY(${(linkY[active] ?? 0).toFixed(1)}px)`;

      if (readRef.current) {
        const meters = (progress * MAX_DEPTH_METERS).toFixed(1);
        readRef.current.textContent = t('landing.gaugeRead', { meters });
      }

      onProgress?.(progress);
    };

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    const onResize = () => {
      measure();
      update();
    };

    let disposed = false;

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    measure();
    update();
    // Web fonts change the label heights, so the measured dot offsets go stale.
    void document.fonts.ready.then(() => {
      if (!disposed) onResize();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [zones, onProgress, t]);

  return (
    <nav className="gauge" aria-label={ariaLabel}>
      <span ref={trackRef} className="gauge-track">
        <span ref={dotRef} className="gauge-dot" />
      </span>
      <ul className="gauge-list">
        {zones.map((zone, index) => (
          <li key={zone.href}>
            <a
              ref={(el) => {
                linkRefs.current[index] = el;
              }}
              href={zone.href}
            >
              {t(zone.label)}
            </a>
          </li>
        ))}
      </ul>
      {readout ? <span ref={readRef} className="gauge-read mono" aria-hidden="true" /> : null}
    </nav>
  );
}
