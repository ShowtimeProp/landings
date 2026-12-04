'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CAPTURE_TEXT,
  captureErrorMessage,
  optionText,
  type CaptureLang,
  type CaptureOption,
} from '@/components/smart-bio/capture-text';

export type RentalFormData = {
  full_name: string;
  email: string;
  phone: string;
  rental_type: '' | 'vacation' | 'long_term';
  // 3A vacation
  check_in: string;
  check_out: string;
  adults: string;
  children: string;
  stay_reason: string;
  // 3B long-term
  move_timeline: string;
  rent_budget: string;
  occupation: string;
  pets: string;
};

const STEPS = [{ id: 'contact' }, { id: 'filter' }, { id: 'qualify' }, { id: 'thanks' }] as const;

type StepId = (typeof STEPS)[number]['id'];

// `label` es el rótulo en español: el que ve el cliente en español y el que llega al CRM en el mensaje de cada paso.
const RENTAL_TYPES: Array<CaptureOption & { value: 'vacation' | 'long_term' }> = [
  { value: 'vacation', label: 'Alquiler vacacional o temporal', en: 'Vacation or short-term rental', pt: 'Aluguel por temporada' },
  {
    value: 'long_term',
    label: 'Alquiler a largo plazo / Vivienda permanente',
    en: 'Long-term rental / permanent home',
    pt: 'Aluguel de longo prazo / moradia fixa',
  },
];

const STAY_REASONS: CaptureOption[] = [
  { value: 'vacation', label: 'Vacaciones / Turismo', en: 'Vacation / tourism', pt: 'Férias / turismo' },
  { value: 'work', label: 'Trabajo / Nómada digital', en: 'Work / digital nomad', pt: 'Trabalho / nômade digital' },
  { value: 'temporary_move', label: 'Mudanza temporal o salud', en: 'Temporary move or health reasons', pt: 'Mudança temporária ou saúde' },
];

const MOVE_TIMELINES: Array<CaptureOption & { temperature: string; priority: 'high' | 'normal' | 'low' }> = [
  {
    value: 'immediate',
    label: 'De inmediato (menos de 30 días)',
    en: 'Right away (within 30 days)',
    pt: 'Imediatamente (menos de 30 dias)',
    temperature: 'hot',
    priority: 'high',
  },
  { value: '1_2_months', label: 'En 1 o 2 meses', en: 'In 1 or 2 months', pt: 'Em 1 ou 2 meses', temperature: 'warm', priority: 'normal' },
  {
    value: 'evaluating',
    label: 'Solo estoy evaluando opciones',
    en: "I'm just weighing my options",
    pt: 'Só estou avaliando opções',
    temperature: 'cold',
    priority: 'low',
  },
];

const RENT_BUDGETS: CaptureOption[] = [
  { value: 'lt_500', label: 'Hasta USD 500 / mes', en: 'Up to USD 500 / month', pt: 'Até USD 500 / mês' },
  { value: '500_800', label: 'USD 500 – 800 / mes', en: 'USD 500 – 800 / month', pt: 'USD 500 – 800 / mês' },
  { value: '800_1200', label: 'USD 800 – 1.200 / mes', en: 'USD 800 – 1,200 / month', pt: 'USD 800 – 1.200 / mês' },
  { value: '1200_2000', label: 'USD 1.200 – 2.000 / mes', en: 'USD 1,200 – 2,000 / month', pt: 'USD 1.200 – 2.000 / mês' },
  { value: 'gt_2000', label: 'Más de USD 2.000 / mes', en: 'Over USD 2,000 / month', pt: 'Mais de USD 2.000 / mês' },
];

const OCCUPATIONS: CaptureOption[] = [
  { value: 'employee', label: 'Empleado en relación de dependencia', en: 'Salaried employee', pt: 'Empregado com carteira assinada' },
  {
    value: 'self_employed',
    label: 'Autónomo / Freelancer / Empresario',
    en: 'Self-employed / freelancer / business owner',
    pt: 'Autônomo / freelancer / empresário',
  },
  { value: 'student_retiree', label: 'Estudiante / Jubilado', en: 'Student / retired', pt: 'Estudante / aposentado' },
];

