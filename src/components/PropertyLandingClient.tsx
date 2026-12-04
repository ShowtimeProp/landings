'use client';

import GuestReviews from '@/components/GuestReviews';
import RentalBookingWidget from '@/components/RentalBookingWidget';
import type { PublicPropertyFeatures } from '@/lib/data/public-api';
import { Fragment, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useBrokenImages, usePhotoReport } from '@/lib/use-broken-images';
import { cleanDescription } from '@/lib/text';
import { buildPropertyQuestions, formatDeliveryDate } from '@/lib/seo/property-questions';
import { createElement } from 'react';
import Script from 'next/script';
import LeadPortalAuthClient from '@/components/LeadPortalAuthClient';
import LeadPortalAuthLauncher from '@/components/LeadPortalAuthLauncher';
import ShareRail from '@/components/ShareRail';
import PropertyBrochureModal from '@/components/PropertyBrochureModal';
import { GlassButton } from '@/components/ui/glass-button';
import { ImageOff, Mail, MessageCircle } from 'lucide-react';
import PortfolioMapLoader from '@/components/PortfolioMapLoader';
import { TenantSocialLinks } from '@/components/social-links';
import {
  CampaignParams,
  buildTrackedWhatsappUrl,
  campaignIdentityKey,
  campaignParamsToQueryString,
  campaignParamsFromSearchParams,
  captureCurrentCampaignFromLocation,
} from '@/lib/campaign-tracking';
import QRCode from 'qrcode';
import { googleReviewsHref } from '@/lib/google-reviews';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';
const WIDGET_ASSET_VERSION = 'voice-booking-sync-20261027';
const PORTAL_API_BASE = '/api/portal';
const TOKEN_KEY = 'lead_portal_token';
const AUTH_EVENT = 'lead-portal-auth-changed';
const FAVORITES_EVENT = 'lead-portal-favorites-changed';

type Property = PublicPropertyFeatures & {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  tour_virtual_url?: string | null;
  widget_mode?: string | null;
  widget_config?: WidgetConfig | null;
  images?: (string | { url?: string })[];
  address?: Record<string, unknown> | null;
  property_type?: string | null;
  operation_type?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  ambientes?: number | null;
  area_sqm?: number | null;
  expenses_amount?: number | null;
  expenses_currency?: string | null;
  area_sqm_min?: number | null;
  area_sqm_max?: number | null;
  total_units?: number | null;
  price?: number | null;
  price_min?: number | null;
  price_max?: number | null;
  price_on_request?: boolean | null;
  currency?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  floor_plan_url?: string | null;
  video_url?: string | null;
};

type WidgetConfig = {
  visualizer_type?: string;
  orb_size?: number;
  position?: string;
  tooltip_text?: string;
  primary_color?: string;
  secondary_color?: string;
  auto_disconnect_timeout?: number;
  lang?: string;
  state_styles?: {
    connecting?: { hue?: number; shift?: number };
    listening?: { hue?: number; shift?: number };
    speaking?: { hue?: number; shift?: number };
    thinking?: { hue?: number; shift?: number };
  };
};

type Tenant = {
  id: string;
  name: string;
  slug: string;
  tenant_name?: string | null;
  realtor_name?: string | null;
  phone?: string | null;
  email?: string | null;
  profile_photo_url?: string | null;
  logo_url?: string | null;
  social_links?: Record<string, string> | null;
  martillero_responsable?: string | null;
  martillero_registro?: string | null;
  vcard_slug?: string | null;
  vcard_url?: string | null;
  vcard_qr_data_url?: string | null;
  contact_ref_applied?: boolean | null;
  contact_ref_code?: string | null;
  google_place_id?: string | null;
  google_reviews_url?: string | null;
  google_calendar_connected?: boolean;
  map?: {
    enabled: boolean;
    styleUrl?: string | null;
    publicToken: string;
  } | null;
};

declare global {
  interface Window {
    initAssistantWidget?: (options: Record<string, unknown>) => void;
  }
}

const OPERATION_LABELS: Record<string, string> = {
  sale: 'VENTA',
  rent: 'ALQUILER',
  rent_short_term: 'ALQUILER TEMPORARIO',
  rent_long_term: 'ALQUILER LARGO PLAZO',
  both: 'VENTA Y ALQUILER',
};

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'Departamento',
  house: 'Casa',
  ph: 'PH',
  local: 'Local',
  land: 'Terreno',
  garage: 'Cochera',
  project: 'Proyecto: Inversión del Pozo',
  proyecto: 'Proyecto: Inversión del Pozo',
  desarrollo: 'Proyecto: Inversión del Pozo',
  inversion_pozo: 'Proyecto: Inversión del Pozo',
  inversion_en_pozo: 'Proyecto: Inversión del Pozo',
  other: 'Otro',
};

// Cómo se nombra la propiedad dentro de una frase («comercializa este PH»): con artículo y sin pasar a minúsculas
// una sigla ni la etiqueta larga de los proyectos.
const PRESENTATION_NOUNS: Record<string, string> = {
  apartment: 'este departamento',
  house: 'esta casa',
  ph: 'este PH',
  local: 'este local',
  land: 'este terreno',
  garage: 'esta cochera',
  project: 'este proyecto en pozo',
  proyecto: 'este proyecto en pozo',
  desarrollo: 'este proyecto en pozo',
  inversion_pozo: 'este proyecto en pozo',
  inversion_en_pozo: 'este proyecto en pozo',
};

function getImageUrl(img: string | { url?: string }): string {
  return typeof img === 'string' ? img : img?.url ?? '';
}

function cloudinaryThumb(url: string): string {
  if (!url.includes('cloudinary.com')) return url;
  if (url.includes('/upload/')) return url.replace('/upload/', '/upload/w_400,h_300,c_fill/');
  return url;
}

function cloudinaryLarge(url: string): string {
  if (!url.includes('cloudinary.com')) return url;
  if (url.includes('/upload/')) return url.replace('/upload/', '/upload/w_1200,f_auto,q_auto/');
  return url;
}

const DISCLAIMER =
  'La información gráfica, escrita e imágenes en el presente aviso son ilustrativas y a título estimativo. Las mismas no forman parte de ningún tipo de documentación contractual. Las medidas y superficies definitivas surgirán del título de propiedad del inmueble referido.';
