/** Web Push destinations issued by Chrome, Firefox, Safari and Windows. */
export function supportedPushEndpoint(value: string) {
  if (value.length > 1000) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password ||
        url.hash || url.pathname === "/") return false;
    const host = url.hostname;
    return host === "fcm.googleapis.com" || host === "android.googleapis.com" ||
      host === "updates.push.services.mozilla.com" || host === "web.push.apple.com" ||
      host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}
