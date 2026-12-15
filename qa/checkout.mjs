import { SMTPServer } from "smtp-server";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
let received;
const smtp = new SMTPServer({
  authOptional: true,
  disabledCommands: ["STARTTLS"],
  onData(stream, s, cb) {
    let data = "";
    stream.on("data", (x) => (data += x));
    stream.on("end", () => {
      const m = data.match(/code is (\d{6})/);
      if (m) received = m[1];
      cb();
    });
  },
});
smtp.listen(2526, "127.0.0.1");
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  const base = "http://127.0.0.1:3456";
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => console.log("browser error", e.message));
  const visit = async (path) => {
    await p.goto(base + path);
    await p.waitForSelector("header,.admin,form");
  };
  const click = (x) => p.getByText(x, { exact: true }).first().click();
  const fill = (k, v) =>
    p
      .locator("[name=" + k + "]")
      .first()
      .fill(v);
  try {
    await visit("/en/account");
    await click("Create account");
    await fill("name", "Anika Test");
    const email = Date.now() + "@example.com";
    await fill("email", email);
    await fill("password", "Testpassword24");
    await click("Send OTP");
    await p.locator("[name=otp]").waitFor();
    await fill("otp", received);
    await click("Continue");
    await p.waitForSelector(".my");
    console.log("SMTP register OTP success");
    await p.screenshot({ path: "account.jpg" });
    await click("Edit profile");
    await fill("phone", "0812345678");
    await click("Save changes");
    await p.getByText("0812345678").first().waitFor();
    await click("Saved addresses");
    await click("+ Add address");
    for (const [k, v] of Object.entries({
      name: "Anika",
      phone: "0812345678",
      address: "Sample road",
      zip: "10200",
      province: "Bangkok",
    }))
      await fill(k, v);
    await click("Save");
    await p.getByText("Remove").waitFor();
    console.log("profile + address OK");
    await visit("/en/product/HL101");
    await click("Buy now");
    await p.locator("[name=terms]").check();
    await p.locator("form .btn").click();
    await p.waitForSelector(".invoice");
    const id = await p.locator(".invoice h3").first().textContent();
    assert.match(await p.locator(".invoice").innerText(), /Pending/);
    console.log("pending COD OK");
    await p.locator("footer").screenshot({ path: "footer.jpg" });
    const staff = await browser.newPage();
    const api = async (page, action, body = {}, ok = true) => {
      const r = await page.request.post(base + "/api/shop", {
        headers: { "x-loom": "1" },
        data: { action, ...body },
      });
      const v = await r.json();
      assert.equal(r.ok(), ok, action + " " + v.error);
      return v;
    };
    await api(staff, "login", {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    await api(p, "order", { id, next: "Confirmed" }, false);
    await api(staff, "order", { id, next: "Rejected", reason: "Unavailable" });
    await api(
      staff,
      "order",
      { id, next: "Rejected", reason: "Unavailable" },
      false,
    );
    let d = await api(p, "state");
    assert.equal(d.orders[0].stage, "Rejected");
    assert.equal(d.products[0].variants[0].stock, 10);
    console.log("ownership + reject restores exactly once OK");
    const checkout = async (method) => {
      await api(p, "cart", { id: "HL101", sku: "HL101-A", qty: 1 });
      const { total } = await api(p, "quote", { province: "Bangkok" });
      return (
        await api(p, "checkout", {
          ...d.user.addresses[0],
          email,
          method,
          terms: true,
          total,
        })
      ).id;
    };
    const id2 = await checkout("COD");
    await staff.goto(base + "/admin");
    await staff.getByText(id2).first().click({ timeout: 6000 });
    staff.on("dialog", (d) => d.accept());
    await staff
      .getByText("Confirm order", { exact: true })
      .click({ timeout: 4000 });
    await staff
      .getByText("Processing", { exact: true })
      .waitFor({ timeout: 5000 });
    assert.equal((await api(p, "state")).orders[0].payment, "Unpaid");
    for (const next of ["Processing", "Packed", "Shipped", "Delivered"])
      await api(staff, "order", { id: id2, next, tracking: "DEMO002" });
    assert.equal((await api(p, "state")).orders[0].payment, "Paid");
    await api(p, "review", {
      order: id2,
      id: "HL101",
      text: "Sample",
      rating: 5,
    });
    await api(p, "order", {
      id: id2,
      next: "Return requested",
      reason: "Size",
    });
    await api(staff, "order", { id: id2, next: "Returned" });
    await api(staff, "order", { id: id2, next: "Refund" });
    console.log(
      "admin confirm → COD collection → review → return → refund record OK",
    );
    const id3 = await checkout("Demo");
    await api(staff, "order", { id: id3, next: "Confirmed" });
    assert.equal((await api(p, "state")).orders[0].payment, "Simulated");
    await api(staff, "order", { id: id3, next: "Cancelled" });
    await api(staff, "order", { id: id3, next: "Refund" });
    console.log("demo stays simulated OK");
    await visit("/th/account");
    for (const width of [320, 360, 390, 412, 768, 1024, 1366, 1920]) {
      await p.setViewportSize({ width, height: 800 });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    console.log("Thai account and footer overflow checks OK");
    await api(p, "logout");
    await api(p, "code", { purpose: "reset", email });
    const otp = received;
    await api(p, "reset", { email, otp, password: "Updated12345" });
    await api(p, "logout");
    await api(p, "login", { email, password: "Testpassword24" }, false);
    await api(p, "login", { email, password: "Updated12345" });
    console.log("SMTP reset and password login OK");
    await api(p, "logout");
    await api(p, "code", { email, purpose: "otpLogin" });
    await api(p, "otpLogin", { email, otp: received });
    assert.equal((await api(p, "state")).user.email, email);
    console.log("SMTP OTP sign in OK");
    const cfg = (await api(staff, "state")).cfg;
    await api(staff, "config", { value: { ...cfg, bank: "Sample bank" } });
    const id4 = await checkout("Bank");
    await api(staff, "order", { id: id4, next: "Confirmed" }, false);
    await api(p, "upload", {
      order: id4,
      data:
        "data:image/png;base64," +
        fs.readFileSync("public/logo.png").toString("base64"),
    });
    await api(staff, "order", { id: id4, next: "Confirmed" });
    assert.equal((await api(p, "state")).orders[0].payment, "Paid");
    console.log("bank slip approval OK");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 600));
    throw e;
  }
} finally {
  await browser.close();
  smtp.close();
}
