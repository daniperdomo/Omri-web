import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, User, ChevronUp, ChevronDown, ChevronRight, ChevronLeft, X } from 'lucide-react';
import { normalizeText, useCatalog } from '../lib/catalog';
import { Link, catalogPath, navigate, productPath } from '../lib/router';
import SearchOverlay from './SearchOverlay';

const BRANDS = [
  { name: 'Casio', slug: 'casio' },
  { name: 'Cubitt', slug: 'cubitt' },
  { name: 'Omri', slug: 'omri' },
];

// Estructura fija del menú de Cubitt. Cada nombre se enlaza al producto real
// de la base; si todavía no existe, se queda en el menú y lleva a su categoría.
// grouped: los nombres son tipos de producto (no modelos), así que no se
// añaden los productos sueltos de la categoría.
const CUBITT_MENU = [
  [{ category: 'Smartwatches', items: [{ name: 'Aura Pro 2', badge: 'NUEVO' }, { name: 'Aura 2' }, { name: 'Viva Pro 2' }, { name: 'Viva 2' }, { name: 'Terra' }, { name: 'Terra Edición Especial', badge: 'SPECIAL' }] }],
  [
    { category: 'Audio', grouped: true, items: [{ name: 'Audífonos', badge: 'NUEVO' }, { name: 'Bocinas' }] },
    { category: 'Básculas', items: [{ name: 'Báscula de cocina' }, { name: 'Báscula corporal' }] },
  ],
  [{ category: 'Termos', items: [{ name: 'Hydro Bottle', badge: 'TOP' }, { name: 'Tumbler' }, { name: 'Mini Tumbler' }, { name: 'Travel Mug' }, { name: 'Coffee Mug' }] }],
  [{ category: 'Accesorios', items: [{ name: 'Backpack' }, { name: 'Duffle Bag' }, { name: 'Belt Bag' }, { name: 'Gorra' }, { name: 'Cargador' }, { name: 'Correas' }] }],
];
const CUBITT_FEATURED_COUNT = 4;

const menuTitle = (title) => normalizeText(title).replace(/^cubitt\s+/, '');

function findMenuProduct(products, name, used) {
  const wanted = menuTitle(name);
  const free = products.filter((product) => !used.has(product.id));
  return (
    free.find((product) => menuTitle(product.title) === wanted) ||
    free.find((product) => menuTitle(product.title).startsWith(`${wanted} `)) ||
    null
  );
}

function cubittMenuFromCatalog(brand) {
  const products = brand?.products ?? [];
  const categoryFor = (name) =>
    brand?.categories.find((category) => normalizeText(category.name) === normalizeText(name)) ?? null;

  const columns = CUBITT_MENU.map((groups) => ({
    groups: groups.map((group) => {
      const category = categoryFor(group.category);
      const categoryTo = catalogPath('cubitt', category?.slug);
      const inCategory = category ? products.filter((product) => product.categorySlug === category.slug) : [];
      const used = new Set();

      const items = group.items.map((item) => {
        const product = group.grouped ? null : findMenuProduct(inCategory, item.name, used);
        if (product) used.add(product.id);
        return {
          name: product ? product.title : item.name,
          badge: product?.badge || item.badge,
          to: product ? productPath(product) : categoryTo,
        };
      });

      if (!group.grouped) {
        for (const product of inCategory) {
          if (!used.has(product.id)) items.push({ name: product.title, badge: product.badge, to: productPath(product) });
        }
      }

      return { title: category?.name ?? group.category, to: categoryTo, items };
    }),
  }));

  const featured = [...products]
    .filter((product) => product.image)
    .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))
    .slice(0, CUBITT_FEATURED_COUNT)
    .map((product) => ({
      id: product.id,
      title: product.title,
      price: product.priceFormatted.replace(/\.00 USD$/, '').replace(/ USD$/, ''),
      badge: product.badge || 'NUEVO',
      image: product.image,
      to: productPath(product),
    }));

  return {
    type: 'multi-column-grid',
    columns,
    featured: { title: 'Novedades Cubitt', to: catalogPath('cubitt'), products: featured },
  };
}

