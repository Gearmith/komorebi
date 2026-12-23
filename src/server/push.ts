import { sendNotification, WebPushError, type PushSubscription } from "web-push";
import type { Notice } from "@/core/notices/new-chapters";
import { hasDatabase, query } from "./supabase";

/** How long the push service keeps a notice for a phone that is off. */
const KEEP_SECONDS = 24 * 60 * 60;
/** Answers of a push service about a device that no longer wants notices. */
const GONE = new Set([404, 410]);

interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Whether this deployment can send notices: they need the database and the two VAPID keys. */
export function canSendNotices(): boolean {
  return Boolean(hasDatabase() && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export async function saveSubscription({ endpoint, keys }: PushSubscription): Promise<void> {
  await query("push_subscriptions", { method: "POST", body: { endpoint, p256dh: keys.p256dh, auth: keys.auth }, prefer: "resolution=merge-duplicates" });
}

export async function deleteSubscription(endpoint: string): Promise<void> {
  await query(`push_subscriptions?${new URLSearchParams({ endpoint: `eq.${endpoint}` })}`, { method: "DELETE" });
}

export function listSubscriptions(): Promise<StoredSubscription[]> {
  return query<StoredSubscription[]>("push_subscriptions?select=endpoint,p256dh,auth");
}

/**
 * Sends the notices to each device. Devices that are gone are forgotten.
 *
 * @returns how many were accepted, and the notices that failed on some device and reached none.
 */
export async function sendNotices(subscriptions: StoredSubscription[], notices: Notice[]): Promise<{ sent: number; missed: Notice[] }> {
  const vapidDetails = {
    // The push services want a way to reach the sender: the address of this deployment.
    subject: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "komorebi.example"}`,
    publicKey: process.env.VAPID_PUBLIC_KEY!,
    privateKey: process.env.VAPID_PRIVATE_KEY!,
  };
  let sent = 0;
  const reached = new Set<Notice>();
  const failed = new Set<Notice>();
  await Promise.all(
    subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      for (const notice of notices) {
        try {
          await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(notice), { vapidDetails, TTL: KEEP_SECONDS, timeout: 10_000 });
          sent++;
          reached.add(notice);
        } catch (error) {
          const status = error instanceof WebPushError ? error.statusCode : 0;
          if (GONE.has(status)) {
            // If it cannot be forgotten now, the next notice tries again.
            return deleteSubscription(endpoint).catch((failure: unknown) => console.error(String(failure)));
          }
          failed.add(notice);
          console.error(`A notice was not sent to ${new URL(endpoint).host}: ${status || String(error)}`);
        }
      }
    }),
  );
  return { sent, missed: [...failed].filter((notice) => !reached.has(notice)) };
}