const PETS: CaptureOption[] = [
  { value: 'none', label: 'No tengo mascotas', en: 'No pets', pt: 'Não tenho animais de estimação' },
  { value: 'dogs', label: 'Sí, perro(s)', en: 'Yes, dog(s)', pt: 'Sim, cachorro(s)' },
  { value: 'cats', label: 'Sí, gato(s)', en: 'Yes, cat(s)', pt: 'Sim, gato(s)' },
  { value: 'other', label: 'Sí, otro tipo de mascota', en: 'Yes, another kind of pet', pt: 'Sim, outro tipo de animal' },
];

const RENTAL_TEXT: Record<
  CaptureLang,
  {
    steps: Record<StepId, string>;
    typeTitle: string;
    searchTitle: string;
    stayTitle: string;
    stayHint: string;
    checkIn: string;
    checkOut: string;
    adults: string;
    children: string;
    stayReason: string;
    searchHint: string;
    moveTimeline: string;
    rentBudget: string;
    occupation: string;
    pets: string;
    thanksVacation: string;
    thanksLongTerm: string;
  }
> = {
  es: {
    steps: { contact: 'Contacto', filter: 'Tipo', qualify: 'Detalles', thanks: 'Listo' },
    typeTitle: '¿Qué tipo de alquiler buscás?',
    searchTitle: 'Contanos sobre tu búsqueda',
    stayTitle: 'Contanos sobre tu estadía',
    stayHint: 'Con esto te mostramos opciones para tus fechas.',
    checkIn: 'Llegada',
    checkOut: 'Salida',
    adults: 'Adultos',
    children: 'Niños',
    stayReason: '¿Cuál es el motivo de tu viaje o estadía?',
    searchHint: 'Con esto te mostramos opciones que se ajusten a lo que necesitás.',
    moveTimeline: '¿Cuándo necesitás mudarte?',
    rentBudget: '¿Cuál es tu presupuesto máximo mensual de alquiler?',
    occupation: '¿Cuál es tu situación laboral u ocupación actual?',
    pets: '¿Tenés mascotas?',
    thanksVacation: 'Ya tenemos tu consulta vacacional. Te contactamos con opciones según tus fechas.',
    thanksLongTerm: 'Ya sabemos qué estás buscando. Te vamos a contactar con opciones que se ajusten a tu presupuesto.',
  },
  en: {
    steps: { contact: 'Contact', filter: 'Type', qualify: 'Details', thanks: 'Done' },
    typeTitle: 'What kind of rental are you looking for?',
    searchTitle: 'Tell us what you are looking for',
    stayTitle: 'Tell us about your stay',
    stayHint: 'This helps us find options for your dates.',
    checkIn: 'Check-in',
    checkOut: 'Check-out',
    adults: 'Adults',
    children: 'Children',
    stayReason: "What's the reason for your trip or stay?",
    searchHint: 'This helps us show you options that fit what you need.',
    moveTimeline: 'When do you need to move in?',
    rentBudget: "What's the most you want to pay in rent per month?",
    occupation: "What's your current work situation?",
    pets: 'Do you have pets?',
    thanksVacation: "We have your vacation inquiry. We'll get in touch with options for your dates.",
    thanksLongTerm: "Now we know what you're looking for. We'll get in touch with options that fit your budget.",
  },
  pt: {
    steps: { contact: 'Contato', filter: 'Tipo', qualify: 'Detalhes', thanks: 'Pronto' },
    typeTitle: 'Que tipo de aluguel você procura?',
    searchTitle: 'Conte o que você procura',
    stayTitle: 'Conte sobre a sua estadia',
    stayHint: 'Assim mostramos opções para as suas datas.',
    checkIn: 'Chegada',
    checkOut: 'Saída',
    adults: 'Adultos',
    children: 'Crianças',
    stayReason: 'Qual é o motivo da viagem ou estadia?',
    searchHint: 'Assim mostramos opções que atendam ao que você precisa.',
    moveTimeline: 'Quando você precisa se mudar?',
    rentBudget: 'Qual é o valor máximo de aluguel por mês?',
    occupation: 'Qual é a sua situação profissional atual?',
    pets: 'Você tem animais de estimação?',
    thanksVacation: 'Recebemos sua consulta de temporada. Vamos entrar em contato com opções para as suas datas.',
    thanksLongTerm: 'Agora sabemos o que você procura. Vamos entrar em contato com opções dentro do seu orçamento.',
  },
};

