import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import { Analytics } from "@/components/analytics";
import { Footer, Header, Offline, SkipLink } from "@/components/chrome";
import { LanguageProvider } from "@/components/language";
import "./globals.css";

export const siteUrl = "https://booth.stackdux.com";
export const description =
  "Capture the moment with DuxBooth. A free online photobooth with beautiful frames, vintage filters, customizable photo strips, and instant downloads.";
const title = "DuxBooth — Free Online Photobooth";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s | DuxBooth" },
  description,
  applicationName: "DuxBooth",
  authors: [{ name: "StackDux" }],
  publisher: "StackDux",
  keywords: [
    "online photobooth",
    "free photobooth",
    "webcam photobooth",
    "Korean photobooth",
    "photo strip maker",
    "four cut photo",
    "online photo booth",
    "vintage photobooth",
    "photobooth online Vietnam",
    "chụp ảnh photobooth online",
  ],
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch.png" },
  openGraph: {
    type: "website",
    siteName: "DuxBooth",
    title,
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
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/images/social.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F1E8",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <SkipLink />
          <Header />
          <main id="content">{children}</main>
          <Footer />
          <Offline />
          <Analytics />
        </LanguageProvider>
      </body>
    </html>
  );
}
