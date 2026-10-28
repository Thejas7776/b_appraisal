import "server-only";

export function getSiteUrl(requestUrl: string) {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!configuredSiteUrl && process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL must be set in production.");
  }

  const siteUrl = configuredSiteUrl ?? new URL(requestUrl).origin;
  const parsedSiteUrl = new URL(siteUrl);

  if (
    process.env.NODE_ENV === "production" &&
    parsedSiteUrl.protocol !== "https:"
  ) {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }

  return parsedSiteUrl;
}
