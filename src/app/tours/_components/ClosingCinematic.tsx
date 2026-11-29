"use client";

import { useRef } from "react";
import { Link2, ShieldCheck, Smartphone } from "lucide-react";
import { content, precioDesde } from "../_lib/content";
import { waLink } from "../_lib/site";
import { GlassCta } from "./ui/GlassCta";
import { CountUp } from "./ui/CountUp";
import { WhatsAppIcon } from "./ui/WhatsAppIcon";

const badges = [
  { icon: Link2, label: "Link fijo" },
  { icon: Smartphone, label: "Sin instalar nada" },
  { icon: ShieldCheck, label: "3 meses de hosting sin cargo" },
];

export function ClosingCinematic() {
  const phoneRef = useRef<HTMLDivElement>(null);

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = phoneRef.current;
    if (!el || window.matchMedia("(pointer: coarse), (prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `rotateY(${px * 10}deg) rotateX(${-py * 10}deg)`;
  }

  function onPointerLeave() {
    if (phoneRef.current) phoneRef.current.style.transform = "";
  }

  return (
    <section className="relative overflow-hidden bg-ink px-5 py-16 sm:py-24">
      <div className="relative mx-auto grid w-full max-w-5xl items-center gap-10 overflow-hidden rounded-card border border-hairline-2 bg-surface px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
        <div>
          <h2
            className="font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(30px, 5vw, 52px)", lineHeight: 1.08 }}
          >
            {content.closing.title}{" "}
            <span className="font-tours-serif italic font-medium text-gold">{content.closing.titleAccent}</span>
          </h2>
          <p className="mt-5 max-w-md text-body">{content.closing.body}</p>

          <div className="mt-8 flex items-baseline gap-2">
            <CountUp
              value={content.closing.stat.value}
              suffix={content.closing.stat.suffix}
              className="font-tours-sans text-4xl font-bold text-white"
            />
            <span className="text-sm text-muted-tours">{content.closing.stat.label}</span>
          </div>

          <ul className="mt-6 flex flex-wrap gap-2">
            {badges.map((badge) => {
              const Icon = badge.icon;
              return (
                <li
                  key={badge.label}
                  className="inline-flex items-center gap-2 rounded-pill border border-hairline-2 bg-ink/70 px-3.5 py-2 text-[13px] font-medium text-white"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-gold" />
                  {badge.label}
                </li>
              );
            })}
          </ul>

          <div className="mt-8">
            <GlassCta
              href={waLink(content.closing.mensaje)}
              tone="gold"
              icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}
              className="max-sm:!px-4 max-sm:!text-sm"
            >
              {content.closing.ctaPrimary}
            </GlassCta>
            <p className="mt-3 text-sm text-body">{precioDesde}</p>
          </div>
        </div>

        <div
          className="relative order-first flex justify-center lg:order-none lg:py-4"
          style={{ perspective: "1000px" }}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <div
            ref={phoneRef}
            className="relative h-[340px] w-[160px] rounded-[2.25rem] border-[5px] border-[#2a2a30] bg-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] transition-transform duration-200 ease-out sm:h-[420px] sm:w-[198px]"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Barra de estado con la isla arriba y el tour debajo, como en un teléfono real:
                así la isla no tapa el título del tour. */}
            <div className="flex h-full w-full flex-col overflow-hidden rounded-[1.85rem] bg-ink">
              <span className="flex h-7 shrink-0 items-center justify-center">
                <span className="h-[14px] w-14 rounded-full bg-[#1c1c20]" />
              </span>
              <img
                src="/tours-media/celular-palacio-cosmos.webp"
                alt={content.closing.celularAlt}
                width={420}
                height={910}
                loading="lazy"
                decoding="async"
                className="min-h-0 w-full flex-1 object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
