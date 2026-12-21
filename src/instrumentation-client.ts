import { recordHistory } from "@/lib/history-trail";

// Runs once per page load, before the router and React start.
recordHistory();

if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
  // Private windows and plain HTTP refuse it; the app then loads from the network.
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
}
