import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';

const SLIDES = [
  {
    id: 1,
    alt: 'Modo Hero, siempre cerca',
    bgImage: '/slide1-hero.png',
    fit: 'contain'
  },
  {
    id: 2,
    alt: 'Omri Hero Slide 2',
    bgImage: '/slide2-hero.png'
  },
  {
    id: 3,
    alt: 'Omri Hero Slide 3',
    bgImage: '/slide3-hero.png'
  },
  {
    id: 4,
    alt: 'Omri Hero Slide 4',
    bgImage: '/slide4-hero.png'
  },
  {
    id: 5,
    alt: 'Omri Hero Slide 5',
    bgImage: '/slide5-hero.png'
  }
];

export default function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const timerRef = useRef(null);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        nextSlide();
      }, 5000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, currentSlide]);

  return (
    <section className="hero-section" aria-label="Productos destacados Omri">
      <div className="hero-slider">
        {SLIDES.map((slide, index) => {
          const isActive = index === currentSlide;
          const slideStyle = slide.bgImage 
            ? { 
                backgroundImage: `url(${slide.bgImage})`, 
                backgroundSize: 'contain', 
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                backgroundColor: '#f5f5f5'
              }
            : { background: slide.bgGradient };

          return (
            <div
              key={slide.id}
              className={`hero-slide ${isActive ? 'active' : ''} ${slide.bgImage ? 'full-bg-slide' : ''}`}
            >
              {slide.bgImage && (
                <img
                  src={slide.bgImage}
                  alt={slide.alt}
                  className={`hero-bg-img${slide.fit === 'contain' ? ' hero-bg-img--contain' : ''}`}
                />
              )}
              {/* Product Image (Only rendered if no full bgImage is used) */}
              {slide.image && !slide.bgImage && (
                <div className="hero-container">
                  <div className="hero-image-wrapper hero-image-center">
                    <img
                      src={slide.image}
                      alt={slide.alt}
                      className="hero-img"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Navigation Left/Right Arrows */}
      <button 
        className="hero-arrow prev" 
        onClick={prevSlide}
        aria-label="Anterior diapositiva"
      >
        <ChevronLeft size={24} />
      </button>
      <button 
        className="hero-arrow next" 
        onClick={nextSlide}
        aria-label="Siguiente diapositiva"
      >
        <ChevronRight size={24} />
      </button>

      {/* Bottom Indicator Lines & Pause/Play */}
      <div className="hero-pagination">
        {SLIDES.map((_, idx) => (
          <div
            key={idx}
            className={`indicator-bar ${idx === currentSlide ? 'active' : ''}`}
            onClick={() => setCurrentSlide(idx)}
            role="button"
            tabIndex={0}
            aria-label={`Ir a la diapositiva ${idx + 1}`}
          >
            <div 
              className={`indicator-progress ${
                idx === currentSlide ? (isPlaying ? 'animating' : 'filled') : ''
              }`} 
            />
          </div>
        ))}
        
        <button 
          className="play-pause-btn" 
          onClick={togglePlay}
          aria-label={isPlaying ? "Pausar carrusel" : "Reproducir carrusel"}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </div>
    </section>
  );
}

