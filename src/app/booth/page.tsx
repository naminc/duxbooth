import type { Metadata } from "next";
import { Studio } from "@/components/booth/studio";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata(
  "/booth/",
  "Photobooth",
  "Take photos with your camera or upload pictures, edit a photo strip, and download it with DuxBooth.",
);

export default function Page() {
  return <Studio />;
}
