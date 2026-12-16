import React, { useEffect } from 'react';
import {
  Check,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, whatsappUrl } from '../lib/contact';
import { Link } from '../lib/router';
import { applyMeta, infoPageMeta } from '../lib/seo';

const CONTACT_EMAIL = 'omrivzla@gmail.com';
const CONTACT_PHONE_DISPLAY = '+58 424-937-0299';
const OMRI_RIF = 'J-501184321';

const INFO_TABS = [
  { id: 'nosotros', label: 'Nosotros', to: '/nosotros' },
  { id: 'garantia', label: 'Garantía & Devoluciones', to: '/garantia' },
  { id: 'terminos', label: 'Términos de uso', to: '/terminos' },
  { id: 'privacidad', label: 'Política de privacidad', to: '/privacidad' },
];

const PAGE_HEADERS = {
  nosotros: {
    kicker: 'OMRI',
    title: 'Tecnología, relojería y diseño original en Venezuela.',
    lead: 'Somos distribuidores autorizados de Casio y Cubitt, y desarrollamos nuestra propia línea de accesorios Omri con garantía real respaldada con factura.',
    meta: `RIF ${OMRI_RIF} · Puerto Ordaz, Estado Bolívar`,
  },
  garantia: {
    kicker: 'ASISTENCIA',
    title: 'Garantía & Devoluciones',
    lead: 'Todos nuestros productos Casio y Cubitt son 100% originales y cuentan con 1 año de garantía por defectos de fábrica cubierto directamente con tu factura de compra.',
    meta: 'Garantía respaldada con factura · Envíos ZOOM a toda Venezuela',
  },
  terminos: {
    kicker: 'LEGAL',
    title: 'Términos de uso',
    lead: 'Condiciones claras de compra, precios a tasa oficial BCV, validación de Pago Móvil y envíos en omrivzla.com.',
    meta: `Omri · RIF ${OMRI_RIF} · Vigente 2026`,
  },
  privacidad: {
    kicker: 'LEGAL',
    title: 'Política de privacidad',
    lead: 'Cómo protegemos y utilizamos los datos personales que compartes al realizar un pedido en nuestra tienda oficial.',
    meta: `Omri · RIF ${OMRI_RIF} · Protección de datos`,
  },
};

function NosotrosContent() {
  return (
    <>
      <section className="info-section">
        <div className="info-pillars-grid">
          <div className="info-pillar-card">
            <span className="info-pillar-icon" aria-hidden="true">
              <ShieldCheck size={20} strokeWidth={1.8} />
            </span>
            <h3>Distribuidores autorizados</h3>
            <p>
              Comercializamos relojes <strong>Casio</strong> y tecnología <strong>Cubitt</strong>{' '}
              100% originales, con respaldo oficial.
            </p>
          </div>
          <div className="info-pillar-card">
            <span className="info-pillar-icon" aria-hidden="true">
              <Package size={20} strokeWidth={1.8} />
            </span>
            <h3>Garantía de 1 año</h3>
            <p>
              Tus relojes Casio y productos Cubitt cuentan con 1 año de garantía por defectos de
              fábrica cubierta con tu factura.
            </p>
          </div>
          <div className="info-pillar-card">
            <span className="info-pillar-icon" aria-hidden="true">
              <Truck size={20} strokeWidth={1.8} />
            </span>
            <h3>Envíos a todo el país</h3>
            <p>
              Retiro en agencias <strong>ZOOM</strong> en toda Venezuela (envío gratis a partir de
              $100 USD) y delivery en Puerto Ordaz.
            </p>
          </div>
        </div>
      </section>

      <section className="info-section">
        <h2>Quiénes somos</h2>
        <p>
          En <strong>Omri</strong> seleccionamos relojes, wearables y accesorios pensados para
          acompañarte todos los días. Creemos en una experiencia de compra transparente: precios
          claros en dólares y bolívares a tasa oficial BCV, inventario real y atención directa por
          WhatsApp antes y después de tu compra.
        </p>
        <p>
          Además de representar a marcas globales como <strong>Casio</strong> y{' '}
          <strong>Cubitt</strong>, desarrollamos nuestra propia línea <strong>Omri</strong>,
          enfocada en cargadores rápidos, cables y accesorios para el hogar con diseño minimalista y
          funcionalidad duradera.
        </p>
      </section>

      <section className="info-section">
        <h2>Nuestras tiendas en Puerto Ordaz</h2>
        <div className="info-stores-grid">
          <div className="info-store-card">
            <div className="info-store-card__head">
              <MapPin size={17} strokeWidth={2} aria-hidden="true" />
              <h3>Omri 1</h3>
            </div>
            <p className="info-placeholder">[Dirección exacta de Omri 1, Puerto Ordaz]</p>
            <p className="info-store-hours">
              Horario: <span className="info-placeholder">[Lunes a sábado, 9:00 a.m. – 6:00 p.m.]</span>
            </p>
          </div>

          <div className="info-store-card">
            <div className="info-store-card__head">
              <MapPin size={17} strokeWidth={2} aria-hidden="true" />
              <h3>Omri 2</h3>
            </div>
            <p className="info-placeholder">[Dirección exacta de Omri 2, Puerto Ordaz]</p>
            <p className="info-store-hours">
              Horario: <span className="info-placeholder">[Lunes a sábado, 9:00 a.m. – 6:00 p.m.]</span>
            </p>
          </div>
        </div>
      </section>

      <section className="info-section">
        <h2>Explora nuestras colecciones</h2>
        <div className="info-brand-links">
          <Link to="/casio" className="info-brand-btn">
            Ver catálogo Casio
          </Link>
          <Link to="/cubitt" className="info-brand-btn">
            Ver catálogo Cubitt
          </Link>
          <Link to="/omri" className="info-brand-btn">
            Ver línea Omri
          </Link>
        </div>
      </section>
    </>
  );
}

