import { demoTour } from "./site";

/**
 * Panorámica de la portada: el «Living Comedor» de Palacio Cosmos (el mismo tour de la demo),
 * proyectado como tira cilíndrica de +26° a −38°. Sus dos bordes empalman, así que dos copias
 * seguidas giran sin corte.
 */
export const PANO = { src: "/tours-media/hero-360.webp", w: 6144, h: 1241 };

/**
 * Los tres puntos de paso reales de esa panorámica, sacados de los datos del tour
 * (script_general.js: yaw/pitch de cada hotspot), en % de la tira. `media` es la posición del
 * destino en la lista del tour: el reproductor de 3DVista abre ahí con `index.htm#media=N`.
 */
export const HOTSPOTS = [
  { left: "26.23%", top: "65.86%", media: 11, label: "Habitaciones" },
  { left: "26.63%", top: "89.63%", media: 1, label: "Entrada" },
  { left: "43.53%", top: "83.93%", media: 9, label: "Cocina" },
] as const;

export type PanoHotspot = (typeof HOTSPOTS)[number];

export function hotspotTourUrl(h: PanoHotspot): string {
  return `${demoTour.url}#media=${h.media}`;
}
