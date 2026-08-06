import React, { useState, useEffect } from 'react';
import { Search, ShoppingBag, User } from 'lucide-react';

export default function Navbar({ cartCount = 2 }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 10) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const primaryCategories = [
    { name: 'Tienda', href: '#tienda' },
    { name: 'Móvil', href: '#movil' },
    { name: 'Wearables', href: '#wearables' },
    { name: 'Smart Home', href: '#smarthome' },
    { name: 'Estilo de vida', href: '#estilodevida' },
    { name: 'POCO', href: '#poco' },
  ];

  const secondaryCategories = [
    { name: 'Explorar', href: '#explorar' },
    { name: 'Ayuda', href: '#ayuda' },
    { name: 'Community', href: '#community' }
  ];

  return (
    <header className={`navbar-wrapper ${isScrolled ? 'scrolled' : ''}`}>
      <div className="navbar-container">
        
        {/* Left Side: Isotipo + Primary Categories */}
        <div className="navbar-left-group">
          <a href="/" className="navbar-logo-link" aria-label="Omri Inicio">
            <img 
              src="/isotipo-negro-omri.png" 
              alt="Omri" 
              className="omri-isotipo-img" 
            />
          </a>

          <nav aria-label="Categorías principales">
            <ul className="nav-menu">
              {primaryCategories.map((cat, idx) => (
                <li 
                  key={idx} 
                  className="nav-item"
                  onMouseEnter={() => setActiveMenu(cat.name)}
                  onMouseLeave={() => setActiveMenu(null)}
                >
                  <a href={cat.href} className="nav-link">
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Right Side: Secondary Links + Action Icons */}
        <div className="navbar-right-group">
          <nav aria-label="Enlaces informativos">
            <ul className="nav-menu">
              {secondaryCategories.map((cat, idx) => (
                <li 
                  key={idx} 
                  className="nav-item"
                  onMouseEnter={() => setActiveMenu(cat.name)}
                  onMouseLeave={() => setActiveMenu(null)}
                >
                  <a href={cat.href} className="nav-link secondary">
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="nav-actions">
            <button className="icon-btn" aria-label="Buscar productos">
              <Search size={20} />
            </button>
            <button className="icon-btn" aria-label="Carrito de compras">
              <ShoppingBag size={20} />
              {cartCount > 0 && <span className="badge-cart">{cartCount}</span>}
            </button>
            <button className="icon-btn" aria-label="Cuenta de usuario">
              <User size={20} />
            </button>
          </div>
        </div>

      </div>
    </header>
  );
}