function GarantiaContent() {
  return (
    <>
      <section className="info-section">
        <div className="info-highlight-box">
          <div className="info-highlight-box__icon" aria-hidden="true">
            <ShieldCheck size={22} strokeWidth={2} />
          </div>
          <div>
            <h3>Cobertura con factura de compra</h3>
            <p>
              Las garantías de <strong>Casio</strong> y <strong>Cubitt</strong> cubren{' '}
              <strong>defectos de fábrica durante 1 año</strong> a partir de la fecha indicada en tu
              factura. Para accesorios marca <strong>Omri</strong> (cargadores, cables y difusores),
              la garantía por defectos de fábrica es de{' '}
              <span className="info-placeholder">[30 / 90 días]</span> con factura.
            </p>
          </div>
        </div>
      </section>

      <section className="info-section">
        <h2>¿Qué cubre la garantía?</h2>
        <ul className="info-check-list">
          <li>
            <Check size={15} strokeWidth={2.4} aria-hidden="true" />
            <span>
              Fallas de funcionamiento interno, defectos de manufactura o componentes defectuosos de
              origen.
            </span>
          </li>
          <li>
            <Check size={15} strokeWidth={2.4} aria-hidden="true" />
            <span>
              En smartwatches y audio Cubitt: fallas de fábrica en pantalla, sensores, batería o
              carga que no provengan de golpes, humedad indebida o cargadores inadecuados.
            </span>
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>¿Qué no cubre la garantía?</h2>
        <ul className="info-bullet-list">
          <li>Daños ocasionados por golpes, caídas, aplastamiento, rayaduras o mal uso.</li>
          <li>
            Daños por humedad o inmersión en modelos que no cuenten con resistencia al agua acorde
            al uso, o por accionar botones bajo el agua.
          </li>
          <li>
            Desgaste natural por uso normal (correas, pilas/baterías consumibles y acabados
            externos).
          </li>
          <li>Productos abiertos, reparados o manipulados por terceros no autorizados.</li>
          <li>Solicitudes sin la factura o comprobante de compra original.</li>
        </ul>
      </section>

      <section className="info-section">
        <h2>¿Cómo hacer válida una garantía?</h2>
        <ol className="info-step-list">
          <li>
            Escríbenos por <strong>WhatsApp ({CONTACT_PHONE_DISPLAY})</strong> o al correo{' '}
            <strong>{CONTACT_EMAIL}</strong>.
          </li>
          <li>
            Envía una foto legible de tu <strong>factura</strong>, el modelo o SKU del producto y
            una breve descripción (o video) de la falla presentada.
          </li>
          <li>
            Nuestro equipo evaluará el caso y te indicará cómo entregar el equipo en tienda (Puerto
            Ordaz) o enviarlo a través de agencia <strong>ZOOM</strong> para revisión técnica.
          </li>
          <li>
            De confirmarse el defecto de fábrica, procederemos con la reparación, el reemplazo por
            el mismo modelo o una nota de crédito por el valor facturado.
          </li>
        </ol>
      </section>

      <section className="info-section">
        <h2>Cambios y devoluciones</h2>
        <ul className="info-bullet-list">
          <li>
            Aceptamos cambios dentro de los{' '}
            <span className="info-placeholder">[5 / 7 días continuos]</span> siguientes a la
            recepción de tu pedido.
          </li>
          <li>
            El producto debe encontrarse <strong>sin uso</strong>, en perfectas condiciones, con
            todos sus accesorios, sellos, etiquetas, empaque original intacto y{' '}
            <strong>factura de compra</strong>.
          </li>
          <li>
            En cambios por preferencia personal (color o modelo), los costos de envío corren por
            cuenta del cliente. Si el cambio responde a un error de despacho o defecto de fábrica,{' '}
            <strong>Omri asume el envío</strong>.
          </li>
        </ul>
      </section>
    </>
  );
}

