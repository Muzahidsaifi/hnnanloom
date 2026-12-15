import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import fs from "node:fs";
if (!process.env.CHROME || !fs.existsSync(process.env.CHROME))
  throw Error("Set CHROME to the browser executable");
if (
  fs.readdirSync(".").some((x) => x.startsWith(".env") && x !== ".env.example")
)
  throw Error("Use a separate clean test directory without .env files");
for (const suite of [
  "qa/operations.mjs",
  "qa/checkout.mjs",
  "scripts/browser.mjs",
]) {
  const db = "data/qa-" + randomUUID() + ".sqlite";
  const env = {
    ...process.env,
    APP_URL: "http://127.0.0.1:3456",
    DATABASE_URL: "",
    STORE_DB: db,
    ADMIN_EMAIL: "owner@example.test",
    ADMIN_PASSWORD: randomUUID(),
    SAMPLE_DATA: String(suite !== "qa/operations.mjs"),
    SMTP_URL: "smtp://127.0.0.1:2526",
    MAIL_FROM: "test@example.com",
    RESEND_API_KEY: "",
    ORDER_EMAILS: "false",
    PAYMENT_MODE: "test",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    OTP_PREVIEW: "false",
  };
  const run = (file) => {
    if (
      spawnSync(process.execPath, [file], { env, stdio: "inherit" }).status !==
      0
    )
      throw Error(file + " failed");
  };
  run("scripts/admin.mjs");
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3456",
    ],
    { env, stdio: "inherit" },
  );
  try {
    await wait(1900);
    if (server.exitCode !== null) throw Error("Check port 3456");
    run(suite);
  } finally {
    if (server.exitCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
    for (const suffix of ["", "-shm", "-wal"])
      fs.rmSync(db + suffix, { force: true });
  }
}
