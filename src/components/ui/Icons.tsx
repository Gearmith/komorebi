import type { SVGProps } from "react";

/* Drawings of the design that the icon library does not have. */

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" aria-hidden {...props}>
      {children}
    </svg>
  );
}

/** A manga page with its panels. */
export function TodayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="3" y="2.5" width="16" height="17" rx="3.5" />
      <path d="M3 11.5L19 8M11 10v9.5" />
    </Icon>
  );
}

/** Volumes on a shelf. */
export function LibraryIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="3" width="4" height="16" rx="1.2" />
      <rect x="6.5" y="3" width="4" height="16" rx="1.2" />
      <path d="M12.2 4.7l3.7-1 3.7 14.3-3.7 1z" />
    </Icon>
  );
}

export function PlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 14 16" fill="currentColor" aria-hidden {...props}>
      <path d="M1.5 1.6v12.8c0 .9 1 1.4 1.7 1l9.5-6.4c.7-.5.7-1.5 0-2L3.2.6c-.7-.4-1.7.1-1.7 1z" />
    </svg>
  );
}