function casioMenuFromCatalog(brand) {
  if (!brand) return null;
  const categories = brand.subcategories.filter((name) => name !== 'Todos');
  const products = {};
  for (const name of categories) {
    products[name] = brand.products
      .filter((product) => product.category === name)
      .slice(0, 4)
      .map((product) => ({
        id: product.id,
        title: product.title,
        sub: product.subTitle || '',
        price: product.priceFormatted,
        badge: product.badge,
        image: product.image,
        product,
      }));
  }
  return { type: 'live-categories', brand: 'casio', categories, products };
}

export default function Navbar({ activeBrand = null }) {
  const catalog = useCatalog();
  const casioBrand = catalog.status === 'ready' ? catalog.data.brands.casio : null;
  const casioMenu = useMemo(() => casioMenuFromCatalog(casioBrand), [casioBrand]);
  const cubittBrand = catalog.status === 'ready' ? catalog.data.brands.cubitt : null;
  const cubittMenu = useMemo(() => cubittMenuFromCatalog(cubittBrand), [cubittBrand]);

  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);
  const [activeSubCategory, setActiveSubCategory] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({ Relojes: true, 'Línea Blanca & Hogar': true });
  const [searchOpen, setSearchOpen] = useState(false);

  // Mobile menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSubMenu, setMobileSubMenu] = useState(null); // null | 'Casio' | 'Cubitt' | 'Omri'

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const handleMenuHover = (menuName) => {
    setActiveMenu(menuName);
    if (menuName === 'Casio') {
      const first = casioMenu?.categories[0] ?? null;
      setActiveSubCategory((current) => (
        current && casioMenu?.categories.includes(current) ? current : first
      ));
    } else if (menuName === 'Omri') {
      setActiveSubCategory('Cargador 25W');
    }
  };

  useEffect(() => {
    if (activeMenu !== 'Casio' || !casioMenu?.categories.length) return;
    if (!casioMenu.categories.includes(activeSubCategory)) {
      setActiveSubCategory(casioMenu.categories[0]);
    }
  }, [activeMenu, casioMenu, activeSubCategory]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setMobileSubMenu(null);
  };

  const closeAllMenus = () => {
    setActiveMenu(null);
    closeMobileMenu();
  };

  const openSearch = () => {
    closeAllMenus();
    setSearchOpen(true);
  };
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const openBrand = (slug, categoryName) => {
    setActiveMenu(null);
    closeMobileMenu();
    const brand = catalog.status === 'ready' ? catalog.data.brands[slug] : null;
    const category = categoryName && categoryName !== 'Todos'
      ? brand?.categories.find((item) => item.name.toLowerCase() === categoryName.toLowerCase())
      : null;
    navigate(catalogPath(slug, category?.slug));
  };

  const secondaryCategories = [
    { name: 'Explorar', to: '/mapa-del-sitio' },
    { name: 'Nosotros', href: '#nosotros' },
  ];

  const megaMenuData = {
    Casio: casioMenu,
    Cubitt: cubittMenu,
    Omri: {
      type: 'tree-sidebar',
      tree: [
        { group: 'Cargadores', items: ['Cargador 25W'] },
        { group: 'Cables', items: ['Cable usb-c a usb-c', 'Cable usb-c a lightning'] },
        { group: 'Difusores', items: ['Almizcle Blanco', 'Rose and Oud', 'Cedro y Pachulí'] }
      ],
      products: {
        'Cargador 25W': [{ id: 'om-c1', title: 'Cargador Omri 25W Fast Charge', sub: 'Power Delivery 3.0 Ultra Compacto', price: '$25', badge: 'FAST CHARGE', image: '/omri_charger.webp' }],
        'Cable usb-c a usb-c': [{ id: 'om-cb1', title: 'Cable Omri USB-C a USB-C 1.8m', sub: 'Nylon Trenzado Reforzado 100W PD', price: '$18', badge: 'REFORZADO', image: '/omri_charger.webp' }],
        'Cable usb-c a lightning': [{ id: 'om-cb2', title: 'Cable Omri USB-C a Lightning 1.2m', sub: 'Certificación MFi Carga Rápida', price: '$22', badge: 'MFI CERTIFIED', image: '/omri_charger.webp' }],
        'Almizcle Blanco': [{ id: 'om-d1', title: 'Difusor Cerámico Almizcle Blanco', sub: 'Aromaterapia Ultrasónica 300ml', price: '$45', badge: 'ESENCIAL', image: '/omri_diffuser.webp' }],
        'Rose and Oud': [{ id: 'om-d2', title: 'Difusor Luxury Rose & Oud', sub: 'Edición Premium Aceite Orgánico', price: '$52', badge: 'LUXURY', image: '/omri_diffuser.webp' }],
        'Cedro y Pachulí': [{ id: 'om-d3', title: 'Difusor Botánico Cedro & Pachulí', sub: 'Aroma Relajante de Interiores', price: '$48', badge: 'BOTÁNICO', image: '/omri_diffuser.webp' }]
      }
    }
  };

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const getMobileSubItems = (brandName) => {
    const data = megaMenuData[brandName];
    if (!data) return [];
    if (data.type === 'live-categories') {
      return data.categories.map((name) => ({ label: name }));
    }
    if (data.type === 'tree-sidebar') {
      return data.tree.flatMap(g => g.items.map(item => ({ label: item, category: g.group })));
    }
    if (data.type === 'multi-column-grid') {
      return data.columns.flatMap(col =>
        col.groups.flatMap(g => g.items.map(item => ({ label: item.name, category: g.title, badge: item.badge, to: item.to })))
      );
    }
    return [];
  };

  const currentMegaMenu = activeMenu ? megaMenuData[activeMenu] : null;
  const mobileBrand = BRANDS.find((brand) => brand.name === mobileSubMenu);

  const navbar = (
    <header
      className={`navbar-wrapper ${isScrolled ? 'scrolled' : ''}`}
      onMouseLeave={() => setActiveMenu(null)}
    >
      <div className="navbar-container">
        <div className="navbar-left-group">
          <Link to="/" className="navbar-logo-link" aria-label="Omri Inicio" onClick={closeAllMenus}>
            <img src="/isotipo-negro-omri.png" alt="Omri" className="omri-isotipo-img" decoding="async" />
          </Link>

          <nav className="nav-full-height nav-desktop" aria-label="Categorías principales">
            <ul className="nav-menu">
              {BRANDS.map((brand) => {
                const isBrandActive = activeBrand === brand.slug;
                return (
                  <li
                    key={brand.slug}
                    className={`nav-item ${activeMenu === brand.name || isBrandActive ? 'active' : ''}`}
                    onMouseEnter={() => handleMenuHover(brand.name)}
                  >
                    <Link
                      to={catalogPath(brand.slug)}
                      className={`nav-link ${isBrandActive ? 'brand-selected' : ''}`}
                      onClick={closeAllMenus}
                      onFocus={() => handleMenuHover(brand.name)}
                    >
                      {brand.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="navbar-right-group">
          <nav className="nav-full-height nav-desktop" aria-label="Enlaces informativos">
            <ul className="nav-menu">
              {secondaryCategories.map((cat) => (
                <li key={cat.name} className="nav-item" onMouseEnter={() => setActiveMenu(null)}>
                  {cat.to ? (
                    <Link to={cat.to} className="nav-link secondary" onClick={() => setActiveMenu(null)}>
                      {cat.name}
                    </Link>
                  ) : (
                    <a href={cat.href} className="nav-link secondary">{cat.name}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="nav-actions">
            <button type="button" className="icon-btn" aria-label="Buscar productos" onClick={openSearch}>
              <Search size={21} />
            </button>
            <button type="button" className="icon-btn nav-desktop" aria-label="Cuenta de usuario">
              <User size={21} />
            </button>
            <button
              type="button"
              className="icon-btn nav-mobile-only"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => { setMobileMenuOpen(!mobileMenuOpen); setMobileSubMenu(null); }}
            >
              {mobileMenuOpen
                ? <X size={21} />
                : (
                  <span className="hamburger-icon" aria-hidden="true">
                    <span /><span /><span />
                  </span>
                )
              }
            </button>
          </div>
        </div>
      </div>

      {currentMegaMenu && (
        <div className="mega-menu-overlay" onMouseEnter={() => setActiveMenu(activeMenu)}>
          <div className="mega-menu-container">
            {currentMegaMenu.type === 'live-categories' && (
              <>
                <div className="mega-menu-sidebar">
                  <ul className="tree-sub-list">
                    {currentMegaMenu.categories.map((name) => (
                      <li key={name}>
                        <button
                          type="button"
                          className={`tree-sub-item ${activeSubCategory === name ? 'active' : ''}`}
                          onClick={() => openBrand(currentMegaMenu.brand, name)}
                          onMouseEnter={() => setActiveSubCategory(name)}
                        >{name}</button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mega-menu-content">
                  <div className="mega-product-grid">
                    {(currentMegaMenu.products[activeSubCategory] || []).map((prod) => (
                      <Link
                        key={prod.id}
                        to={productPath(prod.product)}
                        className="mega-product-card"
                        onClick={() => setActiveMenu(null)}
                      >
                        <div className="card-img-wrapper">
                          {prod.image && <img src={prod.image} alt={prod.title} className="card-product-img" />}
                        </div>
                        <div className="card-details">
                          {prod.badge && <div className="card-badge-row"><span className="card-badge">{prod.badge}</span></div>}
                          <h4 className="card-title">{prod.title}</h4>
                          {prod.sub && <p className="card-subtitle">{prod.sub}</p>}
                          <p className="card-price">{prod.price}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            )}
            {currentMegaMenu.type === 'tree-sidebar' && (
              <>
                <div className="mega-menu-sidebar">
                  {currentMegaMenu.tree.map((groupObj, gIdx) => {
                    const isGroupExpanded = expandedGroups[groupObj.group] !== false;
                    return (
                      <div key={gIdx} className="tree-group">
                        <button type="button" className="tree-group-header" onClick={() => toggleGroup(groupObj.group)}>
                          <span>{groupObj.group}</span>
                          {isGroupExpanded ? <ChevronUp size={16} className="chevron-accent" /> : <ChevronDown size={16} />}
                        </button>
                        {isGroupExpanded && (
                          <ul className="tree-sub-list">
                            {groupObj.items.map((subName, sIdx) => (
                              <li key={sIdx}>
                                <button
                                  type="button"
                                  className={`tree-sub-item ${activeSubCategory === subName ? 'active' : ''}`}
                                  onClick={() => openBrand('omri', groupObj.group)}
                                  onMouseEnter={() => setActiveSubCategory(subName)}
                                >{subName}</button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mega-menu-content">
                  <div className="mega-product-grid">
                    {(currentMegaMenu.products[activeSubCategory] || currentMegaMenu.products[Object.keys(currentMegaMenu.products)[0]] || []).map((prod) => (
                      <a key={prod.id} href="/omri" className="mega-product-card" onClick={(event) => { event.preventDefault(); openBrand('omri', currentMegaMenu.tree.find((group) => group.items.includes(activeSubCategory))?.group); }}>
                        <div className="card-img-wrapper"><img src={prod.image} alt={prod.title} className="card-product-img" /></div>
                        <div className="card-details">
                          <div className="card-badge-row"><span className="card-badge">{prod.badge}</span></div>
                          <h4 className="card-title">{prod.title}</h4>
                          <p className="card-subtitle">{prod.sub}</p>
                          <p className="card-price">{prod.price}</p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}
            {currentMegaMenu.type === 'multi-column-grid' && (
              <div className="multi-column-wrapper">
                <div className="columns-grid">
                  {currentMegaMenu.columns.map((col, colIdx) => (
                    <div key={colIdx} className="nav-column">
                      {col.groups.map((group, grpIdx) => (
                        <div key={grpIdx} className="column-group">
                          <h3 className="column-group-title">
                            <Link to={group.to} onClick={closeAllMenus}>{group.title}</Link>
                          </h3>
                          <ul className="column-link-list">
                            {group.items.map((item, itemIdx) => (
                              <li key={itemIdx}>
                                <Link to={item.to} className="column-link" onClick={closeAllMenus}>
                                  <span>{item.name}</span>
                                  {item.badge && <span className="inline-tag">{item.badge}</span>}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="featured-showcase-panel">
                  <div className="featured-header">
                    <Link to={currentMegaMenu.featured.to} className="featured-header-title" onClick={closeAllMenus}>
                      <span>{currentMegaMenu.featured.title}</span><ChevronRight size={16} />
                    </Link>
                  </div>
                  <div className="featured-2x2-grid">
                    {currentMegaMenu.featured.products.map((prod) => (
                      <Link key={prod.id} to={prod.to} className="featured-product-card" onClick={closeAllMenus}>
                        <div className="featured-card-img-wrapper"><img src={prod.image} alt={prod.title} className="featured-card-img" /></div>
                        <div className="featured-card-info">
                          <span className="card-badge">{prod.badge}</span>
                          <h4 className="featured-card-title">{prod.title}</h4>
                          <span className="featured-card-price">{prod.price}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {currentMegaMenu && <div className="mega-backdrop" />}
    </header>
  );

  const mobileOverlay = createPortal(
    <>
      <div
        className={`mob-menu ${mobileMenuOpen ? 'mob-menu--open' : ''}`}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="mob-menu__topbar">
          <button className="mob-menu__close" onClick={closeMobileMenu} aria-label="Cerrar menú">
            <X size={24} strokeWidth={1.6} />
          </button>
        </div>

        <div className="mob-menu__body">
          {!mobileSubMenu ? (
            <>
              <nav className="mob-menu__nav" aria-label="Navegación principal">
                {BRANDS.map((brand) => (
                  <div
                    key={brand.slug}
                    className={`mob-menu__item ${activeBrand === brand.slug ? 'mob-menu__item--active' : ''}`}
                  >
                    <Link to={catalogPath(brand.slug)} className="mob-menu__brand" onClick={closeMobileMenu}>
                      {brand.name}
                    </Link>
                    <button
                      type="button"
                      className="mob-menu__chevron-btn"
                      aria-label={`Categorías de ${brand.name}`}
                      onClick={() => setMobileSubMenu(brand.name)}
                    >
                      <ChevronRight size={20} className="mob-menu__chevron" strokeWidth={1.6} />
                    </button>
                  </div>
                ))}
              </nav>

              <nav className="mob-menu__secondary" aria-label="Navegación secundaria">
                {secondaryCategories.map((cat) => (
                  cat.to ? (
                    <Link key={cat.name} to={cat.to} className="mob-menu__secondary-link" onClick={closeMobileMenu}>
                      {cat.name}
                    </Link>
                  ) : (
                    <a key={cat.name} href={cat.href} className="mob-menu__secondary-link" onClick={closeMobileMenu}>
                      {cat.name}
                    </a>
                  )
                ))}
              </nav>

              <div className="mob-menu__cta-block">
                <p className="mob-menu__cta-text">
                  Hazte miembro de Omri para obtener los mejores productos, inspiración y novedades de tecnología y estilo. <strong>Más información</strong>
                </p>
                <div className="mob-menu__cta-buttons">
                  <button className="mob-menu__btn mob-menu__btn--primary">Únete</button>
                  <button className="mob-menu__btn mob-menu__btn--secondary">Iniciar sesión</button>
                </div>
              </div>

              <nav className="mob-menu__utility" aria-label="Utilidades">
                <button type="button" className="mob-menu__utility-link mob-menu__utility-link--button" onClick={openSearch}>
                  <Search size={18} strokeWidth={1.6} />
                  Buscar productos
                </button>
              </nav>
            </>
          ) : (
            <>
              <button className="mob-menu__back" onClick={() => setMobileSubMenu(null)} aria-label="Volver">
                <ChevronLeft size={20} strokeWidth={1.6} />
                <span>Menú</span>
              </button>

              <nav aria-label={`Categorías de ${mobileSubMenu}`}>
                <Link
                  to={catalogPath(mobileBrand.slug)}
                  className="mob-menu__item mob-menu__item--view-all"
                  onClick={closeMobileMenu}
                >
                  Ver todo {mobileSubMenu}
                </Link>
                {getMobileSubItems(mobileSubMenu).map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="mob-menu__sub-item mob-menu__item--button"
                    onClick={() => {
                      if (!item.to) {
                        openBrand(mobileBrand.slug, item.category || item.label);
                        return;
                      }
                      closeMobileMenu();
                      navigate(item.to);
                    }}
                  >
                    <div className="mob-menu__sub-item-text">
                      {item.category && <span className="mob-menu__sub-category">{item.category}</span>}
                      <span className="mob-menu__sub-label">{item.label}</span>
                    </div>
                    {item.badge && <span className="mob-menu__sub-badge">{item.badge}</span>}
                  </button>
                ))}
              </nav>
            </>
          )}
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="mob-menu__backdrop" onClick={closeMobileMenu} aria-hidden="true" />
      )}
    </>,
    document.body
  );

  return (
    <>
      {navbar}
      {mobileOverlay}
      {searchOpen && <SearchOverlay onClose={closeSearch} />}
    </>
  );
}
