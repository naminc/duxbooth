import { MarketingPage } from "@/components/marketing";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(
  "/privacy/",
  "Privacy Policy",
  "Learn how DuxBooth handles camera access, local image processing, and session storage.",
);

export default function Page() {
  return <MarketingPage page="privacy" />;
}
