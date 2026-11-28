import type { Metadata } from "next";
import { site } from "./_lib/site";
import { buildToursStructuredData } from "@/lib/seo/tours-structured-data";
import { serializeJsonLd } from "@/lib/seo/serialize-json-ld";
import { content } from "./_lib/content";
import { Navbar } from "./_components/Navbar";
import { Hero } from "./_components/Hero";
import { DemoSection } from "./_components/DemoSection";
import { ProblemSection } from "./_components/ProblemSection";
import { ProofSection } from "./_components/ProofSection";
import { CreamSection } from "./_components/CreamSection";
import { FeaturesSection } from "./_components/FeaturesSection";
import { ExamplesMarquee } from "./_components/ExamplesMarquee";
import { QuoteSection } from "./_components/QuoteSection";
import { ProcessSection } from "./_components/ProcessSection";
import { FAQSection } from "./_components/FAQSection";
import { ClosingCinematic } from "./_components/ClosingCinematic";
import { Footer } from "./_components/Footer";
import { WhatsAppFloat } from "./_components/WhatsAppFloat";

export const metadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
  alternates: { canonical: `${site.url}/` },
  openGraph: {
    title: content.meta.title,
    description: content.meta.description,
    type: "website",
    locale: "es_AR",
    images: [{ url: `${site.url}/tours-media/og-tours.jpg`, width: 1200, height: 630, alt: content.meta.ogImageAlt }],
  },
  twitter: {
    card: "summary_large_image",
    title: content.meta.title,
    description: content.meta.description,
    images: [`${site.url}/tours-media/og-tours.jpg`],
  },
};

export default function ToursPage() {
  return (
    <main className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildToursStructuredData()) }} />
      <Navbar />
      {/* Orden de la decisión: verlo → ver que lo usan otros → saber cuánto sale → pedirlo. */}
      <Hero />
      <DemoSection />
      <ExamplesMarquee />
      <QuoteSection />
      <FeaturesSection />
      <ProcessSection />
      <CreamSection />
      <ProblemSection />
      <ProofSection />
      <FAQSection />
      <ClosingCinematic />
      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
