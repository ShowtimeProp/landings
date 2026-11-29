import { X, Check } from "lucide-react";
import { content } from "../_lib/content";

export function ProblemSection() {
  const { problem, prueba } = content;

  return (
    <section className="relative bg-ink py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <div className="text-center">
          <h2
            className="mx-auto max-w-2xl font-tours-sans font-semibold tracking-[-0.03em] text-white text-balance"
            style={{ fontSize: "clamp(28px, 4.6vw, 48px)", lineHeight: 1.1 }}
          >
            {problem.title}{" "}
            <span className="font-tours-serif italic font-medium text-gold">{problem.titleAccent}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-body">{problem.body}</p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          <div className="rounded-card border border-red-500/25 bg-surface/60 p-6 sm:p-8">
            <p className="font-tours-sans text-sm font-semibold text-red-400">{problem.sin.label}</p>
            <ul className="mt-5 space-y-4">
              {problem.sin.items.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400/80" />
                  <span className="text-sm leading-relaxed text-body">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card border border-gold/40 bg-gold/[0.04] p-6 sm:p-8">
            <p className="font-tours-sans text-sm font-semibold text-gold">{problem.con.label}</p>
            <ul className="mt-5 space-y-4">
              {problem.con.items.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span className="text-sm leading-relaxed text-white/90">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Referencias de terceros: van como evidencia citada, sin cifras protagonistas. */}
        <div className="mt-14 border-t border-hairline-2 pt-8">
          <h3 className="font-tours-sans text-[15px] font-semibold text-white">{prueba.title}</h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body">{prueba.body}</p>
          <ul className="mt-6 grid gap-6 sm:grid-cols-3">
            {prueba.items.map((item) => (
              <li key={item.destacado} className="text-sm leading-relaxed text-body">
                <strong className="font-semibold text-white">{item.destacado}</strong> {item.texto}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs leading-relaxed text-muted-tours">
            {prueba.fuentes}{" "}
            {prueba.fuentesLinks.map((link, i) => (
              <span key={link.href}>
                {i > 0 ? " · " : ""}
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gold underline-offset-4 hover:underline"
                >
                  {link.label}
                </a>
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
