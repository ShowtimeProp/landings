"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import TenantGtm from "@/components/TenantGtm";
import {
  appendCampaignParamsToUrl,
  campaignParamsFromSearchParams,
} from "@/lib/campaign-tracking";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "https://agent.showtimeprop.com";

// El CRM abre el cartel con ?vista_previa=1: esa visita no es un escaneo y no
// se le atribuye al cartel lo que pase después en la página de la propiedad.
const PREVIEW_PARAM = "vista_previa";

type Notice = {
  title: string;
  message: string;
  portfolioUrl?: string | null;
  retry?: boolean;
};

const NETWORK_ERROR: Notice = {
  title: "No pudimos abrir la propiedad",
  message: "Revisá tu conexión y probá de nuevo.",
  retry: true,
};

const SERVER_ERROR: Notice = {
  title: "No pudimos abrir la propiedad",
  message: "Probá de nuevo en un rato.",
  retry: true,
};

const TOO_MANY: Notice = {
  title: "Hubo muchos intentos seguidos",
  message: "Esperá un minuto y probá de nuevo.",
  retry: true,
};

const NO_DESTINATION: Notice = {
  title: "Esta propiedad todavía no tiene su página",
  message: "La inmobiliaria la está preparando. Probá de nuevo en un rato.",
};

const FALLBACK: Notice = {
  title: "Este cartel no está disponible",
  message: "Puede que la inmobiliaria lo haya dejado de usar.",
};

function safePortfolioUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// La vista previa del CRM no es un escaneo: sin cartel, sin «source=qr» y sin el ref del vendedor (si no, las visitas y
// un chat de prueba se le atribuyen al referente). El ref sólo lo pone el backend al armar el destino del cartel.
function withoutCartelAttribution(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.searchParams.delete("qr_slot");
    url.searchParams.delete("ref");
    if (url.searchParams.get("source") === "qr") url.searchParams.delete("source");
    return url.toString();
  } catch {
    return rawUrl;
  }
}

export default function SlotLoaderPage() {
  const params = useParams();
  const tenantSlug = params.tenant_slug as string;
  const slot = params.slot as string;
  const [status, setStatus] = useState<"loading" | "error" | "redirecting">(
    "loading"
  );
  const [notice, setNotice] = useState<Notice>(FALLBACK);
  const [marketing, setMarketing] = useState<{
    gtm_enabled?: boolean;
    gtm_container_id?: string | null;
  } | null>(null);

  useEffect(() => {
    if (!tenantSlug || !slot) return;

    const run = async () => {
      try {
        // Un QR inteligente nunca hereda atribución guardada por el navegador.
        // Solo conserva UTMs presentes en el escaneo actual; el REF autorizado
        // llega dentro de redirect_url desde la configuración vigente del slot.
        const searchParams = new URLSearchParams(window.location.search);
        const isPreview = searchParams.get(PREVIEW_PARAM) === "1";
        const incomingCampaign = campaignParamsFromSearchParams(searchParams);
        const campaign = { ...incomingCampaign };
        delete campaign.ref;
        if (isPreview) delete campaign.qr_slot;
        const visitorId =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `qr-${Date.now()}-${Math.random().toString(36).slice(2)}`;

        const res = await fetch(
          `${BACKEND_URL}/api/slots/resolve-by-slug?tenant_slug=${encodeURIComponent(tenantSlug)}&slot=${encodeURIComponent(slot)}`,
          { cache: "no-store", headers: { "Cache-Control": "no-cache" } }
        );
        if (res.status === 429) {
          setNotice(TOO_MANY);
          setStatus("error");
          return;
        }
        if (!res.ok) {
          setNotice(SERVER_ERROR);
          setStatus("error");
          return;
        }
        const data = await res.json();
        setMarketing(data?.marketing || null);

        if (data.status === "active" && data.property_id && data.tenant_id) {
          if (!isPreview) {
            await fetch(`${BACKEND_URL}/api/track`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event_type: "qr_scan",
                tenant_id: data.tenant_id,
                property_id: data.property_id,
                slot: slot,
                visitor_id: visitorId,
                user_agent: navigator.userAgent,
                page_url: typeof window !== "undefined" ? window.location.href : "",
                event_data: {
                  lead_routing_mode: data.lead_routing_mode || "pipeline",
                  selected_seller_id: data.selected_seller_id || null,
                },
                ...campaign,
              }),
            }).catch(() => {});
          }

          // Prioridad: URL-2 externa/canónica resuelta por backend.
          // Fallback: tour virtual legacy.
          const resolvedRedirect =
            (typeof data.redirect_url === "string" && data.redirect_url.trim()) ||
            (typeof data.landing_page_url === "string" && data.landing_page_url.trim()) ||
            "";

          if (resolvedRedirect) {
            const destination = isPreview
              ? withoutCartelAttribution(resolvedRedirect)
              : resolvedRedirect;
            setStatus("redirecting");
            window.location.href = appendCampaignParamsToUrl(destination, campaign);
            return;
          }

          const tourUrl =
            typeof data.tour_virtual_url === "string" ? data.tour_virtual_url.trim() : "";
          if (tourUrl) {
            const sep = tourUrl.includes("?") ? "&" : "?";
            const slotParam = isPreview ? "" : `&slot=${encodeURIComponent(slot)}`;
            const redirectUrl = `${tourUrl}${sep}tenant_id=${data.tenant_id}&property_id=${data.property_id}${slotParam}`;
            setStatus("redirecting");
            window.location.href = appendCampaignParamsToUrl(redirectUrl, campaign);
            return;
          }

          setNotice(NO_DESTINATION);
        } else {
          setNotice({
            title: (typeof data?.title === "string" && data.title.trim()) || FALLBACK.title,
            message: (typeof data?.message === "string" && data.message.trim()) || FALLBACK.message,
            portfolioUrl: safePortfolioUrl(data?.portfolio_url),
          });
        }
        setStatus("error");
      } catch {
        setNotice(NETWORK_ERROR);
        setStatus("error");
      }
    };

    run();
  }, [tenantSlug, slot]);

  if (status === "loading" || status === "redirecting") {
    return (
      <>
        <TenantGtm marketing={marketing} />
        <main
          aria-busy="true"
          className="flex min-h-dvh items-center justify-center bg-[#07090d] px-6 text-zinc-100"
        >
          <p role="status" className="flex items-center gap-3 text-base text-zinc-300">
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-zinc-600 border-t-cyan-300 motion-reduce:animate-none"
            />
            Abriendo la propiedad…
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <TenantGtm marketing={marketing} />
      <main className="flex min-h-dvh items-center bg-[#07090d] px-6 py-16 text-zinc-100">
        <section className="mx-auto w-full max-w-md">
          <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight">
            {notice.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-300">{notice.message}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {notice.portfolioUrl ? (
              <a
                href={notice.portfolioUrl}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-zinc-950 hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Ver otras propiedades
              </a>
            ) : null}
            {notice.retry ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 px-5 py-3 font-semibold text-zinc-100 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Probar de nuevo
              </button>
            ) : null}
          </div>
        </section>
      </main>
    </>
  );
}
