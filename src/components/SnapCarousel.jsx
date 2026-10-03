import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const MOBILE_QUERY = '(max-width: 1024px)';

function readMobile() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

export default function SnapCarousel({ children, trackClassName, label, showArrows = false }) {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const frameRef = useRef(0);
  const [isMobile, setIsMobile] = useState(readMobile);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track) return;

    const measure = () => {
      const image = track.querySelector('.showcase-img-box, .drop-img-box');
      if (image) {
        const top = image.getBoundingClientRect().bottom - root.getBoundingClientRect().top;
        root.style.setProperty('--snap-btn-top', `${top}px`);
      }
      const max = track.scrollWidth - track.clientWidth;
      setEdges({
        atStart: track.scrollLeft <= 2,
        atEnd: max <= 2 || track.scrollLeft >= max - 2,
      });
    };

    const stopAnimation = () => {
      cancelAnimationFrame(frameRef.current);
      track.style.scrollSnapType = '';
    };

    measure();
    track.addEventListener('scroll', measure, { passive: true });
    track.addEventListener('touchstart', stopAnimation, { passive: true });
    track.addEventListener('pointerdown', stopAnimation);
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    track.querySelectorAll('img').forEach((img) => observer.observe(img));

    return () => {
      stopAnimation();
      track.removeEventListener('scroll', measure);
      track.removeEventListener('touchstart', stopAnimation);
      track.removeEventListener('pointerdown', stopAnimation);
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, [isMobile]);

  const scrollByCard = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const cards = [...track.children];
    const viewCenter = track.getBoundingClientRect().left + track.clientWidth / 2;
    let index = 0;
    let best = Infinity;
    cards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      const dist = Math.abs(rect.left + rect.width / 2 - viewCenter);
      if (dist < best) {
        best = dist;
        index = i;
      }
    });
    const next = Math.min(cards.length - 1, Math.max(0, index + direction));
    const rect = cards[next].getBoundingClientRect();
    const target = track.scrollLeft + (rect.left + rect.width / 2 - viewCenter);
    cancelAnimationFrame(frameRef.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      track.style.scrollSnapType = '';
      track.scrollLeft = target;
      return;
    }
    const start = track.scrollLeft;
    const change = target - start;
    const duration = 450;
    const t0 = performance.now();
    track.style.scrollSnapType = 'none';
    const step = (now) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - (1 - progress) ** 3;
      track.scrollLeft = start + change * eased;
      if (progress < 1) frameRef.current = requestAnimationFrame(step);
      else track.style.scrollSnapType = '';
    };
    frameRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="snap-carousel" ref={rootRef}>
      <div
        className={`snap-carousel__track ${trackClassName}`}
        ref={trackRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label={label}
        tabIndex={isMobile || showArrows ? 0 : undefined}
      >
        {children}
      </div>
      {(isMobile || showArrows) && (
        <>
          <button
            type="button"
            className="snap-carousel__btn snap-carousel__btn--prev"
            aria-label="Ver anterior"
            hidden={edges.atStart}
            onClick={() => scrollByCard(-1)}
          >
            <ChevronLeft size={22} strokeWidth={2.25} />
          </button>
          <button
            type="button"
            className="snap-carousel__btn snap-carousel__btn--next"
            aria-label="Ver siguiente"
            hidden={edges.atEnd}
            onClick={() => scrollByCard(1)}
          >
            <ChevronRight size={22} strokeWidth={2.25} />
          </button>
        </>
      )}
    </div>
  );
}
