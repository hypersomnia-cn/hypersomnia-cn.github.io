'use client';

import { useEffect, useRef, useState } from 'react';
import type { Heading } from '@/lib/markdown';

const ACTIVE_OFFSET_PX = 80;

/**
 * Renders the article table of contents and highlights the active heading on scroll.
 */
export function ContentToc({ headings, label }: { headings: Heading[]; label: string }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!headings.length) return;

    let frame = 0;

    const updateActive = () => {
      frame = 0;
      const elements = headings
        .map((heading) => document.getElementById(heading.id))
        .filter((element): element is HTMLElement => element !== null);

      if (!elements.length) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }

      let current: string | null = null;
      for (const element of elements) {
        if (element.getBoundingClientRect().top <= ACTIVE_OFFSET_PX) {
          current = element.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    const scheduleUpdate = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(updateActive);
      }
    };

    updateActive();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('hashchange', scheduleUpdate);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('hashchange', scheduleUpdate);
    };
  }, [headings]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !activeId) return;
    const activeLink = nav.querySelector<HTMLAnchorElement>(`a[href="#${CSS.escape(activeId)}"]`);
    if (!activeLink) return;

    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (linkRect.top < navRect.top || linkRect.bottom > navRect.bottom) {
      const targetTop = activeLink.offsetTop - nav.clientHeight / 2 + activeLink.offsetHeight / 2;
      nav.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    }
  }, [activeId]);

  return (
    <nav ref={navRef} className="content-toc" aria-label={label}>
      <h2>{label}</h2>
      <ul>
        {headings.map((heading) => {
          const isActive = activeId === heading.id;
          return (
            <li className={`toc-depth-${heading.depth}`} key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={isActive ? 'location' : undefined}
                className={isActive ? 'is-active' : undefined}
              >
                {heading.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
