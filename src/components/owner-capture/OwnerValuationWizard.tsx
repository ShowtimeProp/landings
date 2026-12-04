'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import PublicAddressAutocomplete from '@/components/smart-bio/PublicAddressAutocomplete';
import {
  CAPTURE_TEXT,
  optionText,
  type CaptureLang,
  type CaptureOption,
} from '@/components/smart-bio/capture-text';

export type ValuationFormData = {
  full_name: string;
  phone: string;
  email: string;
  street: string;
  floor: string;
  unit: string;
  city: string;
  place_id: string;
  formatted_address: string;
  latitude: number | null;
  longitude: number | null;
  property_type: string;
  area_total: string;
  area_covered: string;
  bedrooms: string;
  bathrooms: string;
  amenities: string[];
  rental_listing_type: '' | 'vacation' | 'long_term';
  sale_purpose: string;
  sell_timeline: string;
};

export type ValuationIntent = 'seller' | 'landlord';

export type PersistStepResult = {
  lead_id?: string;
};

export type PersistStepArgs = {
  wizardStep: number;
  formData: ValuationFormData;
  leadId: string;
  captureFields: Record<string, unknown>;
  priority: 'high' | 'normal' | 'low';
  message: string;
};

const STEPS = [
  { id: 'contact' },
  { id: 'property' },
  { id: 'amenities' },
  { id: 'purpose' },
  { id: 'timeline' },
  { id: 'thanks' },
] as const;

type StepId = (typeof STEPS)[number]['id'];

// `label` es el rótulo en español: el que ve el cliente en español y el que llega al CRM en el mensaje de cada paso.
const PROPERTY_TYPES: CaptureOption[] = [
  { value: 'casa', label: 'Casa', en: 'House', pt: 'Casa' },
  { value: 'departamento', label: 'Departamento', en: 'Apartment', pt: 'Apartamento' },
  { value: 'terreno', label: 'Terreno', en: 'Land', pt: 'Terreno' },
  { value: 'ph', label: 'PH', en: 'Townhouse (PH)', pt: 'Sobrado (PH)' },
  { value: 'local', label: 'Local comercial', en: 'Retail space', pt: 'Ponto comercial' },
];

const COUNT_OPTIONS = ['1', '2', '3', '4', '5+'];

const AMENITIES: CaptureOption[] = [
  { value: 'cochera', label: 'Cochera', en: 'Parking', pt: 'Garagem' },
  { value: 'balcon', label: 'Balcón', en: 'Balcony', pt: 'Varanda' },
  { value: 'patio', label: 'Patio', en: 'Yard', pt: 'Quintal' },
  { value: 'terraza', label: 'Terraza', en: 'Terrace', pt: 'Terraço' },
  { value: 'piscina', label: 'Piscina', en: 'Pool', pt: 'Piscina' },
  { value: 'seguridad', label: 'Seguridad', en: 'Security', pt: 'Segurança' },
  { value: 'vista_frente', label: 'Vista al frente', en: 'Street-facing', pt: 'De frente para a rua' },
  { value: 'vista_mar', label: 'Vista al mar', en: 'Sea view', pt: 'Vista para o mar' },
];

type PurposeOption = CaptureOption & { priority: 'high' | 'normal' | 'low' };

const SELLER_PURPOSES: PurposeOption[] = [
  { value: 'sell_fast', label: 'Quiero vender rápido', en: 'I want to sell quickly', pt: 'Quero vender rápido', priority: 'high' },
  {
    value: 'price_curiosity',
    label: 'Solo tengo curiosidad por el precio',
    en: "I'm just curious about the price",
    pt: 'Só quero saber quanto vale',
    priority: 'low',
  },
  {
    value: 'sell_to_buy',
    label: 'Quiero vender para comprar otra propiedad',
    en: 'I want to sell to buy another property',
    pt: 'Quero vender para comprar outro imóvel',
    priority: 'normal',
  },
];

const LANDLORD_LISTING_TYPES: Array<CaptureOption & { value: 'vacation' | 'long_term' }> = [
  { value: 'vacation', label: 'Alquiler vacacional o temporal', en: 'Vacation or short-term rental', pt: 'Aluguel por temporada' },
  { value: 'long_term', label: 'Alquiler a largo plazo', en: 'Long-term rental', pt: 'Aluguel de longo prazo' },
];

