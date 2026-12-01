"use client";

import { useState } from "react";
import { Link2, Play, X } from "lucide-react";
import { content } from "../_lib/content";
import { showcaseClients } from "../_lib/site";
import { TourModal } from "./ui/TourModal";

// Captura real del tour de Fortaleza Fit en una computadora (cliente autorizado del carrusel).
const fortaleza = showcaseClients.find((c) => c.slug === "fortaleza-fit");

/**
 * Cómo funciona y qué recibís: los tres pasos (con lo que incluye cada uno), la captura real del
 * link abierto y lo que no incluye. Reemplaza a las secciones separadas de proceso, «qué incluye»
 * y «un link», que repetían los mismos tres hechos.
 */
export function HowItWorksSection() {
  const { cream, proceso, features } = content;
  const [open, setOpen] = useState(false);
  const tour = fortaleza?.tours[0];

  return (
    <section id="proceso" className="relative scroll-mt-24 bg-cream py-16 sm:py-24">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-12 px-5 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0">
          <h2
            className="font-tours-sans font-semibold tracking-[-0.03em] text-cream-ink text-balance"
            style={{ fontSize: "clamp(28px, 4.2vw, 44px)", lineHeight: 1.1 }}
          >
            {cream.title}{" "}
            <span className="font-tours-serif italic font-medium text-cream-ink/75">{cream.titleAccent}</span>
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-cream-body">{cream.body}</p>

          <ol className="mt-10 space-y-8">
            {proceso.pasos.map((paso, i) => (
              <li key={paso.n} data-reveal data-reveal-delay={String(i * 120)} className="flex gap-5">
                <span aria-hidden className="w-9 shrink-0 font-tours-serif text-3xl italic leading-none text-[#8a6400]">
                  {paso.n}
                </span>
                <div>
                  <p className="font-tours-sans text-base font-semibold text-cream-ink">{paso.titulo}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-cream-body">{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <figure className="min-w-0 lg:sticky lg:top-28">
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={!tour}
            aria-label={`Recorrer el tour de ${fortaleza?.nombre ?? "ejemplo"}`}
            className="group block w-full cursor-pointer overflow-hidden rounded-card border border-cream-border bg-cream-card text-left shadow-[0_30px_60px_-24px_rgba(20,20,23,0.35)] transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span className="flex items-center gap-2 border-b border-cream-border px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-cream-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-cream-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-cream-border" />
              <span className="ml-2 flex min-w-0 flex-1 items-center gap-1.5 rounded-pill bg-cream px-3 py-1 text-[11px] text-cream-body">
                <Link2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{cream.capturaUrl}</span>
              </span>
            </span>
            <span className="relative block aspect-[16/10]">
              <img
                src="/tours-media/navegador-fortaleza-fit.webp"
                alt="Tour virtual de Fortaleza Fit abierto en el navegador, con la botonera de información, mapa, fotos y WhatsApp"
                width={1280}
                height={800}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-ink/0 transition-colors duration-300 group-hover:bg-ink/25">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold text-ink shadow-[0_10px_30px_rgba(10,10,11,0.35)]">
                  <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
                </span>
              </span>
            </span>
          </button>
          <figcaption className="mt-3 text-center text-xs text-cream-body">{cream.capturaPie}</figcaption>
        </figure>
      </div>

      <div className="mx-auto mt-14 max-w-5xl px-5">
        <div className="rounded-card border border-cream-border bg-cream-card p-6 sm:p-8">
          <p className="font-tours-sans text-sm font-semibold text-cream-ink">{features.noIncluye.label}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {features.noIncluye.items.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-cream-muted" />
                <span className="text-sm leading-relaxed text-pretty text-cream-body">{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-cream-body">{features.noIncluye.nota}</p>
        </div>
      </div>

      {tour && fortaleza && (
        <TourModal open={open} onClose={() => setOpen(false)} tourUrl={tour.url} title={fortaleza.nombre} />
      )}
    </section>
  );
}
