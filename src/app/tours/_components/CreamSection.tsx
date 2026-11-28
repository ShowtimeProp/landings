"use client";

import { useState } from "react";
import { Check, Link2, Play } from "lucide-react";
import { content } from "../_lib/content";
import { showcaseClients } from "../_lib/site";
import { TourModal } from "./ui/TourModal";

// Captura real del tour de Fortaleza Fit en una computadora (cliente autorizado del carrusel).
const fortaleza = showcaseClients.find((c) => c.slug === "fortaleza-fit");

export function CreamSection() {
  const { cream } = content;
  const [open, setOpen] = useState(false);
  const tour = fortaleza?.tours[0];

  return (
    <section className="relative bg-cream py-16 sm:py-24">
      <div className="mx-auto grid max-w-5xl grid-cols-1 items-center gap-12 px-5 lg:grid-cols-2">
        <div data-reveal>
          <h2
            className="font-tours-sans font-semibold tracking-[-0.03em] text-cream-ink text-balance"
            style={{ fontSize: "clamp(28px, 4.2vw, 44px)", lineHeight: 1.1 }}
          >
            {cream.title}{" "}
            <span className="font-tours-serif italic font-medium text-cream-ink/75">{cream.titleAccent}</span>
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-cream-body">{cream.body}</p>

          <ul className="mt-7 space-y-3.5">
            {cream.points.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1f8a3e]" />
                <span className="text-sm leading-relaxed text-cream-body">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <figure data-reveal data-reveal-delay="150" className="min-w-0">
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={!tour}
            aria-label={`Recorrer el tour de ${fortaleza?.nombre ?? "ejemplo"}`}
            className="group block w-full cursor-pointer overflow-hidden rounded-card border border-cream-border bg-cream-card text-left shadow-[0_30px_60px_-24px_rgba(20,20,23,0.35)] transition-transform duration-300 hover:-translate-y-1"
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
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold text-ink shadow-[0_10px_30px_rgba(10,10,11,0.35)] transition-transform duration-300 group-hover:scale-105">
                  <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
                </span>
              </span>
            </span>
          </button>
          <figcaption className="mt-3 text-center text-xs text-cream-body">{cream.capturaPie}</figcaption>
        </figure>
      </div>

      {tour && fortaleza && (
        <TourModal open={open} onClose={() => setOpen(false)} tourUrl={tour.url} title={fortaleza.nombre} />
      )}
    </section>
  );
}
