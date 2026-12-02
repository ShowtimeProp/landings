'use client';

import { useEffect, useLayoutEffect, useSyncExternalStore, type RefObject, type SyntheticEvent } from 'react';

// Compartido por las tarjetas y la ficha durante la visita, incluso al navegar.
const broken = new Set<string>();
const listeners = new Set<() => void>();
let revision = 0;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const snapshot = () => revision;
const serverSnapshot = () => 0;

function discard(url: string) {
  if (broken.has(url)) return;
  broken.add(url);
  revision += 1;
  listeners.forEach((listener) => listener());
}

export function useBrokenImages(urls: string[]) {
  const currentRevision = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const uniqueUrls = [...new Set(urls.filter(Boolean))];
  const images = uniqueUrls.filter((url) => currentRevision === 0 || !broken.has(url));
  const onError = (url: string) => discard(url);
  const imageProps = (url: string) => ({
    // Nunca se pinta el icono de imagen rota, tampoco antes de hidratar.
    style: { opacity: 0 },
    ref: (node: HTMLImageElement | null) => {
      if (!node) return;
      node.style.opacity = '0';
      if (node.complete) {
        if (node.naturalWidth > 0) node.style.opacity = '1';
        else queueMicrotask(() => discard(url));
      }
    },
    onLoad: (event: SyntheticEvent<HTMLImageElement>) => { event.currentTarget.style.opacity = '1'; },
    onError: (event: SyntheticEvent<HTMLImageElement>) => {
      event.currentTarget.style.opacity = '0';
      onError(url);
    },
  });
  return { images, onError, allBroken: uniqueUrls.length > 0 && images.length === 0, imageProps };
}

const sentReports = new Set<string>();

export function usePhotoReport(tenantSlug: string, propertyId: string, allBroken: boolean) {
  useEffect(() => {
    if (!allBroken || !tenantSlug || !propertyId || typeof navigator.sendBeacon !== 'function') return;
    const key = `portfolio:photo-report:${tenantSlug}:${propertyId}`;
    if (sentReports.has(key)) return;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // La memoria de la visita sigue evitando duplicados si se bloquea storage.
    }
    sentReports.add(key);
    try {
      navigator.sendBeacon('/api/portfolio/photo-report', new Blob([
        JSON.stringify({ tenant_slug: tenantSlug, property_id: propertyId }),
      ], { type: 'application/json' }));
    } catch {
      // La señal es auxiliar: nunca interrumpe una consulta.
    }
  }, [tenantSlug, propertyId, allBroken]);
}

export function useCollapseBrokenCard(ref: RefObject<HTMLElement | null>, hidden: boolean) {
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    if (!hidden) { card.hidden = false; return; }
    const siblings = Array.from(card.parentElement?.children || []).filter((node) => node instanceof HTMLElement) as HTMLElement[];
    const positions = siblings.map((node) => [node, node.getBoundingClientRect()] as const);
    card.hidden = true; // Sale del layout: no queda un hueco en la grilla.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const [node, before] of positions) {
      if (node === card || node.hidden || typeof node.animate !== 'function') continue;
      const after = node.getBoundingClientRect();
      if (before.x === after.x && before.y === after.y) continue;
      node.animate([
        { transform: `translate(${before.x - after.x}px, ${before.y - after.y}px)` },
        { transform: 'translate(0, 0)' },
      ], { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  }, [ref, hidden]);
}