const LANDLORD_PURPOSES: PurposeOption[] = [
  { value: 'rent_fast', label: 'Quiero alquilar rápido', en: 'I want to rent it out quickly', pt: 'Quero alugar rápido', priority: 'high' },
  {
    value: 'rent_curiosity',
    label: 'Solo quiero saber cuánto podría pedir',
    en: 'I just want to know how much I could ask',
    pt: 'Só quero saber quanto posso pedir',
    priority: 'low',
  },
  {
    value: 'rent_to_move',
    label: 'Voy a mudarme y quiero alquilar esta',
    en: "I'm moving and want to rent this one out",
    pt: 'Vou me mudar e quero alugar este imóvel',
    priority: 'normal',
  },
];

const TIMELINES: CaptureOption[] = [
  { value: 'lt_3m', label: 'Menos de 3 meses', en: 'Less than 3 months', pt: 'Menos de 3 meses' },
  { value: '3_to_6m', label: 'De 3 a 6 meses', en: '3 to 6 months', pt: 'De 3 a 6 meses' },
  { value: 'gt_6m', label: 'Más de 6 meses', en: 'More than 6 months', pt: 'Mais de 6 meses' },
];

const LANDLORD_TIMELINES: CaptureOption[] = [
  {
    value: 'lt_3m',
    label: 'Necesito inquilino en menos de 3 meses',
    en: 'I need a tenant within 3 months',
    pt: 'Preciso de inquilino em menos de 3 meses',
  },
  { value: '3_to_6m', label: 'En 3 a 6 meses', en: 'In 3 to 6 months', pt: 'Em 3 a 6 meses' },
  { value: 'gt_6m', label: 'Sin apuro / más de 6 meses', en: 'No rush / more than 6 months', pt: 'Sem pressa / mais de 6 meses' },
];

type WizardText = {
  steps: Record<StepId, string>;
  landlordPurposeStep: string;
  contactTitle: string;
  contactHint: string;
  fullName: string;
  fullNamePlaceholder: string;
  phone: string;
  whatsapp: string;
  email: string;
  optional: string;
  emailPlaceholder: string;
  propertyTitle: string;
  propertyHintSeller: string;
  propertyHintLandlord: string;
  propertyType: string;
  areaTotal: string;
  areaCovered: string;
  bedrooms: string;
  bathrooms: string;
  amenitiesTitle: string;
  amenitiesHint: string;
  listingTypeTitle: string;
  listingTypeHint: string;
  purposeTitleSeller: string;
  purposeTitleLandlord: string;
  timelineTitleSeller: string;
  timelineTitleLandlord: string;
  thanksSeller: string;
  thanksLandlord: string;
};

