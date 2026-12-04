'use client';

import OwnerValuationWizard, { type PersistStepArgs } from '@/components/owner-capture/OwnerValuationWizard';
import { CAPTURE_TEXT, captureErrorMessage, type CaptureLang } from '@/components/smart-bio/capture-text';

type Props = {
  backendUrl: string;
  slug: string;
  tenantSlug: string;
  lang: CaptureLang;
  pageUrl: string;
  /** Vista previa del CRM: se recorren los pasos sin guardar nada. */
  preview?: boolean;
  onTrack?: (eventType: string, eventData?: Record<string, unknown>) => void;
};

export default function SellerValuationWizard({
  backendUrl,
  slug,
  tenantSlug,
  lang,
  pageUrl,
  preview = false,
  onTrack,
}: Props) {
  const persist = async ({ wizardStep, formData, leadId, captureFields, priority, message }: PersistStepArgs) => {
    if (preview) return {};
    const payload: Record<string, unknown> = {
      slug,
      full_name: formData.full_name.trim(),
      phone: formData.phone.trim() || undefined,
      email: formData.email.trim() || undefined,
      intent: 'seller_capture',
      lang,
      page_url: pageUrl,
      wizard_step: wizardStep,
      capture_fields: captureFields,
      message,
      lead_id: leadId || undefined,
    };
    if (wizardStep >= 4) payload.priority = priority;

    // Sin conexión, fetch tira un error del navegador (en inglés): se muestra el genérico en el idioma de la Bio.
    const res = await fetch(`${backendUrl}/api/smart-bios/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!res) throw new Error(CAPTURE_TEXT[lang].saveError);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(captureErrorMessage(lang, data.detail));
    onTrack?.('bio_valuation_step', { step: wizardStep, lead_id: data.lead_id });
    return { lead_id: data.lead_id ? String(data.lead_id) : undefined };
  };

  return (
    <OwnerValuationWizard
      backendUrl={backendUrl}
      tenantSlug={tenantSlug}
      storageKey={`sp_bio_valuation_${slug}${preview ? '_vista_previa' : ''}`}
      intent="seller"
      funnel="seller_valuation"
      lang={lang}
      onPersist={persist}
      onTrack={onTrack}
    />
  );
}
