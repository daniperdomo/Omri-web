import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { availabilityOf, defaultVariant } from '../lib/availability';
import {
  BDV_BANK_RE,
  BDV_CEDULA_RE,
  BDV_PHONE_RE,
  DEFAULT_BDV_BANK_LABEL,
  DEFAULT_BDV_DESTINATION_PHONE,
  DOC_TYPES,
  PHONE_PREFIXES,
  VE_BANKS,
  VE_BANK_MAP,
  caracasDateString,
  diffCalendarDays,
  extractBdvReference,
  formatVePhoneDisplay,
  normalizeVeCedula,
  normalizeVePhone,
  shiftYmdDays,
} from '../lib/bdv';
import { FREE_SHIPPING_USD, clearCart, openCart, useCart } from '../lib/cart';
import { findProductBySlug, useCatalog, useSiteSettings } from '../lib/catalog';
import { fetchCheckoutConfig, submitWebCheckout } from '../lib/checkoutApi';
import { whatsappUrl } from '../lib/contact';
import { formatBcvRate, formatVes } from '../lib/productMeta';
import { Link, navigate } from '../lib/router';
import { applyMeta, formatUsd, homeMeta } from '../lib/seo';
import {
  fetchZoomCiudades,
  fetchZoomEstados,
  fetchZoomOficinas,
  toTitleCaseEs,
} from '../lib/zoom';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function CheckoutPage() {
  const { items, note: cartNote } = useCart();
  const catalog = useCatalog();
  const settings = useSiteSettings();

  useEffect(() => {
    applyMeta({
      ...homeMeta(),
      title: 'Finalizar compra | Omri',
      description: 'Completa tu pedido en Omri con envío ZOOM a toda Venezuela y Pago Móvil.',
    });
  }, []);

  // Server-authoritative checkout configuration (live BCV rate, BDV destination, live stock)
  const [serverConfig, setServerConfig] = useState({
    loading: true,
    error: '',
    rate: null,
    rateSource: null,
    payment: null,
    bdvEnabled: true,
    bdvEnvironment: 'prod',
    itemsStatus: null,
  });
  const [configReloadTick, setConfigReloadTick] = useState(0);
  const [submitUnavailable, setSubmitUnavailable] = useState([]);

  const hydratedItems = useMemo(() => {
    const serverLineByKey = new Map();
    for (const line of serverConfig.itemsStatus?.lines || []) {
      for (const k of line.keys || []) serverLineByKey.set(k, line);
    }

    return items.map((item) => {
      const live =
        catalog.status === 'ready' ? findProductBySlug(catalog.data, item.slug) : null;
      const liveVariant = live
        ? live.variants?.find(
            (v) =>
              (item.variantId && v.id === item.variantId) ||
              (item.colorId && v.id === item.colorId) ||
              (item.sku && v.sku === item.sku),
          ) ||
          defaultVariant(live) ||
          live.variants?.[0] ||
          null
        : null;
      const serverLine = serverLineByKey.get(item.key) || null;
      const unitUsd = serverLine
        ? Number(serverLine.unitPriceUsd)
        : live
          ? Number(live.price)
          : Number(item.priceUsd);
      const lineUsd = round2(unitUsd * item.quantity);
      const catalogStatus =
        catalog.status === 'ready'
          ? live
            ? availabilityOf(live, liveVariant)
            : { key: 'agotado', label: 'No disponible' }
          : { key: 'disponible', label: 'Disponible' };
      const available = serverLine ? serverLine.available : catalogStatus.key === 'disponible';
      const unavailableReason = serverLine?.reason || (!available ? catalogStatus.label : null);

      return {
        ...item,
        variantId: serverLine?.variantId || item.variantId || liveVariant?.id || null,
        sku: serverLine?.sku || item.sku || liveVariant?.sku || null,
        unitUsd,
        lineUsd,
        available,
        unavailableReason,
      };
    });
  }, [items, catalog, serverConfig.itemsStatus]);

  const itemsSignature = useMemo(
    () =>
      hydratedItems
        .map((i) => `${i.key}:${i.variantId || ''}:${i.sku || ''}:${i.quantity}`)
        .join('|'),
    [hydratedItems],
  );

  // Validation & submission state (declared early so config effect skips after submission)
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState(null);

  const reloadServerConfig = useCallback(() => {
    setConfigReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (submittedOrder || items.length === 0) return undefined;
    let active = true;
    setServerConfig((prev) => ({ ...prev, loading: true, error: '' }));
    setSubmitUnavailable([]);

    fetchCheckoutConfig(hydratedItems).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setServerConfig((prev) => ({
          ...prev,
          loading: false,
          error: res.message || 'No pudimos sincronizar la tasa oficial BCV ni el inventario.',
        }));
        return;
      }
      setServerConfig({
        loading: false,
        error: '',
        rate: Number.isFinite(Number(res.rate)) && Number(res.rate) > 0 ? Number(res.rate) : null,
        rateSource: res.rateSource || null,
        payment: res.payment || null,
        bdvEnabled: Boolean(res.bdvEnabled),
        bdvEnvironment: res.bdvEnvironment || 'prod',
        itemsStatus: res.itemsStatus || null,
      });
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsSignature, configReloadTick, Boolean(submittedOrder)]);

  const rate =
    serverConfig.rate ?? (catalog.status === 'ready' ? catalog.data.rate : null);

  const totalItems = useMemo(
    () => hydratedItems.reduce((sum, item) => sum + item.quantity, 0),
    [hydratedItems],
  );

  const subtotalUsd = useMemo(
    () => round2(hydratedItems.reduce((sum, item) => sum + item.lineUsd, 0)),
    [hydratedItems],
  );

  const subtotalVes = rate ? round2(subtotalUsd * rate) : null;
  const qualifiesFreeShipping = subtotalUsd >= FREE_SHIPPING_USD;

  const unavailableItems = useMemo(() => {
    if (submitUnavailable.length > 0) return submitUnavailable;
    if (serverConfig.itemsStatus?.unavailable?.length > 0) {
      return serverConfig.itemsStatus.unavailable;
    }
    return hydratedItems
      .filter((item) => !item.available)
      .map((item) => ({
        key: item.key,
        title: item.colorName ? `${item.displayTitle} (${item.colorName})` : item.displayTitle,
        reason: item.unavailableReason || 'Agotado actualmente.',
      }));
  }, [submitUnavailable, serverConfig.itemsStatus, hydratedItems]);

  // Caracas date window enforced by BDV P2C API (today or up to 3 days back)
  const todayCaracas = useMemo(() => caracasDateString(), []);
  const minPaymentDate = useMemo(() => shiftYmdDays(todayCaracas, -3), [todayCaracas]);

  // Mobile summary accordion
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // 1. Contact state
  const [email, setEmail] = useState('');
  const [docType, setDocType] = useState('V');
  const [docNumber, setDocNumber] = useState('');
  const [phonePrefix, setPhonePrefix] = useState('0424');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showCompany, setShowCompany] = useState(false);
  const [company, setCompany] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  // 2. Delivery state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [showApartment, setShowApartment] = useState(false);
  const [apartment, setApartment] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Live ZOOM Venezuela API state
  const [states, setStates] = useState([]);
  const [selectedStateId, setSelectedStateId] = useState('');
  const [cities, setCities] = useState([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [selectedCityId, setSelectedCityId] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [offices, setOffices] = useState([]);
  const [loadingOffices, setLoadingOffices] = useState(false);
  const [selectedOfficeId, setSelectedOfficeId] = useState('');
  const [customOffice, setCustomOffice] = useState('');

  // 3. Shipping method ('zoom' | 'delivery-pzo')
  const [shippingMethod, setShippingMethod] = useState('zoom');

  // 4. BDV Pago Móvil Reconciliation state (matches bdv-conciliar / API BDV P2C)
  const [pmBankCode, setPmBankCode] = useState('');
  const [pmPhonePrefix, setPmPhonePrefix] = useState('0424');
  const [pmPhoneNumber, setPmPhoneNumber] = useState('');
  const [pmPhoneTouched, setPmPhoneTouched] = useState(false);
  const [pmCedulaType, setPmCedulaType] = useState('V');
  const [pmCedulaNumber, setPmCedulaNumber] = useState('');
  const [pmCedulaTouched, setPmCedulaTouched] = useState(false);
  const [pmReference, setPmReference] = useState('');
  const [pmDate, setPmDate] = useState(todayCaracas);
  const [copiedField, setCopiedField] = useState('');

  // Load ZOOM states on mount
  useEffect(() => {
    let active = true;
    fetchZoomEstados().then((list) => {
      if (active) setStates(list);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load ZOOM cities whenever state changes
  useEffect(() => {
    if (!selectedStateId) {
      setCities([]);
      setSelectedCityId('');
      setOffices([]);
      setSelectedOfficeId('');
      return undefined;
    }
    let active = true;
    setLoadingCities(true);
    setCities([]);
    setSelectedCityId('');
    setOffices([]);
    setSelectedOfficeId('');

    fetchZoomCiudades(selectedStateId).then((list) => {
      if (!active) return;
      setCities(list);
      if (list.length === 1) {
        setSelectedCityId(String(list[0].id));
      }
      setLoadingCities(false);
    });
    return () => {
      active = false;
    };
  }, [selectedStateId]);

  // Load ZOOM offices whenever city changes
  useEffect(() => {
    if (!selectedCityId) {
      setOffices([]);
      setSelectedOfficeId('');
      return undefined;
    }
    let active = true;
    setLoadingOffices(true);
    setOffices([]);
    setSelectedOfficeId('');

    fetchZoomOficinas(selectedCityId).then((list) => {
      if (!active) return;
      setOffices(list);
      if (list.length > 0) {
        setSelectedOfficeId(String(list[0].id));
      }
      setLoadingOffices(false);
    });
    return () => {
      active = false;
    };
  }, [selectedCityId]);

  const selectedState = useMemo(
    () => states.find((s) => String(s.id) === String(selectedStateId)) || null,
    [states, selectedStateId],
  );
  const selectedCity = useMemo(
    () => cities.find((c) => String(c.id) === String(selectedCityId)) || null,
    [cities, selectedCityId],
  );
  const selectedOffice = useMemo(
    () => offices.find((o) => String(o.id) === String(selectedOfficeId)) || null,
    [offices, selectedOfficeId],
  );

  // Delivery in Puerto Ordaz when Bolívar / Puerto Ordaz is selected
  const isPuertoOrdaz = useMemo(() => {
    const cityName = (selectedCity?.name || customCity || '').toUpperCase();
    return Number(selectedStateId) === 22 && (cityName.includes('PUERTO ORDAZ') || cityName === '');
  }, [selectedStateId, selectedCity, customCity]);

  useEffect(() => {
    if (!isPuertoOrdaz && shippingMethod === 'delivery-pzo') {
      setShippingMethod('zoom');
    }
  }, [isPuertoOrdaz, shippingMethod]);

  // Keep payer cédula/phone synced with Contact unless user edits them directly
  useEffect(() => {
    if (!pmCedulaTouched) {
      setPmCedulaType(docType);
      setPmCedulaNumber(docNumber);
    }
  }, [docType, docNumber, pmCedulaTouched]);

  useEffect(() => {
    if (!pmPhoneTouched) {
      setPmPhonePrefix(phonePrefix);
      setPmPhoneNumber(phoneNumber);
    }
  }, [phonePrefix, phoneNumber, pmPhoneTouched]);

  // Omri BDV Pago Móvil destination account (live from erp_settings + site_settings via web-checkout)
  const siteSettings = settings.status === 'ready' ? settings.data : {};
  const omriPm = {
    bank: serverConfig.payment?.bank || siteSettings.pago_movil_bank || DEFAULT_BDV_BANK_LABEL,
    phoneRaw: normalizeVePhone(
      serverConfig.payment?.phone || siteSettings.pago_movil_phone || DEFAULT_BDV_DESTINATION_PHONE,
    ),
    phoneDisplay: formatVePhoneDisplay(
      serverConfig.payment?.phone || siteSettings.pago_movil_phone || DEFAULT_BDV_DESTINATION_PHONE,
    ),
    rif: serverConfig.payment?.rif || siteSettings.pago_movil_rif || '',
  };

  const exactVesCopyValue = subtotalVes != null ? subtotalVes.toFixed(2) : null;

  const pmCopyRows = [
    {
      id: 'bank',
      label: 'Banco destino',
      value: omriPm.bank,
      copyValue: omriPm.bank,
    },
    ...(omriPm.rif
      ? [
          {
            id: 'rif',
            label: 'RIF',
            value: omriPm.rif,
            copyValue: omriPm.rif,
          },
        ]
      : []),
    {
      id: 'phone',
      label: 'Número de teléfono',
      value: omriPm.phoneRaw,
      copyValue: omriPm.phoneRaw,
    },
    ...(exactVesCopyValue != null
      ? [
          {
            id: 'amount',
            label: 'Monto exacto a pagar (Bs.)',
            value: exactVesCopyValue,
            copyValue: exactVesCopyValue,
          },
        ]
      : []),
  ];

  const handleCopyField = async (fieldId, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(fieldId);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === fieldId ? '' : curr));
      }, 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    if (unavailableItems.length > 0) {
      setFormError('Hay productos agotados en tu carrito. Revísalo antes de confirmar el pago.');
      return;
    }

    if (subtotalVes == null) {
      setFormError(
        'No se pudo obtener la tasa oficial BCV para calcular el monto exacto en bolívares. Reintenta actualizar la tasa.',
      );
      return;
    }

    const contactPhone = normalizeVePhone(`${phonePrefix}${phoneNumber}`);
    const contactCedula = normalizeVeCedula(`${docType}${docNumber}`);

    if (!email.trim() || !email.includes('@')) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!BDV_CEDULA_RE.test(contactCedula)) {
      setFormError('Ingresa una cédula o RIF válido (5 a 10 dígitos).');
      return;
    }
    if (!BDV_PHONE_RE.test(contactPhone)) {
      setFormError('Ingresa un teléfono de contacto válido (7 dígitos después del prefijo).');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setFormError('Ingresa tu nombre y apellido.');
      return;
    }
    if (!address.trim()) {
      setFormError('Ingresa tu dirección.');
      return;
    }
    if (!selectedState) {
      setFormError('Selecciona tu estado.');
      return;
    }
    const cityLabel = selectedCity ? toTitleCaseEs(selectedCity.name) : customCity.trim();
    if (!cityLabel) {
      setFormError('Selecciona o escribe tu ciudad.');
      return;
    }
    const officeLabel = selectedOffice?.label || customOffice.trim();
    if (shippingMethod === 'zoom' && !officeLabel) {
      setFormError('Selecciona la agencia ZOOM donde retirarás tu pedido.');
      return;
    }

    // Strict BDV P2C reconciliation field validation (1:1 with web-checkout & bdv-conciliar)
    const payerPhone = normalizeVePhone(`${pmPhonePrefix}${pmPhoneNumber}`);
    const payerCedula = normalizeVeCedula(`${pmCedulaType}${pmCedulaNumber}`);
    const cleanRef = extractBdvReference(pmReference);
    const daysAgo = diffCalendarDays(pmDate, todayCaracas);

    if (!BDV_BANK_RE.test(pmBankCode)) {
      setFormError('Selecciona el banco origen de tu Pago Móvil.');
      return;
    }
    if (!BDV_PHONE_RE.test(payerPhone)) {
      setFormError('El teléfono pagador debe tener 11 dígitos válidos (ej. 04121234567).');
      return;
    }
    if (!BDV_CEDULA_RE.test(payerCedula)) {
      setFormError('La cédula o RIF del pagador no tiene un formato válido (ej. V12345678).');
      return;
    }
    if (!/^\d{6}$/.test(cleanRef)) {
      setFormError('Ingresa los últimos 6 dígitos numéricos de la referencia del Pago Móvil.');
      return;
    }
    if (!pmDate || daysAgo < 0 || daysAgo > 3) {
      setFormError('La fecha del Pago Móvil debe ser de hoy o hasta 3 días anteriores (regla BDV).');
      return;
    }

    setSubmitting(true);
    const res = await submitWebCheckout({
      items: hydratedItems,
      customer: {
        email: email.trim(),
        docType,
        docNumber,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: contactPhone,
        company: showCompany ? company.trim() : '',
        marketingOptIn,
      },
      shipping: {
        method: shippingMethod,
        stateName: toTitleCaseEs(selectedState.name),
        cityName: cityLabel,
        address: address.trim(),
        apartment: showApartment ? apartment.trim() : '',
        postalCode: postalCode.trim(),
        zoomOfficeId: selectedOffice?.id ?? null,
        zoomOfficeLabel: shippingMethod === 'zoom' ? officeLabel : '',
      },
      payment: {
        bankCode: pmBankCode,
        payerPhone,
        payerCedula,
        reference: cleanRef,
        paymentDate: pmDate,
      },
      note: cartNote || '',
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.outcome === 'out_of_stock' && Array.isArray(res.unavailableItems)) {
        setSubmitUnavailable(res.unavailableItems);
      }
      setFormError(res.message || 'No pudimos validar tu Pago Móvil. Revisa los datos e intenta nuevamente.');
      return;
    }

    const order = res.order;
    const isVerified = res.outcome === 'verified';
    const bankName = VE_BANK_MAP[pmBankCode] || pmBankCode;
    const bankText = `${bankName} (${pmBankCode})`;
    const confirmedRef = order.bdvReference || cleanRef;

    const lines = [
      isVerified
        ? `Hola Omri, acabo de completar mi pedido *${order.code}* (Pago Móvil verificado con BDV):`
        : `Hola Omri, registré mi pedido *${order.code}* (pendiente de verificación manual BDV):`,
      '',
      '*Productos:*',
      ...(order.items || hydratedItems).map((item) => {
        const title = item.title || item.fullTitle || item.displayTitle;
        const lineTotal = item.lineTotalUsd ?? item.lineUsd;
        const parts = [
          `• ${item.quantity}x ${title}`,
          item.colorName && `(${item.colorName})`,
          item.sku && `[${item.sku}]`,
          `— ${formatUsd(lineTotal)}`,
        ].filter(Boolean);
        return parts.join(' ');
      }),
      '',
      '*Cliente:*',
      `• Nombre: ${firstName.trim()} ${lastName.trim()}`,
      `• Documento: ${contactCedula}`,
      `• Teléfono: ${formatVePhoneDisplay(contactPhone)}`,
      `• Correo: ${email.trim()}`,
      showCompany && company.trim() && `• Empresa: ${company.trim()}`,
      '',
      '*Entrega:*',
      `• ${toTitleCaseEs(selectedState.name)}, ${cityLabel}`,
      `• Dirección: ${address.trim()}${showApartment && apartment.trim() ? ` (${apartment.trim()})` : ''}`,
      `• Envío: ${order.shippingLabel}`,
      '',
      `*Datos Pago Móvil (${isVerified ? 'Verificado BDV' : 'Por verificar'}):*`,
      `• Banco origen: ${bankText}`,
      `• Teléfono pagador: ${formatVePhoneDisplay(payerPhone)}`,
      `• Cédula pagador: ${payerCedula}`,
      `• Referencia: ${confirmedRef}`,
      `• Fecha de pago: ${pmDate}`,
      `• Total USD: ${formatUsd(order.totalUsd)}`,
      order.totalVes != null && `• Monto Bs.: ${formatVes(order.totalVes)}`,
    ].filter(Boolean);

    setSubmittedOrder({
      code: order.code,
      outcome: res.outcome,
      notice: res.notice || '',
      customerName: `${firstName.trim()} ${lastName.trim()}`,
      shippingLabel: order.shippingLabel,
      bankText,
      reference: confirmedRef,
      paymentDate: pmDate,
      payerPhone,
      payerCedula,
      totalUsd: order.totalUsd,
      totalVes: order.totalVes,
      whatsappHref: whatsappUrl(lines.join('\n')),
    });
    clearCart();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const summaryShippingLabel =
    shippingMethod === 'delivery-pzo' ? 'Delivery en Puerto Ordaz' : 'ZOOM Retiro en agencia';
  const summaryShippingCost = qualifiesFreeShipping
    ? 'Gratis'
    : shippingMethod === 'delivery-pzo'
      ? 'Por coordinar'
      : 'Cobro en destino';
  const rateText = formatBcvRate(rate);

  const renderSummaryContent = () => (
    <div className="chk-summary-inner">
      <span className="chk-summary-kicker">RESUMEN</span>

      <ul className="chk-summary-items">
        {hydratedItems.map((item) => (
          <li key={item.key} className="chk-summary-item">
            <div className="chk-summary-item__media">
              {item.image && (
                <img
                  src={item.image}
                  alt={item.fullTitle || item.displayTitle}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <span className="chk-summary-item__qty">{item.quantity}</span>
            </div>
            <div className="chk-summary-item__meta">
              <p className="chk-summary-item__title">{item.displayTitle}</p>
              {item.colorName && <p className="chk-summary-item__sub">{item.colorName}</p>}
              {!item.available && (
                <p className="chk-summary-item__unavail">
                  {item.unavailableReason || 'Agotado'}
                </p>
              )}
            </div>
            <span className="chk-summary-item__price">{formatUsd(item.lineUsd)}</span>
          </li>
        ))}
      </ul>

      {/* Totals Breakdown */}
      <div className="chk-totals">
        <div className="chk-total-row">
          <span>Impuestos</span>
          <span>Incluidos</span>
        </div>
        {rateText && (
          <div className="chk-total-row">
            <span>Tasa BCV del día</span>
            <span>{rateText}</span>
          </div>
        )}
        <div className="chk-total-row">
          <span>{summaryShippingLabel}</span>
          <span className={qualifiesFreeShipping ? 'is-free' : ''}>{summaryShippingCost}</span>
        </div>

        <div className="chk-total-row chk-total-row--strong">
          <span>Total de la compra</span>
          <span>{formatUsd(subtotalUsd)}</span>
        </div>
        {subtotalVes != null && (
          <div className="chk-total-row chk-total-row--ves">
            <span>Total en bolívares</span>
            <span>{formatVes(subtotalVes)}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="chk-page">
      {/* Minimalist Header with official Omri Logo */}
      <header className="chk-header">
        <div className="chk-header__inner">
          <Link to="/" className="chk-brand" aria-label="Volver a Omri">
            <img src="/logo-negro-omri.png" alt="Omri" className="chk-brand__logo" />
          </Link>

          <button
            type="button"
            className="icon-btn"
            aria-label="Abrir mi carrito"
            onClick={openCart}
          >
            <ShoppingCart size={20} />
            {totalItems > 0 && <span className="badge-cart">{totalItems}</span>}
          </button>
        </div>
      </header>

      {/* Confirmation State */}
      {submittedOrder ? (
        <main className="chk-confirmation-wrap">
          <div className="chk-confirmation-card">
            <div
              className={`chk-confirmation-icon ${
                submittedOrder.outcome === 'verified' ? 'is-verified' : 'is-pending'
              }`}
            >
              {submittedOrder.outcome === 'verified' ? (
                <ShieldCheck size={28} strokeWidth={2.2} />
              ) : (
                <Clock size={26} strokeWidth={2.1} />
              )}
            </div>
            <span className="chk-confirmation-code">{submittedOrder.code}</span>
            <span
              className={`chk-confirmation-status ${
                submittedOrder.outcome === 'verified' ? 'is-verified' : 'is-pending'
              }`}
            >
              {submittedOrder.outcome === 'verified'
                ? 'Pago Móvil verificado con Banco de Venezuela'
                : 'Pendiente de verificación manual'}
            </span>
            <h1 className="chk-confirmation-title">
              {submittedOrder.outcome === 'verified'
                ? '¡Pedido confirmado!'
                : '¡Pedido registrado!'}
            </h1>
            <p className="chk-confirmation-desc">
              {submittedOrder.outcome === 'verified' ? (
                <>
                  Gracias, <strong>{submittedOrder.customerName}</strong>. Tu Pago Móvil fue
                  validado automáticamente con Banco de Venezuela y tu pedido ya quedó guardado en
                  nuestro sistema para coordinar el despacho.
                </>
              ) : (
                <>
                  Gracias, <strong>{submittedOrder.customerName}</strong>.{' '}
                  {submittedOrder.notice ||
                    'Registramos tu pedido en nuestro sistema para validación manual prioritaria.'}{' '}
                  Envíanos el resumen por WhatsApp para agilizar la confirmación.
                </>
              )}
            </p>

            <div className="chk-confirmation-details">
              <div>
                <span>Envío</span>
                <strong>{submittedOrder.shippingLabel}</strong>
              </div>
              <div>
                <span>
                  {submittedOrder.outcome === 'verified'
                    ? 'Pago Móvil verificado (BDV)'
                    : 'Pago Móvil reportado'}
                </span>
                <strong>
                  {submittedOrder.bankText} · Ref. {submittedOrder.reference} ·{' '}
                  {submittedOrder.paymentDate}
                </strong>
              </div>
              <div>
                <span>Pagador</span>
                <strong>
                  {formatVePhoneDisplay(submittedOrder.payerPhone)} · {submittedOrder.payerCedula}
                </strong>
              </div>
              <div>
                <span>Total</span>
                <strong>
                  {formatUsd(submittedOrder.totalUsd)}
                  {submittedOrder.totalVes != null
                    ? ` (${formatVes(submittedOrder.totalVes)})`
                    : ''}
                </strong>
              </div>
            </div>

            <div className="chk-confirmation-actions">
              <a
                href={submittedOrder.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="chk-submit-btn"
              >
                {submittedOrder.outcome === 'verified'
                  ? 'Coordinar despacho por WhatsApp'
                  : 'Enviar comprobante por WhatsApp'}
              </a>
              <button
                type="button"
                className="chk-back-store-btn"
                onClick={() => navigate('/casio')}
              >
                <ArrowLeft size={15} />
                <span>Seguir explorando el catálogo</span>
              </button>
            </div>
          </div>
        </main>
      ) : hydratedItems.length === 0 ? (
        <main className="chk-confirmation-wrap">
          <div className="chk-confirmation-card">
            <div className="chk-confirmation-icon is-muted">
              <ShoppingCart size={26} strokeWidth={1.8} />
            </div>
            <h1 className="chk-confirmation-title">Tu carrito está vacío</h1>
            <p className="chk-confirmation-desc">
              Agrega al menos un producto desde el catálogo para continuar con el pago.
            </p>
            <div className="chk-confirmation-actions">
              <Link to="/casio" className="chk-submit-btn">
                Explorar catálogo
              </Link>
            </div>
          </div>
        </main>
      ) : (
        <main className="chk-main">
          {/* Mobile Collapsible Summary */}
          <div className="chk-mobile-summary">
            <button
              type="button"
              className="chk-mobile-summary__trigger"
              onClick={() => setMobileSummaryOpen((v) => !v)}
              aria-expanded={mobileSummaryOpen}
            >
              <span className="chk-mobile-summary__left">
                <ShoppingCart size={16} strokeWidth={2} />
                <span>{mobileSummaryOpen ? 'Ocultar resumen' : 'Ver resumen del pedido'}</span>
                {mobileSummaryOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
              <span className="chk-mobile-summary__total">{formatUsd(subtotalUsd)}</span>
            </button>
            {mobileSummaryOpen && (
              <div className="chk-mobile-summary__body">{renderSummaryContent()}</div>
            )}
          </div>

          <div className="chk-split">
            {/* LEFT COLUMN: Checkout Form */}
            <div className="chk-form-col">
              <form className="chk-form" onSubmit={handleSubmit} noValidate>
                {unavailableItems.length > 0 && (
                  <div className="chk-error-banner chk-stock-banner" role="alert">
                    <div className="chk-stock-banner__body">
                      <strong>Algunos productos de tu carrito no tienen disponibilidad:</strong>
                      <ul>
                        {unavailableItems.map((u, idx) => (
                          <li key={u.key || idx}>
                            {u.title}: {u.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      className="chk-inline-action-btn"
                      onClick={openCart}
                    >
                      Editar carrito
                    </button>
                  </div>
                )}

                {!serverConfig.loading && subtotalVes == null && (
                  <div className="chk-error-banner chk-stock-banner" role="alert">
                    <div className="chk-stock-banner__body">
                      <strong>No pudimos obtener la tasa oficial BCV del día.</strong>
                      <span>
                        {serverConfig.error ||
                          'Necesitamos la tasa vigente para calcular el monto exacto en bolívares.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="chk-inline-action-btn"
                      onClick={reloadServerConfig}
                    >
                      <RefreshCw size={13} strokeWidth={2.2} />
                      <span>Reintentar</span>
                    </button>
                  </div>
                )}

                {/* 1. CONTACTO */}
                <section className="chk-section">
                  <h1 className="chk-section__title">Contacto</h1>

                  <div className="chk-fields">
                    <div className="chk-field">
                      <label htmlFor="chk-email" className="chk-sr-only">
                        Correo electrónico
                      </label>
                      <input
                        id="chk-email"
                        type="email"
                        className="chk-input"
                        placeholder="Email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>

                    <div className="chk-row chk-row--prefix">
                      <div className="chk-floating-select">
                        <label htmlFor="chk-doc-type" className="chk-floating-label">
                          Tipo
                        </label>
                        <select
                          id="chk-doc-type"
                          className="chk-select"
                          value={docType}
                          onChange={(e) => setDocType(e.target.value)}
                        >
                          {DOC_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="chk-input"
                        placeholder="Cédula o RIF"
                        value={docNumber}
                        onChange={(e) => setDocNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        required
                      />
                    </div>

                    <div className="chk-row chk-row--prefix">
                      <div className="chk-floating-select">
                        <label htmlFor="chk-phone-prefix" className="chk-floating-label">
                          Prefijo
                        </label>
                        <select
                          id="chk-phone-prefix"
                          className="chk-select"
                          value={phonePrefix}
                          onChange={(e) => setPhonePrefix(e.target.value)}
                        >
                          {PHONE_PREFIXES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="tel"
                        inputMode="numeric"
                        className="chk-input"
                        placeholder="Teléfono del cliente"
                        autoComplete="tel-local"
                        value={phoneNumber}
                        onChange={(e) =>
                          setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 7))
                        }
                        required
                      />
                    </div>

                    {!showCompany ? (
                      <button
                        type="button"
                        className="chk-optional-toggle"
                        onClick={() => setShowCompany(true)}
                      >
                        <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
                        <span>Agregar empresa (opcional)</span>
                      </button>
                    ) : (
                      <input
                        type="text"
                        className="chk-input"
                        placeholder="Nombre de la empresa (opcional)"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                      />
                    )}

                    <label className="chk-checkbox-row">
                      <input
                        type="checkbox"
                        checked={marketingOptIn}
                        onChange={(e) => setMarketingOptIn(e.target.checked)}
                      />
                      <span>Envíame novedades y lanzamientos por correo electrónico</span>
                    </label>
                  </div>
                </section>

                {/* 2. ENTREGA */}
                <section className="chk-section">
                  <h2 className="chk-section__title">Entrega</h2>

                  <div className="chk-fields">
                    <div className="chk-floating-select is-readonly">
                      <span className="chk-floating-label">País o región</span>
                      <div className="chk-readonly-val">Venezuela</div>
                    </div>

                    <div className="chk-row chk-row--2">
                      <input
                        type="text"
                        className="chk-input"
                        placeholder="Nombre"
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                      <input
                        type="text"
                        className="chk-input"
                        placeholder="Apellido"
                        autoComplete="family-name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </div>

                    <input
                      type="text"
                      className="chk-input"
                      placeholder="Dirección"
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                    />

                    {!showApartment ? (
                      <button
                        type="button"
                        className="chk-optional-toggle"
                        onClick={() => setShowApartment(true)}
                      >
                        <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
                        <span>Agregar apartamento, local o referencia</span>
                      </button>
                    ) : (
                      <input
                        type="text"
                        className="chk-input"
                        placeholder="Apartamento, local o punto de referencia"
                        value={apartment}
                        onChange={(e) => setApartment(e.target.value)}
                      />
                    )}

                    <div className="chk-row chk-row--3">
                      <div className="chk-floating-select">
                        <label htmlFor="chk-state" className="chk-floating-label">
                          Estado
                        </label>
                        <select
                          id="chk-state"
                          className="chk-select"
                          value={selectedStateId}
                          onChange={(e) => setSelectedStateId(e.target.value)}
                          required
                        >
                          <option value="">Selecciona</option>
                          {states.map((st) => (
                            <option key={st.id} value={st.id}>
                              {toTitleCaseEs(st.name)}
                            </option>
                          ))}
                        </select>
                      </div>

                      {cities.length > 0 || loadingCities ? (
                        <div className="chk-floating-select">
                          <label htmlFor="chk-city" className="chk-floating-label">
                            Ciudad
                          </label>
                          <select
                            id="chk-city"
                            className="chk-select"
                            value={selectedCityId}
                            onChange={(e) => setSelectedCityId(e.target.value)}
                            disabled={loadingCities}
                            required
                          >
                            <option value="">
                              {loadingCities ? 'Cargando…' : 'Selecciona'}
                            </option>
                            {cities.map((c) => (
                              <option key={c.id} value={c.id}>
                                {toTitleCaseEs(c.name)}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <input
                          type="text"
                          className="chk-input"
                          placeholder="Ciudad"
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          required
                        />
                      )}

                      <input
                        type="text"
                        className="chk-input"
                        placeholder="Código postal (opc.)"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                      />
                    </div>
                  </div>
                </section>

                {/* 3. MÉTODOS DE ENVÍO (ZOOM oficial + Delivery Puerto Ordaz) */}
                <section className="chk-section">
                  <div className="chk-section__subhead">
                    <h2 className="chk-section__title">Envío</h2>
                    <p className="chk-section__hint">Selecciona cómo quieres recibir tu pedido</p>
                  </div>

                  <div className="chk-shipping-options">
                    {/* ZOOM Agency Pickup */}
                    <div
                      className={`chk-option-card ${shippingMethod === 'zoom' ? 'is-selected' : ''}`}
                    >
                      <label className="chk-option-header">
                        <input
                          type="radio"
                          name="shipping-method"
                          checked={shippingMethod === 'zoom'}
                          onChange={() => setShippingMethod('zoom')}
                        />
                        <img
                          src="/zoom-logo.png"
                          alt="ZOOM"
                          className="chk-zoom-logo"
                          decoding="async"
                        />
                        <div className="chk-option-copy">
                          <span className="chk-option-name">Retiro en agencia</span>
                          <span className="chk-option-desc">
                            {qualifiesFreeShipping
                              ? 'Aplica envío gratis para esta compra.'
                              : 'Envío asegurado a cualquier agencia ZOOM del país.'}
                          </span>
                        </div>
                        <span className="chk-option-price">
                          {qualifiesFreeShipping ? 'Gratis' : 'Cobro en destino'}
                        </span>
                      </label>

                      {shippingMethod === 'zoom' && (
                        <div className="chk-option-body">
                          <label htmlFor="chk-zoom-office" className="chk-option-sublabel">
                            Selecciona dónde quieres retirar tu pedido
                          </label>

                          {!selectedStateId ? (
                            <p className="chk-option-hint">
                              Elige tu estado y ciudad arriba para ver las agencias ZOOM disponibles.
                            </p>
                          ) : loadingOffices ? (
                            <div className="chk-option-loading">
                              <Loader2 size={15} className="chk-spin" />
                              <span>Consultando agencias ZOOM…</span>
                            </div>
                          ) : offices.length > 0 ? (
                            <select
                              id="chk-zoom-office"
                              className="chk-input chk-native-select"
                              value={selectedOfficeId}
                              onChange={(e) => setSelectedOfficeId(e.target.value)}
                            >
                              {offices.map((office) => (
                                <option key={office.id} value={office.id}>
                                  {office.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="chk-fallback-office">
                              <input
                                id="chk-zoom-office"
                                type="text"
                                className="chk-input"
                                placeholder="Indica el nombre o código de tu agencia ZOOM"
                                value={customOffice}
                                onChange={(e) => setCustomOffice(e.target.value)}
                              />
                              <p className="chk-option-hint">
                                No encontramos agencias automáticas para esta ciudad; indícanos la
                                sucursal ZOOM más cercana.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Local Delivery in Puerto Ordaz */}
                    {isPuertoOrdaz && (
                      <div
                        className={`chk-option-card ${shippingMethod === 'delivery-pzo' ? 'is-selected' : ''}`}
                      >
                        <label className="chk-option-header">
                          <input
                            type="radio"
                            name="shipping-method"
                            checked={shippingMethod === 'delivery-pzo'}
                            onChange={() => setShippingMethod('delivery-pzo')}
                          />
                          <span className="chk-carrier-icon" aria-hidden="true">
                            <Truck size={16} strokeWidth={1.9} />
                          </span>
                          <div className="chk-option-copy">
                            <span className="chk-option-name">Delivery en Puerto Ordaz</span>
                            <span className="chk-option-desc">
                              Entrega directa en tu dirección en Puerto Ordaz.
                            </span>
                          </div>
                          <span className="chk-option-price">
                            {qualifiesFreeShipping ? 'Gratis' : 'Por coordinar'}
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                </section>

                {/* 4. PAGO MÓVIL */}
                <section className="chk-section">
                  <div className="chk-section__subhead">
                    <h2 className="chk-section__title">Pago</h2>
                  </div>

                  <div className="chk-payment-card">
                    <div className="chk-payment-header">
                      <span className="chk-radio-dot" aria-hidden="true" />
                      <div className="chk-option-copy">
                        <span className="chk-option-name">Pago Móvil</span>
                        <span className="chk-option-desc">
                          Validación inmediata con referencia bancaria.
                        </span>
                      </div>
                    </div>

                    <div className="chk-payment-body">
                      {/* Paso 1: Datos para completar Pago Móvil */}
                      <div className="chk-pm-step-group">
                        <h3 className="chk-pm-step-heading">1. Datos para completar Pago Móvil</h3>

                        {serverConfig.loading && subtotalVes == null ? (
                          <div className="chk-option-loading">
                            <Loader2 size={15} className="chk-spin" />
                            <span>Calculando monto exacto a tasa oficial BCV…</span>
                          </div>
                        ) : (
                          <div className="chk-pm-copy-list">
                            {pmCopyRows.map((row) => {
                              const isCopied = copiedField === row.id;
                              return (
                                <div key={row.id} className="chk-pm-copy-row">
                                  <div className="chk-pm-readonly-box">
                                    <span className="chk-pm-readonly-label">{row.label}</span>
                                    <span className="chk-pm-readonly-value">{row.value}</span>
                                  </div>
                                  <button
                                    type="button"
                                    className={`chk-pm-copy-btn ${isCopied ? 'is-copied' : ''}`}
                                    onClick={() => handleCopyField(row.id, row.copyValue)}
                                    aria-label={isCopied ? `${row.label} copiado` : `Copiar ${row.label}`}
                                    title={isCopied ? 'Copiado' : 'Copiar'}
                                  >
                                    {isCopied ? (
                                      <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                                    ) : (
                                      <Copy size={16} strokeWidth={1.9} aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="chk-pm-alert" role="note">
                          <AlertTriangle
                            size={16}
                            strokeWidth={2}
                            className="chk-pm-alert__icon"
                            aria-hidden="true"
                          />
                          <div className="chk-pm-alert__copy">
                            <strong>Paga exactamente el monto indicado.</strong>
                            <span>Si pagas un monto distinto, la orden no será procesada.</span>
                          </div>
                        </div>
                      </div>

                      {/* Paso 2: Confirma tu pago */}
                      <div className="chk-pm-step-group">
                        <h3 className="chk-pm-step-heading">2. Confirma tu pago</h3>

                        <div className="chk-fields">
                          <div className="chk-floating-select">
                            <label htmlFor="chk-pm-bank" className="chk-floating-label">
                              Banco de origen
                            </label>
                            <select
                              id="chk-pm-bank"
                              className="chk-select"
                              value={pmBankCode}
                              onChange={(e) => setPmBankCode(e.target.value)}
                              required
                            >
                              <option value="">Selecciona tu banco</option>
                              {VE_BANKS.map((bank) => (
                                <option key={bank.code} value={bank.code}>
                                  {bank.code} — {bank.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="chk-row chk-row--prefix">
                            <div className="chk-floating-select">
                              <label htmlFor="chk-pm-ced-type" className="chk-floating-label">
                                Tipo
                              </label>
                              <select
                                id="chk-pm-ced-type"
                                className="chk-select"
                                value={pmCedulaType}
                                onChange={(e) => {
                                  setPmCedulaTouched(true);
                                  setPmCedulaType(e.target.value);
                                }}
                              >
                                {DOC_TYPES.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="text"
                              inputMode="numeric"
                              className="chk-input"
                              placeholder="Cédula o RIF"
                              value={pmCedulaNumber}
                              onChange={(e) => {
                                setPmCedulaTouched(true);
                                setPmCedulaNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
                              }}
                              required
                            />
                          </div>

                          <div className="chk-pm-hint-box">
                            Usa el número de teléfono afiliado a la cuenta bancaria con la que
                            realizaste la operación.
                          </div>

                          <div className="chk-row chk-row--prefix">
                            <div className="chk-floating-select">
                              <label htmlFor="chk-pm-prefix" className="chk-floating-label">
                                Prefijo
                              </label>
                              <select
                                id="chk-pm-prefix"
                                className="chk-select"
                                value={pmPhonePrefix}
                                onChange={(e) => {
                                  setPmPhoneTouched(true);
                                  setPmPhonePrefix(e.target.value);
                                }}
                              >
                                {PHONE_PREFIXES.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="tel"
                              inputMode="numeric"
                              className="chk-input"
                              placeholder="Teléfono desde el que pagaste"
                              value={pmPhoneNumber}
                              onChange={(e) => {
                                setPmPhoneTouched(true);
                                setPmPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 7));
                              }}
                              required
                            />
                          </div>

                          <div className="chk-pm-hint-box">
                            Coloca los últimos 6 dígitos de la referencia del Pago Móvil. No
                            coloques tu cédula ni tu teléfono.
                          </div>

                          <div className="chk-row chk-row--2">
                            <input
                              id="chk-pm-ref"
                              type="text"
                              inputMode="numeric"
                              className="chk-input"
                              placeholder="Últimos 6 dígitos de referencia de pago"
                              maxLength={6}
                              value={pmReference}
                              onChange={(e) =>
                                setPmReference(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                              required
                            />

                            <div className="chk-floating-field">
                              <label htmlFor="chk-pm-date" className="chk-floating-label">
                                Fecha del pago
                              </label>
                              <input
                                id="chk-pm-date"
                                type="date"
                                className="chk-floating-input"
                                min={minPaymentDate}
                                max={todayCaracas}
                                value={pmDate}
                                onChange={(e) => setPmDate(e.target.value)}
                                required
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {formError && (
                        <div className="chk-error-banner" role="alert">
                          {formError}
                        </div>
                      )}

                      <button
                        type="submit"
                        className="chk-submit-btn"
                        disabled={
                          submitting ||
                          unavailableItems.length > 0 ||
                          subtotalVes == null
                        }
                      >
                        {submitting ? (
                          <>
                            <Loader2 size={16} className="chk-spin" aria-hidden="true" />
                            <span>Verificando Pago Móvil con BDV…</span>
                          </>
                        ) : (
                          <span>Confirmar y verificar pago</span>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="chk-legal-note">
                    Al confirmar, verificas que revisaste tu dirección, método de envío y los datos
                    de tu Pago Móvil.
                  </p>

                  <div className="chk-footer-nav">
                    <Link to="/casio" className="chk-back-link">
                      <ArrowLeft size={14} strokeWidth={2} />
                      <span>Volver a la tienda</span>
                    </Link>
                  </div>
                </section>
              </form>
            </div>

            {/* RIGHT COLUMN: Sticky Order Summary */}
            <aside className="chk-summary-col" aria-label="Resumen de compra">
              {renderSummaryContent()}
            </aside>
          </div>
        </main>
      )}
    </div>
  );
}