// Cartel final sin plazos: no prometemos cuándo se comunica la inmobiliaria.
const WIZARD_TEXT: Record<CaptureLang, WizardText> = {
  es: {
    steps: { contact: 'Contacto', property: 'Propiedad', amenities: 'Extras', purpose: 'Propósito', timeline: 'Plazo', thanks: 'Listo' },
    landlordPurposeStep: 'Tipo',
    contactTitle: 'Datos de contacto',
    contactHint: 'Empezamos por cómo contactarte.',
    fullName: 'Nombre completo',
    fullNamePlaceholder: 'Tu nombre',
    phone: 'Teléfono / WhatsApp',
    whatsapp: 'WhatsApp',
    email: 'Email',
    optional: ' (opcional)',
    emailPlaceholder: 'tu@email.com',
    propertyTitle: 'Datos de la propiedad',
    propertyHintSeller: 'Contanos qué querés valuar.',
    propertyHintLandlord: 'Contanos qué querés alquilar.',
    propertyType: 'Tipo de propiedad',
    areaTotal: 'm² totales',
    areaCovered: 'm² cubiertos',
    bedrooms: 'Dormitorios',
    bathrooms: 'Baños',
    amenitiesTitle: 'Extras de valor',
    amenitiesHint: 'Podés elegir más de uno.',
    listingTypeTitle: '¿Qué tipo de alquiler querés publicar?',
    listingTypeHint: 'Así sabemos cómo publicarla.',
    purposeTitleSeller: '¿Cuál es tu plan o propósito de venta?',
    purposeTitleLandlord: '¿Cuál es tu plan para alquilar?',
    timelineTitleSeller: '¿En cuánto tiempo necesitás vender?',
    timelineTitleLandlord: '¿En cuánto tiempo necesitás alquilar?',
    thanksSeller: 'Listo, recibimos tus datos. Te vamos a contactar para coordinar la valuación.',
    thanksLandlord: 'El equipo ya tiene tus datos y te va a contactar a la brevedad para avanzar con la publicación.',
  },
  en: {
    steps: { contact: 'Contact', property: 'Property', amenities: 'Features', purpose: 'Goal', timeline: 'Timing', thanks: 'Done' },
    landlordPurposeStep: 'Type',
    contactTitle: 'Contact details',
    contactHint: "First, how can we reach you?",
    fullName: 'Full name',
    fullNamePlaceholder: 'Your name',
    phone: 'Phone / WhatsApp',
    whatsapp: 'WhatsApp',
    email: 'Email',
    optional: ' (optional)',
    emailPlaceholder: 'you@email.com',
    propertyTitle: 'Property details',
    propertyHintSeller: 'Tell us about the property you want valued.',
    propertyHintLandlord: 'Tell us about the property you want to rent out.',
    propertyType: 'Property type',
    areaTotal: 'Total m²',
    areaCovered: 'Built m²',
    bedrooms: 'Bedrooms',
    bathrooms: 'Bathrooms',
    amenitiesTitle: 'Features',
    amenitiesHint: 'You can pick more than one.',
    listingTypeTitle: 'What kind of rental do you want to list?',
    listingTypeHint: 'This tells us how to list it.',
    purposeTitleSeller: "What's your plan for the sale?",
    purposeTitleLandlord: "What's your plan for renting it out?",
    timelineTitleSeller: 'How soon do you need to sell?',
    timelineTitleLandlord: 'How soon do you need to rent it out?',
    thanksSeller: "All set, we've received your details. We'll get in touch to arrange the valuation.",
    thanksLandlord: 'The team has your details and will get in touch to move forward with the listing.',
  },
  pt: {
    steps: { contact: 'Contato', property: 'Imóvel', amenities: 'Extras', purpose: 'Objetivo', timeline: 'Prazo', thanks: 'Pronto' },
    landlordPurposeStep: 'Tipo',
    contactTitle: 'Dados de contato',
    contactHint: 'Primeiro, como podemos falar com você?',
    fullName: 'Nome completo',
    fullNamePlaceholder: 'Seu nome',
    phone: 'Telefone / WhatsApp',
    whatsapp: 'WhatsApp',
    email: 'E-mail',
    optional: ' (opcional)',
    emailPlaceholder: 'seu@email.com',
    propertyTitle: 'Dados do imóvel',
    propertyHintSeller: 'Conte qual imóvel você quer avaliar.',
    propertyHintLandlord: 'Conte qual imóvel você quer alugar.',
    propertyType: 'Tipo de imóvel',
    areaTotal: 'm² totais',
    areaCovered: 'm² construídos',
    bedrooms: 'Quartos',
    bathrooms: 'Banheiros',
    amenitiesTitle: 'Diferenciais',
    amenitiesHint: 'Você pode escolher mais de um.',
    listingTypeTitle: 'Que tipo de aluguel você quer anunciar?',
    listingTypeHint: 'Assim sabemos como anunciar o imóvel.',
    purposeTitleSeller: 'Qual é o seu plano para a venda?',
    purposeTitleLandlord: 'Qual é o seu plano para alugar?',
    timelineTitleSeller: 'Em quanto tempo você precisa vender?',
    timelineTitleLandlord: 'Em quanto tempo você precisa alugar?',
    thanksSeller: 'Pronto, recebemos seus dados. Vamos entrar em contato para combinar a avaliação.',
    thanksLandlord: 'A equipe já tem seus dados e vai entrar em contato para seguir com o anúncio.',
  },
};

