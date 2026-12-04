// Aviso de pantalla completa para las páginas públicas que no pueden mostrar lo que se pidió (tarjeta NFC, Bio no
// publicada). Mismo estilo que el aviso del cartel con QR (src/app/v/[tenant_slug]/[slot]/page.tsx).
// Sirve en server components: «Probar de nuevo» es un link a la misma página, así anda aunque no cargue JavaScript.

export type PublicNoticeProps = {
  title: string;
  message: string;
  portfolioUrl?: string | null;
  retryHref?: string | null;
};

/** Sólo links http(s): el botón «Ver otras propiedades» nunca arma un javascript: ni una ruta rara. */
export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function PublicNotice({ title, message, portfolioUrl, retryHref }: PublicNoticeProps) {
  const portfolio = safeHttpUrl(portfolioUrl);
  return (
    <main className="flex min-h-dvh items-center bg-[#07090d] px-6 py-16 text-zinc-100">
      <section className="mx-auto w-full max-w-md">
        <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight">{title}</h1>
        <p className="mt-4 text-pretty text-base leading-relaxed text-zinc-300">{message}</p>
        {portfolio || retryHref ? (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {portfolio ? (
              <a
                href={portfolio}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-zinc-950 hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Ver otras propiedades
              </a>
            ) : null}
            {retryHref ? (
              <a
                href={retryHref}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 px-5 py-3 font-semibold text-zinc-100 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Probar de nuevo
              </a>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