const EMPTY_FORM: RentalFormData = {
  full_name: '',
  email: '',
  phone: '',
  rental_type: '',
  check_in: '',
  check_out: '',
  adults: '2',
  children: '0',
  stay_reason: '',
  move_timeline: '',
  rent_budget: '',
  occupation: '',
  pets: '',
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

// 2027-01-10 → 10/01/2027 (el input date entrega AAAA-MM-DD).
function dayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return year && month && day ? `${day}/${month}/${year}` : isoDate;
}

// La vista previa guarda su avance aparte: si el dueño después abre la Bio real en la misma pestaña, no la encuentra
// terminada.
function storageKey(slug: string, preview = false) {
  return `sp_bio_rental_${slug}${preview ? '_vista_previa' : ''}`;
}

function buildCaptureFields(formData: RentalFormData, step: number) {
  const base: Record<string, unknown> = { funnel: 'rental_prequalification' };
  if (step >= 1) {
    base.rental_type = formData.rental_type;
  }
  if (step >= 2 && formData.rental_type === 'vacation') {
    Object.assign(base, {
      check_in: formData.check_in,
      check_out: formData.check_out,
      adults: formData.adults,
      children: formData.children,
      stay_reason: formData.stay_reason,
      lead_temperature: 'warm',
    });
  }
  if (step >= 2 && formData.rental_type === 'long_term') {
    const timeline = MOVE_TIMELINES.find((item) => item.value === formData.move_timeline);
    Object.assign(base, {
      move_timeline: formData.move_timeline,
      rent_budget: formData.rent_budget,
      occupation: formData.occupation,
      pets: formData.pets,
      lead_temperature: timeline?.temperature || 'warm',
    });
  }
  return base;
}

type Props = {
  backendUrl: string;
  propertyId?: string;
  slug: string;
  lang: CaptureLang;
  pageUrl: string;
  /** Vista previa del CRM: se recorren los pasos sin guardar nada. */
  preview?: boolean;
  onTrack?: (eventType: string, eventData?: Record<string, unknown>) => void;
};

