import { labels } from "../../../lib/labels.mjs";
import { listing, rank } from "../../../lib/catalog.mjs";
import { defaults, permissions, resources } from "../../../lib/access.mjs";
import { newKey, match } from "../../../lib/totp.mjs";
import { dispatch as deliver } from "../../../lib/worker.mjs";
import { invoice } from "../../../lib/invoice.mjs";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import sharp from "sharp";
import { mailMode, send, requestCode, useCode } from "../../../lib/mail.mjs";
import {
  transaction,
  password,
  verify,
  hash,
  token,
} from "../../../lib/db.mjs";
import {
  check,
  positive,
  quote,
  stock,
  stages,
  saveOrder,
  stripeEvent,
} from "../../../lib/commerce.mjs";
const clean = (s) =>
  String(s || "")
    .trim()
    .slice(0, 500);
const emailOK = (s) =>
  /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s) && s.length <= 254;
const safe = ({ pass, authVersion, ...u }) => u;
const json = NextResponse.json.bind(NextResponse);
const env = process.env;
const live = () => env.PAYMENT_MODE === "live";
const enabled = () =>
  !!(
    env.STRIPE_SECRET_KEY?.startsWith(live() ? "sk_live_" : "sk_test_") &&
    (!live() || env.APP_URL?.startsWith("https://")) &&
    env.STRIPE_WEBHOOK_SECRET &&
    env.APP_URL
  );
const stripe = () =>
  new Stripe(env.STRIPE_SECRET_KEY, { timeout: 9000, maxNetworkRetries: 0 });
