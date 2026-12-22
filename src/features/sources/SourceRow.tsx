import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Feedback";

interface SourceRowProps {
  name: string;
  lang: string;
  baseUrl: string;
  iconUrl: string;
  /** Extra badges after the language, such as the engine or an age mark. */
  badges?: ReactNode;
  /** Message under the row, such as why the source could not be added. */
  message?: ReactNode;
  children: ReactNode;
}

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}

/** One source in a list: icon, name, language, site and its actions. */
export function SourceRow({ name, lang, baseUrl, iconUrl, badges, message, children }: SourceRowProps) {
  return (
    <li className="px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-raised text-lg font-semibold text-ink-muted">
          {iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- tiny third-party icon, not worth an optimization request
            <img src={iconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            <span aria-hidden>{name.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            <span className="truncate">{name}</span>
            <Badge>{lang}</Badge>
            {badges}
          </p>
          <p className="truncate text-sm text-ink-muted">{hostOf(baseUrl)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">{children}</div>
      </div>
      {message}
    </li>
  );
}
