"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import {
  content,
  cotizador,
  mensajeCotizacion,
  pricing,
  usd,
  type Superficie,
  type TipoLugar,
} from "../_lib/content";
import { waLink } from "../_lib/site";
import { GlassCta } from "./ui/GlassCta";
import { WhatsAppIcon } from "./ui/WhatsAppIcon";

/**
 * Cotizador: el visitante elige tipo de lugar, m² y drone. Hasta 50 m² ve el precio publicado;
 * arriba, «te lo cotizamos» (los otros tramos no se publican). El botón abre WhatsApp con el
 * pedido escrito, así el bot comercial arranca con los datos para cotizar.
 */
export function QuoteSection() {
  const c = content.cotizacion;
  const [tipo, setTipo] = useState<TipoLugar>("vivienda");
  const [superficie, setSuperficie] = useState<Superficie>("hasta50");
  const [aereo, setAereo] = useState(false);

  const publicado = cotizador.superficies.find((s) => s.id === superficie)?.publicado ?? false;
  const precio = aereo ? pricing.tourAereo.price : pricing.tourBase.price;
  const href = waLink(mensajeCotizacion(tipo, superficie, aereo));

  return (
    <section id="presupuesto" className="relative scroll-mt-24 bg-ink py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <div className="text-center">
          <h2
            className="mx-auto max-w-2xl font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(28px, 4.6vw, 48px)", lineHeight: 1.1 }}
          >
            {c.title} <span className="font-tours-serif italic font-medium text-gold">{c.titleAccent}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-body">{c.body}</p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_1fr]">
          <form
            onSubmit={(e) => e.preventDefault()}
            className="min-w-0 space-y-8 rounded-card border border-hairline-2 bg-surface p-6 sm:p-8"
          >
            <fieldset>
              <legend className="font-tours-sans text-[15px] font-semibold text-white">{c.tipoLabel}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {cotizador.tipos.map((t) => (
                  <label key={t.id}>
                    <input
                      type="radio"
                      name="tipo"
                      value={t.id}
                      checked={tipo === t.id}
                      onChange={() => setTipo(t.id)}
                      className="sr-only"
                    />
                    <span className="quote-chip">{t.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="font-tours-sans text-[15px] font-semibold text-white">{c.superficieLabel}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {cotizador.superficies.map((s) => (
                  <label key={s.id}>
                    <input
                      type="radio"
                      name="superficie"
                      value={s.id}
                      checked={superficie === s.id}
                      onChange={() => setSuperficie(s.id)}
                      className="sr-only"
                    />
                    <span className="quote-chip">{s.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-hairline-2 bg-ink/60 p-4 transition-colors hover:border-gold/45">
              <span className="relative mt-0.5 flex h-5 w-5 shrink-0">
                <input
                  type="checkbox"
                  checked={aereo}
                  onChange={(e) => setAereo(e.target.checked)}
                  className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-white/30 bg-ink transition-colors checked:border-gold checked:bg-gold"
                />
                <Check
                  aria-hidden
                  strokeWidth={3}
                  className="pointer-events-none absolute inset-0 m-auto h-3.5 w-3.5 text-ink opacity-0 peer-checked:opacity-100"
                />
              </span>
              <span>
                <span className="block font-tours-sans text-[15px] font-semibold text-white">{c.aereoLabel}</span>
                <span className="mt-1 block text-sm leading-relaxed text-body">{c.aereoAyuda}</span>
              </span>
            </label>
          </form>

          <div className="flex min-w-0 flex-col rounded-card border border-gold/40 bg-surface p-6 sm:p-8">
            <div aria-live="polite" className="min-h-[7.5rem]">
              {publicado ? (
                <>
                  <p className="text-sm text-body">
                    {c.resultadoTour}
                    {aereo ? `, ${c.resultadoAereo}` : ""}
                  </p>
                  <p className="mt-2 flex items-baseline gap-2">
                    <span className="font-tours-sans text-[56px] font-bold leading-none tracking-[-0.03em] text-white tabular-nums">
                      {usd(precio)}
                    </span>
                    <span className="text-base font-medium text-body">+ IVA</span>
                  </p>
                </>
              ) : (
                <>
                  <p className="font-tours-serif text-[40px] font-medium italic leading-tight text-gold">
                    {c.aCotizar}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-body">{c.aCotizarTexto}</p>
                </>
              )}
            </div>

            <ul className="mt-6 space-y-2.5 border-t border-hairline-2 pt-6">
              {c.incluye.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-white/90">
                  <Check className="h-4 w-4 shrink-0 text-success" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-body">{c.hosting}</p>

            <div className="mt-auto pt-8">
              <GlassCta
                href={href}
                tone="gold"
                icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}
                className="w-full !px-4 max-sm:!text-sm"
              >
                {c.cta}
              </GlassCta>
              <p className="mt-3 text-center text-xs leading-relaxed text-muted-tours">{c.ctaNota}</p>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-muted-tours">
          {pricing.ivaNota} {pricing.pagoNota}
        </p>
      </div>
    </section>
  );
}
