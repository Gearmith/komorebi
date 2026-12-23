"use client";

import { apiGet, ApiError } from "./api";

/*
 * Notices of new chapters on this device. The server looks for the chapters
 * and the service worker (`public/sw.js`) shows them.
 */

/**
 * - `unavailable`: the deployment does not send them.
 * - `unsupported`: this browser cannot show them; on an iPhone, only the app on the home screen can.
 * - `blocked`: the reader refused them in the system.
 */
export type NoticesState = "unavailable" | "unsupported" | "blocked" | "off" | "on";

type PushSettings = { enabled: false } | { enabled: true; publicKey: string };

const pushSettings = () => apiGet<PushSettings>("/api/push");

async function currentSubscription(): Promise<PushSubscription | null> {
  // `ready` never settles when nothing is registered, as in development.
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

export async function readNoticesState(): Promise<NoticesState> {
  if (!(await pushSettings()).enabled) return "unavailable";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await currentSubscription()) ? "on" : "off";
}

async function send(method: "POST" | "DELETE", body: unknown): Promise<void> {
  const response = await fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new ApiError("http", `Notices answered ${response.status}`);
}

/** Asks for permission and subscribes. Call it from a tap: the system refuses it otherwise. */
export async function turnNoticesOn(): Promise<NoticesState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  const settings = await pushSettings();
  if (!settings.enabled) return "unavailable";
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: settings.publicKey });
  try {
    await send("POST", subscription.toJSON());
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return "on";
}

export async function turnNoticesOff(): Promise<NoticesState> {
  const subscription = await currentSubscription();
  if (subscription) {
    await send("DELETE", { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  return "off";
}
