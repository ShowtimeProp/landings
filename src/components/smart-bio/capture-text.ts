// Textos de los formularios de la Smart Bio (vender, comprar, alquilar) en los idiomas de la Bio.
// Sólo lo que ve el cliente: el mensaje de cada paso y los códigos de capture_fields van siempre en español,
// porque los lee el vendedor en el CRM.

export type CaptureLang = 'es' | 'en' | 'pt';

/** Opción de un formulario: `label` es el rótulo en español (el mismo que llega al CRM); `en` y `pt`, el que ve el
 *  cliente en esos idiomas. */
export type CaptureOption = { value: string; label: string; en: string; pt: string };

export function optionText(item: CaptureOption, lang: CaptureLang): string {
  return lang === 'es' ? item.label : item[lang];
}

type CommonText = {
  back: string;
  next: string;
  send: string;
  saving: string;
  thanksTitle: string;
  chooseOne: string;
  stepOf: (step: number, total: number, title: string) => string;
  /** Error genérico al guardar un paso (sin conexión, o el backend respondió con un error que no es para el cliente). */
  saveError: string;
  /** Paso de contacto de comprar y alquilar. */
  contactTitle: string;
  contactHint: string;
  fullName: string;
  fullNamePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  phone: string;
};

export const CAPTURE_TEXT: Record<CaptureLang, CommonText> = {
  es: {
    back: 'Atrás',
    next: 'Siguiente',
    send: 'Enviar',
    saving: 'Guardando...',
    thanksTitle: '¡Gracias!',
    chooseOne: 'Elegí una opción.',
    stepOf: (step, total, title) => `Paso ${step} de ${total}: ${title}`,
    saveError: 'No pudimos guardar tus datos. Probá de nuevo.',
    contactTitle: 'Información de contacto',
    contactHint: 'Datos indispensables para contactarte.',
    fullName: 'Nombre y apellido',
    fullNamePlaceholder: 'Tu nombre completo',
    email: 'Correo electrónico',
    emailPlaceholder: 'tu@email.com',
    phone: 'Teléfono / WhatsApp',
  },
  en: {
    back: 'Back',
    next: 'Next',
    send: 'Send',
    saving: 'Saving...',
    thanksTitle: 'Thank you!',
    chooseOne: 'Choose one.',
    stepOf: (step, total, title) => `Step ${step} of ${total}: ${title}`,
    saveError: "We couldn't save your details. Please try again.",
    contactTitle: 'Contact details',
    contactHint: 'What we need to get in touch with you.',
    fullName: 'Full name',
    fullNamePlaceholder: 'Your full name',
    email: 'Email',
    emailPlaceholder: 'you@email.com',
    phone: 'Phone / WhatsApp',
  },
  pt: {
    back: 'Voltar',
    next: 'Próximo',
    send: 'Enviar',
    saving: 'Salvando...',
    thanksTitle: 'Obrigado!',
    chooseOne: 'Escolha uma opção.',
    stepOf: (step, total, title) => `Etapa ${step} de ${total}: ${title}`,
    saveError: 'Não foi possível salvar seus dados. Tente novamente.',
    contactTitle: 'Dados de contato',
    contactHint: 'O que precisamos para falar com você.',
    fullName: 'Nome completo',
    fullNamePlaceholder: 'Seu nome completo',
    email: 'E-mail',
    emailPlaceholder: 'seu@email.com',
    phone: 'Telefone / WhatsApp',
  },
};

/** Error que se muestra cuando el backend rechaza un paso: su `detail` viene en español, así que en inglés y
 *  portugués va el genérico. En español se muestra tal cual (si es texto) como hasta ahora. */
export function captureErrorMessage(lang: CaptureLang, detail: unknown): string {
  if (lang === 'es' && typeof detail === 'string' && detail.trim()) return detail;
  return CAPTURE_TEXT[lang].saveError;
}