const LEGAL_DISCLAIMER =
  '📄 Disclaimer Showtime Prop no ejerce el corretaje inmobiliario. El presente sitio web es una plataforma tecnológica de marketing inmobiliario donde inmobiliarias, desarrolladoras y agentes independientes pueden promocionar propiedades y gestionar consultas mediante herramientas digitales y sistemas basados en inteligencia artificial. Cada cliente es de propiedad y gestión independiente, por lo que Showtime Prop: no interviene en los datos de las publicaciones, no participa en operaciones inmobiliarias, no interviene en la negociación, reserva, boleto de compraventa, escritura ni contratos de alquiler. En cumplimiento de la normativa vigente, todas las operaciones inmobiliarias son realizadas exclusivamente por el corredor público inmobiliario matriculado responsable de cada propiedad, cuyos datos deben ser consultados directamente. La información publicada (incluyendo medidas, características, precios, expensas, servicios e impuestos) es provista por terceros, pudiendo estar sujeta a modificaciones y tener carácter orientativo.';

function safeAddressPart(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function buildAddressLine(address?: Record<string, unknown> | null): string {
  if (!address) return '';

  const street = safeAddressPart(address.street);
  const streetNumber =
    safeAddressPart(address.street_number) ||
    safeAddressPart(address.number) ||
    safeAddressPart(address.streetNumber);
  const city =
    safeAddressPart(address.city) ||
    safeAddressPart(address.locality);
  const state =
    safeAddressPart(address.state) ||
    safeAddressPart(address.province);
  const country = safeAddressPart(address.country);

  const streetLine = [street, streetNumber].filter(Boolean).join(' ');

  return [streetLine, city, state, country].filter(Boolean).join(', ');
}

type ThemeMode = 'light' | 'soft' | 'dark';
const subscribeHydration = () => () => {};
const hydratedSnapshot = () => true;
const serverHydratedSnapshot = () => false;

function normalizeThemeMode(raw: string | null | undefined): ThemeMode {
  const value = String(raw || '').trim().toLowerCase();
  if (value === 'light') return 'light';
  if (value === 'soft' || value === 'neutral' || value === 'mid') return 'soft';
  return 'dark';
}

function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const storedMode = window.localStorage.getItem('landing-theme-mode');
    if (storedMode) return normalizeThemeMode(storedMode);
    const legacy = window.localStorage.getItem('landing-theme');
    if (legacy === 'dark') return 'dark';
    if (legacy === 'light') return 'light';
  } catch {
    // ignore localStorage errors
  }
  return 'dark';
}

