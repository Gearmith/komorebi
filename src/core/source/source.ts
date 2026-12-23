import type { SourceContext } from "../engines/types";

interface Source extends SourceContext {
  /** Identifies the source in the library. */
  key: string;
  name: string;
}

/**
 * The one source the app reads. Its key is the id MangaOni has in the
 * Keiyoushi index, which libraries made before it was built in already use.
 */
export const SOURCE: Source = {
  key: "2202687009511923782",
  name: "MangaOni",
  baseUrl: "https://manga-oni.com",
  lang: "es",
};
