'use client';
// Wrap anything to make it arrive when it scrolls into view: blurred and off to one side at first,
// then sharp and in place. The look is in globals.css ("Entrance animations"); this file only decides WHEN.
//   <Reveal from="left" delay={120}>…</Reveal>      from: up (default) | left | right | zoom
//   <Reveal as="li" className="…">…</Reveal>        any tag; other props (aria-label, …) pass through
//   <Reveal intro phone="rise">                      phones only (< 640px): rise from below instead of sliding sideways
//   <Reveal intro phone="scroll">                    phones only: wait until scrolled into view, then rise from below
// It sets an attribute straight on the element instead of using React state, so showing it costs no re-render.
import { useEffect, useRef, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from 'react';

type Props = {
  as?: ElementType;
  from?: 'up' | 'left' | 'right' | 'zoom';
  delay?: number; // milliseconds; use it to stagger neighbours (60-150 ms apart)
  intro?: boolean; // above the fold: play as soon as the page paints (pure CSS, no waiting for JavaScript) instead of on scroll
  distance?: string; // how far left / right it starts, any CSS length (default 35vw; the home page uses far more)
  phone?: 'rise' | 'scroll'; // with `intro`: a different arrival on phones (see the examples above); the look is in globals.css
  className?: string;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'>;

export default function Reveal({ as: Tag = 'div', from = 'up', delay = 0, distance, intro = false, phone, className, style, children, ...rest }: Props) {
  const element = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = element.current;
    // An intro plays by itself, except a `phone="scroll"` one, which needs the watcher on phones (on wider screens
    // the extra `data-shown` changes nothing, so no screen-size check is needed here).
    if (!el || (intro && phone !== 'scroll')) return;
    const show = () => el.setAttribute('data-shown', '');
    if (typeof IntersectionObserver === 'undefined') return show();
    const watcher = new IntersectionObserver(
      ([entry]) => {
        // "above the screen" counts too: the page may open already scrolled down (Back button, reload)
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          show();
          watcher.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
    );
    // A sliding element waits OUTSIDE the screen (and is cut off by the page's overflow clip), so the browser would never
    // see it as "visible". Those are triggered by their parent, which stays in place. Up / zoom ones watch themselves.
    const sliding = !intro && (el.dataset.reveal === 'left' || el.dataset.reveal === 'right');
    watcher.observe(sliding && el.parentElement ? el.parentElement : el);
    return () => watcher.disconnect();
  }, [intro, phone]);

  return (
    <Tag ref={element} {...{ [intro ? 'data-intro' : 'data-reveal']: from }} data-phone={intro ? phone : undefined} className={className} style={{ '--rv-delay': `${delay}ms`, ...(distance && { '--rv-dist': distance }), ...style } as CSSProperties} {...rest}>
      {children}
    </Tag>
  );
}