export default function RentalCaptureWizard({ backendUrl, slug, lang, pageUrl, preview = false, onTrack, propertyId }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [leadId, setLeadId] = useState('');
  const [formData, setFormData] = useState<RentalFormData>(EMPTY_FORM);
  const t = RENTAL_TEXT[lang];
  const common = CAPTURE_TEXT[lang];

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey(propertyId ? `${slug}:${propertyId}` : slug, preview));
      if (!raw) return;
      const parsed = JSON.parse(raw) as { leadId?: string; formData?: RentalFormData; step?: number };
      if (parsed.formData) setFormData({ ...EMPTY_FORM, ...parsed.formData });
      if (parsed.leadId) setLeadId(parsed.leadId);
      if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step < STEPS.length) {
        setCurrentStep(parsed.step);
      }
    } catch {
      // ignore
    }
  }, [slug, propertyId, preview]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey(propertyId ? `${slug}:${propertyId}` : slug, preview),
        JSON.stringify({ leadId, formData, step: currentStep })
      );
    } catch {
      // ignore
    }
  }, [slug, propertyId, preview, leadId, formData, currentStep]);

  const updateField = <K extends keyof RentalFormData>(field: K, value: RentalFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 0:
        return (
          formData.full_name.trim() !== '' &&
          formData.email.trim() !== '' &&
          formData.phone.trim() !== ''
        );
      case 1:
        return formData.rental_type === 'vacation' || formData.rental_type === 'long_term';
      case 2:
        if (formData.rental_type === 'vacation') {
          return (
            formData.check_in !== '' &&
            formData.check_out !== '' &&
            formData.check_out >= formData.check_in &&
            Number(formData.adults) >= 1 &&
            formData.stay_reason !== ''
          );
        }
        return (
          formData.move_timeline !== '' &&
          formData.rent_budget !== '' &&
          formData.occupation !== '' &&
          formData.pets !== ''
        );
      default:
        return true;
    }
  };

  const priority = useMemo(() => {
    if (formData.rental_type === 'long_term') {
      return MOVE_TIMELINES.find((item) => item.value === formData.move_timeline)?.priority || 'normal';
    }
    return 'normal';
  }, [formData.move_timeline, formData.rental_type]);

  const stepMessage = (step: number) => {
    if (step === 1) return 'Alquiler paso 1: datos de contacto';
    if (step === 2) return `Alquiler paso 2: tipo ${optionLabel(RENTAL_TYPES, formData.rental_type)}`;
    if (step === 3 && formData.rental_type === 'vacation') {
      const adults = Number(formData.adults) || 0;
      const children = Number(formData.children) || 0;
      return `Alquiler vacacional: del ${dayLabel(formData.check_in)} al ${dayLabel(formData.check_out)} · ${adults} ${adults === 1 ? 'adulto' : 'adultos'} · ${children} ${children === 1 ? 'niño' : 'niños'} · ${optionLabel(STAY_REASONS, formData.stay_reason)}`;
    }
    if (step === 3) {
      return `Alquiler largo plazo: ${optionLabel(MOVE_TIMELINES, formData.move_timeline)} · ${optionLabel(RENT_BUDGETS, formData.rent_budget)} · ${optionLabel(OCCUPATIONS, formData.occupation)} · ${optionLabel(PETS, formData.pets)}`;
    }
    return 'Precalificación alquiler Smart Bio';
  };

  const persistStep = async (wizardStep: number): Promise<string | null> => {
    setIsSubmitting(true);
    setError('');
    try {
      if (preview) return leadId || '';
      if (propertyId && wizardStep < 3) return '';
      const payload: Record<string, unknown> = {
        slug,
        full_name: formData.full_name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        intent: 'vacation_rental',
        lang,
        page_url: pageUrl,
        wizard_step: wizardStep,
        capture_fields: buildCaptureFields(formData, wizardStep - 1),
        message: stepMessage(wizardStep),
        lead_id: leadId || undefined,
      };
      if (wizardStep >= 3) payload.priority = priority;

      const endpoint = propertyId ? '/api/properties/public/contact-email' : '/api/smart-bios/public/contact';
      const contact = propertyId ? { tenant_slug: slug, property_id: propertyId, full_name: formData.full_name.trim(), email: formData.email.trim(), whatsapp: formData.phone.trim(), message: stepMessage(wizardStep), source: 'rental_inquiry', page_url: pageUrl } : payload;
      // Sin conexión, fetch tira un error del navegador (en inglés): se muestra el genérico en el idioma de la Bio.
      const res = await fetch(`${backendUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contact),
      }).catch(() => null);
      if (!res) throw new Error(common.saveError);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(captureErrorMessage(lang, data.detail));
      const nextLeadId = data.lead_id ? String(data.lead_id) : leadId;
      if (nextLeadId) setLeadId(nextLeadId);
      onTrack?.('bio_rental_step', {
        step: wizardStep,
        lead_id: nextLeadId,
        rental_type: formData.rental_type,
      });
      return nextLeadId || '';
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : common.saveError);
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = async () => {
    if (!isStepValid() || isSubmitting) return;
    if (currentStep >= 0 && currentStep <= 2) {
      const ok = await persistStep(currentStep + 1);
      if (ok === null) return;
    }
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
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

  const qualifyTitle = formData.rental_type === 'long_term' ? t.searchTitle : t.stayTitle;

  return (
    <div className="w-full py-1">
      <motion.div className="mb-5" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-2 flex justify-between gap-1">
          {STEPS.map((step, index) => (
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
                {t.steps[step.id]}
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
          <motion.div key={`${currentStep}-${formData.rental_type}`} initial="hidden" animate="visible" exit="exit" variants={contentVariants} className="p-4 sm:p-5">
            {currentStep === 0 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{common.contactTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{common.contactHint}</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{common.fullName}</label>
                  <input className={inputClass} value={formData.full_name} onChange={(e) => updateField('full_name', e.target.value)} placeholder={common.fullNamePlaceholder} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{common.email}</label>
                  <input className={inputClass} type="email" value={formData.email} onChange={(e) => updateField('email', e.target.value)} placeholder={common.emailPlaceholder} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{common.phone}</label>
                  <input className={inputClass} value={formData.phone} onChange={(e) => updateField('phone', e.target.value)} placeholder="+54 9 ..." />
                </div>
              </div>
            )}

            {currentStep === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{t.typeTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{common.chooseOne}</p>
                </div>
                <div className="space-y-2">
                  {RENTAL_TYPES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={choiceClass(formData.rental_type === item.value)}
                      onClick={() => updateField('rental_type', item.value)}
                    >
                      {optionText(item, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {currentStep === 2 && formData.rental_type === 'vacation' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{qualifyTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{t.stayHint}</p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.checkIn}</label>
                    <input
                      className={inputClass}
                      type="date"
                      value={formData.check_in}
                      onChange={(e) => updateField('check_in', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.checkOut}</label>
                    <input
                      className={inputClass}
                      type="date"
                      value={formData.check_out}
                      min={formData.check_in || undefined}
                      onChange={(e) => updateField('check_out', e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.adults}</label>
                    <input
                      className={inputClass}
                      type="number"
                      min={1}
                      max={30}
                      value={formData.adults}
                      onChange={(e) => updateField('adults', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t.children}</label>
                    <input
                      className={inputClass}
                      type="number"
                      min={0}
                      max={30}
                      value={formData.children}
                      onChange={(e) => updateField('children', e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.stayReason}</p>
                  <div className="space-y-2">
                    {STAY_REASONS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={choiceClass(formData.stay_reason === item.value)}
                        onClick={() => updateField('stay_reason', item.value)}
                      >
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && formData.rental_type === 'long_term' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{qualifyTitle}</h3>
                  <p className="mt-1 text-sm text-[var(--bio-muted)]">{t.searchHint}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.moveTimeline}</p>
                  <div className="space-y-2">
                    {MOVE_TIMELINES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={choiceClass(formData.move_timeline === item.value)}
                        onClick={() => updateField('move_timeline', item.value)}
                      >
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.rentBudget}</p>
                  <div className="space-y-2">
                    {RENT_BUDGETS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={choiceClass(formData.rent_budget === item.value)}
                        onClick={() => updateField('rent_budget', item.value)}
                      >
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.occupation}</p>
                  <div className="space-y-2">
                    {OCCUPATIONS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={choiceClass(formData.occupation === item.value)}
                        onClick={() => updateField('occupation', item.value)}
                      >
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t.pets}</p>
                  <div className="space-y-2">
                    {PETS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={choiceClass(formData.pets === item.value)}
                        onClick={() => updateField('pets', item.value)}
                      >
                        {optionText(item, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-3 py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bio-primary)] text-[var(--bio-primary-fg)]">
                  <Check className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold">{common.thanksTitle}</h3>
                <p className="text-sm text-[var(--bio-muted)]">
                  {formData.rental_type === 'vacation' ? t.thanksVacation : t.thanksLongTerm}
                </p>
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
              ) : currentStep === 2 ? (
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
        {common.stepOf(currentStep + 1, STEPS.length, t.steps[STEPS[currentStep].id])}
      </p>
    </div>
  );
}
