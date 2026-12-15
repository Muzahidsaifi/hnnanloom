import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage();
p.setDefaultTimeout(4800);
p.on("pageerror", (e) => console.log(e.message));
const url = "http://127.0.0.1:3456";
const visit = async (s) => {
  await p.goto(url + s);
  await p.waitForSelector("section,.admin");
};
const click = async (s) => p.getByText(s, { exact: true }).first().click();
const fill = (k, v) => p.locator("[name=" + k + "]").fill(v);
try {
  await visit("/");
  for (const [width, height] of [
    [1366, 768],
    [320, 568],
    [360, 800],
    [390, 844],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    assert.equal(
      width,
      await p.evaluate(() => document.documentElement.scrollWidth),
    );
    console.log(width, "OK");
    if ([1366, 390].includes(width))
      await p.screenshot({ path: "test" + width + ".jpg" });
  }
  await visit("/en/product/HL101");
  await click("Add to bag");
  await p.locator("aside").getByLabel("Increase").click();
  await p.getByText("฿6,580").first().waitFor();
  await p.locator("aside").getByLabel("Decrease").click();
  await p.locator("aside").getByText("฿3,290").first().waitFor();
  await click("Checkout");
  for (const [k, v] of Object.entries({
    name: "Shopper",
    email: "guest@example.com",
    phone: "0812345678",
    address: "Example",
    province: "Bangkok",
    zip: "10200",
  }))
    await fill(k, v);
  await p.getByPlaceholder("Coupon code").fill("LOOM10");
  await p.getByText(/Simulate payment/).click();
  await p.locator("[name=terms]").check();
  await p.waitForTimeout(500);
  await p.locator("form .btn").click();
  await p.waitForSelector(".invoice");
  console.log("order", await p.locator(".invoice").innerText());
  const order = await p.locator(".invoice h3").first().textContent();
  const pdf = await p.request.get(url + "/api/invoice/" + order + "?lang=th");
  assert.equal((await pdf.body()).slice(0, 4).toString(), "%PDF");
  const other = await browser.newContext();
  assert.equal(
    (await other.request.get(url + "/api/invoice/" + order)).status(),
    403,
  );
  const state = async () =>
    await (
      await p.request.post(url + "/api/shop", {
        headers: { "x-loom": "1" },
        data: { action: "state" },
      })
    ).json();
  assert.equal((await state()).products[0].variants[0].stock, 9);
  console.log("Thai PDF, access control, stock OK");
  await visit("/admin");
  await fill("email", process.env.ADMIN_EMAIL);
  await fill("password", process.env.ADMIN_PASSWORD);
  await click("Continue");
  await p.waitForSelector(".admin");
  await p.screenshot({ path: "dashboard.jpg" });
  await click(order);
  p.on("dialog", (dialog) => dialog.accept());
  await click("Cancel");
  await p.getByText("Refund", { exact: true }).waitFor();
  await click("Refund");
  await p
    .getByText(/Demo refunded/)
    .first()
    .waitFor();
  assert.equal((await state()).products[0].variants[0].stock, 10);
  console.log("cancel refund stock OK");
  await click("Products");
  await p.getByText("Edit", { exact: true }).first().click();
  await p.locator("input[type=file]").setInputFiles("public/logo.png");
  await p.waitForSelector('img[src^="/api/media/"]');
  await click("Save changes");
  await p.getByText("Saved", { exact: true }).waitFor();
  console.log("media upload product update OK");
  await visit("/th");
  await p.getByText("เลือกตามคอลเลกชัน").waitFor();
  console.log("Thai OK");
} catch (e) {
  console.log(e.message, (await p.locator("body").innerText()).slice(-550));
  process.exitCode = 1;
} finally {
  await browser.close();
}
