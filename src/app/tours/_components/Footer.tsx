import Image from "next/image";
import { Mail, MapPin } from "lucide-react";
import { content } from "../_lib/content";
import { site, waLink } from "../_lib/site";
import { WhatsAppIcon } from "./ui/WhatsAppIcon";

export function Footer() {
  return (
    // Padding extra abajo para que el botón flotante de WhatsApp no tape el texto.
    <footer className="border-t border-hairline bg-ink pt-10 pb-24 sm:pb-12">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <a href={site.mainUrl} aria-label="ShowtimeProp — página principal" className="inline-flex items-center gap-2.5">
            <Image src={site.logo} alt="ShowtimeProp" width={26} height={26} className="rounded-full" />
            <span className="font-tours-sans text-sm font-semibold text-white">ShowtimeProp</span>
          </a>
          <p className="mt-3 max-w-xs text-sm text-muted-tours">{content.footer.tagline}</p>
        </div>

        <address className="flex flex-col gap-1 text-sm not-italic text-body">
          <a
            href={waLink(content.whatsappFloat.mensaje)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 transition-colors hover:text-gold"
          >
            <WhatsAppIcon className="h-4 w-4 text-gold" />
            WhatsApp
          </a>
          <a
            href={`mailto:${content.footer.email}`}
            className="inline-flex min-h-11 items-center gap-2 transition-colors hover:text-gold"
          >
            <Mail className="h-4 w-4 text-gold" />
            {content.footer.email}
          </a>
          <span className="inline-flex min-h-11 items-center gap-2">
            <MapPin className="h-4 w-4 text-gold" />
            {content.footer.lugar}
          </span>
        </address>
      </div>
    </footer>
  );
}