const limits = new Map();
export async function GET(req) {
  const id = req.nextUrl.pathname.split("/").pop();
  if (req.nextUrl.pathname.startsWith("/api/invoice/")) {
    return transaction(async ({ get }) => {
      const s = await get(
          "session",
          hash(req.cookies.get("loom")?.value || ""),
        ),
        u = s?.email && (await get("user", s.email)),
        o = await get("order", id);
      if (
        !o ||
        !s ||
        (s.email && s.authVersion !== u?.authVersion) ||
        s.until < Date.now() ||
        !(
          s.owner === o.owner ||
          permissions(u, (await get("config", "roles")) || defaults).includes(
            "Orders",
          )
        )
      )
        return new Response(null, { status: 403 });
      return new Response(
        await invoice(
          o,
          req.nextUrl.searchParams.get("lang") === "th",
          (await get("config", "store")).brand,
        ),
        {
          headers: {
            "content-type": "application/pdf",
            "content-disposition": 'attachment; filename="' + id + '.pdf"',
            "cache-control": "private,no-store",
          },
        },
      );
    });
  }
  if (!/^[a-f0-9]{48}$/.test(id)) return new Response(null, { status: 404 });
  return transaction(async ({ get }) => {
    const m = await get("media", id);
    if (!m) return new Response(null, { status: 404 });
    if (m.private) {
      const s = await get(
          "session",
          hash(req.cookies.get("loom")?.value || ""),
        ),
        u = s?.email && (await get("user", s.email));
      if (
        !s ||
        (s.email && s.authVersion !== u?.authVersion) ||
        s.until < Date.now() ||
        !(
          s.owner === m.private ||
          (m.private === "moderation" &&
            permissions(u, (await get("config", "roles")) || defaults).includes(
              "Reviews",
            )) ||
          permissions(u, (await get("config", "roles")) || defaults).includes(
            "Orders",
          )
        )
      )
        return new Response(null, { status: 403 });
    }
    return new Response(Buffer.from(m.data, "base64"), {
      headers: {
        "content-type": "image/webp",
        "cache-control": m.private
          ? "private,no-store"
          : "public,max-age=86400",
      },
    });
  });
}
export async function POST(req) {
  try {
    if (req.nextUrl.pathname === "/api/webhook") {
      check(enabled());
      const event = stripe().webhooks.constructEvent(
        await req.text(),
        req.headers.get("stripe-signature"),
        env.STRIPE_WEBHOOK_SECRET,
      );
      const notify = await transaction((db) => stripeEvent(db, event));
      await deliver(notify);
      return json({ ok: true });
    }
    check(
      req.headers.get("x-loom") === "1" &&
        (!req.headers.get("origin") ||
          new URL(req.headers.get("origin")).host === req.headers.get("host")),
      "Origin rejected",
    );
    check(Number(req.headers.get("content-length")) < 6000000);
    const b = await req.json(),
      a = b.action,
      now = Date.now();
    const key = (req.headers.get("x-real-ip") || "local") + ":" + a,
      lim = limits.get(key) || [];
    const recent = lim.filter((t) => now - t < 60000);
    check(
      recent.length <
        ([
          "code",
          "trackingCode",
          "tracking",
          "otpLogin",
          "reset",
          "verify",
          "login",
          "register",
          "contact",
          "upload",
          "checkout",
        ].includes(a)
          ? 15
          : 250),
      "Try again later",
    );
    limits.set(key, [...recent, now]);
    let cookie = req.cookies.get("loom")?.value;
    const result = await transaction(async (db) => {
      const { get, put, all, del } = db;
      let s = cookie && (await get("session", hash(cookie)));
      if (!s || s.until < now) {
        cookie = token();
        s = { owner: token(), until: now + 2592000000 };
        await put("session", hash(cookie), s);
      }
      let u = s.email && (await get("user", s.email));
      if (s.email && (!u || s.authVersion !== u.authVersion)) {
        await del("session", hash(cookie));
        cookie = "";
        return { expired: true };
      }
      const roles = (await get("config", "roles")) || defaults,
        rights = permissions(u, roles),
        can = (k) => rights.includes(k);
      const owner = s.owner,
        admin = can("Orders"),
        editor = rights.length > 0;
      let bag = (await get("bag", owner)) || { cart: [], wish: [] };
      const cfg = {
          mapUrl: "",
          lookImage: "",
          codFee: 0,
          codMax: 0,
          estimate: "",
          taxIncluded: false,
          returnDays: 0,
          trackingBase: "",
          mobileSlides: "",
          slideSeconds: 8,
          storeMenu: "",
          analyticsId: "",
          orderMail: "Order {order} • {summary}",
          orderMailThai: "คำสั่งซื้อ {order} • {summary}",
          footerText: "Indian sarees & handcrafted bags",
          footerThai: "ส่าหรีและกระเป๋าทำมือจากอินเดีย",
          phone: "",
          facebook: "",
          whatsapp: "",
          ...(await get("config", "store")),
        },
        sourceProducts = await all("product"),
        products = sourceProducts.map(listing);
      const email = clean(b.email).toLowerCase();
      if (a === "register" && live())
        check(
          ["SMTP", "Resend"].includes(mailMode()),
          "Email verification unavailable",
        );
      if (a === "code" && live())
        check(["SMTP", "Resend"].includes(mailMode()), "Email unavailable");
      if (a === "trackingCode" || a === "tracking") {
        check(
          emailOK(email) && /^HL-[0-9]+-[a-f0-9]+$/.test(b.id),
          "Check order number and email",
        );
        const purpose = "track:" + b.id;
        if (a === "trackingCode")
          return requestCode(db, email, purpose, owner, b.th);
        if (!(await useCode(db, email, purpose, owner, b.otp)))
          return { invalid: true };
        const o = await get("order", b.id);
        check(o?.email === email);
        return {
          id: o.id,
          stage: o.stage,
          payment: o.payment,
          tracking: o.tracking,
        };
      }
      if (a === "code") {
        check(["verify", "otpLogin", "reset", "register"].includes(b.purpose));
        check(emailOK(email), "Enter a valid email address");
        if (b.purpose === "verify") check(u?.email === email);
        return requestCode(db, email, b.purpose, owner, b.th);
      }
      if (a === "verify") {
        check(u && u.email === email);
        if (!(await useCode(db, email, a, owner, b.otp)))
          return { invalid: true };
        u.verified = true;
        await put("user", email, u);
        return {};
      }
      if (["login", "register", "otpLogin", "reset"].includes(a)) {
        check(emailOK(email), "Check email");
        const valid =
          typeof b.password === "string" &&
          b.password.length >= 8 &&
          b.password.length <= 128;
        if (a !== "otpLogin") check(valid, "Enter an 8–128 character password");
        let account = await get("user", email);
        if (a === "login")
          check(
            account && verify(b.password, account.pass),
            "Check email and password",
          );
        else {
          if (live()) check(["SMTP", "Resend"].includes(mailMode()), "Email verification is unavailable. Please contact the store.");
          const need = a !== "register" || mailMode() !== "Off";
          if (need && !(await useCode(db, email, a, owner, b.otp)))
            return { invalid: true };
          if (a === "register") {
            check(
              !account && clean(b.name),
              "Check name or sign in with existing account",
            );
            account = {
              name: clean(b.name),
              email,
              role: "Customer",
              pass: password(b.password),
              verified: need,
            };
          } else {
            check(account);

            if (
              a === "otpLogin" &&
              !account.verified &&
              account.role === "Customer"
            ) {
              account.pass = password(token());
              account.authVersion = token();
            }
            if (a === "reset") {
              account.pass = password(b.password);
              account.authVersion = token();
            }
          }
          if (need) account.verified = true;
          await put("user", email, account);
        }
        check(!account.disabled, "Account disabled");
        if (account.mfa) {
          const secret = await get("mfa", email);
          const step =
            secret && match(secret.key, b.authenticator, secret.last);
          check(step, "Enter a fresh authenticator code");
          await put("mfa", email, { ...secret, last: step });
        }
        const prev = (await get("bag", email)) || { cart: [], wish: [] };
        if (!u) {
          for (const i of bag.cart) {
            const row = prev.cart.find((x) => x.sku === i.sku);
            if (row) row.qty += i.qty;
            else prev.cart.push(i);
          }
          prev.wish = [...new Set([...prev.wish, ...bag.wish])];
          await put("bag", email, prev);
          for (const o of await all("order"))
            if (o.owner === owner) {
              o.owner = email;
              if (o.slip) {
                const mid = o.slip.split("/").pop(),
                  file = await get("media", mid);
                if (file && file.private === owner)
                  await put("media", mid, { ...file, private: email });
              }
              await put("order", o.id, o);
            }
        }
        await del("session", hash(cookie));
        cookie = token();
        await put("session", hash(cookie), {
          owner: email,
          authVersion: account.authVersion,
          email,
          until: now + 2592000000,
        });
        return { role: account.role };
      }
      if (a === "mfaStart" || a === "mfaConfirm") {
        check(
          u && verify(String(b.password || ""), u.pass) && !u.mfa,
          "Check current password",
        );
        if (a === "mfaStart") {
          const key = newKey();
          await put("challenge", hash(cookie), { key, until: now + 600000 });
          return { key };
        }
        const ch = await get("challenge", hash(cookie)),
          step = ch?.until > now && match(ch.key, b.authenticator);
        check(step, "Check your authenticator code");
        await del("challenge", hash(cookie));
        await put("mfa", owner, { key: ch.key, last: step });
        u.mfa = true;
        u.authVersion = token();
        s.authVersion = u.authVersion;
        await put("session", hash(cookie), s);
        await put("user", owner, u);
        return {};
      }
      if (a === "acl" || a === "disable" || a === "revoke") {
        check(u?.role === "Owner");
        if (a === "acl") {
          check(
            Object.hasOwn(defaults, b.role) &&
              Array.isArray(b.rights) &&
              b.rights.length &&
              b.rights.every((x) => resources.includes(x)),
          );
          await put("config", "roles", { ...roles, [b.role]: b.rights });
        } else {
          const x = await get("user", email);
          check(x && x.role !== "Owner");
          if (a === "disable") x.disabled = !x.disabled;
          x.authVersion = token();
          await put("user", email, x);
        }
        await put("audit", token(), {
          date: now,
          staff: owner,
          action: a,
          id: email || b.role,
        });
        return {};
      }
      if (a === "logout") {
        await del("session", hash(cookie));
        cookie = "";
        return {};
      }
      if (a === "address") {
        check(u);
        const list = u.addresses || [],
          rest = list.filter((x) => x.id !== b.id);
        if (!b.remove) {
          const entry = { id: b.id || token() };
          for (const k of ["name", "phone", "address", "province", "zip"]) {
            entry[k] = clean(b[k]);
            check(entry[k], "Complete address required");
          }
          check(
            /^[0-9]{5}$/.test(entry.zip) && rest.length < 20,
            "Check postcode or address limit",
          );
          rest.unshift(entry);
        }
        u.addresses = rest;
        await put("user", owner, u);
        return {};
      }
      if (a === "testEmail") {
        check(can("Settings"));
        await send({
          to: u.email,
          subject: "Hnnan Loom email check",
          text: "The store mail connection is active.",
        });
        return {};
      }
      if (a === "profile") {
        check(u);
        u.name = clean(b.name);
        u.address = clean(b.address);
        u.province = clean(b.province);
        u.phone = clean(b.phone);
        u.zip = clean(b.zip);
        if (b.newPass) {
          check(
            b.newPass.length >= 8 && verify(b.current, u.pass),
            "Check password",
          );
          u.pass = password(b.newPass);
          u.authVersion = token();
          s.authVersion = u.authVersion;
          await put("session", hash(cookie), s);
        }
        await put("user", owner, u);
        return {};
      }
      if (a === "giftIssue") {
        check(
          can("Gift cards") &&
            positive(b.amount) &&
            b.amount > 0 &&
            /^\d{4}-\d{2}-\d{2}$/.test(b.expires),
        );
        const code = token().slice(0, 20).toUpperCase(),
          id = hash(code);
        await put("gift", id, {
          id,
          suffix: code.slice(-4),
          expires: b.expires,
          balance: b.amount,
          issuedBy: owner,
          ledger: [{ date: now, amount: b.amount }],
        });
        await put("audit", token(), { date: now, staff: owner, action: a, id });
        return { code };
      }
      if (a === "consent") {
        check(["yes", "no"].includes(b.choice));
        await put("consent", token(), {
          subject: hash(owner),
          choice: b.choice,
          at: now,
          version: 1,
        });
        return {};
      }
      if (a === "state") {
        const staff = b.admin && (admin || editor),
          orders = (await all("order"))
            .filter((o) => (b.admin && can("Orders")) || o.owner === owner)
            .reverse();
        const library =
          staff && can("Media")
            ? (await all("media"))
                .filter((m) => !m.private)
                .map(({ data, ...m }) => ({
                  ...m,
                  url: "/api/media/" + m.id,
                  bytes: m.bytes || Math.floor(data.length * 0.75),
                }))
            : [];
        return {
          library,
          cfg,
          ...rank(await all("order")),
          sample: (await get("meta", "origin"))?.sample === true,
          gifts: staff && can("Gift cards") ? await all("gift") : [],
          rights,
          roles: can("Staff") ? roles : undefined,
          products:
            staff && can("Products")
              ? sourceProducts
              : products.filter(
                  (p) =>
                    staff || p.active || bag.cart.some((i) => i.id === p.id),
                ),
          pages: (await all("page")).filter(
            (x) =>
              (can("Pages") && staff) ||
              (!x.draft && (!x.publishAt || Date.parse(x.publishAt) <= now)),
          ),
          revisions: staff && can("Pages") ? await all("revision") : [],
          reviews: (await all("review")).filter(
            (r) => (staff && can("Reviews")) || r.approved,
          ),
          ...bag,
          orders,
          user: u ? safe(u) : null,
          stripe: enabled(),
          live: live(),
          promptpay: env.PROMPTPAY === "true",
          mailMode: mailMode(),
          ...(staff
            ? {
                media: library.map((m) => m.url),
                ...(editor
                  ? {
                      coupons: can("Coupons") ? await all("coupon") : [],
                      customers: can("Customers")
                        ? (await all("user")).map(safe)
                        : [],
                      messages: can("Inbox") ? await all("message") : [],
                      moves: can("Inventory") ? await all("movement") : [],
                      mails: can("Outbox") ? await all("mail") : [],
                      logs: can("Activity") ? await all("audit") : [],
                    }
                  : {}),
              }
            : {}),
        };
      }
      if (a === "saveLater") {
        check(bag.cart.some((i) => i.sku === b.sku && i.id === b.id));
        bag.cart = bag.cart.filter((i) => i.sku !== b.sku);
        bag.wish = [...new Set([...bag.wish, b.id])];
        await put("bag", owner, bag);
        return {};
      }
      if (a === "cart" || a === "wish") {
        const p = products.find((p) => p.id === b.id);
        if (a === "wish") {
          check(p);
          bag.wish = bag.wish.includes(p.id)
            ? bag.wish.filter((x) => x !== p.id)
            : [...bag.wish, p.id];
        } else {
          const v = p?.variants.find((v) => v.sku === b.sku),
            qty = b.qty;
          check(
            v && positive(qty) && (!qty || (p.active && qty <= v.stock)),
            "Stock limit reached",
          );
          bag.cart = bag.cart.filter((i) => i.sku !== v.sku);
          if (qty) bag.cart.push({ id: p.id, sku: v.sku, qty });
        }
        await put("bag", owner, bag);
        return {};
      }
      if (["quote", "checkout"].includes(a)) {
        const code = clean(b.code).toUpperCase(),
          c = code && (await get("coupon", code));
        check(!code || c, "Invalid coupon");
        const q = quote(products, bag.cart, cfg, c, clean(b.province), {
          method: b.method,
        });
        if (c && (c.firstOrder || c.customer || c.perCustomer)) {
          check(
            u && u.verified,
            "Sign in with a verified account for this offer",
          );
          const previous = (await all("order")).filter(
            (o) =>
              o.owner === owner &&
              !["Rejected", "Cancelled", "Returned"].includes(o.stage),
          );
          check(
            (!c.firstOrder || !previous.length) &&
              (!c.customer || c.customer.toLowerCase() === owner) &&
              (!c.perCustomer ||
                previous.filter((o) => o.coupon === c.id).length <
                  c.perCustomer),
            "Offer not eligible",
          );
        }
        if (b.gift) {
          const key = hash(clean(b.gift).toUpperCase()),
            card = await get("gift", key);
          check(
            card &&
              card.balance > 0 &&
              card.expires >=
                new Date(now + 25200000).toISOString().slice(0, 10),
            "Invalid or expired gift card",
          );
          q.credit = Math.min(q.total, card.balance);
          q.total -= q.credit;
          if (a === "checkout") q.giftKey = key;
        }
        if (a === "quote") return q;
        check(
          emailOK(email) &&
            clean(b.name) &&
            clean(b.address) &&
            clean(b.province) &&
            /^\d{5}$/.test(b.zip) &&
            /^\+?[\d -]{9,16}$/.test(b.phone) &&
            b.terms &&
            q.total === b.total,
          "Confirm address, terms and price",
        );
        const method = q.total === 0 && q.credit ? "Gift" : b.method;
        check(
          (method === "Gift" && q.credit && q.total === 0) ||
            (method === "Demo" && !live()) ||
            (method === "COD" && cfg.cod) ||
            (method === "Bank" && cfg.bank) ||
            (method === "Stripe" && enabled()),
        );
        if (live()) {
          const policy = await get("page", "terms");
          check(
            policy &&
              !policy.draft &&
              policy.body &&
              policy.bodyTh &&
              env.MERCHANT_APPROVED === "true",
            "The store is not accepting payments yet.",
          );
        }
        const id = "HL-" + now + "-" + token().slice(0, 4);
        const o = {
          ...q,
          id,
          owner,
          email,
          date: now,
          name: clean(b.name),
          address: clean(b.address),
          province: clean(b.province),
          zip: b.zip,
          phone: b.phone,
          billing: clean(b.billing),
          note: clean(b.note),
          method,
          stage: "Pending",
          holdUntil: now + 86400000,
          locale: b.locale === "th" ? "th" : "en",
          termsAt: now,
          live: live(),
          payment:
            method === "Gift"
              ? "Redeemed"
              : method === "Demo"
                ? "Simulated"
                : "Unpaid",
          history: [],
        };
        await stock(db, o, -1);
        if (method === "Stripe") {
          const session = await stripe().checkout.sessions.create(
            {
              mode: "payment",
              payment_method_types:
                env.PROMPTPAY === "true" ? ["card", "promptpay"] : ["card"],
              client_reference_id: id,
              metadata: { order: id },
              customer_email: email,
              success_url: env.APP_URL + "/order/" + id,
              cancel_url: env.APP_URL + "/order/" + id,
              line_items: [
                {
                  quantity: 1,
                  price_data: {
                    currency: "thb",
                    unit_amount: q.total * 100,
                    product_data: { name: cfg.brand + " " + id },
                  },
                },
              ],
            },
            { idempotencyKey: id },
          );
          o.session = session.id;
          o.url = session.url;
        }
        await saveOrder(db, o);
        bag.cart = [];
        await put("bag", owner, bag);
        return { id, url: o.url, notifyId: id + "-1" };
      }
      if (a === "upload") {
        check(can("Media") || b.order);
        if (b.order) check((await get("order", b.order))?.owner === owner);
        const id = token(),
          data = await sharp(Buffer.from(b.data.split(",")[1], "base64"), {
            limitInputPixels: 26000000,
          })
            .rotate()
            .resize({ width: 1600, withoutEnlargement: true })
            .webp()
            .toBuffer();
        const meta = await sharp(data).metadata();
        await put("media", id, {
          width: meta.width,
          height: meta.height,
          bytes: data.length,
          id,
          private: b.order ? owner : null,
          data: data.toString("base64"),
        });
        if (b.order) {
          const o = await get("order", b.order);
          check(o.method === "Bank" && o.stage === "Pending");
          o.slip = "/api/media/" + id;
          await put("order", o.id, o);
        }
        return { url: "/api/media/" + id };
      }
      if (a === "review") {
        const o = await get("order", b.order);
        check(
          u &&
            o?.owner === owner &&
            o.stage === "Delivered" &&
            o.items.some((i) => i.id === b.id) &&
            [1, 2, 3, 4, 5].includes(+b.rating) &&
            clean(b.text),
        );
        const id = o.id + b.id;
        let image = "";
        if (b.image) {
          const bytes = await sharp(
            Buffer.from(String(b.image).split(",")[1], "base64"),
            { limitInputPixels: 16000000 },
          )
            .rotate()
            .resize({ width: 900, withoutEnlargement: true })
            .webp()
            .toBuffer();
          const mid = token();
          await put("media", mid, {
            id: mid,
            private: "moderation",
            data: bytes.toString("base64"),
          });
          image = "/api/media/" + mid;
        }
        await put("review", id, {
          id,
          image,
          product: b.id,
          name: u.name,
          rating: +b.rating,
          text: clean(b.text),
          approved: false,
        });
        return {};
      }
      if (a === "contact") {
        check(emailOK(email));
        await put("message", token(), {
          date: now,
          email,
          text: clean(b.text),
          type: clean(b.type),
        });
        return {};
      }
      if (a === "order") {
        const o = await get("order", b.id),
          next = b.next;
        check(o && (admin || o.owner === owner), "Access denied");
        if (next === "Return requested") {
          check(
            o.stage === "Delivered" &&
              clean(b.reason) &&
              (!cfg.returnDays ||
                now - o.history.at(-1).date <= cfg.returnDays * 86400000),
            "Return window closed or reason missing",
          );
          o.reason = clean(b.reason);
          o.stage = next;
        } else if (next === "Rejected") {
          check(
            admin && o.stage === "Pending" && clean(b.reason),
            "Enter a rejection reason",
          );
          if (o.method === "Stripe" && o.payment === "Unpaid") {
            const current = await stripe().checkout.sessions.retrieve(
              o.session,
            );
            if (current.status === "open")
              await stripe().checkout.sessions.expire(o.session);
            else
              check(
                current.status === "expired",
                "Wait for payment reconciliation before rejecting",
              );
          }
          o.stage = next;
          o.reason = clean(b.reason);
          await stock(db, o, 1);
        } else if (next === "Cancelled") {
          check(
            ["Pending", "Confirmed", "Processing"].includes(o.stage) &&
              !(
                o.method === "Stripe" &&
                o.stage === "Pending" &&
                o.payment !== "Paid"
              ),
          );
          o.stage = next;
          await stock(db, o, 1);
        } else {
          check(admin);
          if (next === "Refund") {
            check(can("Refund"));

            check(
              ["Cancelled", "Returned", "Rejected"].includes(o.stage) &&
                [
                  "Paid",
                  "Simulated",
                  "Partially refunded",
                  "Refund failed",
                  "Refund canceled",
                ].includes(o.payment),
            );
            const remaining = o.total - (o.refunded || 0),
              amount = b.amount ?? remaining;
            check(
              positive(amount) && amount > 0 && amount <= remaining,
              "Refund exceeds remaining amount",
            );
            o.refundRequest = amount;
            let success = true;
            if (o.intent) {
              check(Boolean(o.live) === live(), "Check original environment");
              const r = await stripe().refunds.create(
                { payment_intent: o.intent, amount: amount * 100 },
                {
                  idempotencyKey:
                    "refund-" +
                    o.id +
                    "-" +
                    (o.refunded || 0) +
                    "-" +
                    o.history.length,
                },
              );
              o.refundId = r.id;
              success = r.status === "succeeded";
              if (!success) o.payment = "Refund " + r.status;
              else o.processedRefunds = [...(o.processedRefunds || []), r.id];
            }
            if (success) {
              o.refunded = (o.refunded || 0) + amount;
              o.payment =
                o.refunded < o.total
                  ? "Partially refunded"
                  : o.intent
                    ? "Refunded"
                    : o.method === "Demo"
                      ? "Demo refunded"
                      : "Refund recorded";
            }
            o.refunds = [
              ...(o.refunds || []),
              {
                amount,
                date: now,
                status: o.payment,
                staff: owner,
                reference: o.refundId || null,
              },
            ];
          } else {
            check(
              stages.indexOf(next) === stages.indexOf(o.stage) + 1 &&
                next !== "Cancelled" &&
                stages.includes(next) &&
                !(
                  o.stage === "Pending" &&
                  o.method === "Stripe" &&
                  o.payment !== "Paid"
                ) &&
                !(o.stage === "Pending" && o.method === "Bank" && !o.slip),
              "Payment or transfer slip required",
            );
            if (next === "Shipped") {
              check(clean(b.tracking), "Tracking number needed");
              o.tracking = clean(b.tracking);
            }
            if (next === "Returned") await stock(db, o, 1);
            if (
              (next === "Confirmed" && o.method === "Bank") ||
              (next === "Delivered" && o.method === "COD")
            )
              o.payment = "Paid";
            o.stage = next;
          }
        }
        if (admin)
          await put("audit", token(), {
            date: now,
            staff: owner,
            action: next,
            id: o.id,
          });
        await saveOrder(db, o);
        return { notifyId: o.id + "-" + o.history.length };
      }
      check(editor, "Access denied");
      const required = {
        import: "Products",
        product: "Products",
        page: "Pages",
        moderate: "Reviews",
        coupon: "Coupons",
        role: "Staff",
        config: "Settings",
        mail: "Outbox",
        restorePage: "Pages",
        mediaDelete: "Media",
        mediaAlt: "Media",
        translate: "Translations",
      };
      check(can(required[a]), "Permission denied");
      const d = b.value,
        id = d?.id;
      await put("audit", token(), {
        date: now,
        staff: owner,
        action: a,
        id: id || b.id,
      });
      if (a === "translate") {
        check(
          d &&
            Object.entries(d).every(
              ([k, v]) =>
                Object.hasOwn(labels, k) &&
                typeof v === "string" &&
                v.length <= 180,
            ),
        );
        await put("config", "store", { ...cfg, dictionary: d });
      } else if (a === "mediaDelete" || a === "mediaAlt") {
        const m = await get("media", b.id);
        check(m && !m.private);
        if (a === "mediaDelete") {
          for (const kind of [
            "product",
            "config",
            "revision",
            "order",
            "page",
            "review",
          ])
            check(
              !JSON.stringify(await all(kind)).includes("/api/media/" + m.id),
              "Image is in use",
            );
          await del("media", m.id);
        } else
          await put("media", m.id, {
            ...m,
            alt: clean(b.alt),
            altThai: clean(b.altThai),
          });
      } else if (a === "import") {
        check(
          Array.isArray(b.rows) && b.rows.length > 0 && b.rows.length <= 200,
        );
        const skus = new Set(
          products.flatMap((p) => p.variants.map((v) => v.sku)),
        );
        for (const [idx, r] of b.rows.entries()) {
          check(
            /^[a-z0-9_-]{1,60}$/i.test(r.id) &&
              clean(r.name) &&
              clean(r.thai) &&
              ["Sarees", "Bags"].includes(r.kind) &&
              clean(r.type) &&
              positive(+r.price) &&
              +r.price > 0 &&
              positive(+r.stock) &&
              clean(r.sku) &&
              !skus.has(r.sku) &&
              !(await get("product", r.id)) &&
              /^(https:\/\/|\/api\/media\/)/.test(r.image),
            "Invalid or duplicate row " + (idx + 2),
          );
          skus.add(r.sku);
          await put("product", r.id, {
            id: r.id,
            name: clean(r.name),
            thai: clean(r.thai),
            kind: r.kind,
            type: clean(r.type),
            price: +r.price,
            was: 0,
            active: false,
            featured: false,
            images: [r.image],
            variants: [
              {
                sku: r.sku,
                label: "Standard",
                th: "มาตรฐาน",
                stock: +r.stock,
                extra: 0,
              },
            ],
            version: 1,
          });
        }
      } else if (a === "product") {
        check(
          /^[A-Za-z0-9_-]{1,60}$/.test(id) &&
            clean(d.name) &&
            d.thai &&
            positive(d.price) &&
            d.price &&
            positive(d.was) &&
            (!d.weight || positive(d.weight)) &&
            (!d.taxOverride ||
              (positive(d.taxPercent) && d.taxPercent <= 100)) &&
            (!d.publishAt || Number.isFinite(Date.parse(d.publishAt))) &&
            d.images?.length &&
            d.variants?.length,
        );
        const old = await get("product", id);
        check(
          !old || b.version === (old.version || 0),
          "Reload before editing",
        );
        for (const v of d.variants)
          check(
            v.sku &&
              positive(v.stock) &&
              positive(v.extra) &&
              !products.some(
                (p) => p.id !== id && p.variants.some((w) => w.sku === v.sku),
              ),
            "Check SKU and stock",
          );
        check(
          new Set(d.variants.map((v) => v.sku)).size === d.variants.length &&
            (!old ||
              old.variants.every((v) =>
                d.variants.some((w) => w.sku === v.sku),
              )),
          "Keep existing SKUs",
        );
        for (const v of d.variants) {
          const prior = old?.variants.find((i) => i.sku === v.sku)?.stock || 0;
          if (v.stock !== prior)
            await put("movement", token(), {
              date: now,
              id,
              sku: v.sku,
              change: v.stock - prior,
              remaining: v.stock,
              staff: owner,
              reason: clean(d.adjustmentReason) || "Catalogue update",
            });
        }
        d.version = (old?.version || 0) + 1;
        await put(a, id, d);
      } else if (a === "restorePage") {
        const version = await get("revision", b.id);
        check(version);
        const old = await get("page", version.page.id);
        if (old) {
          const rid = token();
          await put("revision", rid, { id: rid, date: now, page: old });
        }
        await put("page", version.page.id, version.page);
      } else if (a === "page") {
        const old = await get("page", id);
        if (old) {
          const rid = token();
          await put("revision", rid, { id: rid, date: now, page: old });
        }
        check(
          !d.publishAt || Number.isFinite(Date.parse(d.publishAt)),
          "Enter a valid publication date",
        );
        check(/^[a-z0-9-]+$/.test(id) && d.title && d.thai);
        await put(a, id, d);
      } else if (a === "moderate") {
        const r = await get("review", b.id);
        if (b.reply !== undefined) r.reply = clean(b.reply);
        else r.approved = !r.approved;
        if (r.image) {
          const mid = r.image.split("/").pop(),
            m = await get("media", mid);
          m.private = r.approved ? null : "moderation";
          await put("media", mid, m);
        }
        await put("review", r.id, r);
      } else {
        if (a === "config") {
          check(
            d.brand &&
              d.slides &&
              d.sections &&
              Object.values(d.blocks || {}).every(
                (x) =>
                  /^[a-z0-9_/-]+$/i.test(x.destination) && positive(x.limit),
              ),
            "Check brand, slides and campaign links",
          );
          check(
            positive(d.free) &&
              positive(d.shipping) &&
              positive(d.tax) &&
              d.tax <= 100 &&
              (!d.storeMenu ||
                d.storeMenu
                  .split("\n")
                  .every((line) =>
                    /^[a-z0-9_/-]+[|][^|]+[|][^|]+$/i.test(line),
                  )) &&
              JSON.parse(d.zones) &&
              (!d.trackingBase || d.trackingBase.startsWith("https://")) &&
              (!d.analyticsId || /^G-[0-9A-Z]+$/.test(d.analyticsId)) &&
              [d.codMax, d.codFee, d.returnDays].every(positive) &&
              [d.line, d.instagram, d.whatsapp, d.facebook, d.mapUrl].every(
                (x) => !x || /^https:\/\//.test(x),
              ),
          );
          await put("config", "store", {
            ...d,
            dictionary: cfg.dictionary || {},
          });
        } else if (a === "coupon") {
          check(
            /^[A-Z0-9_-]+$/.test(id) &&
              [d.percent, d.min, d.limit, d.fixed].every(positive) &&
              d.percent <= 100 &&
              [d.perCustomer, d.maxDiscount, d.buyQty, d.getQty].every(
                (x) => x == null || positive(x),
              ),
          );
          d.used = (await get("coupon", id))?.used || 0;
          await put(a, id, d);
        } else if (a === "role") {
          check(
            u.role === "Owner" &&
              ["Manager", "Operations", "Editor", "Customer"].includes(b.role),
          );
          const x = await get("user", email);
          check(x && x.role !== "Owner");
          check(!live() || b.role === "Customer" || x.verified, "Verify this email before granting staff access");
          x.authVersion = token();
          x.role = b.role;
          await put("user", email, x);
        } else if (a === "mail") {
          return { resend: b.id };
        } else check(false);
      }
      return {};
    });
    if (result.invalid)
      return json(
        { error: "Incorrect or expired OTP. Five attempts per code." },
        { status: 400 },
      );
    if (result.expired) {
      const response = json(
        { error: "Session expired. Refresh and sign in again." },
        { status: 401 },
      );
      response.cookies.delete("loom");
      return response;
    }
    if (result.resend)
      check(
        await deliver(result.resend, true),
        "Check email provider or pending job",
      );
    await deliver(result.notifyId);
    const res = json(result);
    res.cookies.set("loom", cookie, {
      httpOnly: true,
      secure: env.APP_URL?.startsWith("https"),
      sameSite: "lax",
      path: "/",
      maxAge: 2592000,
    });
    return res;
  } catch (e) {
    if (e.cause !== "public") console.error(e.name, e.code);
    return json(
      {
        error:
          e.cause === "public"
            ? e.message
            : "Request failed. Check configuration and input.",
      },
      { status: 400 },
    );
  }
}
