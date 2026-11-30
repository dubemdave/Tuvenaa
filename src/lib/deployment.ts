import "server-only";

export function isNetlifyDeployment() {
  return process.env.NETLIFY === "true" || Boolean(process.env.SITE_ID) ||
    process.env.TUVENAA_NETLIFY_PRODUCTION === "true";
}

export function isProductionDeployment() {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.TUVENAA_NETLIFY_PRODUCTION === "true";
}
