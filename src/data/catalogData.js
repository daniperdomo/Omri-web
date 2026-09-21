// Catalog database for Casio, Cubitt, and Omri brands
export const BRANDS_DATA = {
  casio: {
    name: 'Casio',
    slug: 'casio',
    logo: '/casio_ga2100.png',
    tagline: 'Resistencia legendaria, precisión de ingeniería japonesa y diseño atemporal.',
    subcategories: ['Todos', 'G-SHOCK', 'Edifice', 'Vintage', 'Para caballeros', 'Para damas'],
    // Compact model strip replacing the gigantic banner
    modelsStrip: [
      { id: 'ga2100', name: 'GA-2100 Octagon', image: '/casio_ga2100.png', category: 'G-SHOCK' },
      { id: 'dw5600', name: 'DW-5600 Solar', image: '/gshock.png', category: 'G-SHOCK' },
      { id: 'mudmaster', name: 'Mudmaster Tactical', image: '/casio_ga2100.png', category: 'G-SHOCK' },
      { id: 'edifice', name: 'Edifice Steel', image: '/casio_edifice.png', category: 'Edifice' },
      { id: 'vintage', name: 'Vintage Gold', image: '/casio_vintage.png', category: 'Vintage' }
    ],
    products: [
      {
        id: 'casio-1',
        brand: 'casio',
        category: 'G-SHOCK',
        title: 'G-SHOCK GA-2100 Octagon',
        subTitle: 'Estructura Carbon Core Guard 20BAR',
        price: 129.00,
        priceFormatted: '$129.00 USD',
        badge: 'Lo más vendido',
        badgeType: 'popular',
        inStock: true,
        image: '/casio_ga2100.png',
        colors: null
      },
      {
        id: 'casio-2',
        brand: 'casio',
        category: 'G-SHOCK',
        title: 'G-SHOCK DW-5600 Solar Classic',
        subTitle: 'Carga Tough Solar y resistencia extrema',
        price: 110.00,
        priceFormatted: '$110.00 USD',
        badge: 'SOLAR',
        badgeType: 'feature',
        inStock: true,
        image: '/gshock.png',
        colors: null
      },
      {
        id: 'casio-3',
        brand: 'casio',
        category: 'G-SHOCK',
        title: 'G-SHOCK Mudmaster Tactical Master',
        subTitle: 'Triple Sensor: Altímetro, Barómetro y Brújula',
        price: 340.00,
        priceFormatted: '$340.00 USD',
        badge: 'GPS',
        badgeType: 'tech',
        inStock: true,
        image: '/casio_ga2100.png',
        colors: null
      },
      {
        id: 'casio-4',
        brand: 'casio',
        category: 'Edifice',
        title: 'Casio Edifice Steel Chronograph',
        subTitle: 'Caja maciza de acero y cristal de zafiro',
        price: 185.00,
        priceFormatted: '$185.00 USD',
        badge: 'ACERO',
        badgeType: 'material',
        inStock: true,
        image: '/casio_edifice.png',
        colors: null
      },
      {
        id: 'casio-5',
        brand: 'casio',
        category: 'Vintage',
        title: 'Casio Vintage Iconic Gold Edition',
        subTitle: 'Digital retro con iluminador electro-luminiscente',
        price: 75.00,
        priceFormatted: '$75.00 USD',
        badge: 'ICONIC',
        badgeType: 'popular',
        inStock: true,
        image: '/casio_vintage.png',
        colors: null
      },
      {
        id: 'casio-6',
        brand: 'casio',
        category: 'Para caballeros',
        title: 'Casio Heavy Duty Chrono 100M',
        subTitle: 'Cronógrafo deportivo resistente al agua 100m',
        price: 95.00,
        priceFormatted: '$95.00 USD',
        badge: 'Nuevo',
        badgeType: 'new',
        inStock: false,
        image: '/casio_edifice.png',
        colors: null
      },
      {
        id: 'casio-7',
        brand: 'casio',
        category: 'Para damas',
        title: 'Casio Baby-G Pastel Pink Edition',
        subTitle: 'Diseño compacto y amortiguación integral',
        price: 99.00,
        priceFormatted: '$99.00 USD',
        badge: 'PASTEL',
        badgeType: 'feature',
        inStock: true,
        image: '/casio_vintage.png',
        colors: null
      },
      {
        id: 'casio-8',
        brand: 'casio',
        category: 'Para damas',
        title: 'Casio Sheen Minimalist Sapphire',
        subTitle: 'Esfera nacarada con cristal de zafiro antirreflejo',
        price: 140.00,
        priceFormatted: '$140.00 USD',
        badge: 'LUXURY',
        badgeType: 'material',
        inStock: true,
        image: '/casio_edifice.png',
        colors: null
      }
    ]
  },

  cubitt: {
    name: 'Cubitt',
    slug: 'cubitt',
    logo: '/cubitt_smartwatch.png',
    tagline: 'Tecnología inteligente y diseño premium para acompañar cada uno de tus movimientos.',
    subcategories: ['Todos', 'Smartwatches', 'Audio', 'Termos', 'Básculas', 'Accesorios'],
    // Compact model strip replacing the gigantic banner (inspired by reference image 2)
    modelsStrip: [
      { id: 'aura-pro-2', name: 'Aura Pro 2', image: '/cubitt_smartwatch.png', category: 'Smartwatches' },
      { id: 'aura-2', name: 'Aura 2', image: '/cubitt_smartwatch.png', category: 'Smartwatches' },
      { id: 'viva-pro-2', name: 'Viva Pro 2', image: '/vivap2.png', category: 'Smartwatches' },
      { id: 'viva-2', name: 'Viva 2', image: '/vivap2.png', category: 'Smartwatches' },
      { id: 'hero-gen4', name: 'Hero Gen4', image: '/terra_black.jpg', category: 'Smartwatches' }
    ],
    products: [
      {
        id: 'cubitt-1',
        brand: 'cubitt',
        category: 'Smartwatches',
        title: 'TERRA Special Edition',
        subTitle: 'Bisel de titanio con detalles de brújula naranja',
        price: 207.00,
        priceFormatted: '$207.00 USD',
        badge: 'Edición Especial',
        badgeType: 'tech',
        inStock: true,
        image: '/terra_special.jpg',
        // As in the reference image, TERRA Special Edition has no color swatches
        colors: null
      },
      {
        id: 'cubitt-2',
        brand: 'cubitt',
        category: 'Smartwatches',
        title: 'TERRA',
        baseTitle: 'TERRA',
        subTitle: 'Reloj táctico GPS con pantalla AMOLED y resistencia 50M',
        price: 189.00,
        priceFormatted: '$189.00 USD',
        badge: 'GPS',
        badgeType: 'tech',
        inStock: true,
        image: '/terra_black.jpg',
        // Interactive color options matching reference image 1!
        colors: [
          {
            id: 'black',
            name: 'Obsidian Black',
            hex: '#1D1D1F',
            image: '/terra_black.jpg'
          },
          {
            id: 'green',
            name: 'Military Green',
            hex: '#4A5B3E',
            image: '/terra_green.jpg'
          },
          {
            id: 'tan',
            name: 'Sand Tan',
            hex: '#B89B74',
            image: '/terra_tan.jpg'
          },
          {
            id: 'stone',
            name: 'Cream Stone',
            hex: '#DDD6C6',
            image: '/terra_stone.jpg'
          }
        ]
      },
      {
        id: 'cubitt-3',
        brand: 'cubitt',
        category: 'Smartwatches',
        title: 'Cubitt Viva Pro 2',
        baseTitle: 'Cubitt Viva Pro 2',
        subTitle: 'Monitoreo de salud continuo y más de 60 modos deportivos',
        price: 99.00,
        priceFormatted: '$99.00 USD',
        badge: 'GPS',
        badgeType: 'tech',
        inStock: true,
        image: '/vivap2.png',
        colors: [
          {
            id: 'black',
            name: 'Jet Black',
            hex: '#191919',
            image: '/vivap2.png'
          },
          {
            id: 'navy',
            name: 'Navy Blue',
            hex: '#1E2D4A',
            image: '/vivap2.png'
          },
          {
            id: 'rose',
            name: 'Rose Gold',
            hex: '#D19A82',
            image: '/vivap2.png'
          }
        ]
      },
      {
        id: 'cubitt-4',
        brand: 'cubitt',
        category: 'Smartwatches',
        title: 'Cubitt Aura Pro 2 AMOLED',
        baseTitle: 'Cubitt Aura Pro 2',
        subTitle: 'Bisel pulido ultradelgado con llamadas Bluetooth HD',
        price: 119.00,
        priceFormatted: '$119.00 USD',
        badge: 'NUEVO',
        badgeType: 'new',
        inStock: true,
        image: '/cubitt_smartwatch.png',
        colors: [
          {
            id: 'black',
            name: 'Obsidian Black',
            hex: '#1F2023',
            image: '/cubitt_smartwatch.png'
          },
          {
            id: 'silver',
            name: 'Silver Mist',
            hex: '#C6CBD2',
            image: '/cubitt_smartwatch.png'
          }
        ]
      },
      {
        id: 'cubitt-5',
        brand: 'cubitt',
        category: 'Smartwatches',
        title: 'Hero Gen4 Sport Edition',
        subTitle: 'Diseñado para jóvenes y atletas de alto rendimiento',
        price: 79.00,
        priceFormatted: '$79.00 USD',
        badge: 'New',
        badgeType: 'new',
        inStock: true,
        image: '/terra_black.jpg',
        // Single colorway as in reference image
        colors: null
      },
      {
        id: 'cubitt-6',
        brand: 'cubitt',
        category: 'Termos',
        title: 'Cubitt Hydro Bottle 32oz',
        baseTitle: 'Cubitt Hydro Bottle',
        subTitle: 'Aislamiento al vacío térmico 24h frío / 12h calor',
        price: 35.00,
        priceFormatted: '$35.00 USD',
        badge: 'MÁS VENDIDO',
        badgeType: 'popular',
        inStock: true,
        image: '/cubitt_bottle.png',
        colors: [
          {
            id: 'black',
            name: 'Matte Obsidian',
            hex: '#222222',
            image: '/cubitt_bottle.png'
          },
          {
            id: 'green',
            name: 'Forest Olive',
            hex: '#3D503A',
            image: '/cubitt_bottle.png'
          },
          {
            id: 'cream',
            name: 'Pastel Chalk',
            hex: '#EAE5D9',
            image: '/cubitt_bottle.png'
          }
        ]
      },
      {
        id: 'cubitt-7',
        brand: 'cubitt',
        category: 'Termos',
        title: 'Cubitt Travel Tumbler 20oz',
        subTitle: 'Acero inoxidable 18/8 con tapa hermética antifugas',
        price: 29.00,
        priceFormatted: '$29.00 USD',
        badge: null,
        badgeType: null,
        inStock: false,
        image: '/cubitt_bottle.png',
        colors: null
      },
      {
        id: 'cubitt-8',
        brand: 'cubitt',
        category: 'Audio',
        title: 'Cubitt Wireless Earbuds Pro',
        subTitle: 'Cancelación activa de ruido y controladores de 12mm',
        price: 59.00,
        priceFormatted: '$59.00 USD',
        badge: 'NUEVO',
        badgeType: 'new',
        inStock: true,
        image: '/drop3_earbuds.png',
        colors: null
      }
    ]
  },

  omri: {
    name: 'Omri',
    slug: 'omri',
    logo: '/isotipo-negro-omri.png',
    tagline: 'Minimalismo funcional, ecosistema unificado y materiales premium de alta fidelidad.',
    subcategories: ['Todos', 'Energía', 'Wearables', 'Audio', 'Móviles', 'Lifestyle'],
    modelsStrip: [
      { id: 'charger', name: 'Omri Power 3-in-1', image: '/omri_charger.png', category: 'Energía' },
      { id: 'aura-phone', name: 'Aura X1 Titanium', image: '/drop2_phone.png', category: 'Móviles' },
      { id: 'buds', name: 'Buds Pro 2', image: '/drop3_earbuds.png', category: 'Audio' },
      { id: 'speaker', name: 'Soundbeam Max', image: '/drop4_speaker.png', category: 'Audio' },
      { id: 'techwear', name: 'Urban Techwear', image: '/drop1_lifestyle.png', category: 'Lifestyle' }
    ],
    products: [
      {
        id: 'omri-1',
        brand: 'omri',
        category: 'Energía',
        title: 'Cargador Magnético Omri Power 3-en-1',
        subTitle: 'Carga ultrarrápida 25W simultánea para iPhone, Apple Watch y AirPods',
        price: 89.00,
        priceFormatted: '$89.00 USD',
        badge: 'FLAGSHIP',
        badgeType: 'popular',
        inStock: true,
        image: '/omri_charger.png',
        colors: null
      },
      {
        id: 'omri-2',
        brand: 'omri',
        category: 'Lifestyle',
        title: 'OMRI Urban Techwear Jacket',
        subTitle: 'Membrana impermeable transpirable con costuras termoselladas',
        price: 145.00,
        priceFormatted: '$145.00 USD',
        badge: 'NUEVO',
        badgeType: 'new',
        inStock: true,
        image: '/drop1_lifestyle.png',
        colors: null
      },
      {
        id: 'omri-3',
        brand: 'omri',
        category: 'Móviles',
        title: 'Aura X1 Titanium Smartphone',
        subTitle: 'Cuerpo de titanio aeroespacial con sensor cinematográfico 50MP',
        price: 899.00,
        priceFormatted: '$899.00 USD',
        badge: 'PRO',
        badgeType: 'tech',
        inStock: true,
        image: '/drop2_phone.png',
        colors: null
      },
      {
        id: 'omri-4',
        brand: 'omri',
        category: 'Audio',
        title: 'OMRI Buds Pro 2 ANC',
        subTitle: 'Audio espacial 360° con cancelación inteligente de ruido 45dB',
        price: 129.00,
        priceFormatted: '$129.00 USD',
        badge: 'DESTACADO',
        badgeType: 'popular',
        inStock: true,
        image: '/drop3_earbuds.png',
        colors: null
      },
      {
        id: 'omri-5',
        brand: 'omri',
        category: 'Audio',
        title: 'OMRI Soundbeam Max 360° Speaker',
        subTitle: 'Batería de 24 horas y certificación de resistencia al agua IP67',
        price: 159.00,
        priceFormatted: '$159.00 USD',
        badge: 'AUDIO HD',
        badgeType: 'feature',
        inStock: true,
        image: '/drop4_speaker.png',
        colors: null
      },
      {
        id: 'omri-6',
        brand: 'omri',
        category: 'Lifestyle',
        title: 'Omri Smart Aroma Diffuser Pro',
        subTitle: 'Nebulización ultrasónica inteligente con control Wi-Fi',
        price: 65.00,
        priceFormatted: '$65.00 USD',
        badge: null,
        badgeType: null,
        inStock: false,
        image: '/omri_diffuser.png',
        colors: null
      }
    ]
  }
};
