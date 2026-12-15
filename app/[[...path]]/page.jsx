import Store from "../store";
import { context } from "../../lib/seo.mjs";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  return (await context(params)).metadata;
}
export default async function Page({ params }) {
  const { data, path, th, json } = await context(params);
  if (
    !data &&
    ![
      "admin",
      "cart",
      "search",
      "account",
      "orders",
      "profile",
      "wishlist",
      "addresses",
      "checkout",
      "order",
      "recent",
      "preferences",
    ].includes(path.split("/")[0])
  )
    notFound();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(json).replaceAll("<", "\\u003c"),
        }}
      />
      <Store initial={data} initialRoute={path} initialThai={th} />
    </>
  );
}
