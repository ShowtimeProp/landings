"use client";

import { useEffect, useRef, useState } from "react";
import { HOTSPOTS, PANO, hotspotTourUrl, type PanoHotspot } from "../_lib/pano";
import { TourModal } from "./ui/TourModal";

/**
 * Los puntos de paso de la portada: una segunda pista, sincronizada con la de la foto y por
 * encima de la capa oscura, para que los puntos se vean dorados. Cada punto es un botón que abre
 * el tour real parado en ese lugar.
 *
 * Sólo responden los puntos que se ven: la máscara los esconde detrás del texto (escritorio) o
 * arriba de la franja de foto (celular), y un punto invisible no debe abrir nada. Es un atajo
 * con el mouse o el dedo; con teclado, «Probar un tour» lleva al mismo tour.
 */
export function HeroHotspots() {
  const layerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<PanoHotspot | null>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const section = layer?.closest("section");
    if (!layer || !section) return;
    const buttons = Array.from(layer.querySelectorAll<HTMLButtonElement>("[data-hotspot]"));

    const tick = () => {
      const r = section.getBoundingClientRect();
      if (r.bottom <= 0) return; // portada fuera de pantalla
      const desktop = window.innerWidth >= 768;
      for (const b of buttons) {
        const br = b.getBoundingClientRect();
        const x = br.left + br.width / 2 - r.left;
        const y = br.top + br.height / 2 - r.top;
        // Mismos cortes que la máscara de abajo: a la derecha del 55 % en escritorio,
        // debajo del 76 % en celular.
        const visible = x > 0 && x < r.width && (desktop ? x > r.width * 0.55 : y > r.height * 0.76);
        b.toggleAttribute("data-on", visible);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <div
        ref={layerRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent_72%,black_78%)] md:[mask-image:linear-gradient(to_right,transparent_42%,black_62%)]"
      >
        <div className="pano-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="relative h-full shrink-0" style={{ aspectRatio: `${PANO.w} / ${PANO.h}` }}>
              {HOTSPOTS.map((h) => (
                <button
                  key={h.media}
                  type="button"
                  data-hotspot
                  tabIndex={-1}
                  onClick={() => setOpen(h)}
                  className="hotspot-btn"
                  style={{ left: h.left, top: h.top }}
                >
                  <span className="hotspot" />
                  <span className="hotspot-label">{h.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <TourModal
        open={!!open}
        onClose={() => setOpen(null)}
        tourUrl={open ? hotspotTourUrl(open) : null}
        title={open ? `Palacio Cosmos — ${open.label}` : ""}
      />
    </>
  );
}
