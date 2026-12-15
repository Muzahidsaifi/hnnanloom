export function check(condition, message = "Invalid request") {
  if (!condition) throw new Error(message, { cause: "public" });
}
export function positive(n) {
  return Number.isSafeInteger(n) && n >= 0 && n < 10000000;
}
export function quote(
  products,
  cart,
  settings,
  coupon,
  province,
  options = {},
) {
  const items = cart.map(({ id, sku, qty }) => {
    const p = products.find((p) => p.id === id && p.active),
      v = p?.variants.find((v) => v.sku === sku);
    check(
      v && positive(qty) && qty > 0 && qty <= v.stock,
      "Insufficient stock: " + sku,
    );
    return {
      id,
      sku,
      qty,
      name: p.name,
      thai: p.thai,
      image: p.images[0],
      label: v.label,
      kind: p.kind,
      type: p.type,
      weight: p.weight || 0,
      taxRate: p.taxOverride ? p.taxPercent : settings.tax,
      price: p.price + v.extra,
    };
  });
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  check(subtotal > 0 && subtotal < 1000000, "Check cart total");
  if (coupon)
    check(
      subtotal >= coupon.min &&
        coupon.used < coupon.limit &&
        coupon.expires >=
          new Date(Date.now() + 25200000).toISOString().slice(0, 10),
      "Coupon expired, exhausted or below minimum",
    );
  const today = new Date(Date.now() + 25200000).toISOString().slice(0, 10);
  const eligible = (i) =>
    !coupon ||
    ((!coupon.productId || coupon.productId === i.id) &&
      (!coupon.category || [i.kind, i.type].includes(coupon.category)));
  const discountBase = items
    .filter(eligible)
    .reduce((n, i) => n + i.qty * i.price, 0);
  if (coupon)
    check(
      discountBase > 0 && (!coupon.starts || coupon.starts <= today),
      "Coupon not eligible",
    );
  const bonus =
    coupon?.buyQty && coupon?.getQty
      ? items
          .filter(eligible)
          .reduce(
            (n, i) =>
              n +
              Math.floor(i.qty / (coupon.buyQty + coupon.getQty)) *
                coupon.getQty *
                i.price,
            0,
          )
      : 0;
  const discount = coupon
    ? Math.min(
        discountBase,
        coupon.maxDiscount || Infinity,
        Math.round((discountBase * coupon.percent) / 100) +
          coupon.fixed +
          bonus,
      )
    : 0;
  const weight = items.reduce((n, i) => n + i.weight * i.qty, 0);
  const zones = JSON.parse(settings.zones || "{}");
  const zone =
    zones[province] ??
    zones[
      Object.keys(zones).find((k) => k.toLowerCase() === province.toLowerCase())
    ];
  const rule = typeof zone === "object" && zone ? zone : {};
  const free = rule.free ?? settings.free;
  const delivery = rule.estimate || settings.estimate || "";
  const base = positive(zone) ? zone : (rule.base ?? settings.shipping);
  const freight = base + (rule.kg || 0) * Math.ceil(weight / 1000);
  const cod = options.method === "COD";
  if (cod)
    check(
      rule.cod !== false &&
        (!settings.codMax || subtotal - discount <= settings.codMax),
      "COD not available for this order",
    );
  const shipping =
    (coupon?.freeShipping || (free > 0 && subtotal - discount >= free)
      ? 0
      : freight) + (cod ? settings.codFee || 0 : 0);
  check(positive(shipping), "Check shipping rules");
  const tax = Math.round(
    items.reduce((n, i) => {
      const net =
        i.price * i.qty * (1 - (eligible(i) ? discount / discountBase : 0));
      return (
        n + (net * i.taxRate) / (settings.taxIncluded ? 100 + i.taxRate : 100)
      );
    }, 0),
  );
  const total =
    subtotal - discount + shipping + (settings.taxIncluded ? 0 : tax);
  check(positive(total) && total > 0, "Invalid total");
  return {
    items,
    delivery,
    weight,
    taxIncluded: !!settings.taxIncluded,
    subtotal,
    discount,
    shipping,
    tax,
    total,
    coupon: coupon?.id,
  };
}
export const stages = [
  "Pending",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Delivered",
  "Return requested",
  "Returned",
  "Cancelled",
];
export async function stock(db, order, sign) {
  for (const item of order.items) {
    const p = await db.get("product", item.id),
      v = p.variants.find((v) => v.sku === item.sku);
    check(v && v.stock + sign * item.qty >= 0, "Check stock");
    v.stock += sign * item.qty;
    p.version = (p.version || 0) + 1;
    await db.put("product", p.id, p);
    await db.put("movement", order.id + item.sku + sign, {
      date: Date.now(),
      id: order.id,
      sku: item.sku,
      change: sign * item.qty,
      remaining: v.stock,
    });
  }
  if (order.credit) {
    const card = await db.get("gift", order.giftKey);
    check(
      card && card.balance + sign * order.credit >= 0,
      "Check gift card balance",
    );
    card.balance += sign * order.credit;
    card.ledger.push({
      date: Date.now(),
      order: order.id,
      amount: sign * order.credit,
    });
    await db.put("gift", card.id, card);
  }
  if (order.coupon) {
    const c = await db.get("coupon", order.coupon);
    c.used -= sign;
    await db.put("coupon", c.id, c);
  }
}
export async function saveOrder(db, o) {
  o.history.push({ date: Date.now(), stage: o.stage, payment: o.payment });
  await db.put("order", o.id, o);
  const id = o.id + "-" + o.history.length;
  const cfg = (await db.get("config", "store")) || {};
  const th = o.locale === "th";
  const summary =
    o.stage +
    " / " +
    o.payment +
    " · ฿" +
    o.total +
    " " +
    (o.tracking || "") +
    " " +
    (o.reason || "");
  const template =
    (th ? cfg.orderMailThai : cfg.orderMail) ||
    (th ? "คำสั่งซื้อ {order}\n{summary}" : "Order {order}\n{summary}");
  await db.put("mail", id, {
    id,
    to: o.email,
    subject: "Hnnan Loom · " + o.id,
    text: template
      .replaceAll("{order}", o.id)
      .replaceAll("{summary}", () => summary)
      .replaceAll("{name}", () => o.name || ""),
    status: "Queued",
  });
}
export async function stripeEvent(db, event) {
  if (await db.get("event", event.id)) return;
  const s = event.data.object;
  if (["refund.updated", "refund.failed"].includes(event.type)) {
    const order = (await db.all("order")).find((o) => o.refundId === s.id);
    if (!order || order.payment === "Refunded") return;
    check(
      order.intent === s.payment_intent &&
        s.currency === "thb" &&
        s.amount === (order.refundRequest || order.total) * 100 &&
        Boolean(event.livemode) === Boolean(order.live),
      "Refund mismatch",
    );
    if (s.status === "succeeded" && !order.processedRefunds?.includes(s.id)) {
      order.refunded =
        (order.refunded || 0) + (order.refundRequest || order.total);
      order.processedRefunds = [...(order.processedRefunds || []), s.id];
      order.payment =
        order.refunded >= order.total ? "Refunded" : "Partially refunded";
    } else if (!order.processedRefunds?.includes(s.id))
      order.payment = "Refund " + s.status;
    else return;
    await saveOrder(db, order);
    await db.put("event", event.id, { id: event.id });
    return order.id + "-" + order.history.length;
  }
  let notify;
  if (
    ![
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "checkout.session.expired",
    ].includes(event.type)
  )
    return;
  const o = await db.get("order", s.client_reference_id);
  check(
    o &&
      o.session === s.id &&
      s.currency === "thb" &&
      s.amount_total === o.total * 100 &&
      Boolean(s.livemode) === Boolean(o.live) &&
      s.metadata.order === o.id,
    "Payment mismatch",
  );
  if (
    o.stage === "Pending" &&
    o.payment !== "Paid" &&
    s.payment_status === "paid" &&
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
    ].includes(event.type)
  ) {
    o.payment = "Paid";
    o.intent = s.payment_intent;
    o.stage = "Pending";
    await saveOrder(db, o);
    notify = o.id + "-" + o.history.length;
  } else if (
    o.stage === "Pending" &&
    o.payment !== "Paid" &&
    /expired|failed/.test(event.type)
  ) {
    o.payment = "Failed";
    o.stage = "Cancelled";
    await stock(db, o, 1);
    await saveOrder(db, o);
    notify = o.id + "-" + o.history.length;
  }
  await db.put("event", event.id, { id: event.id });
  return notify;
}
