import { availabilityOf } from '../lib/availability';

// Features and technical specifications dictionary for OMRI, Cubitt, and Casio products
export function getProductSpecsAndFeatures(product) {
  if (!product) return { features: [], specs: [] };

  // If already specified directly in the product object, prioritize that
  if (product.features && product.specifications) {
    return {
      features: product.features,
      specs: product.specifications,
    };
  }

  const titleLower = (product.title || '').toLowerCase();
  const brandLower = (product.brand || '').toLowerCase();
  const subTitleLower = (product.subTitle || '').toLowerCase();

  // 1. TERRA Special Edition
  if (titleLower.includes('terra special') || (titleLower.includes('terra') && titleLower.includes('special'))) {
    return {
      features: [
        'Bisel de titanio grado aeroespacial con detalles grabados de brújula en naranja táctico',
        'Pantalla táctil AMOLED Ultra-Bright de 1.43 pulgadas visible bajo luz solar directa',
        'Sistema de posicionamiento por satélite de doble banda y 5 constelaciones (GPS, GLONASS, Galileo, BeiDou, QZSS)',
        'Resistencia al agua certificada 5 ATM (hasta 50 metros de profundidad) apto para natación',
        'Monitoreo de salud 24/7: frecuencia cardíaca en tiempo real, saturación de oxígeno en sangre (SpO2) y estrés',
        'Batería de alto rendimiento con hasta 14 días de uso continuo y 32 horas en modo GPS activo',
        'Más de 100 modos deportivos con reconocimiento inteligente de entrenamiento',
        'Notificaciones de llamadas, mensajes de WhatsApp y alertas sincronizadas con tu smartphone'
      ],
      specs: [
        { label: 'Modelo', value: 'Cubitt TERRA Special Edition' },
        { label: 'Material de Caja', value: 'Titanio Grado 5 y Polímero reforzado de alta densidad' },
        { label: 'Pantalla', value: '1.43" AMOLED (466 × 466 px, 326 ppi) Always-On Display' },
        { label: 'Cristal', value: 'Cristal de zafiro sintético resistente a rayaduras' },
        { label: 'Resistencia al Agua', value: '5 ATM (50 metros / Sumergible)' },
        { label: 'Batería y Carga', value: '480 mAh Li-Po con carga magnética rápida en 75 min' },
        { label: 'Autonomía', value: 'Hasta 14 días en uso regular / 32 horas con GPS activo' },
        { label: 'Conectividad', value: 'Bluetooth 5.3 Low Energy + GPS de precisión' },
        { label: 'Sensores', value: 'PPG óptico de 6 canales, acelerómetro 3 ejes, brújula geomagnética, altímetro' },
        { label: 'Correa', value: 'Silicona táctica deportiva de 22 mm con hebilla de titanio' },
        { label: 'Compatibilidad', value: 'iOS 13.0 o superior / Android 8.0 o superior' },
        { label: 'Dimensiones y Peso', value: '46.5 × 46.5 × 12.2 mm | 48 gramos' }
      ]
    };
  }

  // 2. TERRA Standard
  if (titleLower.includes('terra')) {
    return {
      features: [
        'Caja táctica ultrarresistente diseñada para entrenamientos y aventuras al aire libre',
        'Pantalla AMOLED de 1.43" con colores vivos y modo Always-On personalizable',
        'Módulo GPS satelital independiente para registro preciso de rutas, ritmo y elevación',
        'Resistencia al agua 5 ATM (50 metros) para deportes acuáticos y clima adverso',
        'Sensores biométricos continuos: ritmo cardíaco, oxígeno SpO2, monitoreo de sueño y pasos',
        'Batería de larga duración: hasta 12 días de uso normal',
        'Correa deportiva de silicona suave hipoalergénica con sistema de intercambio rápido'
      ],
      specs: [
        { label: 'Modelo', value: 'Cubitt TERRA Tactical GPS' },
        { label: 'Material de Caja', value: 'Polímero reforzado con fibra de vidrio y bisel de acero' },
        { label: 'Pantalla', value: '1.43" AMOLED (466 × 466 px)' },
        { label: 'Resistencia', value: '5 ATM (50 metros)' },
        { label: 'Batería', value: '450 mAh con carga magnética' },
        { label: 'Autonomía', value: 'Hasta 12 días en uso mixto' },
        { label: 'Conectividad', value: 'Bluetooth 5.2 + GPS satelital' },
        { label: 'Compatibilidad', value: 'iOS y Android (Cubitt App)' },
        { label: 'Dimensiones', value: '46.0 × 46.0 × 12.5 mm' },
        { label: 'Peso', value: '46 gramos' }
      ]
    };
  }

  // 3. G-SHOCK Mudmaster / Tactical / GA-2100 / DW-5600
  if (titleLower.includes('g-shock') || titleLower.includes('mudmaster') || titleLower.includes('ga-2100') || titleLower.includes('dw-5600')) {
    return {
      features: [
        'Estructura Carbon Core Guard: fibra de carbono y resina para absorción extrema de impactos',
        'Resistencia al agua profesional de 20 BAR (200 metros) apto para buceo recreativo',
        'Doble luz LED Super Illuminator con persistencia lumínica para visibilidad en oscuridad total',
        'Hora mundial con 31 zonas horarias (48 ciudades) y cambio automático de horario de verano',
        'Cronómetro de 1/100 segundos con tiempo transcurrido, tiempo fraccionado y tiempo de 1.ª y 2.ª posiciones',
        '5 alarmas diarias independientes y señal horaria acústica',
        'Calendario completamente automático programado hasta el año 2099'
      ],
      specs: [
        { label: 'Colección', value: 'Casio G-SHOCK' },
        { label: 'Estructura', value: 'Carbon Core Guard resistente a caídas e impactos' },
        { label: 'Caja y Bisel', value: 'Resina fina reforzada con fibra de carbono' },
        { label: 'Cristal', value: 'Cristal mineral templado' },
        { label: 'Resistencia al Agua', value: '200 metros (20 BAR)' },
        { label: 'Duración de Pila', value: 'Aprox. 3 años en SR726W × 2' },
        { label: 'Precisión', value: '±15 segundos por mes' },
        { label: 'Dimensiones', value: '48.5 × 45.4 × 11.8 mm' },
        { label: 'Peso', value: '51 gramos' },
        { label: 'Garantía', value: '1 año de garantía oficial Casio internacional' }
      ]
    };
  }

  // 4. Edifice Steel Chronograph
  if (titleLower.includes('edifice') || subTitleLower.includes('acero') || subTitleLower.includes('zafiro')) {
    return {
      features: [
        'Cronógrafo deportivo de alta precisión con esfera multidimensional de 3 diales',
        'Caja maciza y brazalete forjado en acero inoxidable quirúrgico 316L',
        'Cristal de zafiro sintético con revestimiento antirreflejos de máxima resistencia a rayones',
        'Resistencia al agua de 100 metros (10 BAR) ideal para deportes y natación',
        'Agujas e índices con revestimiento fosforescente Neobrite de alta duración',
        'Bisel con escala taquimétrica para medición de velocidad instantánea'
      ],
      specs: [
        { label: 'Colección', value: 'Casio Edifice Classic Steel' },
        { label: 'Material de Caja', value: 'Acero inoxidable macizo 316L' },
        { label: 'Cristal', value: 'Cristal de zafiro antirreflejo' },
        { label: 'Resistencia al Agua', value: '100 metros (10 BAR)' },
        { label: 'Mecanismo', value: 'Cuarzo analógico japonés de precisión' },
        { label: 'Brazalete', value: 'Acero inoxidable con broche de una sola pulsación' },
        { label: 'Dimensiones', value: '50.0 × 44.6 × 12.4 mm' },
        { label: 'Peso', value: '154 gramos' }
      ]
    };
  }

  // 5. Casio Vintage
  if (titleLower.includes('vintage') || subTitleLower.includes('retro')) {
    return {
      features: [
        'Diseño icónico retro de los 80s con acabado metalizado pulido',
        'Pantalla digital multifunción con iluminación electro-luminiscente verde/azul',
        'Cronómetro digital de 1/100 de segundo con capacidad de hasta 60 minutos',
        'Alarma diaria audible y señal horaria a cada hora',
        'Cierre ajustable de presión que se adapta a cualquier tamaño de muñeca sin herramientas'
      ],
      specs: [
        { label: 'Colección', value: 'Casio Vintage Iconic Collection' },
        { label: 'Caja', value: 'Resina con recubrimiento metalizado PVD' },
        { label: 'Correa', value: 'Malla de acero inoxidable ajustable' },
        { label: 'Cristal', value: 'Resina acrílica' },
        { label: 'Resistencia al Agua', value: 'Water Resistant (salpicaduras y lluvia)' },
        { label: 'Batería', value: 'Pila de litio CR2016 con hasta 7 años de duración' },
        { label: 'Dimensiones', value: '38.6 × 36.3 × 9.6 mm' },
        { label: 'Peso', value: '49 gramos' }
      ]
    };
  }

  // 6. Generic Cubitt Smartwatches (Viva, Aura, Hero)
  if (brandLower === 'cubitt' || titleLower.includes('smartwatch') || titleLower.includes('viva') || titleLower.includes('aura')) {
    return {
      features: [
        'Pantalla táctil HD con bisel ultradelgado y amplia gama de colores',
        'Llamadas manos libres Bluetooth de alta definición y control por voz',
        'Monitoreo integral de salud: frecuencia cardíaca, saturación SpO2 y registro de sueño',
        'Más de 60 modos de ejercicio con métricas de calorías y distancia',
        'Resistencia al agua certificada para uso deportivo y natación',
        'Batería eficiente con autonomía de 7 a 10 días por carga completa'
      ],
      specs: [
        { label: 'Marca', value: 'Cubitt Smart Technologies' },
        { label: 'Pantalla', value: 'Pantalla HD táctil de cristal curvado' },
        { label: 'Conectividad', value: 'Bluetooth 5.2 LE' },
        { label: 'Batería', value: 'Batería de polímero de litio con carga magnética' },
        { label: 'Autonomía', value: '7 a 10 días según intensidad de uso' },
        { label: 'Compatibilidad', value: 'iOS 12.0+ y Android 7.0+' },
        { label: 'Garantía', value: '1 año de garantía oficial de fabricante' }
      ]
    };
  }

  // 7. General fallback
  return {
    features: [
      'Fabricado con materiales de alta calidad y estrictos controles de resistencia',
      'Diseño ergonómico pensado para confort y durabilidad en el día a día',
      'Garantía oficial y servicio postventa asegurado'
    ],
    specs: [
      { label: 'Categoría', value: product.category || 'General' },
      { label: 'Disponibilidad', value: product.inStock ? 'En stock inmediato' : availabilityOf(product).label },
      { label: 'Garantía', value: '1 año de garantía oficial' },
      { label: 'Envío', value: 'Despacho nacional en 3–5 días hábiles' }
    ]
  };
}
