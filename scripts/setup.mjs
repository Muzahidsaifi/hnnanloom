import { createInterface } from "node:readline/promises";
import fs from "node:fs";
import { parseEnv } from "node:util";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const lines = process.stdin.isTTY ? null : rl[Symbol.asyncIterator]();
const ask = async (q) => {
  if (!lines) return (await rl.question(q + " ")).trim();
  const entry = await lines.next();
  if (entry.done) throw Error("Missing setup input");
  return entry.value.trim();
};
const old = fs.existsSync(".env")
  ? parseEnv(fs.readFileSync(".env", "utf8"))
  : {};
const config = {
  APP_URL: "http://127.0.0.1:3000",
  PAYMENT_MODE: "test",
  ...old,
};
console.log(
  "Hnnan Loom | Local setup. Keep .env private. Press Enter to keep a section unchanged.",
);
const secret = async (q) => {
  const write = rl._writeToOutput;
  process.stdout.write(q + " (hidden) ");
  rl._writeToOutput = () => {};
  try {
    return await ask("");
  } finally {
    rl._writeToOutput = write;
    console.log();
  }
};
try {
  const provider = await ask(
    "Email OTP: 1 Gmail App Password, 2 Resend, 3 preview in local CMD, 4 SMTP URL",
  );
  if (["1", "2", "3", "4"].includes(provider)) {
    config.SMTP_URL = "";
    config.RESEND_API_KEY = "";
    config.OTP_PREVIEW = String(provider === "3");
    if (provider !== "3") {
      config.MAIL_FROM = await ask("Sender email approved by your provider:");
      if (provider === "1") {
        const pass = (
          await secret("Google App Password, not your account password")
        ).replace(/\s/g, "");
        if (!pass) throw Error("Missing app password");
        config.SMTP_URL =
          "smtps://" +
          encodeURIComponent(config.MAIL_FROM) +
          ":" +
          encodeURIComponent(pass) +
          "@smtp.gmail.com:465";
      }
      if (provider === "2")
        config.RESEND_API_KEY = await secret("Resend API key");
      if (provider === "4") config.SMTP_URL = await secret("SMTP URL");
    }
    config.ORDER_EMAILS = String(
      provider !== "3" &&
        (await ask(
          "Automatically send order updates to customers? Type YES to enable:",
        )) === "YES",
    );
  }
  if ((await ask("Set Stripe sandbox keys? y/Enter")) === "y") {
    const key = await secret("Stripe sk_test_ key"),
      webhook = await secret("Webhook whsec_ secret");
    if (!key.startsWith("sk_test_") || !webhook.startsWith("whsec_"))
      throw Error("Expected sandbox and signing keys");
    Object.assign(config, {
      STRIPE_SECRET_KEY: key,
      STRIPE_WEBHOOK_SECRET: webhook,
      PAYMENT_MODE: "test",
      PROMPTPAY: String(
        (await ask("PromptPay enabled at Stripe? y/Enter")) === "y",
      ),
    });
  }
  if (Object.values(config).some((v) => /['\r\n]/.test(v)))
    throw Error("Unsupported quote or line break. Edit .env manually.");
  fs.writeFileSync(
    ".env",
    Object.entries(config)
      .map(([k, v]) => k + "='" + v + "'")
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  console.log("Saved .env. Restart npm run dev. Do not share this file.");
} finally {
  rl.close();
}
