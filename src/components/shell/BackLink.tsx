"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { previousPageIs } from "@/lib/history-trail";

interface BackLinkProps extends Omit<ComponentProps<typeof Link>, "href" | "replace" | "onNavigate"> {
  /** Parent page, shown when the previous page is not a valid place to return to. */
  href: string;
  /** Runs the change of page inside the motion of the screen being left. */
  leave: (navigate: () => void) => void;
  /** Which previous pages count as the parent. Defaults to `href` itself. */
  accepts?: (page: string) => boolean;
}

/**
 * Goes up one level. It steps back in the history when the parent is right
 * behind, which keeps its scroll position; otherwise the parent takes the
 * place of this page, so the browser's back never returns here.
 */
export function BackLink({ href, leave, accepts = (page) => page === href, ...props }: BackLinkProps) {
  const router = useRouter();
  return (
    <Link
      {...props}
      href={href}
      replace
      onNavigate={(event) => {
        event.preventDefault();
        leave(() => (previousPageIs(accepts) ? router.back() : router.replace(href)));
      }}
    />
  );
}
