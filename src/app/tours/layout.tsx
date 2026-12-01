import { Schibsted_Grotesk, Playfair_Display } from "next/font/google";
import { RevealObserver } from "./_components/ui/RevealObserver";

const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-schibsted",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  style: ["italic"],
  variable: "--font-playfair",
  display: "swap",
});

// Corre antes de pintar el contenido: sólo con JS y sin movimiento reducido se habilitan las
// entradas al hacer scroll. Sin esto, el contenido se ve siempre (nunca queda oculto esperando JS).
const REVEAL_BOOT =
  "try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver'in window)document.documentElement.classList.add('reveal-on')}catch(e){}";

export default function ToursLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`tours-scope ${schibsted.variable} ${playfair.variable} font-tours-sans bg-ink text-white`}>
      <script dangerouslySetInnerHTML={{ __html: REVEAL_BOOT }} />
      <RevealObserver />
      {children}
    </div>
  );
}
