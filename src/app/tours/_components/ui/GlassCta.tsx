import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type GlassCtaProps = {
  href: string;
  children: ReactNode;
  tone?: "default" | "gold";
  className?: string;
  icon?: ReactNode;
  onClick?: () => void;
};

/** Los links externos (WhatsApp) abren en otra pestaña para que la landing no se pierda. */
export function GlassCta({ href, children, tone = "default", className, icon, onClick }: GlassCtaProps) {
  const external = /^https?:\/\//.test(href);
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      onClick={onClick}
      className={cn("glass-cta", tone === "gold" && "glass-cta--gold", className)}
    >
      {children}
      {icon}
    </a>
  );
}
