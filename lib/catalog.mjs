export function visible(x, now = Date.now()) {
  return !x.draft && (!x.publishAt || Date.parse(x.publishAt) <= now);
}
export function listing(p) {
  const { adjustmentReason, ...data } = p;
  const today = new Date(Date.now() + 25200000).toISOString().slice(0, 10);
  const inactive =
    p.was > p.price &&
    ((p.saleFrom && p.saleFrom > today) ||
      (p.saleUntil && p.saleUntil < today));
  return {
    ...data,
    active: p.active && visible(p),
    ...(inactive ? { price: p.was, was: 0 } : {}),
  };
}
export function rank(orders) {
  const sales = {},
    pairs = {};
  for (const o of orders) {
    if (!["Shipped", "Delivered"].includes(o.stage) || o.method === "Demo")
      continue;
    for (const i of o.items) {
      sales[i.id] = (sales[i.id] || 0) + i.qty;
      pairs[i.id] ??= {};
      for (const j of o.items)
        if (j.id !== i.id) pairs[i.id][j.id] = (pairs[i.id][j.id] || 0) + 1;
    }
  }
  const top = (obj) =>
    Object.keys(obj)
      .sort((a, b) => obj[b] - obj[a])
      .slice(0, 10);
  return {
    best: top(sales),
    together: Object.fromEntries(
      Object.entries(pairs).map(([k, v]) => [k, top(v)]),
    ),
  };
}
export const routes = [
  "",
  "shop",
  "bags",
  "sarees",
  "new",
  "sale",
  "lookbook",
  "journal",
  "contact",
  "best",
  "reels",
];