export const EMPTY_VALUATION_FORM: ValuationFormData = {
  full_name: '',
  phone: '',
  email: '',
  street: '',
  floor: '',
  unit: '',
  city: '',
  place_id: '',
  formatted_address: '',
  latitude: null,
  longitude: null,
  property_type: '',
  area_total: '',
  area_covered: '',
  bedrooms: '',
  bathrooms: '',
  amenities: [],
  rental_listing_type: '',
  sale_purpose: '',
  sell_timeline: '',
};

const contentVariants = {
  hidden: { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.25 } },
  exit: { opacity: 0, x: -40, transition: { duration: 0.18 } },
};

// El mensaje de cada paso queda en la conversación del lead y lo lee el vendedor en el CRM: va con los mismos
// rótulos que ve el cliente, no con los códigos (los códigos viajan aparte, en capture_fields).
function optionLabel(options: ReadonlyArray<CaptureOption>, value: string): string {
  return options.find((item) => item.value === value)?.label || value;
}

function temperatureForPurpose(purpose: string): string {
  if (purpose === 'sell_fast' || purpose === 'rent_fast') return 'hot';
  if (purpose === 'price_curiosity' || purpose === 'rent_curiosity') return 'cold';
  return 'warm';
}

export function buildValuationCaptureFields(formData: ValuationFormData, step: number, funnel: string) {
  const base: Record<string, unknown> = { funnel };
  if (step >= 1) {
    Object.assign(base, {
      street: formData.street,
      floor: formData.floor,
      unit: formData.unit,
      city: formData.city,
      place_id: formData.place_id,
      formatted_address: formData.formatted_address,
      latitude: formData.latitude,
      longitude: formData.longitude,
      property_type: formData.property_type,
      area_total: formData.area_total,
      area_covered: formData.area_covered,
      bedrooms: formData.bedrooms,
      bathrooms: formData.bathrooms,
    });
  }
  if (step >= 2) base.amenities = formData.amenities;
  if (step >= 3) {
    if (formData.rental_listing_type) base.rental_listing_type = formData.rental_listing_type;
    base.sale_purpose = formData.sale_purpose;
    base.lead_temperature = temperatureForPurpose(formData.sale_purpose);
  }
  if (step >= 4) base.sell_timeline = formData.sell_timeline;
  return base;
}

type Props = {
  backendUrl: string;
  tenantSlug: string;
  storageKey: string;
  intent?: ValuationIntent;
  requirePhone?: boolean;
  funnel?: string;
  thanksMessage?: string;
  /** Idioma de lo que ve el cliente (la Smart Bio lo manda; /captacion no, y queda en español). Lo que se guarda en
   *  el CRM no cambia con el idioma. */
  lang?: CaptureLang;
  onPersist: (args: PersistStepArgs) => Promise<PersistStepResult>;
  onComplete?: (leadId: string) => void;
  onTrack?: (eventType: string, eventData?: Record<string, unknown>) => void;
};

