import React, { useState, useEffect } from 'react';
import { Search, ShoppingBag, User, ChevronUp, ChevronDown, ChevronRight, Watch, Grid, Layers, Shield } from 'lucide-react';

export default function Navbar({ 
  cartCount = 2, 
  currentView = 'home', 
  activeBrand = null, 
  onSelectBrand, 
  onNavigateHome 
}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);
  const [activeSubCategory, setActiveSubCategory] = useState('G-SHOCK');
  const [expandedGroups, setExpandedGroups] = useState({ Relojes: true, 'Línea Blanca & Hogar': true });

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

  const handleMenuHover = (menuName) => {
    setActiveMenu(menuName);
    if (menuName === 'Casio') {
      setActiveSubCategory('G-SHOCK');
    } else if (menuName === 'Omri') {
      setActiveSubCategory('Cargador 25W');
    }
  };

  const primaryCategories = [
    { name: 'Casio', href: '#casio' },
    { name: 'Cubitt', href: '#cubitt' },
    { name: 'Omri', href: '#omri' }
  ];

  const secondaryCategories = [
    { name: 'Explorar', href: '#explorar' },
    { name: 'Ayuda', href: '#ayuda' },
    { name: 'Community', href: '#community' }
  ];

  const megaMenuData = {
    Casio: {
      type: 'tree-sidebar',
      tree: [
        {
          group: 'Relojes',
          items: ['G-SHOCK', 'Para caballeros', 'Para damas']
        }
      ],
      products: {
        'G-SHOCK': [
          {
            id: 'c1',
            title: 'G-SHOCK GA-2100 Octagon',
            sub: 'Carbon Core Guard 20BAR',
            price: '$129',
            badge: 'MÁS VENDIDO',
            image: '/casio_ga2100.png'
          },
          {
            id: 'c2',
            title: 'G-SHOCK DW-5600 Solar',
            sub: 'Square Classic Tough Solar',
            price: '$110',
            badge: 'SOLAR',
            image: '/casio_ga2100.png'
          },
          {
            id: 'c3',
            title: 'G-SHOCK Mudmaster Tactical',
            sub: 'Triple Sensor Outdoor GPS',
            price: '$340',
            badge: 'OUTDOOR',
            image: '/casio_ga2100.png'
          },
          {
            id: 'c4',
            title: 'Edifice Steel Chronograph',
            sub: 'Cronógrafo Cristal Zafiro',
            price: '$185',
            badge: 'ACERO',
            image: '/casio_edifice.png'
          },
          {
            id: 'c5',
            title: 'Casio Vintage Gold Edition',
            sub: 'Retro Iluminador LED Gold',
            price: '$75',
            badge: 'ICONIC',
            image: '/casio_vintage.png'
          }
        ],
        'Para caballeros': [
          {
            id: 'c4',
            title: 'Edifice Steel Chronograph',
            sub: 'Cronógrafo Cristal Zafiro',
            price: '$185',
            badge: 'ACERO',
            image: '/casio_edifice.png'
          },
          {
            id: 'c1',
            title: 'G-SHOCK GA-2100 Octagon',
            sub: 'Carbon Core Guard 20BAR',
            price: '$129',
            badge: 'MÁS VENDIDO',
            image: '/casio_ga2100.png'
          },
          {
            id: 'c2',
            title: 'G-SHOCK DW-5600 Solar',
            sub: 'Square Classic Tough Solar',
            price: '$110',
            badge: 'SOLAR',
            image: '/casio_ga2100.png'
          },
          {
            id: 'c3',
            title: 'G-SHOCK Mudmaster Tactical',
            sub: 'Triple Sensor Outdoor GPS',
            price: '$340',
            badge: 'OUTDOOR',
            image: '/casio_ga2100.png'
          }
        ],
        'Para damas': [
          {
            id: 'c5',
            title: 'Casio Vintage Gold Edition',
            sub: 'Retro Iluminador LED Gold',
            price: '$75',
            badge: 'ICONIC',
            image: '/casio_vintage.png'
          },
          {
            id: 'c6',
            title: 'Baby-G Pastel Pink Edition',
            sub: 'Resistencia a Impactos 100M',
            price: '$99',
            badge: 'PASTEL',
            image: '/casio_vintage.png'
          },
          {
            id: 'c7',
            title: 'Casio Sheen Sapphire',
            sub: 'Brazalete de Malla Acero',
            price: '$140',
            badge: 'LUXURY',
            image: '/casio_vintage.png'
          }
        ]
      },
      actions: [
        { label: 'Accesorios Casio', icon: Watch },
        { label: 'Ver todos los Relojes', icon: Grid },
        { label: 'Comparar modelos', icon: Layers }
      ]
    },

    Cubitt: {
      type: 'multi-column-grid',
      columns: [
        {
          groups: [
            {
              title: 'Smartwatches',
              items: [
                { name: 'Aura Pro 2', badge: 'NUEVO' },
                { name: 'Aura 2' },
                { name: 'Viva Pro 2' },
                { name: 'Viva 2' },
                { name: 'Terra' },
                { name: 'Terra Edición Especial', badge: 'SPECIAL' }
              ]
            }
          ]
        },
        {
          groups: [
            {
              title: 'Audio',
              items: [
                { name: 'Audifonos', badge: 'NUEVO' },
                { name: 'Bocinas' }
              ]
            },
            {
              title: 'Básculas',
              items: [
                { name: 'Báscula de cocina' },
                { name: 'Báscula corporal' }
              ]
            }
          ]
        },
        {
          groups: [
            {
              title: 'Termos',
              items: [
                { name: 'Hydro Bottle', badge: 'TOP' },
                { name: 'Tumbler' },
                { name: 'Mini Tumbler' },
                { name: 'Travel Mug' },
                { name: 'Coffee Mug' }
              ]
            }
          ]
        },
        {
          groups: [
            {
              title: 'Accesorios',
              items: [
                { name: 'Backpack' },
                { name: 'Duffle Bag' },
                { name: 'Belt Bag' },
                { name: 'Gorra' },
                { name: 'Cargador' },
                { name: 'Correas' }
              ]
            }
          ]
        }
      ],
      featured: {
        title: 'Novedades Cubitt',
        products: [
          {
            id: 'cb-f1',
            title: 'Cubitt Aura Pro 2 AMOLED',
            price: '$119',
            badge: 'NUEVO',
            image: '/cubitt_smartwatch.png'
          },
          {
            id: 'cb-f2',
            title: 'Cubitt Hydro Bottle 32oz',
            price: '$35',
            badge: 'MÁS VENDIDO',
            image: '/cubitt_bottle.png'
          },
          {
            id: 'cb-f3',
            title: 'Cubitt Viva Pro 2 GPS',
            price: '$99',
            badge: 'DESTACADO',
            image: '/cubitt_smartwatch.png'
          },
          {
            id: 'cb-f4',
            title: 'Cubitt Tumbler Stainless Steel',
            price: '$39',
            badge: 'NOVEDAD',
            image: '/cubitt_bottle.png'
          }
        ]
      }
    },

    Omri: {
      type: 'tree-sidebar',
      tree: [
        {
          group: 'Cargadores',
          items: ['Cargador 25W']
        },
        {
          group: 'Cables',
          items: ['Cable usb-c a usb-c', 'Cable usb-c a lightning']
        },
        {
          group: 'Difusores',
          items: ['Almizcle Blanco', 'Rose and Oud', 'Cedro y Pachulí']
        }
      ],
      products: {
        'Cargador 25W': [
          {
            id: 'om-c1',
            title: 'Cargador Omri 25W Fast Charge',
            sub: 'Power Delivery 3.0 Ultra Compacto',
            price: '$25',
            badge: 'FAST CHARGE',
            image: '/omri_charger.png'
          }
        ],
        'Cable usb-c a usb-c': [
          {
            id: 'om-cb1',
            title: 'Cable Omri USB-C a USB-C 1.8m',
            sub: 'Nylon Trenzado Reforzado 100W PD',
            price: '$18',
            badge: 'REFORZADO',
            image: '/omri_charger.png'
          }
        ],
        'Cable usb-c a lightning': [
          {
            id: 'om-cb2',
            title: 'Cable Omri USB-C a Lightning 1.2m',
            sub: 'Certificación MFi Carga Rápida',
            price: '$22',
            badge: 'MFI CERTIFIED',
            image: '/omri_charger.png'
          }
        ],
        'Almizcle Blanco': [
          {
            id: 'om-d1',
            title: 'Difusor Cerámico Almizcle Blanco',
            sub: 'Aromaterapia Ultrasónica 300ml',
            price: '$45',
            badge: 'ESENCIAL',
            image: '/omri_diffuser.png'
          }
        ],
        'Rose and Oud': [
          {
            id: 'om-d2',
            title: 'Difusor Luxury Rose & Oud',
            sub: 'Edición Premium Aceite Orgánico',
            price: '$52',
            badge: 'LUXURY',
            image: '/omri_diffuser.png'
          }
        ],
        'Cedro y Pachulí': [
          {
            id: 'om-d3',
            title: 'Difusor Botánico Cedro & Pachulí',
            sub: 'Aroma Relajante de Interiores',
            price: '$48',
            badge: 'BOTÁNICO',
            image: '/omri_diffuser.png'
          }
        ]
      },
      actions: [
        { label: 'Garantía Oficial Omri', icon: Shield },
        { label: 'Ver todos los productos', icon: Grid },
        { label: 'Soporte Técnico', icon: Watch }
      ]
    }
  };

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  const currentMegaMenu = activeMenu ? megaMenuData[activeMenu] : null;

  return (
    <header 
      className={`navbar-wrapper ${isScrolled ? 'scrolled' : ''}`}
      onMouseLeave={() => setActiveMenu(null)}
    >
      <div className="navbar-container">
        
        {/* Left Side: Isotipo + Primary Categories */}
        <div className="navbar-left-group">
          <a 
            href="#home" 
            className="navbar-logo-link" 
            aria-label="Omri Inicio"
            onClick={(e) => {
              e.preventDefault();
              setActiveMenu(null);
              onNavigateHome && onNavigateHome();
            }}
          >
            <img 
              src="/isotipo-negro-omri.png" 
              alt="Omri" 
              className="omri-isotipo-img" 
            />
          </a>

          <nav className="nav-full-height" aria-label="Categorías principales">
            <ul className="nav-menu">
              {primaryCategories.map((cat, idx) => {
                const isBrandActive = currentView === 'catalog' && activeBrand?.toLowerCase() === cat.name.toLowerCase();
                return (
                  <li 
                    key={idx} 
                    className={`nav-item ${activeMenu === cat.name || isBrandActive ? 'active' : ''}`}
                    onMouseEnter={() => handleMenuHover(cat.name)}
                  >
                    <a 
                      href={cat.href} 
                      className={`nav-link ${isBrandActive ? 'brand-selected' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveMenu(null);
                        onSelectBrand && onSelectBrand(cat.name.toLowerCase(), 'Todos');
                      }}
                    >
                      {cat.name}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Right Side: Secondary Links + Action Icons */}
        <div className="navbar-right-group">
          <nav className="nav-full-height" aria-label="Enlaces informativos">
            <ul className="nav-menu">
              {secondaryCategories.map((cat, idx) => (
                <li 
                  key={idx} 
                  className="nav-item"
                  onMouseEnter={() => setActiveMenu(null)}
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

      {/* Full-width Mega Menu Dropdown Overlay */}
      {currentMegaMenu && (
        <div 
          className="mega-menu-overlay"
          onMouseEnter={() => setActiveMenu(activeMenu)}
        >
          <div className="mega-menu-container">
            
            {/* TYPE 1: Tree Sidebar Mega Menu (Casio & Omri) */}
            {currentMegaMenu.type === 'tree-sidebar' && (
              <>
                <div className="mega-menu-sidebar">
                  {currentMegaMenu.tree.map((groupObj, gIdx) => {
                    const isGroupExpanded = expandedGroups[groupObj.group] !== false;
                    return (
                      <div key={gIdx} className="tree-group">
                        <button 
                          className="tree-group-header"
                          onClick={() => toggleGroup(groupObj.group)}
                        >
                          <span>{groupObj.group}</span>
                          {isGroupExpanded ? (
                            <ChevronUp size={16} className="chevron-accent" />
                          ) : (
                            <ChevronDown size={16} />
                          )}
                        </button>

                        {isGroupExpanded && (
                          <ul className="tree-sub-list">
                            {groupObj.items.map((subName, sIdx) => {
                              const isSubActive = activeSubCategory === subName;
                              return (
                                <li key={sIdx}>
                                  <button
                                    className={`tree-sub-item ${isSubActive ? 'active' : ''}`}
                                    onClick={() => {
                                      setActiveSubCategory(subName);
                                      setActiveMenu(null);
                                      onSelectBrand && onSelectBrand(activeMenu.toLowerCase(), subName);
                                    }}
                                    onMouseEnter={() => setActiveSubCategory(subName)}
                                  >
                                    {subName}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mega-menu-content">
                  <div className="mega-product-grid">
                    {(currentMegaMenu.products[activeSubCategory] || currentMegaMenu.products[Object.keys(currentMegaMenu.products)[0]] || []).map((prod) => (
                      <a key={prod.id} href={`#product-${prod.id}`} className="mega-product-card">
                        <div className="card-img-wrapper">
                          <img src={prod.image} alt={prod.title} className="card-product-img" />
                        </div>
                        <div className="card-details">
                          <div className="card-badge-row">
                            <span className="card-badge">{prod.badge}</span>
                          </div>
                          <h4 className="card-title">{prod.title}</h4>
                          <p className="card-subtitle">{prod.sub}</p>
                          <p className="card-price">{prod.price}</p>
                        </div>
                      </a>
                    ))}
                  </div>

                  <div className="mega-actions-bar">
                    {currentMegaMenu.actions.map((act, aIdx) => {
                      const IconComp = act.icon;
                      return (
                        <button key={aIdx} className="action-pill-btn">
                          <IconComp size={15} />
                          <span>{act.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* TYPE 2: Multi-Column Category Grid Mega Menu (Cubitt - Matching Reference) */}
            {currentMegaMenu.type === 'multi-column-grid' && (
              <div className="multi-column-wrapper">
                
                {/* Left Side: 4 Category Columns */}
                <div className="columns-grid">
                  {currentMegaMenu.columns.map((col, colIdx) => (
                    <div key={colIdx} className="nav-column">
                      {col.groups.map((group, grpIdx) => (
                        <div key={grpIdx} className="column-group">
                          <h3 className="column-group-title">{group.title}</h3>
                          <ul className="column-link-list">
                            {group.items.map((item, itemIdx) => (
                              <li key={itemIdx}>
                                <a 
                                  href={`#${item.name.toLowerCase().replace(/\s+/g, '-')}`} 
                                  className="column-link"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setActiveMenu(null);
                                    onSelectBrand && onSelectBrand('cubitt', group.title);
                                  }}
                                >
                                  <span>{item.name}</span>
                                  {item.badge && <span className="inline-tag">{item.badge}</span>}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Right Side: Featured 2x2 Product Showcase */}
                <div className="featured-showcase-panel">
                  <div className="featured-header">
                    <a href="#cubitt-novedades" className="featured-header-title">
                      <span>{currentMegaMenu.featured.title}</span>
                      <ChevronRight size={16} />
                    </a>
                  </div>

                  <div className="featured-2x2-grid">
                    {currentMegaMenu.featured.products.map((prod) => (
                      <a key={prod.id} href={`#product-${prod.id}`} className="featured-product-card">
                        <div className="featured-card-img-wrapper">
                          <img src={prod.image} alt={prod.title} className="featured-card-img" />
                        </div>
                        <div className="featured-card-info">
                          <span className="card-badge">{prod.badge}</span>
                          <h4 className="featured-card-title">{prod.title}</h4>
                          <span className="featured-card-price">{prod.price}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* Backdrop overlay blur when mega menu is open */}
      {currentMegaMenu && <div className="mega-backdrop" />}

    </header>
  );
}
