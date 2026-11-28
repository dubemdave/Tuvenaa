import { Footer } from "@/components/footer";
import { Navigation } from "@/components/navigation";

export function PublicChrome({ children }: { children: React.ReactNode }) {
  return <><Navigation />{children}<Footer /></>;
}
