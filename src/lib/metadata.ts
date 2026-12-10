import type { Metadata } from "next";

export const routes = [
  "/",
  "/booth/",
  "/frames/",
  "/about/",
  "/privacy/",
  "/faq/",
];

export function pageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "DuxBooth",
      url: path,
      title: `${title} | DuxBooth`,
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
      title: `${title} | DuxBooth`,
      description,
      images: ["/images/social.png"],
    },
  };
}
