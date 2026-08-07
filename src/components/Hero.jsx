import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';

const SLIDES = [
  {
    id: 1,
    brand: 'omri home',
    title: 'Front Load Washer Dryer',
    badge: '8kg Intelligent Care',
    promo: 'Lanzamiento Exclusivo | 80€ de descuento',
    price: '479,00 €',
    energyClass: 'D',
    oldPrice: 'PVR 559,00 €',
    buyUrl: '#buy-washer',
    detailsUrl: '#details-washer',
    bgImage: '/slide1-hero.png'
  },
  {
    id: 2,
    brand: 'omri mobile',
    title: 'Omri AURA X1 Ultra Titanium',
    badge: '5G Flagship',
    promo: 'Oferta de Bienvenida | Envío Express Gratis',
    price: '999,00 €',
    energyClass: null,
    oldPrice: 'PVR 1.199,00 €',
    buyUrl: '#buy-phone',
    detailsUrl: '#details-phone',
    bgGradient: 'radial-gradient(circle at 75% 50%, #29242F 0%, #16131C 65%, #0C0A0F 100%)',
    image: '/hero_phone.png'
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
                backgroundSize: 'cover', 
                backgroundPosition: 'center' 
              }
            : { background: slide.bgGradient };

          return (
            <div
              key={slide.id}
              className={`hero-slide ${isActive ? 'active' : ''} ${slide.bgImage ? 'full-bg-slide' : ''}`}
              style={slideStyle}
            >
              {/* Dark overlay for full background slide to ensure text readability */}
              {slide.bgImage && <div className="slide-overlay" />}

              <div className={`hero-container ${slide.bgImage ? 'single-col' : ''}`}>
                {/* Content Details */}
                <div className="hero-content">
                  <span className="hero-brand">{slide.brand}</span>
                  <h1 className="hero-title">{slide.title}</h1>
                  
                  {slide.badge && (
                    <span className="hero-badge-pill">{slide.badge}</span>
                  )}
                  
                  <p className="hero-promo">{slide.promo}</p>
                  
                  <div className="hero-price-row">
                    <span className="hero-price-main">{slide.price}</span>
                    {slide.energyClass && (
                      <span className="energy-tag">{slide.energyClass}</span>
                    )}
                    {slide.oldPrice && (
                      <span className="hero-price-old">{slide.oldPrice}</span>
                    )}
                  </div>
                  
                  <div className="hero-actions">
                    <a href={slide.buyUrl} className="btn-primary-omri">
                      Comprar ahora
                    </a>
                    <a href={slide.detailsUrl} className="btn-link-white">
                      Descubre más <ChevronRight size={18} />
                    </a>
                  </div>
                </div>

                {/* Right Product Image (Only rendered if no full bgImage is used) */}
                {slide.image && !slide.bgImage && (
                  <div className="hero-image-wrapper">
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="hero-img"
                    />
                  </div>
                )}
              </div>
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
