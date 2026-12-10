import type { Metadata } from "next";
import { Home } from "@/components/marketing";
import { description, siteUrl } from "./layout";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "DuxBooth",
    url: "/",
    title: "DuxBooth — Free Online Photobooth",
    description,
    images: [
      {
        url: "/images/social.png",
        width: 1200,
        height: 630,
        alt: "DuxBooth photo strips",
      },
    ],
  },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "DuxBooth",
  url: siteUrl,
  description,
  applicationCategory: "PhotographyApplication",
  operatingSystem: "Any",
  browserRequirements:
    "A modern browser with HTML Canvas and JavaScript. Camera access requires a secure context.",
  publisher: { "@type": "Organization", name: "StackDux" },
  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  isAccessibleForFree: true,
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <Home />
    </>
  );
}
