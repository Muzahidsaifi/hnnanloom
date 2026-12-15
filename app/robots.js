import { origin, indexable } from "../lib/seo.mjs";
export const dynamic = "force-dynamic";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow: indexable
        ? [
            "/admin",
            "/api/shop",
            "/*/account",
            "/*/cart",
            "/*/checkout",
            "/*/order",
            "/*/profile",
          ]
        : ["/"],
    },
    sitemap: origin + "/sitemap.xml",
  };
}