export function PropertyLandingClient({
  tenant,
  property,
  whatsappUrl,
}: {
  tenant: Tenant;
  property: Property;
  whatsappUrl: string;
}) {
  const [preferredTheme, setThemeMode] = useState<ThemeMode>(() => getInitialThemeMode());
  // El HTML del servidor usa oscuro; aplicar la preferencia después de hidratar
  // evita atributos mezclados cuando aparece el estado sin fotos.
  const hydrated = useSyncExternalStore(subscribeHydration, hydratedSnapshot, serverHydratedSnapshot);
  const themeMode = hydrated ? preferredTheme : 'dark';
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
  const [revealedSections, setRevealedSections] = useState<Record<string, boolean>>({});
  const [showFavoriteAuth, setShowFavoriteAuth] = useState(false);
  const [hasPortalSession, setHasPortalSession] = useState(false);
  const [favoriteSaved, setFavoriteSaved] = useState(false);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const googleReviewsUrl = googleReviewsHref(tenant);
  const [generatedVcardQr, setGeneratedVcardQr] = useState<{
    vcardUrl: string;
    dataUrl: string;
    failed: boolean;
  } | null>(null);
  const [campaign] = useState<CampaignParams>(() => {
    if (typeof window === 'undefined') return {};
    if (tenant.slug) return captureCurrentCampaignFromLocation(tenant.slug);
    return campaignParamsFromSearchParams(new URLSearchParams(window.location.search));
  });
  const trackedWhatsappUrl = buildTrackedWhatsappUrl(whatsappUrl, campaign);
  const questions = buildPropertyQuestions(property, trackedWhatsappUrl);
  const deliveryDate = formatDeliveryDate(property.fecha_finalizacion_obra);
  const amenities = (property.amenities || []).filter((value) => value.trim());
  const campaignQueryString = campaignParamsToQueryString(campaign);
  const portfolioHref = (() => {
    const qs = campaignQueryString.trim();
    return qs ? `/p/${tenant.slug}?${qs}` : `/p/${tenant.slug}`;
  })();
  const favoriteParams = new URLSearchParams(campaignQueryString);
  favoriteParams.set('tenant_slug', tenant.slug);
  favoriteParams.set('property_id', property.id);
  favoriteParams.set('next', '/perfil-lead/panel');
  favoriteParams.delete('theme');
  const favoriteQuery = Object.fromEntries(favoriteParams.entries());
  const isLight = themeMode === 'light';
  const isSoft = themeMode === 'soft';
  const isDark = themeMode === 'dark';
  const darkFamilyMode = !isLight;
  const headerClass = isLight
    ? 'border-zinc-200 bg-white/95 text-zinc-950 shadow-[0_12px_30px_rgba(15,23,42,0.08)]'
    : isSoft
    ? 'border-white/10 bg-slate-900/92 text-zinc-100 shadow-[0_16px_38px_rgba(2,6,23,0.34)]'
    : 'border-white/10 bg-zinc-950/94 text-zinc-100 shadow-[0_16px_38px_rgba(0,0,0,0.44)]';
  const pillClass = isLight
    ? 'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-white'
    : 'border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10';
  const favoriteButtonClass = favoriteSaved
    ? isLight
      ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
      : 'border-red-400/35 bg-red-500/15 text-red-200 hover:bg-red-500/20'
    : isLight
    ? 'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-white hover:text-red-600'
    : 'border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10 hover:text-red-200';
  const interactiveCardClass =
    themeMode === 'light'
      ? 'border-zinc-200 bg-zinc-50 shadow-[0_10px_26px_rgba(15,23,42,0.06)] hover:border-cyan-400/35 hover:shadow-[0_0_22px_rgba(56,189,248,0.20)]'
      : themeMode === 'soft'
      ? 'border-slate-500/55 bg-slate-800/55 shadow-[0_10px_28px_rgba(2,6,23,0.30)] hover:border-cyan-300/45 hover:shadow-[0_0_26px_rgba(34,211,238,0.22)]'
      : 'border-zinc-700/95 bg-zinc-900/55 shadow-[0_12px_34px_rgba(0,0,0,0.44)] hover:border-cyan-400/45 hover:shadow-[0_0_30px_rgba(34,211,238,0.22)]';

  const cycleThemeMode = () => {
    const next: ThemeMode = isDark ? 'soft' : isSoft ? 'light' : 'dark';
    setThemeMode(next);
    localStorage.setItem('landing-theme-mode', next);
    localStorage.setItem('landing-theme', next === 'light' ? 'light' : 'dark');
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkFamilyMode);
    document.documentElement.setAttribute('data-landing-theme', themeMode);
  }, [darkFamilyMode, themeMode]);

  useEffect(() => {
    const syncSession = () => {
      setHasPortalSession(Boolean(window.localStorage.getItem(TOKEN_KEY)));
    };
    syncSession();
    window.addEventListener(AUTH_EVENT, syncSession);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener(AUTH_EVENT, syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, []);

  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal-id]'));
    if (!nodes.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.getAttribute('data-reveal-id');
          if (!id) return;
          setRevealedSections((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!tenant.id || !property.id) return;
    const eventKey = `sp-property-view:${tenant.id}:${property.id}:${campaignIdentityKey(campaign)}`;
    try {
      if (window.sessionStorage.getItem(eventKey) === '1') return;
    } catch { /* Storage bloqueado no debe interrumpir la ficha. */ }
    const vid = (() => {
      try {
        let v = localStorage.getItem('sp-visitor-id');
        if (!v) {
          v = crypto.randomUUID?.() ?? `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          localStorage.setItem('sp-visitor-id', v);
        }
        return v;
      } catch {
        return undefined;
      }
    })();
    fetch(`${BACKEND_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'property_view',
        tenant_id: tenant.id,
        property_id: property.id,
        slot: campaign.qr_slot,
        visitor_id: vid,
        page_url: typeof window !== 'undefined' ? window.location.href : undefined,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
        ...campaign,
      }),
    }).catch(() => {});
    try {
      window.sessionStorage.setItem(eventKey, '1');
    } catch { /* La marca de visita es auxiliar. */ }
  }, [tenant.id, property.id, campaign]);

  const trackWhatsappClick = () => {
    if (!tenant.id) return;
    fetch(`${BACKEND_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'whatsapp_click',
        tenant_id: tenant.id,
        property_id: property.id,
        slot: campaign.qr_slot,
        page_url: typeof window !== 'undefined' ? window.location.href : undefined,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
        ...campaign,
      }),
      keepalive: true,
    }).catch(() => {});
  };

  const buildFavoritePayload = () => {
    const favoriteCampaign: Record<string, string> = {};
    Object.entries(favoriteQuery).forEach(([key, value]) => {
      if (['tenant_slug', 'property_id', 'ref', 'next'].includes(key)) return;
      if (value) favoriteCampaign[key] = String(value);
    });
    return {
      tenant_slug: tenant.slug,
      property_id: property.id,
      ref: favoriteQuery.ref || null,
      page_url: typeof window !== 'undefined' ? window.location.href : undefined,
      campaign: favoriteCampaign,
    };
  };

  const saveFavorite = async () => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setShowFavoriteAuth(true);
      return;
    }
    setSavingFavorite(true);
    try {
      const response = await fetch(`${PORTAL_API_BASE}/landing/favorites`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(buildFavoritePayload()),
      });
      if (response.status === 401 || response.status === 403) {
        window.localStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new Event(AUTH_EVENT));
        setShowFavoriteAuth(true);
        return;
      }
      if (!response.ok) throw new Error('No pudimos guardar el favorito.');
      setFavoriteSaved(true);
      window.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: { propertyId: property.id } }));
    } catch {
      setShowFavoriteAuth(true);
    } finally {
      setSavingFavorite(false);
    }
  };

  const widgetMode = (property.widget_mode || 'auto').toLowerCase();
  const hasTourVirtual = Boolean(property.tour_virtual_url);
  const shouldRenderLandingWidget =
    widgetMode === 'landing_only' || (widgetMode === 'auto' && !hasTourVirtual);

  const sourceImages = (property.images || [])
    .map(getImageUrl)
    .filter(Boolean) as string[];
  const { images, allBroken, imageProps } = useBrokenImages(sourceImages);
  usePhotoReport(tenant.slug, property.id, allBroken);
  const safeGalleryIndex = galleryIndex === null ? 0 : Math.min(galleryIndex, Math.max(images.length - 1, 0));
  const galleryOpen = galleryIndex !== null && images.length > 0;
  const galleryRef = useRef<HTMLDivElement>(null);
  const featuredImage = images[0] || null;
  const sideImages = images.slice(1, 3).map((url, offset) => ({ url, index: offset + 1 }));
  const remainingGalleryImages = images.slice(3).map((url, offset) => ({ url, index: offset + 3 }));
  const heroHasMedia = hasTourVirtual || images.length > 0;

  const opLabel =
    OPERATION_LABELS[property.operation_type || ''] ||
    (property.operation_type || '').toUpperCase();
  const rawPropertyType = String(property.property_type || '').trim();
  const propType =
    PROPERTY_TYPE_LABELS[rawPropertyType.toLowerCase()] ||
    rawPropertyType ||
    'Propiedad';

  const addr = property.address as Record<string, string> | undefined;
  const fullAddress = buildAddressLine(addr);
  const addressStr =
    property.name ||
    fullAddress ||
    '';
  const contactName =
    String(tenant.realtor_name || '').trim() ||
    String(tenant.tenant_name || '').trim() ||
    tenant.name;
  const businessName = String(tenant.name || '').trim();
  const martilleroName = String(tenant.martillero_responsable || '').trim();
  const martilleroReg = String(tenant.martillero_registro || '').trim();
  const vcardUrlFromApi = String(tenant.vcard_url || '').trim().replace(
    /\/vcard\/([^/?#]+)\.vcf(?=$|[?#])/i,
    '/vcard/$1'
  );
  const vcardUrl = vcardUrlFromApi || (tenant.vcard_slug ? `/vcard/${tenant.vcard_slug}` : '');
  const vcardQrDataUrl = tenant.contact_ref_applied ? '' : String(tenant.vcard_qr_data_url || '').trim();
  const generatedVcardQrDataUrl =
    generatedVcardQr?.vcardUrl === vcardUrl ? generatedVcardQr.dataUrl : '';
  const vcardQrGenerationFailed =
    generatedVcardQr?.vcardUrl === vcardUrl ? generatedVcardQr.failed : false;
  const effectiveVcardQrDataUrl = generatedVcardQrDataUrl || vcardQrDataUrl;
  const description = cleanDescription(property.description);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const areaSqsMin = typeof property.area_sqm_min === 'number' ? property.area_sqm_min : null;
  const areaSqsMax = typeof property.area_sqm_max === 'number' ? property.area_sqm_max : null;
  const areaRangeLabel =
    areaSqsMin != null && areaSqsMax != null
      ? `${areaSqsMin} - ${areaSqsMax} m²`
      : areaSqsMin != null
      ? `Desde ${areaSqsMin} m²`
      : areaSqsMax != null
      ? `Hasta ${areaSqsMax} m²`
      : null;
  const rawPriceMin = typeof property.price_min === 'number' ? property.price_min : null;
  const rawPriceMax = typeof property.price_max === 'number' ? property.price_max : null;
  const priceMin =
    rawPriceMin != null && rawPriceMax != null && rawPriceMin > rawPriceMax ? rawPriceMax : rawPriceMin;
  const priceMax =
    rawPriceMin != null && rawPriceMax != null && rawPriceMin > rawPriceMax ? rawPriceMin : rawPriceMax;
  const formatMoney = (value: number) =>
    `${property.currency || 'USD'} ${value.toLocaleString('es-AR')}`;
  const priceLabel = property.price_on_request
    ? 'Consultar precio'
    : priceMin != null && priceMax != null && priceMin !== priceMax
    ? `${formatMoney(priceMin)} - ${formatMoney(priceMax)}`
    : priceMin != null
    ? formatMoney(priceMin)
    : priceMax != null
    ? formatMoney(priceMax)
    : property.price != null
    ? formatMoney(property.price)
    : null;
  const hasMapboxMap = Boolean(tenant.map?.enabled && tenant.map.publicToken?.startsWith('pk.'));
  const mapboxProperties =
    property.latitude != null && property.longitude != null
      ? [
          {
            id: property.id,
            name: property.name,
            slug: property.slug,
            property_type: property.property_type,
            operation_type: property.operation_type,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            ambientes: property.ambientes,
            area_sqm: property.area_sqm,
            area_sqm_min: property.area_sqm_min,
            area_sqm_max: property.area_sqm_max,
            price: property.price,
            price_min: property.price_min,
            price_max: property.price_max,
            price_on_request: property.price_on_request,
            currency: property.currency,
            images: property.images,
            address: property.address,
            latitude: property.latitude,
            longitude: property.longitude,
          },
        ]
      : [];
  const mapSectionClass =
    themeMode === 'light'
      ? 'border-zinc-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.10)]'
      : 'border-white/10 bg-zinc-900/70 shadow-[0_12px_35px_rgba(0,0,0,0.28)]';
  const mapTitleClass = isLight ? 'text-zinc-900' : 'text-zinc-100';
  const mapSubtleClass = isLight ? 'text-zinc-600' : 'text-zinc-300';
  const mapFrameClass =
    themeMode === 'light'
      ? 'border-zinc-200 bg-zinc-50 shadow-[0_10px_26px_rgba(15,23,42,0.06)]'
      : themeMode === 'soft'
      ? 'border-slate-500/55 bg-slate-800/55 shadow-[0_10px_28px_rgba(2,6,23,0.30)]'
      : 'border-zinc-700/95 bg-zinc-900/55 shadow-[0_12px_34px_rgba(0,0,0,0.44)]';

  // La invitación a la visita virtual sólo va si la propiedad tiene tour.
  const presentationNoun = PRESENTATION_NOUNS[rawPropertyType.toLowerCase()] || 'esta propiedad';
  const presentationText = `La oficina virtual de ${tenant.name} comercializa ${presentationNoun} en ${addr?.city || 'la zona'}.${hasTourVirtual ? ' Descubrí cada detalle en su visita virtual y viví una experiencia única.' : ''}`;
  const revealClass = (id: string) =>
    `transform transition-all duration-700 ease-out ${
      revealedSections[id] ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
    }`;
  const galleryCount = images.length;

  useEffect(() => {
    if (!galleryOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = galleryRef.current;
    dialog?.querySelector<HTMLButtonElement>('button')?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return;
      const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button'));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      if (previous?.isConnected) previous.focus();
      else document.querySelector<HTMLAnchorElement>('#photos-unavailable-contact')?.focus();
    };
  }, [galleryOpen]);

  useEffect(() => {
    if (!vcardUrl) {
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(vcardUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 360,
      color: {
        dark: '#0f172a',
        light: '#ffffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setGeneratedVcardQr({ vcardUrl, dataUrl: url, failed: false });
      })
      .catch(() => {
        if (!cancelled) setGeneratedVcardQr({ vcardUrl, dataUrl: '', failed: true });
      });

    return () => {
      cancelled = true;
    };
  }, [vcardUrl]);

  const goPrevImage = () => {
    if (galleryCount <= 1 || galleryIndex === null) return;
    setGalleryIndex((prev) => {
      if (prev === null) return null;
      return (Math.min(prev, galleryCount - 1) - 1 + galleryCount) % galleryCount;
    });
  };

  const goNextImage = () => {
    if (galleryCount <= 1 || galleryIndex === null) return;
    setGalleryIndex((prev) => {
      if (prev === null) return null;
      return (Math.min(prev, galleryCount - 1) + 1) % galleryCount;
    });
  };

  useEffect(() => {
    if (galleryIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGalleryIndex(null);
      if (e.key === 'ArrowLeft' && galleryCount > 1) {
        setGalleryIndex((prev) => {
          if (prev === null) return null;
          return (Math.min(prev, galleryCount - 1) - 1 + galleryCount) % galleryCount;
        });
      }
      if (e.key === 'ArrowRight' && galleryCount > 1) {
        setGalleryIndex((prev) => {
          if (prev === null) return null;
          return (Math.min(prev, galleryCount - 1) + 1) % galleryCount;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [galleryIndex, galleryCount]);

  useEffect(() => {
    if (!tenant.id || !property.id) return;

    if (!shouldRenderLandingWidget) {
      document.getElementById('sp-assistant-widget')?.remove();
      return;
    }

    const widgetCssId = 'sp-assistant-widget-css';
    const widgetScriptId = 'sp-assistant-widget-script';
    let cancelled = false;

    const widgetConfig = property.widget_config || {};

    const initWidget = () => {
      if (cancelled) return;
      if (typeof window.initAssistantWidget !== 'function') return;
      if (document.getElementById('sp-assistant-widget')) return;

      window.initAssistantWidget({
        tokenEndpoint: `${BACKEND_URL}/api/assistant-ia/token`,
        backendApiUrl: BACKEND_URL,
        tenantId: tenant.id,
        propertyId: property.id,
        source: 'landing_page',
        slot: campaign.qr_slot,
        ref: campaign.ref,
        utm_source: campaign.utm_source,
        utm_medium: campaign.utm_medium,
        utm_campaign: campaign.utm_campaign,
        utm_content: campaign.utm_content,
        utm_term: campaign.utm_term,
        variant_id: campaign.variant_id,
        fbclid: campaign.fbclid,
        gclid: campaign.gclid,
        gbraid: campaign.gbraid,
        wbraid: campaign.wbraid,
        lang: widgetConfig.lang || 'es',
        position: widgetConfig.position || 'bottom-right',
        visualizerType: widgetConfig.visualizer_type || 'grid',
        orbSize: typeof widgetConfig.orb_size === 'number' ? widgetConfig.orb_size : 112,
        tooltipText: widgetConfig.tooltip_text || '¿Necesitás ayuda?',
        primaryColor: widgetConfig.primary_color || '',
        secondaryColor: widgetConfig.secondary_color || '',
        stateStyles: widgetConfig.state_styles || undefined,
        autoDisconnectTimeout:
          typeof widgetConfig.auto_disconnect_timeout === 'number'
            ? widgetConfig.auto_disconnect_timeout
            : 300000,
      });
    };

    if (!document.getElementById(widgetCssId)) {
      const css = document.createElement('link');
      css.id = widgetCssId;
      css.rel = 'stylesheet';
      css.href = `${BACKEND_URL}/static/widget/assistant-widget.css?v=${WIDGET_ASSET_VERSION}`;
      document.head.appendChild(css);
    }

    const existingScript = document.getElementById(widgetScriptId) as HTMLScriptElement | null;
    if (existingScript) {
      if (window.initAssistantWidget) {
        initWidget();
      } else {
        existingScript.addEventListener('load', initWidget, { once: true });
      }
    } else {
      const script = document.createElement('script');
      script.id = widgetScriptId;
      script.src = `${BACKEND_URL}/static/widget/assistant-widget.js?v=${WIDGET_ASSET_VERSION}`;
      script.async = true;
      script.onload = initWidget;
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [tenant.id, property.id, property.widget_config, shouldRenderLandingWidget, campaign]);

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isLight
          ? 'bg-white text-zinc-900'
          : isSoft
          ? 'bg-slate-900 text-zinc-100'
          : 'bg-zinc-950 text-zinc-100'
        }`}
    >
      <Script
        src="/vendor/lottie-player.js"
        strategy="afterInteractive"
      />
      <ShareRail themeMode={themeMode} shareTitle={`${property.name} | ${tenant.name}`} />

      <header className={`fixed top-0 left-0 right-0 z-50 border-b backdrop-blur-md transition-colors duration-300 ${headerClass}`}>
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <a
            href={portfolioHref}
            className="inline-flex min-w-0 items-center justify-center gap-3 text-left sm:justify-start"
            aria-label={`Ir al portfolio de ${tenant.name}`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border ${isLight ? 'border-zinc-200 bg-zinc-100' : 'border-white/15 bg-white/10'}`}>
              {tenant.logo_url ? (
                <img
                  src={tenant.logo_url}
                  alt={tenant.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-semibold uppercase">{tenant.name.slice(0, 1)}</span>
              )}
            </span>
            <span className="min-w-0">
              <span className={`block text-[10px] font-semibold uppercase tracking-[0.24em] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Portfolio
              </span>
              <span className="block max-w-[260px] truncate text-base font-semibold leading-tight sm:max-w-[340px]">
                {tenant.name}
              </span>
            </span>
          </a>
          <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={cycleThemeMode}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${pillClass}`}
              aria-label="Cambiar tema"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {isDark ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                ) : isSoft ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 3v18m9-9H3m13.5-5.5l-9 11M7.5 6.5l9 11"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                )}
              </svg>
            </button>
            <LeadPortalAuthLauncher query={favoriteQuery} isLight={isLight} />
            <button
              type="button"
              onClick={() => {
                if (favoriteSaved) return;
                if (hasPortalSession) {
                  void saveFavorite();
                } else {
                  setShowFavoriteAuth(true);
                }
              }}
              disabled={savingFavorite}
              className={`inline-flex h-10 max-w-full items-center justify-center gap-2 rounded-full border px-3 text-[10px] font-semibold uppercase tracking-[0.10em] transition disabled:cursor-wait disabled:opacity-65 sm:px-4 sm:text-[11px] ${favoriteButtonClass}`}
              aria-label="Guardar en Favoritos"
              aria-pressed={favoriteSaved}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0" fill={favoriteSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
              </svg>
              <span>{savingFavorite ? 'Guardando...' : favoriteSaved ? 'Guardado en Favoritos' : 'Guardar en Favoritos'}</span>
            </button>
          </div>
        </div>
      </header>

      {showFavoriteAuth && (
        <LeadPortalAuthClient
          mode="login"
          initialQuery={favoriteQuery}
          presentation="modal"
          theme={isLight ? 'light' : 'dark'}
          onClose={() => setShowFavoriteAuth(false)}
          onAuthenticated={(payload) => {
            if (payload.favorite) {
              setFavoriteSaved(true);
              window.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: { propertyId: property.id } }));
            }
            setShowFavoriteAuth(false);
          }}
        />
      )}

      <main className="pt-[7.25rem] sm:pt-[4.5rem]">
        {property.tour_virtual_url ? (
          <section className="relative min-h-[78svh] w-full overflow-hidden sm:min-h-[calc(100svh-3.5rem)]">
            <iframe
              src={property.tour_virtual_url}
              title={`Tour virtual - ${property.name}`}
              className="absolute inset-0 h-full w-full border-0"
              allow="fullscreen; autoplay; clipboard-write"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          </section>
        ) : images.length > 0 ? (
          <section className="relative min-h-[78svh] w-full overflow-hidden sm:min-h-[calc(100svh-3.5rem)]">
            <img
              key={images[0]}
              {...imageProps(images[0])}
              src={cloudinaryLarge(images[0])}
              alt={property.name}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/45" />
          </section>
        ) : (
          <section aria-labelledby="photos-unavailable" aria-live="polite" className={`flex min-h-80 items-center justify-center px-6 pb-12 pt-24 text-center sm:min-h-96 sm:py-12 ${isLight ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-100'}`}>
            <div className="max-w-lg space-y-5">
              <ImageOff aria-hidden="true" className={`mx-auto h-10 w-10 ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`} />
              <h2 id="photos-unavailable" className="text-2xl font-semibold leading-tight sm:text-3xl">Fotos no disponibles por el momento</h2>
              <p className={isLight ? 'text-zinc-600' : 'text-zinc-300'}>Podés consultar a {businessName} por esta propiedad.</p>
              <a id="photos-unavailable-contact" href={trackedWhatsappUrl || '#contact'} onClick={trackedWhatsappUrl ? trackWhatsappClick : undefined}
                target={trackedWhatsappUrl ? '_blank' : undefined} rel={trackedWhatsappUrl ? 'noopener noreferrer' : undefined}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-zinc-950 transition-colors hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-600">
                <MessageCircle aria-hidden="true" className="h-5 w-5" />Consultar por esta propiedad
              </a>
            </div>
          </section>
        )}

        {heroHasMedia && (
          <div className="pointer-events-none relative z-10 -mt-24 flex justify-center px-4 sm:px-6">
            <a
              href="#property-overview"
              className="pointer-events-auto inline-flex min-h-[92px] min-w-[96px] flex-col items-center justify-center gap-1 rounded-2xl border border-white/55 bg-black/32 px-4 py-3 text-white shadow-[0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-sm transition duration-300 hover:-translate-y-0.5 hover:border-cyan-300/70 hover:shadow-[0_20px_48px_rgba(0,0,0,0.62)]"
              aria-label="Ir al detalle de la propiedad"
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-100/95">
                DESLIZAR
              </span>
              <span className="relative block h-9 w-9">
                {createElement('lottie-player', {
                  src: '/scroll-down.json',
                  background: 'transparent',
                  speed: '1',
                  loop: true,
                  autoplay: true,
                  class: 'h-9 w-9 opacity-95',
                  style: { pointerEvents: 'none' },
                  'aria-hidden': 'true',
                })}
              </span>
            </a>
          </div>
        )}

        <GuestReviews tenantSlug={tenant.slug} propertyId={property.id} />
        {(property.rental_settings?.booking_mode === 'online' || property.rental_settings?.booking_mode === 'inquiry') && <RentalBookingWidget bookingMode={property.rental_settings.booking_mode} tenantSlug={tenant.slug} propertyId={property.id} />}
        <section
          id="property-overview"
          data-reveal-id="overview"
          className={`mx-auto max-w-4xl scroll-mt-24 px-4 py-12 sm:px-6 ${revealClass('overview')}`}
        >
          <div className="mb-6 flex items-center gap-4">
            <GlassButton
              size="default"
              type="button"
              tabIndex={-1}
              aria-label={`Tipo de operación: ${opLabel}`}
              contentClassName="uppercase tracking-[0.16em] font-semibold"
              className="pointer-events-none"
            >
              {opLabel || 'OPERACIÓN'}
            </GlassButton>
            <PropertyBrochureModal property={property} isLight={isLight} />
          </div>
          <h1 className="text-3xl font-bold uppercase tracking-tight sm:text-4xl">
            {addressStr}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            {presentationText}
          </p>
          {fullAddress && (
            <p className="mt-4 text-sm font-medium text-zinc-500 dark:text-zinc-400">
              Dirección de referencia: {fullAddress}
            </p>
          )}

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            <InfoCard
              icon="type"
              label="TIPO"
              value={propType}
              themeMode={themeMode}
            />
            {property.ambientes != null && (
              <InfoCard
                icon="rooms"
                label="AMBIENTES"
                value={String(property.ambientes)}
                themeMode={themeMode}
              />
            )}
            {property.bedrooms != null && (
              <InfoCard
                icon="bed"
                label="DORMITORIOS"
                value={String(property.bedrooms)}
                themeMode={themeMode}
              />
            )}
            {property.bathrooms != null && (
              <InfoCard
                icon="bath"
                label="BAÑOS"
                value={String(property.bathrooms)}
                themeMode={themeMode}
              />
            )}
            {areaRangeLabel ? (
              <InfoCard
                icon="area"
                label="SUPERFICIE"
                value={areaRangeLabel}
                themeMode={themeMode}
              />
            ) : property.area_sqm != null ? (
              <InfoCard
                icon="area"
                label="SUPERFICIE"
                value={`${property.area_sqm} m²`}
                themeMode={themeMode}
              />
            ) : null}
            {property.total_units != null && property.total_units > 0 && (
              <InfoCard
                icon="rooms"
                label="TOTAL UNIDADES"
                value={String(property.total_units)}
                themeMode={themeMode}
              />
            )}
            {property.expenses_amount != null && (
              <InfoCard
                icon="price"
                label="EXPENSAS"
                value={`${property.currency || 'USD'} ${property.expenses_amount.toLocaleString('es-AR')}`}
                themeMode={themeMode}
              />
            )}
            {priceLabel && (
              <InfoCard
                icon="price"
                label="PRECIO"
                value={priceLabel}
                themeMode={themeMode}
              />
            )}
          </div>

          {description && (
            <section className="mt-10" aria-labelledby="property-description-title">
              <h2 id="property-description-title" className="mb-4 text-2xl font-bold">Sobre esta propiedad</h2>
              <div
                id="property-description"
                className={`space-y-4 text-base leading-relaxed ${description.length > 700 && !descriptionExpanded ? 'line-clamp-6' : ''}`}
              >
                {description.split(/\n\s*\n/).map((paragraph, index) => (
                  <p key={index}>
                    {paragraph.split('\n').map((line, lineIndex) => (
                      <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{line}</Fragment>
                    ))}
                  </p>
                ))}
              </div>
              {description.length > 700 && (
                <button
                  type="button"
                  className="mt-3 rounded text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
                  aria-expanded={descriptionExpanded}
                  aria-controls="property-description"
                  onClick={() => setDescriptionExpanded((expanded) => !expanded)}
                >
                  {descriptionExpanded ? 'Ver menos' : 'Ver más'}
                </button>
              )}
            </section>
          )}

          {(amenities.length > 0 || property.apto_credito === true || property.financiacion_propia === true || deliveryDate) && (
            <section className="mt-10" aria-labelledby="property-features-title">
              <h2 id="property-features-title" className="mb-4 text-2xl font-bold">Características</h2>
              {amenities.length > 0 && <ul className="mb-4 list-inside list-disc space-y-1">{amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>}
              <div className="flex flex-wrap gap-2">
                {property.apto_credito === true && <span className={`rounded-full border px-3 py-1 text-sm ${pillClass}`}>Apto crédito</span>}
                {property.financiacion_propia === true && <span className={`rounded-full border px-3 py-1 text-sm ${pillClass}`}>Financiación propia</span>}
                {deliveryDate && <span className={`rounded-full border px-3 py-1 text-sm ${pillClass}`}>Entrega estimada: {deliveryDate}</span>}
              </div>
            </section>
          )}
          {questions.length > 0 && (
            <section className="mt-10" aria-labelledby="property-questions-title">
              <h2 id="property-questions-title" className="mb-4 text-2xl font-bold">Preguntas frecuentes</h2>
              <div className="space-y-3">
                {questions.map(({ question, answer, href, linkLabel }) => (
                  <details key={question} className={`rounded-xl border p-4 ${pillClass}`}>
                    <summary className="cursor-pointer font-semibold">{question}</summary>
                    <p className="mt-3 leading-relaxed">{answer}{href && <> <a href={href} className="underline underline-offset-4" target="_blank" rel="noreferrer" onClick={href === trackedWhatsappUrl ? trackWhatsappClick : undefined}>{linkLabel}</a></>}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <div className="mt-12 flex flex-wrap items-center gap-4">
            {trackedWhatsappUrl && (
              <GlassButton
                size="default"
                tone="whatsapp"
                href={trackedWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                onClick={trackWhatsappClick}
                contentClassName="flex items-center gap-2.5"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                <span>WhatsApp 24/7</span>
              </GlassButton>
            )}
            {tenant.email && (
              <GlassButton
                size="default"
                tone="email"
                href={`mailto:${tenant.email}`}
                contentClassName="flex items-center gap-2.5"
              >
                <Mail className="h-5 w-5" aria-hidden="true" />
                <span>Enviar email</span>
              </GlassButton>
            )}
          </div>
        </section>

        {images.length > 0 && (
          <section
            data-reveal-id="gallery"
            className={`mx-auto max-w-6xl px-4 py-12 sm:px-6 ${revealClass('gallery')}`}
          >
            <h2 className="mb-6 text-2xl font-bold">Galería</h2>
            <div className="space-y-3">
              {featuredImage && (
                <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <button
                    type="button"
                    onClick={() => setGalleryIndex(0)}
                    className="group aspect-[4/3] overflow-hidden rounded-xl border border-transparent shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:hover:border-zinc-700 lg:aspect-auto lg:min-h-[26rem]"
                  >
                    <img
                      {...imageProps(featuredImage)}
                      src={cloudinaryLarge(featuredImage)}
                      alt="Foto 1"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </button>
                  {sideImages.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                      {sideImages.map(({ url, index }) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => setGalleryIndex(index)}
                          className="group aspect-[4/3] overflow-hidden rounded-xl border border-transparent shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:hover:border-zinc-700"
                        >
                          <img
                            {...imageProps(url)}
                            src={cloudinaryLarge(url)}
                            alt={`Foto ${index + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {remainingGalleryImages.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {remainingGalleryImages.map(({ url, index }) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setGalleryIndex(index)}
                      className="group aspect-[4/3] overflow-hidden rounded-xl border border-transparent shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:hover:border-zinc-700"
                    >
                      <img
                        {...imageProps(url)}
                        src={cloudinaryThumb(url)}
                        alt={`Foto ${index + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {galleryOpen && (
          <div
            ref={galleryRef}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
            onClick={() => setGalleryIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Galería de fotos"
          >
            <button
              type="button"
              aria-label="Cerrar galería"
              onClick={() => setGalleryIndex(null)}
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <img
              key={images[safeGalleryIndex]}
              {...imageProps(images[safeGalleryIndex])}
              src={cloudinaryLarge(images[safeGalleryIndex])}
              alt={`Foto ${safeGalleryIndex + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[90vh] max-w-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goPrevImage();
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white transition hover:bg-white/30"
                  aria-label="Imagen anterior"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNextImage();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white transition hover:bg-white/30"
                  aria-label="Imagen siguiente"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            )}
            <div className="absolute bottom-5 rounded-full bg-black/55 px-3 py-1 text-sm text-white/90">
              {safeGalleryIndex + 1} / {images.length}
            </div>
          </div>
        )}

        {property.floor_plan_url && (
          <section
            data-reveal-id="plan"
            className={`mx-auto max-w-4xl px-4 py-12 sm:px-6 ${revealClass('plan')}`}
          >
            <h2 className="mb-6 text-2xl font-bold">Plano</h2>
            <div className="overflow-hidden rounded-xl border border-zinc-200 shadow-sm transition duration-300 hover:shadow-lg dark:border-zinc-700">
              <img
                src={property.floor_plan_url}
                alt="Plano de la propiedad"
                referrerPolicy="no-referrer"
                className="w-full"
              />
            </div>
          </section>
        )}

        {((hasMapboxMap && mapboxProperties.length > 0) || fullAddress) && (
          <section
            data-reveal-id="location"
            className={`mx-auto max-w-5xl px-4 py-12 sm:px-6 ${revealClass('location')}`}
          >
            {hasMapboxMap && mapboxProperties.length > 0 ? (
              <PortfolioMapLoader
                accessToken={tenant.map!.publicToken}
                styleUrl={tenant.map?.styleUrl}
                tenantSlug={tenant.slug}
                tenantName={tenant.name}
                properties={mapboxProperties}
                theme={themeMode}
                isLight={isLight}
                sectionClass={mapSectionClass}
                subtleTextClass={mapSubtleClass}
                titleTextClass={mapTitleClass}
                fillViewport={false}
                mapHeightClass="h-[min(62vh,560px)]"
                title="Ubicación"
                subtitle="Tomá esta ubicación como referencia geográfica. Podés acercar o mover el mapa para explorar la zona."
              />
            ) : (
              <div className={`rounded-2xl border p-5 sm:p-6 ${mapSectionClass}`}>
                <div className="mb-4">
                  <h2 className={`text-xl font-semibold ${mapTitleClass}`}>Ubicación</h2>
                  <p className={`mt-1 text-sm ${mapSubtleClass}`}>
                    {fullAddress
                      ? 'Tomá esta dirección como punto de referencia geográfica.'
                      : 'Referencia geográfica de la propiedad.'}
                  </p>
                </div>
                {fullAddress ? (
                  <p className={`rounded-xl border px-4 py-3 text-sm ${mapFrameClass}`}>{fullAddress}</p>
                ) : null}
                {/* Sin coordenadas, el visitante ve sólo la dirección: las instrucciones de carga van en el CRM, no acá. */}
                {!hasMapboxMap ? (
                  <p className={`mt-3 text-sm ${mapSubtleClass}`}>
                    La ubicación se muestra de forma aproximada para preservar la privacidad y orientar la visita.
                  </p>
                ) : null}
              </div>
            )}
          </section>
        )}

        {property.video_url && (
          <section
            data-reveal-id="video"
            className={`mx-auto max-w-5xl px-4 py-12 sm:px-6 ${revealClass('video')}`}
          >
            <h2 className="mb-6 text-2xl font-bold">Video</h2>
            <div
              className={`aspect-video overflow-hidden rounded-xl border transition duration-300 hover:-translate-y-0.5 ${interactiveCardClass}`}
            >
              <VideoEmbed url={property.video_url} />
            </div>
          </section>
        )}

        {googleReviewsUrl && (
          <section
            data-reveal-id="reviews"
            className={`mx-auto max-w-4xl px-4 py-12 sm:px-6 ${revealClass('reviews')}`}
          >
            <h2 className="mb-6 text-2xl font-bold">Opiniones en Google</h2>
            <div className={`rounded-xl border p-6 ${interactiveCardClass}`}>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Las opiniones de esta inmobiliaria están en Google. Abrí el perfil para ver rating y reseñas reales.
              </p>
              <a
                href={googleReviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-amber-300"
              >
                Ver Google Reviews
              </a>
            </div>
          </section>
        )}

        <section
          id="contact"
          data-reveal-id="contact"
          className={`mx-auto max-w-5xl px-4 py-12 sm:px-6 ${revealClass('contact')}`}
        >
          <div
            className={`rounded-xl border p-6 transition duration-300 hover:-translate-y-0.5 ${interactiveCardClass}`}
          >
            <div className="flex flex-col gap-6">
              <div className="grid gap-8 lg:grid-cols-[1.25fr_0.95fr_1fr] lg:items-center">
                <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Tu asesor:
                  </p>
                  <p className="mt-1 text-lg font-semibold">{contactName}</p>
                  <div className="mt-3 flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 ring-2 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
                    {tenant.profile_photo_url ? (
                      <img
                        src={tenant.profile_photo_url}
                        alt={contactName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-semibold text-zinc-500">
                        {contactName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {tenant.phone && (
                    <a href={`tel:${tenant.phone}`} className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                      {tenant.phone}
                    </a>
                  )}
                  {tenant.email && (
                    <a href={`mailto:${tenant.email}`} className="text-sm text-zinc-600 dark:text-zinc-400">
                      {tenant.email}
                    </a>
                  )}
                </div>

                {vcardUrl && (
                  <div className="flex flex-col items-center text-center">
                    <a
                      href={vcardUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Agenda Mis Datos"
                      className="group inline-flex flex-col items-center rounded-2xl border border-cyan-300/35 bg-cyan-400/10 p-3 transition hover:border-cyan-300/65 hover:bg-cyan-300/15"
                    >
                      {effectiveVcardQrDataUrl ? (
                        <img
                          src={effectiveVcardQrDataUrl}
                          alt="QR Agenda Mis Datos"
                          className="h-36 w-36 rounded-lg bg-white p-1.5 object-contain shadow-[0_8px_24px_rgba(0,0,0,0.15)]"
                        />
                      ) : (
                        <div className="flex h-36 w-36 items-center justify-center rounded-lg bg-white p-2 text-xs text-zinc-500">
                          {vcardQrGenerationFailed ? 'Agenda Mis Datos' : 'Generando QR...'}
                        </div>
                      )}
                      <span className="mt-2 text-xs font-semibold tracking-[0.12em] text-cyan-700 dark:text-cyan-200">
                        Agenda Mis Datos
                      </span>
                    </a>
                  </div>
                )}

                <div className="flex flex-col items-center text-center">
                  {businessName && (
                    <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">{businessName}</p>
                  )}
                  {tenant.logo_url && (
                    <div className="mt-3 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
                      <img
                        src={tenant.logo_url}
                        alt={tenant.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  {(martilleroName || martilleroReg) && (
                    <p className="mt-3 max-w-[260px] text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">
                      Martillero Responsable: {martilleroName || 'No informado'} {martilleroReg ? `Reg. ${martilleroReg}` : ''}
                    </p>
                  )}
                </div>
              </div>

              {trackedWhatsappUrl && (
                <a
                  href={trackedWhatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={trackWhatsappClick}
                  className="mx-auto inline-flex min-h-12 w-full max-w-3xl items-center justify-center rounded-lg bg-green-600 px-5 py-3 text-center text-sm font-bold uppercase tracking-[0.08em] text-white shadow-[0_0_18px_rgba(34,197,94,0.30)] transition duration-300 hover:-translate-y-0.5 hover:bg-green-500 hover:shadow-[0_0_28px_rgba(34,197,94,0.50)] sm:text-base"
                >
                  ::: Envianos tu Consulta ::: WhatsApp las 24/7 :::
                </a>
              )}
              <TenantSocialLinks links={tenant.social_links} themeMode={themeMode} className="justify-center" />
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-4 pb-3 sm:px-6">
          <p className="text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-500">
            {LEGAL_DISCLAIMER}
          </p>
        </section>
        <footer className="border-t border-zinc-200 px-4 py-6 dark:border-zinc-800 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-500">
              {DISCLAIMER}
            </p>
            <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-500">
              Todos los derechos reservados Showtime Prop - Especialistas en Marketing Inmobiliario e
              Inteligencia Artificial.{' '}
              <a
                href="https://showtimeprop.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                showtimeprop.com
              </a>
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}

function InfoCard({
  icon,
  label,
  value,
  themeMode,
}: {
  icon: string;
  label: string;
  value: string;
  themeMode: ThemeMode;
}) {
  const cardClass =
    themeMode === 'light'
      ? 'border-zinc-200 bg-zinc-50 shadow-[0_10px_26px_rgba(15,23,42,0.06)] hover:border-cyan-400/35 hover:shadow-[0_0_22px_rgba(56,189,248,0.20)]'
      : themeMode === 'soft'
      ? 'border-slate-500/55 bg-slate-800/55 shadow-[0_10px_28px_rgba(2,6,23,0.30)] hover:border-cyan-300/45 hover:shadow-[0_0_26px_rgba(34,211,238,0.22)]'
      : 'border-zinc-700/95 bg-zinc-900/55 shadow-[0_12px_34px_rgba(0,0,0,0.44)] hover:border-cyan-400/45 hover:shadow-[0_0_30px_rgba(34,211,238,0.22)]';
  return (
    <div className={`rounded-xl border p-4 transition duration-300 hover:-translate-y-0.5 ${cardClass}`}>
      <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </div>
      <div className="mt-1 font-semibold">{value}</div>
    </div>
  );
}

function getYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    let id = '';

    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      id = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      if (parsed.pathname === '/watch') {
        id = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        id = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        id = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/live/')) {
        id = parsed.pathname.split('/')[2] || '';
      }
    }

    if (!id || !/^[A-Za-z0-9_-]{6,}$/.test(id)) return null;
    return `https://www.youtube.com/embed/${id}`;
  } catch {
    return null;
  }
}

function VideoEmbed({ url }: { url: string }) {
  const ytEmbedUrl = getYouTubeEmbedUrl(url);
  if (ytEmbedUrl) {
    return (
      <iframe
        src={ytEmbedUrl}
        title="Video"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full"
      />
    );
  }

  if (url.includes('iframe.mediadelivery.net')) {
    return (
      <iframe
        src={url}
        title="Video"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full border-0"
      />
    );
  }

  if (url.includes('video.bunnycdn.com')) {
    return (
      <video src={url} controls className="h-full w-full">
        Tu navegador no soporta video.
      </video>
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full bg-zinc-200 dark:bg-zinc-800">
      Ver video
    </a>
  );
}