function TerminosContent() {
  return (
    <>
      <section className="info-section">
        <h2>1. Identificación y alcance</h2>
        <p>
          Al navegar y realizar pedidos en <strong>omrivzla.com</strong> aceptas estos términos y
          condiciones de <strong>Omri</strong> (RIF <strong>{OMRI_RIF}</strong>). Nos reservamos el
          derecho de actualizar estas condiciones cuando sea necesario; la versión vigente siempre
          estará disponible en esta página.
        </p>
      </section>

      <section className="info-section">
        <h2>2. Productos y disponibilidad</h2>
        <p>
          Todos los artículos publicados están sujetos a disponibilidad de inventario en nuestras
          tiendas. En el caso excepcional de que un producto se agote al momento de procesar tu
          pedido, nos comunicaremos de inmediato para ofrecerte un cambio o el reembolso íntegro.
        </p>
      </section>

      <section className="info-section">
        <h2>3. Precios y tasa de cambio</h2>
        <p>
          Los precios se muestran en dólares estadounidenses (USD) e incluyen IVA. El monto
          equivalente en bolívares (Bs.) se calcula automáticamente según la{' '}
          <strong>tasa oficial del Banco Central de Venezuela (BCV)</strong> vigente al momento de
          tu compra.
        </p>
      </section>

      <section className="info-section">
        <h2>4. Pagos y validación (Pago Móvil)</h2>
        <ul className="info-bullet-list">
          <li>
            Para completar tu compra debes transferir el <strong>monto exacto en bolívares</strong>{' '}
            indicado en el checkout.
          </li>
          <li>
            Los pagos se concilian automáticamente con <strong>Banco de Venezuela (BDV)</strong>{' '}
            verificando banco origen, teléfono pagador, últimos 6 dígitos de referencia y fecha
            (máximo 3 días anteriores).
          </li>
          <li>
            En caso de intermitencia temporal del servicio bancario, tu pedido queda registrado en
            estado <em>pendiente de verificación</em> y nuestro equipo valida el comprobante
            manualmente antes del despacho.
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>5. Envíos y entregas</h2>
        <ul className="info-bullet-list">
          <li>
            <strong>Envíos nacionales vía ZOOM (retiro en agencia):</strong> Cobro en destino en
            compras menores a <strong>$100 USD</strong>, y <strong>envío gratis</strong> a partir de{' '}
            <strong>$100 USD</strong>. Tiempo estimado de despacho:{' '}
            <span className="info-placeholder">[24 a 48 horas hábiles tras verificar el pago]</span>.
          </li>
          <li>
            <strong>Delivery en Puerto Ordaz:</strong> Disponible para entregas locales (gratis a
            partir de <strong>$100 USD</strong> o tarifa por coordinar).
          </li>
          <li>
            Es responsabilidad del cliente indicar correctamente su cédula/RIF, teléfono, dirección
            y agencia ZOOM de destino.
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>6. Garantía y devoluciones</h2>
        <p>
          Las condiciones de garantía de 1 año para Casio y Cubitt, así como las políticas de
          cambios y devoluciones, se detallan en nuestra sección de{' '}
          <Link to="/garantia" className="info-inline-link">
            Garantía &amp; Devoluciones
          </Link>
          .
        </p>
      </section>

      <section className="info-section">
        <h2>7. Propiedad intelectual</h2>
        <p>
          Las marcas Casio, G-SHOCK, EDIFICE y Cubitt pertenecen a sus respectivos fabricantes; Omri
          opera como distribuidor autorizado. Los textos, fotografías propias e identidad visual de
          Omri están protegidos y no pueden reproducirse sin autorización.
        </p>
      </section>
    </>
  );
}

