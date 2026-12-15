import { origin, storefront, indexable } from "../lib/seo.mjs";
import { routes } from "../lib/catalog.mjs";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  if (!indexable) return [];
  const { pages, products } = await storefront();
  return [
    ...new Set([
      ...routes,
      ...pages.map((x) => x.id),
      ...products.map((x) => "product/" + x.id),
    ]),
  ].flatMap((path) =>
    ["en", "th"].map((lang) => ({
      url: origin + "/" + lang + "/" + path,
      alternates: {
        languages: { en: origin + "/en/" + path, th: origin + "/th/" + path },
      },
    })),
  );
}
