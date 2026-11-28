import "server-only";

const authorizedTelegramUrl = "https://t.me/Tunevaverifyagency";

export function getTelegramSupportUrl() {
  const configured = process.env.TUVENAA_TELEGRAM_URL?.trim() || authorizedTelegramUrl;

  try {
    const target = new URL(configured);
    if (target.origin !== "https://t.me" || target.username || target.password ||
        target.search || target.hash || !/^\/[A-Za-z][A-Za-z0-9_]{4,31}\/?$/.test(target.pathname)) {
      return null;
    }
    return target.href;
  } catch {
    return null;
  }
}
