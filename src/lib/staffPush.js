/** Staff push in this browser: Firebase web messaging + public/staff-push-sw.js. Firebase loads only when push is used. */
import { api } from "./client";

const env = import.meta.env;
const CONFIG = {
  apiKey: env.VITE_FIREBASE_API_KEY, appId: env.VITE_FIREBASE_APP_ID, messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  projectId: env.VITE_FIREBASE_PROJECT_ID || "imaxx-2d192",
};
const VAPID_KEY = env.VITE_FIREBASE_VAPID_KEY;
const SW_URL = "/staff-push-sw.js";
// Whether staff turned push on in this browser, so a new sign-in here turns it back on. A convenience only.
const WANT_KEY = "imaxx-admin-staff-push";
const setWanted = (on) => { try { if (on) localStorage.setItem(WANT_KEY, "1"); else localStorage.removeItem(WANT_KEY); } catch { /* storage blocked */ } };
const wanted = () => { try { return localStorage.getItem(WANT_KEY) === "1"; } catch { return false; } };

/** Why push cannot work in this browser or build, or "" when it can. */
export function pushUnavailable() {
  if (!CONFIG.apiKey || !CONFIG.appId || !CONFIG.messagingSenderId || !VAPID_KEY) return "This dashboard build has no Firebase web settings (VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID, VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_VAPID_KEY).";
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "This browser does not support notifications. Use Chrome, Edge or Firefox on a computer, or Safari 16.4 or newer.";
  if (!window.isSecureContext) return "Notifications need the dashboard to be opened over https.";
  return "";
}

export const permission = () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

async function messaging() {
  const [{ initializeApp, getApps }, m] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
  if (!(await m.isSupported())) throw new Error("This browser does not support Firebase notifications.");
  const app = getApps().find((a) => a.name === "staff-push") ?? initializeApp(CONFIG, "staff-push");
  const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  await navigator.serviceWorker.ready;
  return { m, messaging: m.getMessaging(app), registration };
}

/** Asks the browser for permission, gets the Firebase token and registers it with the server. Returns the server's push status. */
export async function enablePush() {
  const why = pushUnavailable();
  if (why) throw new Error(why);
  const answer = await Notification.requestPermission();
  if (answer !== "granted") throw new Error(answer === "denied" ? "Notifications are blocked for this site. Allow them in the browser's site settings, then try again." : "Notifications were not allowed.");
  const { m, messaging: msg, registration } = await messaging();
  const token = await m.getToken(msg, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error("Firebase did not give this browser a token. Try again.");
  const status = await api.me.push.register(token);
  setWanted(true);
  return status;
}

export async function disablePush() {
  setWanted(false);
  try { const { m, messaging: msg } = await messaging(); await m.deleteToken(msg); } catch { /* the server forgets this browser either way */ }
  return api.me.push.remove();
}

/** On load: if push was turned on in this browser, send the current token again (Firebase rotates tokens; a new sign-in is a new session). Silent on failure. */
export async function refreshPushToken() {
  if (!wanted() || pushUnavailable() || permission() !== "granted") return;
  try {
    const { m, messaging: msg, registration } = await messaging();
    const token = await m.getToken(msg, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
    if (token) await api.me.push.register(token);
  } catch { /* try again next load */ }
}