function PrivacidadContent() {
  return (
    <>
      <section className="info-section">
        <h2>1. Datos que recopilamos</h2>
        <p>
          Al realizar un pedido en <strong>omrivzla.com</strong> recopilamos únicamente la
          información necesaria para procesar tu compra: nombre y apellido, cédula o RIF, correo
          electrónico, teléfono de contacto, dirección de entrega o agencia ZOOM seleccionada y los
          datos de referencia de tu Pago Móvil. Si marcas la casilla opcional de novedades, también
          registramos tu preferencia de suscripción.
        </p>
      </section>

      <section className="info-section">
        <h2>2. Finalidad del uso de tus datos</h2>
        <ul className="info-bullet-list">
          <li>Validar tu Pago Móvil de forma segura contra el Banco de Venezuela.</li>
          <li>Emitir tu factura fiscal y respaldar tu garantía de compra.</li>
          <li>Coordinar el envío nacional vía Grupo ZOOM o el delivery local en Puerto Ordaz.</li>
          <li>Informarte sobre el estado de tu pedido y brindarte atención postventa.</li>
          <li>
            Enviarte novedades y lanzamientos <strong>únicamente</strong> si diste tu consentimiento
            expreso.
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>3. Compartición con terceros</h2>
        <p>
          No vendemos, alquilamos ni cedemos tu información personal. Solo compartimos los datos
          estrictamente necesarios para completar tu compra con:
        </p>
        <ul className="info-bullet-list">
          <li>
            <strong>Banco de Venezuela (BDV):</strong> datos de referencia para conciliar tu Pago
            Móvil.
          </li>
          <li>
            <strong>Grupo ZOOM:</strong> nombre, cédula, teléfono y agencia destino para emitir la
            guía de encomienda.
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>4. Almacenamiento y seguridad</h2>
        <p>
          Tu carrito se guarda localmente en tu navegador (<code>localStorage</code>) para que no
          pierdas tu selección al navegar. Los pedidos y datos de facturación se almacenan en
          servidores con acceso restringido exclusivamente al personal autorizado de Omri.
        </p>
      </section>

      <section className="info-section">
        <h2>5. Tus derechos</h2>
        <p>
          Puedes solicitar la actualización, corrección o eliminación de tus datos, así como darte
          de baja de comunicaciones comerciales en cualquier momento escribiendo a{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="info-inline-link">
            {CONTACT_EMAIL}
          </a>{' '}
          o por WhatsApp al <strong>{CONTACT_PHONE_DISPLAY}</strong>.
        </p>
      </section>
    </>
  );
}

export default function InfoPage({ page }) {
  const header = PAGE_HEADERS[page] || PAGE_HEADERS.nosotros;
  const whatsappHref = whatsappUrl(
    page === 'garantia'
      ? 'Hola Omri, tengo una consulta sobre garantía o devoluciones.'
      : 'Hola Omri, quisiera hacer una consulta.',
  );

  useEffect(() => {
    applyMeta(infoPageMeta(page));
  }, [page]);

  return (
    <main className="info-page">
      <div className="info-container">
        <nav className="catalog-breadcrumbs" aria-label="Miga de pan">
          <Link to="/" className="catalog-crumb-link">
            Inicio
          </Link>
          <span className="catalog-crumb-divider">/</span>
          <span className="catalog-crumb-current">{header.title}</span>
        </nav>

        <header className="info-header">
          <span className="info-kicker">{header.kicker}</span>
          <h1 className="info-title">{header.title}</h1>
          <p className="info-lead">{header.lead}</p>
          <p className="info-meta">{header.meta}</p>
        </header>

        <nav className="info-tabs" aria-label="Secciones informativas">
          {INFO_TABS.map((tab) => (
            <Link
              key={tab.id}
              to={tab.to}
              className={`info-tab ${page === tab.id ? 'is-active' : ''}`}
              aria-current={page === tab.id ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <article className="info-body">
          {page === 'nosotros' && <NosotrosContent />}
          {page === 'garantia' && <GarantiaContent />}
          {page === 'terminos' && <TerminosContent />}
          {page === 'privacidad' && <PrivacidadContent />}
        </article>

        <aside className="info-contact-card" aria-label="Canales de atención">
          <div className="info-contact-card__copy">
            <h2>¿Tienes alguna duda?</h2>
            <p>
              Nuestro equipo te atiende directamente por WhatsApp, Instagram ({INSTAGRAM_HANDLE}) o
              correo electrónico.
            </p>
          </div>
          <div className="info-contact-card__actions">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="info-contact-btn is-primary"
            >
              <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
              <span>Escribir por WhatsApp</span>
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`} className="info-contact-btn">
              <Mail size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>{CONTACT_EMAIL}</span>
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="info-contact-btn"
            >
              <span>Instagram {INSTAGRAM_HANDLE}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
