'use client';
import { useEffect } from 'react';
import { reducedMotion } from '@/lib/preferences';
export function RevealController() {
  useEffect(() => {
    if (reducedMotion()) return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      el.classList.add('will-reveal');
      observer.observe(el);
    });
    const stop = () => { if (reducedMotion()) { observer.disconnect(); document.querySelectorAll('.will-reveal').forEach(el => el.classList.add('is-visible')); } };
    window.addEventListener('langplot:motion', stop);
    const system = window.matchMedia('(prefers-reduced-motion: reduce)');
    system.addEventListener('change', stop);
    return () => {
      observer.disconnect();
      window.removeEventListener('langplot:motion', stop);
      system.removeEventListener('change', stop);
      document.querySelectorAll('.will-reveal').forEach((el) => el.classList.remove('will-reveal'));
    };
  }, []);
  return null;
}
