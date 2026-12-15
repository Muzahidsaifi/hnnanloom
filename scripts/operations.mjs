import { transaction, hash } from "../lib/db.mjs";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { mailMode } from "../lib/mail.mjs";
const command = process.argv[2];
await transaction(async ({ get, put, all, query, del }) => {
  if (command === "backup") {
    mkdirSync("backups", { recursive: true });
    const data = JSON.stringify(
      await query(
        "SELECT kind,id,body FROM loom WHERE kind NOT IN ('session','schema','otp','challenge') ORDER BY kind,id",
      ),
    );
    const name = "backups/loom-" + Date.now() + ".json";
    writeFileSync(name, JSON.stringify({ digest: hash(data), data }), {
      mode: 0o600,
      flag: "wx",
    });
    console.log(name, "Sensitive backup. Store encrypted and offsite.");
  }
  if (command === "restore") {
    const { data, digest } = JSON.parse(readFileSync(process.argv[3], "utf8"));
    if (digest !== hash(data)) throw Error("Backup checksum mismatch");
    if (
      (
        await query(
          "SELECT id FROM loom WHERE kind NOT IN ('schema','meta','config') LIMIT 1",
        )
      ).length
    )
      throw Error("Use a new blank database");
    const rows = JSON.parse(data);
    if (!rows.some((r) => r.kind === "config" && r.id === "store"))
      throw Error("Missing configuration");
    for (const row of rows.sort(
      (a, b) => Number(a.kind === "order") - Number(b.kind === "order"),
    ))
      await put(row.kind, row.id, JSON.parse(row.body));
    console.log("Restored", rows.length);
  }
  if (command === "preflight") {
    const env = process.env,
      s = await get("config", "store"),
      items = (await all("product")).filter((p) => p.active),
      users = await all("user");
    const pages = await all("page");
    const checks = {
      "clean database": (await get("meta", "origin"))?.sample === false,
      "HTTPS origin": /^https:\/\/[^/]+$/.test(env.APP_URL || ""),
      "merchant email": !!s.email,
      "SMTP or Resend": ["SMTP", "Resend"].includes(mailMode()),
      "order notifications": env.ORDER_EMAILS === "true",
      "Stripe live configuration":
        env.PAYMENT_MODE === "live" &&
        env.STRIPE_SECRET_KEY?.startsWith("sk_live_") &&
        env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_"),
      "staff second factor": users.some((u) => u.role === "Owner") && users
        .filter((u) => u.role !== "Customer")
        .every((u) => u.mfa),
      owner: users.some((u) => u.role === "Owner"),
      "active stock": items.some((p) => p.variants.some((v) => v.stock > 0)),
      "bilingual product details":
        items.length &&
        items.every((p) => p.description && p.descriptionTh && p.images.length),
      "policy content": [
        "terms",
        "privacy",
        "shipping",
        "returns",
        "cookies",
      ].every((k) =>
        pages.some((p) => p.id === k && !p.draft && p.body && p.bodyTh),
      ),
      "merchant signoff": env.MERCHANT_APPROVED === "true",
    };
    for (const [k, v] of Object.entries(checks))
      console.log(v ? "OK" : "PENDING", k);
    if (!Object.values(checks).every(Boolean)) process.exitCode = 2;
    console.log(
      "Configuration checks only. Run real checkout, mail, refund and carrier acceptance separately.",
    );
  }
  if (command === "migrate") console.log("Database schema initialized.");
});
process.exit(process.exitCode || 0);
