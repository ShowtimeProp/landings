/**
 * Slug de una Smart Bio tal como viaja en los links de la tarjeta de contacto (?bio=). El backend arma los slugs con
 * [a-z0-9-] y su /api/properties/public/vcard acepta hasta 140 caracteres: cualquier otra cosa se limpia acá.
 * Vacío = sin Bio (la tarjeta sale con los datos de la inmobiliaria, como siempre).
 */
export function normalizeBioSlug(raw: unknown): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140)
    .replace(/-+$/, '');
}

/**
 * `?ref=..&bio=..` para /vcard-file (vacío si no hay ninguno). Los valores tienen que venir ya normalizados.
 * Vive acá y no en el componente de cliente porque la página del servidor también lo usa (redirect de links .vcf viejos).
 */
export function vcardFileQuery(refCode?: string, bioSlug?: string): string {
  const query = new URLSearchParams();
  if (refCode) query.set('ref', refCode);
  if (bioSlug) query.set('bio', bioSlug);
  const text = query.toString();
  return text ? `?${text}` : '';
}
