"use client";

import { useEffect } from "react";

/**
 * Muestra los bloques [data-reveal] al entrar en pantalla. Sólo actúa si el layout marcó
 * <html class="reveal-on">; sin esa clase el contenido ya es visible.
 */
export function RevealObserver() {
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("reveal-on")) return;

    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const show = (el: Element) => el.classList.add("is-visible");

    els.forEach((el) => {
      const delay = el.dataset.revealDelay;
      if (delay) el.style.setProperty("--reveal-delay", `${delay}ms`);
    });

    // Lo que ya está en pantalla (o quedó arriba, por ejemplo al cargar con #ancla) se muestra ya.
    const viewportBottom = window.innerHeight;
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < viewportBottom) show(el);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            show(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      // Umbral 0: un bloque alto se muestra apenas asoma, nunca queda oculto estando a la vista.
      { threshold: 0, rootMargin: "0px 0px -5% 0px" }
    );
    els.forEach((el) => {
      if (!el.classList.contains("is-visible")) observer.observe(el);
    });

    // Un link interno (#presupuesto, #demo…) muestra su destino antes de bajar.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const id = link?.getAttribute("href")?.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      els.forEach((el) => {
        if (target.contains(el) || el.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) show(el);
      });
    };
    document.addEventListener("click", onClick);

    return () => {
      observer.disconnect();
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
