const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

/** The public address. Set NEXT_PUBLIC_SITE_URL when using a custom domain. */
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? (host ? `https://${host}` : "http://localhost:3000");
