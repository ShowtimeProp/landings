import { ArrowRight, Play, Rotate3d } from "lucide-react";
import { content, precioDesde } from "../_lib/content";
import { GlassCta } from "./ui/GlassCta";

// Panorámica 360 real del living de Palacio Cosmos (el mismo tour de la demo), proyectada como
// tira cilíndrica de +26° a −38°: sus dos bordes empalman, así que dos copias seguidas giran
// sin corte. Una sola imagen para todos los anchos (la versión chica se veía borrosa en celular).
const PANO = { src: "/tours-media/hero-360.webp", w: 6144, h: 1241 };

// Los tres puntos de paso reales de esa panorámica, sacados de los datos del tour
// (script_general.js: yaw/pitch), en % de la tira: «al pasillo», «a la entrada» y el de la cocina.
const HOTSPOTS = [
  { left: "26.23%", top: "65.86%" },
  { left: "26.63%", top: "89.63%" },
  { left: "43.53%", top: "83.93%" },
];

/**
 * Una copia de la tira. `ghost` dibuja sólo los puntos de paso (la foto queda invisible pero
 * ocupa su lugar): va en una segunda pista por encima de la capa oscura, sincronizada con la
 * primera, para que los puntos se vean dorados y no apagados.
 */
function PanoCopy({ hidden, ghost }: { hidden?: boolean; ghost?: boolean }) {
  return (
    <div className="relative h-full shrink-0" aria-hidden={hidden || ghost || undefined}>
      <picture className={ghost ? "invisible" : undefined}>
        <img
          src={PANO.src}
          alt={hidden || ghost ? "" : "Living de un departamento en un tour virtual 360"}
          width={PANO.w}
          height={PANO.h}
          fetchPriority={hidden || ghost ? "auto" : "high"}
          decoding="async"
          className="h-full w-auto max-w-none select-none"
          draggable={false}
        />
      </picture>
      {ghost && HOTSPOTS.map((h) => <span key={h.left} className="hotspot" style={{ left: h.left, top: h.top }} />)}
    </div>
  );
}

export function Hero() {
  return (
    // En celular el texto va arriba y queda una franja de foto libre abajo (pb-56).
    <section className="relative flex min-h-[min(92svh,860px)] items-start overflow-hidden bg-ink pt-28 pb-56 md:items-center md:pt-32 md:pb-24">
      <div className="absolute inset-0">
        <div className="pano-track">
          <PanoCopy />
          <PanoCopy hidden />
        </div>
        {/* Oscurece detrás del texto y deja ver la panorámica: abajo en celular, a la derecha en escritorio. */}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/85 via-ink/75 via-70% to-ink/10 md:bg-gradient-to-r md:from-ink/95 md:via-ink/80 md:via-50% md:to-ink/50 lg:via-ink/60 lg:to-ink/10" />
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-ink to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-ink to-transparent md:h-40" />
        {/* Los puntos sólo aparecen sobre la foto, nunca sobre el texto. */}
        <div className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent_72%,black_78%)] md:[mask-image:linear-gradient(to_right,transparent_42%,black_62%)]">
          <div className="pano-track">
            <PanoCopy ghost />
            <PanoCopy ghost />
          </div>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-5">
        <div className="max-w-xl">
          <h1
            className="font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(38px, 6.2vw, 68px)", lineHeight: 1.04 }}
          >
            {content.hero.titleTop}{" "}
            <span className="font-tours-serif italic font-medium text-gold">{content.hero.titleAccent}</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">{content.hero.body}</p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <GlassCta href="#presupuesto" tone="gold" icon={<ArrowRight className="h-4 w-4" />}>
              {content.hero.ctaPrimary}
            </GlassCta>
            <GlassCta href="#demo" icon={<Play className="h-4 w-4" />}>
              {content.hero.ctaSecondary}
            </GlassCta>
          </div>

          <p className="mt-5 flex items-center gap-2 text-sm font-medium text-white/90">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
            {precioDesde}
          </p>
        </div>
      </div>

      <p className="absolute bottom-4 right-5 flex items-center gap-1.5 text-xs text-white/80 md:bottom-5">
        <Rotate3d className="h-3.5 w-3.5 text-gold" />
        {content.hero.fondoNota}
      </p>
    </section>
  );
}
