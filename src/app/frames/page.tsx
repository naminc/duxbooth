import { MarketingPage } from "@/components/marketing";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(
  "/frames/",
  "Frame Gallery",
  "Explore vintage, Korean minimal, pastel, and seasonal photo strip frames for DuxBooth.",
);

export default function Page() {
  return <MarketingPage page="frames" />;
}