export default function OwnerValuationWizard({
  backendUrl,
  tenantSlug,
  storageKey,
  intent = 'seller',
  requirePhone = false,
  funnel = 'seller_valuation',
  thanksMessage,
  lang = 'es',
  onPersist,
  onComplete,
  onTrack,
}: Props) {
  const t = WIZARD_TEXT[lang];
  const common = CAPTURE_TEXT[lang];
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [leadId, setLeadId] = useState('');
  const [formData, setFormData] = useState<ValuationFormData>(EMPTY_VALUATION_FORM);
  const purposes = intent === 'landlord' ? LANDLORD_PURPOSES : SELLER_PURPOSES;
  const timelines = intent === 'landlord' ? LANDLORD_TIMELINES : TIMELINES;
  const isSeller = intent === 'seller';
  const stepTitles = useMemo(
    () =>
      STEPS.map((step) => ({
        ...step,
        title: intent === 'landlord' && step.id === 'purpose' ? t.landlordPurposeStep : t.steps[step.id],
      })),
    [intent, t]
  );

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { leadId?: string; formData?: ValuationFormData; step?: number };
      if (parsed.formData) setFormData({ ...EMPTY_VALUATION_FORM, ...parsed.formData });
      if (parsed.leadId) setLeadId(parsed.leadId);
      if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step < STEPS.length) {
        setCurrentStep(parsed.step);
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ leadId, formData, step: currentStep }));
    } catch {
      // ignore
    }
  }, [storageKey, leadId, formData, currentStep]);

  const updateField = <K extends keyof ValuationFormData>(field: K, value: ValuationFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleAmenity = (value: string) => {
    setFormData((prev) => {
      const amenities = prev.amenities.includes(value)
        ? prev.amenities.filter((item) => item !== value)
        : [...prev.amenities, value];
      return { ...prev, amenities };
    });
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 0:
        if (!formData.full_name.trim()) return false;
        if (requirePhone) return formData.phone.trim() !== '';
        return formData.phone.trim() !== '' || formData.email.trim() !== '';
      case 1:
        return (
          formData.street.trim() !== '' &&
          formData.city.trim() !== '' &&
          formData.property_type !== '' &&
          formData.area_total.trim() !== '' &&
          formData.bedrooms !== '' &&
          formData.bathrooms !== ''
        );
      case 2:
        return true;
      case 3:
        if (!isSeller && !formData.rental_listing_type) return false;
        return formData.sale_purpose !== '';
      case 4:
        return formData.sell_timeline !== '';
      default:
        return true;
    }
  };

  const priorityForPurpose = useMemo(() => {
    return purposes.find((item) => item.value === formData.sale_purpose)?.priority || 'normal';
  }, [formData.sale_purpose, purposes]);

  const stepMessage = (step: number) => {
    const label = isSeller ? 'Valuación' : 'Captación alquiler';
    if (step === 1) return `${label} paso 1: datos de contacto`;
    if (step === 2) {
      const propertyType = formData.property_type ? optionLabel(PROPERTY_TYPES, formData.property_type) : 'Propiedad';
      return `${label} paso 2: ${propertyType} en ${formData.city || formData.street}`;
    }
    if (step === 3) {
      const extras = formData.amenities.map((value) => optionLabel(AMENITIES, value)).join(', ');
      return `${label} paso 3: ${extras ? `extras ${extras}` : 'sin extras'}`;
    }
    if (step === 4) {
      const listingType =
        !isSeller && formData.rental_listing_type
          ? `tipo ${optionLabel(LANDLORD_LISTING_TYPES, formData.rental_listing_type)} · `
          : '';
      return `${label} paso 4: ${listingType}propósito ${optionLabel(purposes, formData.sale_purpose)}`;
    }
    if (step === 5) return `${label} paso 5: plazo ${optionLabel(timelines, formData.sell_timeline)}`;
    return label;
  };

  const persistStep = async (wizardStep: number): Promise<string | null> => {
    setIsSubmitting(true);
    setError('');
    try {
      const result = await onPersist({
        wizardStep,
        formData,
        leadId,
        captureFields: buildValuationCaptureFields(formData, wizardStep - 1, funnel),
        priority: priorityForPurpose,
        message: stepMessage(wizardStep),
      });
      const nextLeadId = result.lead_id ? String(result.lead_id) : leadId;
      if (nextLeadId) setLeadId(nextLeadId);
      onTrack?.('valuation_step', { step: wizardStep, lead_id: nextLeadId, intent });
      return nextLeadId || '';
    } catch (err) {
      // En español, el mensaje de quien guarda (como siempre). En inglés y portugués, el genérico: el backend
      // responde en español.
      if (lang === 'es') setError(err instanceof Error ? err.message : 'No se pudo guardar');
      else setError(common.saveError);
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = async () => {
    if (!isStepValid() || isSubmitting) return;
    let activeLeadId = leadId;
    if (currentStep >= 0 && currentStep <= 4) {
      const persisted = await persistStep(currentStep + 1);
      if (persisted === null) return;
      activeLeadId = persisted;
    }
    if (currentStep < STEPS.length - 1) {
      const next = currentStep + 1;
      setCurrentStep(next);
      if (next === STEPS.length - 1) {
        onComplete?.(activeLeadId);
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 0 && currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const choiceClass = (active: boolean) =>
    cn(
      'flex min-h-11 items-center rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition',
      active
        ? 'border-[var(--bio-primary)] bg-[var(--bio-primary)]/10 text-[var(--bio-text)] ring-2 ring-[var(--bio-primary)]/20'
        : 'border-[var(--bio-border)] bg-[var(--bio-surface)] text-[var(--bio-text)] hover:border-[var(--bio-primary)]'
    );

  const inputClass =
    'h-11 w-full rounded-xl border border-[var(--bio-border)] bg-[var(--bio-bg)] px-3 text-sm text-[var(--bio-text)] outline-none transition focus:border-[var(--bio-primary)]';

  const thanksCopy = thanksMessage || (isSeller ? t.thanksSeller : t.thanksLandlord);

  return (
    <div className="w-full py-1">
      <motion.div className="mb-5" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-2 flex justify-between gap-1">
          {stepTitles.map((step, index) => (
            <button
              key={step.id}
              type="button"
              className="flex flex-1 flex-col items-center"
              onClick={() => {
                if (index <= currentStep && index < STEPS.length - 1) setCurrentStep(index);
              }}
            >
              <span
                className={cn(
                  'h-3.5 w-3.5 rounded-full transition',
                  index < currentStep
                    ? 'bg-[var(--bio-primary)]'
                    : index === currentStep
                      ? 'bg-[var(--bio-primary)] ring-4 ring-[var(--bio-primary)]/25'
                      : 'bg-[var(--bio-border)]'
                )}
              />
              <span
                className={cn(
                  'mt-1 hidden text-[10px] sm:block',
                  index === currentStep ? 'font-semibold text-[var(--bio-primary)]' : 'text-[var(--bio-muted)]'
                )}
              >
                {step.title}
              </span>
            </button>
          ))}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bio-border)]">
          <motion.div
            className="h-full bg-[var(--bio-primary)]"
            animate={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }}
            transition={{ duration: 0.25 }}
          />
        </div>
      </motion.div>

      <div className="overflow-hidden rounded-2xl border border-[var(--bio-border)] bg-[var(--bio-surface)] shadow-sm">
        <AnimatePresence mode="wait">
          <motion.div key={currentStep} initial="hidden" animate="visible" exit="exit" variants={contentVariants} className="p-4 sm:p-5">
            {currentStep === 0 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{t.contactTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{t.contactHint}</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{t.fullName}</label>
                  <input className={inputClass} value={formData.full_name} onChange={(e) => updateField('full_name', e.target.value)} placeholder={t.fullNamePlaceholder} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{requirePhone ? t.whatsapp : t.phone}</label>
                  <input className={inputClass} value={formData.phone} onChange={(e) => updateField('phone', e.target.value)} placeholder="+54 9 ..." />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">
                    {t.email}
                    {requirePhone ? t.optional : ''}
                  </label>
                  <input className={inputClass} type="email" value={formData.email} onChange={(e) => updateField('email', e.target.value)} placeholder={t.emailPlaceholder} />
                </div>
              </div>
            )}

            {currentStep === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{t.propertyTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">
                    {isSeller ? t.propertyHintSeller : t.propertyHintLandlord}
                  </p>
                </div>
                <PublicAddressAutocomplete
                  backendUrl={backendUrl}
                  tenantSlug={tenantSlug}
                  lang={lang}
                  street={formData.street}
                  city={formData.city}
                  floor={formData.floor}
                  unit={formData.unit}
                  onStreetChange={(v) => updateField('street', v)}
                  onCityChange={(v) => updateField('city', v)}
                  onFloorChange={(v) => updateField('floor', v)}
                  onUnitChange={(v) => updateField('unit', v)}
                  onPlaceResolved={(details) => {
                    updateField('place_id', details.place_id || '');
                    updateField('formatted_address', details.formatted_address || '');
                    updateField('latitude', details.latitude ?? null);
                    updateField('longitude', details.longitude ?? null);
                  }}
                  inputClassName={inputClass}
                />
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.propertyType}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {PROPERTY_TYPES.map((item) => (
                      <button key={item.value} type="button" className={choiceClass(formData.property_type === item.value)} onClick={() => updateField('property_type', item.value)}>
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.areaTotal}</label>
                    <input className={inputClass} inputMode="decimal" value={formData.area_total} onChange={(e) => updateField('area_total', e.target.value)} placeholder="120" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.areaCovered}</label>
                    <input className={inputClass} inputMode="decimal" value={formData.area_covered} onChange={(e) => updateField('area_covered', e.target.value)} placeholder="90" />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.bedrooms}</p>
                  <div className="flex flex-wrap gap-2">
                    {COUNT_OPTIONS.map((item) => (
                      <button key={`bed-${item}`} type="button" className={cn(choiceClass(formData.bedrooms === item), 'min-w-12 justify-center')} onClick={() => updateField('bedrooms', item)}>
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.bathrooms}</p>
                  <div className="flex flex-wrap gap-2">
                    {COUNT_OPTIONS.map((item) => (
                      <button key={`bath-${item}`} type="button" className={cn(choiceClass(formData.bathrooms === item), 'min-w-12 justify-center')} onClick={() => updateField('bathrooms', item)}>
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{t.amenitiesTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{t.amenitiesHint}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AMENITIES.map((item) => (
                    <button key={item.value} type="button" className={choiceClass(formData.amenities.includes(item.value))} onClick={() => toggleAmenity(item.value)}>
                      {optionText(item, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-4">
                {!isSeller ? (
                  <div className="space-y-2">
                    <div>
                      <h3 className="text-lg font-semibold">{t.listingTypeTitle}</h3>
                      <p className="mt-1 text-sm text-[var(--bio-muted)]">{t.listingTypeHint}</p>
                    </div>
                    <div className="space-y-2">
                      {LANDLORD_LISTING_TYPES.map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={choiceClass(formData.rental_listing_type === item.value)}
                          onClick={() => updateField('rental_listing_type', item.value)}
                        >
                          {optionText(item, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div>
                  <h3 className="text-lg font-semibold">
                    {isSeller ? t.purposeTitleSeller : t.purposeTitleLandlord}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{common.chooseOne}</p>
                </div>
                <div className="space-y-2">
                  {purposes.map((item) => (
                    <button key={item.value} type="button" className={choiceClass(formData.sale_purpose === item.value)} onClick={() => updateField('sale_purpose', item.value)}>
                      {optionText(item, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">
                    {isSeller ? t.timelineTitleSeller : t.timelineTitleLandlord}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{common.chooseOne}</p>
                </div>
                <div className="space-y-2">
                  {timelines.map((item) => (
                    <button key={item.value} type="button" className={choiceClass(formData.sell_timeline === item.value)} onClick={() => updateField('sell_timeline', item.value)}>
                      {optionText(item, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {currentStep === 5 && (
              <div className="space-y-3 py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bio-primary)] text-[var(--bio-primary-fg)]">
                  <Check className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold">{common.thanksTitle}</h3>
                <p className="text-sm text-[var(--bio-muted)]">{thanksCopy}</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {currentStep < STEPS.length - 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--bio-border)] px-4 py-4 sm:px-5">
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 0 || isSubmitting}
              className="inline-flex h-11 items-center gap-1 rounded-xl border border-[var(--bio-border)] px-4 text-sm font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> {common.back}
            </button>
            <button
              type="button"
              onClick={() => void nextStep()}
              disabled={!isStepValid() || isSubmitting}
              className="inline-flex h-11 items-center gap-1 rounded-xl px-4 text-sm font-semibold text-[var(--bio-primary-fg)] disabled:opacity-50"
              style={{ background: 'var(--bio-primary)' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> {common.saving}
                </>
              ) : currentStep === 4 ? (
                <>
                  {common.send} <Check className="h-4 w-4" />
                </>
              ) : (
                <>
                  {common.next} <ChevronRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>

      {error ? <p className="mt-3 text-sm font-medium text-red-600">{error}</p> : null}
      <p className="mt-3 text-center text-xs text-[var(--bio-muted)]">
        {common.stepOf(currentStep + 1, STEPS.length, stepTitles[currentStep].title)}
      </p>
    </div>
  );
}
