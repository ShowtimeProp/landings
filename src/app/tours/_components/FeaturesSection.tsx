import { Check, X } from "lucide-react";
import { content } from "../_lib/content";

export function FeaturesSection() {
  const { features } = content;

  return (
    <section className="relative bg-ink py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <div data-reveal className="text-center">
          <h2
            className="mx-auto max-w-2xl font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(28px, 4.6vw, 48px)", lineHeight: 1.1 }}
          >
            {features.title}{" "}
            <span className="font-tours-serif italic font-medium text-gold-gradient">{features.titleAccent}</span>
          </h2>
        </div>

        <dl data-reveal className="mt-12 grid gap-x-12 sm:grid-cols-2">
          {features.incluye.items.map((item) => (
            <div key={item.titulo} className="flex gap-4 border-t border-hairline-2 py-6">
              <Check className="mt-1 h-5 w-5 shrink-0 text-success" />
              <div>
                <dt className="font-tours-sans text-base font-semibold text-white">{item.titulo}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-body">{item.detalle}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div data-reveal className="mt-6 rounded-card border border-hairline bg-surface/40 p-6 sm:p-8">
          <p className="font-tours-sans text-sm font-semibold text-white">{features.noIncluye.label}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {features.noIncluye.items.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-tours" />
                <span className="text-sm leading-relaxed text-pretty text-body">{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-muted-tours">{features.noIncluye.nota}</p>
        </div>
      </div>
    </section>
  );
}
