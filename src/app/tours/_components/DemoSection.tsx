"use client";

import { useState } from "react";
import { ArrowRight, Expand, Loader2, Play, Volume2 } from "lucide-react";
import { content } from "../_lib/content";
import { demoTour } from "../_lib/site";
import { GlassCta } from "./ui/GlassCta";
import { TourModal } from "./ui/TourModal";

const TITULO_TOUR = "Palacio Cosmos — tour de ejemplo";

export function DemoSection() {
  const [started, setStarted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  function start() {
    // En el celular el recuadro queda chico y atrapa el scroll de la página: se abre en grande.
    if (window.matchMedia("(max-width: 639px)").matches) setModalOpen(true);
    else setStarted(true);
  }

  return (
    <section id="demo" className="relative scroll-mt-28 bg-ink py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <div data-reveal className="text-center">
          <h2
            className="mx-auto max-w-2xl font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(28px, 4.6vw, 48px)", lineHeight: 1.1 }}
          >
            {content.demo.title}{" "}
            <span className="font-tours-serif italic font-medium text-gold-gradient">{content.demo.titleAccent}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-body">{content.demo.body}</p>
        </div>

        <div className="relative mt-10 overflow-hidden rounded-card border border-hairline-2 bg-surface shadow-[0_30px_80px_-30px_rgba(245,197,24,0.35)]">
          <div className="relative aspect-[4/3] w-full sm:aspect-[16/8]">
            {started ? (
              <>
                <iframe
                  src={demoTour.url}
                  title="Tour virtual 360 de ejemplo"
                  loading="eager"
                  allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen"
                  allowFullScreen
                  onLoad={() => setLoaded(true)}
                  className="absolute inset-0 h-full w-full border-0"
                />
                {!loaded && (
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-ink text-sm text-body">
                    <Loader2 className="h-4 w-4 animate-spin text-gold" />
                    {content.demo.loading}
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={start}
                className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-4"
              >
                <img
                  src="/tours-demo-poster.jpg"
                  alt=""
                  width={1440}
                  height={680}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/20" />
                <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-gold/40 bg-gold text-ink shadow-[0_10px_40px_rgba(245,197,24,0.45)] transition-transform group-hover:scale-105">
                  <Play className="ml-0.5 h-6 w-6" fill="currentColor" />
                </span>
                <span className="relative font-tours-sans text-sm font-semibold text-white">{content.demo.play}</span>
                <span className="relative flex items-center gap-1.5 px-4 text-center text-xs text-white/80">
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                  {content.demo.muteNote}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center justify-between gap-5 sm:flex-row">
          <a
            href={demoTour.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-tours underline-offset-4 transition-colors hover:text-gold hover:underline"
          >
            <Expand className="h-4 w-4" />
            {content.demo.abrirAparte}
          </a>
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <p className="text-sm font-medium text-white">{content.demo.ctaTexto}</p>
            <GlassCta
              href="#presupuesto"
              tone="gold"
              icon={<ArrowRight className="h-4 w-4" />}
              className="!px-5 !py-3 !text-sm"
            >
              {content.hero.ctaPrimary}
            </GlassCta>
          </div>
        </div>
      </div>

      <TourModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        tourUrl={demoTour.url}
        title={TITULO_TOUR}
      />
    </section>
  );
}
