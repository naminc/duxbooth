import { MarketingPage } from "@/components/marketing";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(
  "/faq/",
  "Frequently Asked Questions",
  "Find answers about DuxBooth, camera permissions, image uploads, and privacy.",
);

export default function Page() {
  return <MarketingPage page="faq" />;
}
