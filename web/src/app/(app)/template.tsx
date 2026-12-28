import { PageFade } from "@/components/motion";

/** Re-mounts on every navigation, so each page fades and slides in softly. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageFade>{children}</PageFade>;
}
