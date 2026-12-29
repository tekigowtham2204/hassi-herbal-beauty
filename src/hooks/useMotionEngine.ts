import { useEffect, useState } from 'react';

const SPY_SECTIONS = ['about', 'programs', 'services', 'recommender', 'shop', 'faq'];

export function useMotionEngine(dependencyKey: string) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('about');

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const root = document.documentElement;
    let rafId = 0;

    const updateScrollMetrics = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));

      root.style.setProperty('--scroll-progress', progress.toFixed(4));
      setIsScrolled(scrollY > 44);

      if (!prefersReduced) {
        const vh = window.innerHeight || 800;
        const parallaxNodes = document.querySelectorAll<HTMLElement>('[data-parallax]');
        parallaxNodes.forEach((node) => {
          const rect = node.getBoundingClientRect();
          const speed = Number(node.dataset.parallax || 22);
          const centerDelta = (rect.top + rect.height / 2 - vh / 2) / vh;
          const clamped = Math.max(-1.2, Math.min(1.2, centerDelta));
          const offsetY = (clamped * speed).toFixed(2);
          node.style.setProperty('--parallax-y', `${offsetY}px`);
        });

        const monument = document.querySelector<HTMLElement>('[data-monument]');
        if (monument) {
          const rect = monument.getBoundingClientRect();
          const entryProgress = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(120, rect.height + vh * 0.25)));
          const risePct = (24 - entryProgress * 18).toFixed(2);
          monument.style.setProperty('--monument-y', `${risePct}%`);
        }
      }

      // Active section spy
      const probe = scrollY + 180;
      let current = SPY_SECTIONS[0];
      for (const id of SPY_SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= probe) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    const scheduleScrollUpdate = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateScrollMetrics);
      }
    };

    updateScrollMetrics();
    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', scheduleScrollUpdate, { passive: true });

    // Staggered viewport reveal choreography (fires once per element)
    const revealNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    let observer: IntersectionObserver | null = null;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealNodes.forEach((node) => node.setAttribute('data-revealed', 'true'));
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              target.setAttribute('data-revealed', 'true');
              observer?.unobserve(target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
      );

      revealNodes.forEach((node) => {
        if (node.getAttribute('data-revealed') !== 'true') {
          const rect = node.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.96) {
            node.setAttribute('data-revealed', 'true');
          } else {
            observer?.observe(node);
          }
        }
      });
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleScrollUpdate);
      window.removeEventListener('resize', scheduleScrollUpdate);
      observer?.disconnect();
    };
  }, [dependencyKey]);

  return { isScrolled, activeSection };
}
