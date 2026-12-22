import { cn } from "@/lib/cn";

/**
 * Colors the bar with the clock in the installed app. Since iOS 26 the system
 * takes that color from the element fixed at the top of the page, and blurs the
 * top of the page when there is none. It reads the declared color, so the strip
 * paints nothing: its background is clipped to a text it does not have.
 * It must span the screen and be taller than 10px.
 */
export function ClockStrip({ className = "bg-night" }: { className?: string }) {
  return <div aria-hidden data-clock-strip="" className={cn("pointer-events-none fixed inset-x-0 top-0 z-40 h-3 bg-clip-text", className)} />;
}
