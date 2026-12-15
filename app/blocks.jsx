import { useState } from "react";
export const slots = [
  "Campaign",
  "Occasion",
  "Fabric",
  "Colour",
  "Wedding",
  "Festive",
  "Artisans",
  "Craft",
  "Gifting",
  "Gallery",
  "Bestsellers",
  "Accessories",
  "Guides",
  "Spotlight",
  "Editorial",
];
const blank = {
  title: "",
  thai: "",
  text: "",
  textThai: "",
  image: "",
  mobile: "",
  layout: "Banner",
  productIds: "",
  destination: "shop",
  button: "Shop now",
  buttonThai: "เลือกซื้อ",
  limit: 8,
  from: "",
  until: "",
};
export function BlockEditor({ data, edit }) {
  const [slot, choose] = useState(slots[0]);
  const blocks = data.blocks || {},
    current = { ...blank, ...blocks[slot] };
  const set = (k, v) =>
    edit("blocks", { ...blocks, [slot]: { ...current, [k]: v } });
  return (
    <details>
      <summary>Campaign sections • edit content</summary>
      <p>
        Fill both titles, then add this section under Homepage layout. Enter
        product IDs separated by commas.
      </p>
      <select value={slot} onChange={(e) => choose(e.target.value)}>
        {slots.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <div className="fields">
        {Object.entries(current).map(([k, v]) => (
          <label key={k}>
            {k}
            {k === "layout" ? (
              <select value={v} onChange={(e) => set(k, e.target.value)}>
                {["Banner", "Grid", "Carousel"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              <input
                type={
                  ["from", "until"].includes(k)
                    ? "date"
                    : k === "limit"
                      ? "number"
                      : "text"
                }
                value={v}
                onChange={(e) =>
                  set(
                    k,
                    k === "limit" ? Number(e.target.value) : e.target.value,
                  )
                }
              />
            )}
          </label>
        ))}
      </div>
      <h3>{current.title}</h3>
      <p>{current.text}</p>
      {current.image && (
        <img style={{ maxHeight: 340 }} src={current.image} alt="" />
      )}
    </details>
  );
}
export function Block({ block: b, products, t, rail, cards, link }) {
  const now = new Date(Date.now() + 25200000).toISOString().slice(0, 10);
  if (
    !b?.title ||
    !b.thai ||
    (b.from && b.from > now) ||
    (b.until && b.until < now)
  )
    return null;
  const title = t(b.title, b.thai);
  const items = (
    b.productIds
      ? b.productIds
          .split(",")
          .map((id) => products.find((p) => p.id === id.trim()))
          .filter(Boolean)
      : products
  ).slice(0, b.limit || 8);
  if (b.layout === "Carousel") return rail(title, items, b.destination);
  if (b.layout === "Grid")
    return (
      <section>
        <h2>{title}</h2>
        <div className="grid">{cards(items)}</div>
      </section>
    );
  return (
    <div className="story">
      <picture>
        {b.mobile && <source media="(max-width:680px)" srcSet={b.mobile} />}
        <img src={b.image || items[0]?.images[0]} alt={title} />
      </picture>
      <div>
        <h2>{title}</h2>
        <p>{t(b.text, b.textThai)}</p>
        {link(b.destination, t(b.button, b.buttonThai), "light")}
      </div>
    </div>
  );
}
