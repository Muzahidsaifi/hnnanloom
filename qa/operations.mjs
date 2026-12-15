import { chromium } from "playwright-core";
import { strict as assert } from "node:assert";
import { totp } from "../lib/totp.mjs";
import fs from "node:fs";
const origin = "http://127.0.0.1:3456";
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const admin = await browser.newPage(),
  first = await browser.newPage(),
  second = await browser.newPage();
const api = async (p, action, params = {}, valid = true) => {
  const response = await p.request.post(origin + "/api/shop", {
    data: { action, ...params },
    headers: { "x-loom": "1" },
  });
  const data = await response.json();
  if (valid !== null)
    assert.equal(response.ok(), valid, action + " " + data.error);
  return data;
};
const auth = {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
};
try {
  await api(admin, "login", auth);
  let data = await api(admin, "state", { admin: true });
  assert.equal(data.products.length, 0);
  assert.equal(data.coupons.length, 0);
  console.log("Blank merchant store verified");
  const media = await api(admin, "upload", {
    data:
      "data:image/png;base64," +
      fs.readFileSync("public/logo.png").toString("base64"),
  });
  const product = {
    id: "SKU1",
    name: "QA Saree",
    thai: "ผ้าไหม",
    kind: "Sarees",
    type: "Silk",
    price: "500",
    stock: "1",
    sku: "SKU1-A",
    image: media.url,
  };
  await api(admin, "import", { rows: [product] });
  await api(admin, "mediaDelete", { id: media.url.split("/").pop() }, false);
  data = await api(admin, "state", { admin: true });
  await api(admin, "product", {
    value: {
      ...data.products[0],
      active: true,
      description: "A",
      descriptionTh: "ก",
      tags: "Handloom",
      weight: 1200,
    },
    version: 1,
  });
  await api(admin, "config", {
    value: { ...data.cfg, cod: true, zones: '{"Bangkok":{"base":50,"kg":10}}' },
  });
  await api(admin, "page", {
    value: {
      id: "story",
      title: "Story",
      thai: "เรา",
      draft: true,
      body: "QA",
    },
  });
  assert.equal((await api(first, "state")).pages.length, 0);
  await api(admin, "page", {
    value: {
      id: "story",
      title: "Story",
      thai: "เรา",
      draft: false,
      body: "QA",
    },
  });
  assert.equal((await api(first, "state")).pages.length, 1);
  assert.equal(
    (await api(admin, "state", { admin: true })).revisions.length,
    1,
  );
  await api(first, "config", { value: data.cfg }, false);
  console.log(
    "CSV import, media references, publish, revisions and authorization verified",
  );
  await api(second, "state");
  const { code } = await api(admin, "giftIssue", {
    amount: 120,
    expires: "2099-12-31",
  });
  const args = {
    gift: code,
    method: "COD",
    province: "Bangkok",
    name: "QA",
    phone: "0812345678",
    terms: true,
    zip: "10100",
    address: "Test",
    email: "client@example.com",
  };
  for (const page of [first, second]) {
    await api(page, "cart", { id: "SKU1", sku: "SKU1-A", qty: 1 });
    const q = await api(page, "quote", args);
    assert.equal(q.total, 450);
  }
  const out = await Promise.all(
    [first, second].map((p) =>
      api(p, "checkout", { ...args, total: 450 }, null),
    ),
  );
  assert.equal(out.filter((x) => x.id).length, 1);
  const id = out.find((x) => x.id).id;
  assert.equal(
    (await api(admin, "state", { admin: true })).gifts[0].balance,
    0,
  );
  for (const next of [
    "Confirmed",
    "Processing",
    "Packed",
    "Shipped",
    "Delivered",
    "Return requested",
    "Returned",
  ])
    await api(admin, "order", {
      id,
      next,
      tracking: "AB123",
      reason: "Test return",
    });
  await api(admin, "order", { id, next: "Refund", amount: 50 });
  await api(admin, "order", { id, next: "Refund", amount: 450 }, false);
  await api(admin, "order", { id, next: "Refund", amount: 400 });
  data = await api(admin, "state", { admin: true });
  assert.equal(data.gifts[0].balance, 120);
  assert.equal(data.orders[0].refunded, 450);
  assert.equal(data.products[0].variants[0].stock, 1);
  console.log(
    "Last-unit race, gift ledger, return, over-refund guard, partial and remaining refund verified",
  );
  const pdf = await admin.request.get(
    origin + "/api/invoice/" + id + "?lang=th",
  );
  assert.equal(pdf.status(), 200);
  fs.writeFileSync("qa-invoice.pdf", await pdf.body());
  await admin.goto(origin + "/admin");
  await admin
    .getByText("Reports", { exact: true })
    .first()
    .click({ timeout: 6000 });
  await admin.locator("meter").first().waitFor({ timeout: 5000 });
  await admin.screenshot({ path: "reports.png" });
  await admin
    .getByText("Staff", { exact: true })
    .first()
    .click({ timeout: 6000 });
  await admin
    .getByText("Staff permissions", { exact: true })
    .waitFor({ timeout: 5000 });
  await first.goto(origin + "/en/product/SKU1");
  assert((await first.content()).includes("application/ld+json"));
  const key = (await api(admin, "mfaStart", auth)).key;
  await api(admin, "mfaConfirm", {
    ...auth,
    authenticator: totp(key, Math.floor(Date.now() / 30000) - 1),
  });
  await api(admin, "logout");
  await api(admin, "login", auth, false);
  await api(admin, "login", {
    ...auth,
    authenticator: totp(key, Math.floor(Date.now() / 30000)),
  });
  console.log(
    "Refund PDF, reports, staff controls, schema markup and MFA verified",
  );
} finally {
  await browser.close();
}
