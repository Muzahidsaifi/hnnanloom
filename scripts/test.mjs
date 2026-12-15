import test from "node:test";
import assert from "node:assert/strict";
import { quote, stripeEvent } from "../lib/commerce.mjs";
import { products, settings } from "../lib/seed.mjs";
import Stripe from "stripe";
const cart = [{ id: "HL101", sku: "HL101-A", qty: 2 }];
test("server price and coupon", () =>
  assert.equal(
    quote(products, cart, settings, {
      id: "TEST",
      percent: 10,
      fixed: 0,
      min: 100,
      used: 0,
      limit: 1,
      expires: "2099-12-31",
    }).total,
    5922,
  ));
test("reject invalid quantities", () => {
  for (const qty of [-1, 0, 0.1, 11])
    assert.throws(() => quote(products, [{ ...cart[0], qty }], settings));
});
test("province shipping", () =>
  assert.equal(
    quote(
      products,
      cart,
      { ...settings, free: 9000, zones: '{"Bangkok":25}' },
      null,
      "Bangkok",
    ).shipping,
    25,
  ));
test("signed Stripe fixture, duplicate and mismatch", async () => {
  const stripe = new Stripe("sk_test_dummy"),
    secret = "whsec_fixture";
  const event = {
    id: "ev",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs",
        metadata: { order: "A" },
        client_reference_id: "A",
        amount_total: 20000,
        currency: "thb",
        payment_status: "paid",
        payment_intent: "pi",
      },
    },
  };
  const payload = JSON.stringify(event);
  const sig = stripe.webhooks.generateTestHeaderString({ payload, secret });
  assert.throws(() =>
    stripe.webhooks.constructEvent(payload + " ", sig, secret),
  );
  const verified = stripe.webhooks.constructEvent(payload, sig, secret);
  const data = {
    orderA: {
      id: "A",
      total: 200,
      session: "cs",
      stage: "Pending",
      history: [],
    },
  };
  const db = {
    get: (k, id) => data[k + id],
    put: (k, id, o) => (data[k + id] = o),
  };
  await stripeEvent(db, verified);
  await stripeEvent(db, verified);
  assert.equal(data.orderA.history.length, 1);
  assert.equal(data.orderA.payment, "Paid");
  event.id = "ev2";
  event.data.object.amount_total = 1;
  await assert.rejects(stripeEvent(db, event));
});
test("paid Stripe orders require manual approval and ignore late failure", async () => {
  const order = {
    session: "cs",
    id: "p1",
    stage: "Pending",
    payment: "Unpaid",
    total: 1500,
    history: [],
  };
  const db = { get: (k) => (k === "order" ? order : null), put: () => {} };
  const event = {
    type: "checkout.session.completed",
    id: "e1",
    data: {
      object: {
        id: "cs",
        client_reference_id: "p1",
        currency: "thb",
        amount_total: 150000,
        metadata: { order: "p1" },
        payment_status: "paid",
        payment_intent: "pi1",
      },
    },
  };
  await stripeEvent(db, event);
  assert.equal(order.payment, "Paid");
  assert.equal(order.stage, "Pending");
  await stripeEvent(db, {
    ...event,
    id: "e2",
    type: "checkout.session.async_payment_failed",
  });
  assert.equal(order.payment, "Paid");
  assert.equal(order.history.length, 1);
});
test("failed checkout releases units once even on duplicate events", async () => {
  const order = {
    session: "cs",
    id: "p2",
    stage: "Pending",
    payment: "Unpaid",
    total: 1500,
    history: [],
    items: [{ id: "x", sku: "y", qty: 2 }],
  };
  const product = { id: "x", variants: [{ sku: "y", stock: 0 }] };
  const db = {
    get: (k) => (k === "order" ? order : k === "product" ? product : null),
    put: () => {},
  };
  const event = {
    type: "checkout.session.expired",
    id: "e3",
    data: {
      object: {
        id: "cs",
        client_reference_id: "p2",
        currency: "thb",
        amount_total: 150000,
        metadata: { order: "p2" },
        payment_status: "unpaid",
      },
    },
  };
  await stripeEvent(db, event);
  await stripeEvent(db, event);
  assert.equal(product.variants[0].stock, 2);
  assert.equal(order.stage, "Cancelled");
});
test("OTP rejects wrong session, expired code and reuse", async () => {
  const { useCode } = await import("../lib/mail.mjs");
  const { hash } = await import("../lib/db.mjs");
  let otp = {
    owner: "a",
    nonce: "n",
    digest: hash("n123456"),
    purpose: "reset",
    sent: Date.now() - 301000,
    allowed: true,
    attempts: 0,
  };
  const db = { get: () => otp, del: () => (otp = null), put: () => {} };
  const check = (owner, code) => useCode(db, "u", "reset", owner, code);
  assert.equal(await check("a", "123456"), false);
  otp.sent = Date.now();
  assert.equal(await check("b", "123456"), false);
  assert.equal(await check("a", "123457"), false);
  assert.equal(await check("a", "123456"), true);
  assert.equal(await check("a", "123456"), false);
});
