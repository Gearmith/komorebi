"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { keepCopy } from "@/lib/cloud-copy";

/** What runs on every screen: the copy of the library in the cloud, and opening the page of a notice. */
export function Background() {
  const router = useRouter();
  const signingIn = usePathname() === "/login";
  useEffect(() => {
    const onMessage = ({ data }: MessageEvent<{ type?: string; url?: string } | null>) => {
      if (data?.type === "open" && data.url) router.push(data.url);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [router]);
  // Before signing in there is no copy to reach.
  useEffect(() => (signingIn ? undefined : keepCopy()), [signingIn]);
  return null;
}
