import { MarketingPage } from "@/components/marketing";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(
  "/about/",
  "About",
  "Learn about DuxBooth, the free, open-source online photobooth by StackDux.",
);

export default function Page() {
  return <MarketingPage page="about" />;
}
