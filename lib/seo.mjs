import { cache } from "react";
import { transaction } from "./db.mjs";
import { visible, listing, routes } from "./catalog.mjs";
export const origin = (process.env.APP_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
export const indexable =
  process.env.MERCHANT_APPROVED === "true" &&
  process.env.PAYMENT_MODE === "live" &&
  origin.startsWith("https://");
export const storefront = cache(async () =>
  transaction(async (db) => {
    const cfg = await db.get("config", "store");
    return {
      cfg,
      pages: (await db.all("page")).filter((p) => visible(p)),
      products: (await db.all("product")).map(listing).filter((p) => p.active),
      reviews: (await db.all("review")).filter((r) => r.approved),
      cart: [],
      orders: [],
      wish: [],
      user: null,
      rights: [],
      live: process.env.PAYMENT_MODE === "live",
      mailMode: "Off",
    };
  }),
);
export async function context(params) {
  const parts = [...((await params).path || [])];
  const th = parts[0] === "th";
  if (["th", "en"].includes(parts[0])) parts.shift();
  const path = parts.join("/"),
    lang = th ? "th" : "en";
  const data = await storefront(),
    { cfg, products, pages, reviews } = data;
  const item =
      parts[0] === "product" ? products.find((x) => x.id === parts[1]) : null,
    entry = pages.find((x) => x.id === path);
  const publicRoute = !!(item || entry || routes.includes(path));
  const label = th
    ? item?.thai || entry?.thai
    : item?.seoTitle || item?.name || entry?.seoTitle || entry?.title;
  const title =
    (label || path.split("/")[0] || cfg.brand) +
    (path ? " | " + cfg.brand : "");
  const description = (
    th
      ? item?.descriptionTh || entry?.bodyTh || cfg.heroTh
      : item?.seoDescription ||
        item?.description ||
        entry?.seoDescription ||
        entry?.body ||
        cfg.hero
  ).slice(0, 160);
  const canonical = (l) => origin + "/" + l + "/" + path;
  const image = new URL(item?.images[0] || entry?.image || cfg.logo, origin)
    .href;
  const metadata = {
    title,
    description,
    icons: { icon: cfg.logo },
    robots: {
      index: publicRoute && indexable,
      follow: publicRoute && indexable,
    },
    alternates: publicRoute
      ? {
          canonical: canonical(lang),
          languages: {
            en: canonical("en"),
            th: canonical("th"),
            "x-default": canonical("en"),
          },
        }
      : undefined,
    openGraph: {
      title,
      description,
      images: [image],
      locale: th ? "th_TH" : "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
  const json = [
    {
      "@type": "Organization",
      name: cfg.brand,
      url: origin,
      logo: new URL(cfg.logo, origin).href,
    },
  ];
  if (path)
    json.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: cfg.brand,
          item: origin + "/" + lang,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: title,
          item: canonical(lang),
        },
      ],
    });
  if (item) {
    const rs = reviews.filter((r) => r.product === item.id);
    json.push({
      "@type": "Product",
      name: label,
      image,
      description,
      sku: item.id,
      offers: item.variants.map((v) => ({
        "@type": "Offer",
        price: item.price + v.extra,
        priceCurrency: "THB",
        url: canonical(lang),
        availability:
          "https://schema.org/" + (v.stock ? "InStock" : "OutOfStock"),
      })),
      ...(rs.length
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: rs.reduce((a, r) => a + r.rating, 0) / rs.length,
              reviewCount: rs.length,
            },
            review: rs.map((r) => ({
              "@type": "Review",
              reviewBody: r.text,
              author: { "@type": "Person", name: r.name },
              reviewRating: { "@type": "Rating", ratingValue: r.rating },
            })),
          }
        : {}),
    });
  }
  if (entry?.blog)
    json.push({ "@type": "Article", headline: label, image, description });
  return {
    metadata,
    data: publicRoute ? data : null,
    path,
    th,
    json: publicRoute
      ? json.map((obj) => ({ "@context": "https://schema.org", ...obj }))
      : [],
  };
}
