import nodemailer from "nodemailer";
import { randomInt } from "node:crypto";
import { token, hash } from "./db.mjs";
import { check } from "./commerce.mjs";

const env = process.env;
export function mailMode() {
  if (env.MAIL_FROM && env.RESEND_API_KEY) return "Resend";
  if (env.MAIL_FROM && env.SMTP_URL) return "SMTP";
  if (
    env.OTP_PREVIEW === "true" &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.APP_URL || "")
  )
    return "Terminal";
  return "Off";
}
export async function send({ to, subject, text }) {
  const message = { from: env.MAIL_FROM, to, subject, text };
  const mode = mailMode();
  if (mode === "Resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(9000),
    });
    check(
      res.ok,
      "Email rejected. Check sender domain and Resend configuration.",
    );
  } else if (mode === "SMTP") {
    const smtp = nodemailer.createTransport(env.SMTP_URL, {
      connectionTimeout: 8000,
      socketTimeout: 10000,
      greetingTimeout: 6000,
    });
    const receipt = await smtp.sendMail(message);
    check(receipt.accepted?.length, "Email rejected");
  } else check(false, "Connect SMTP or Resend in .env");
}
export async function requestCode(db, email, purpose, owner, th) {
  const mode = mailMode();
  check(mode !== "Off", "Email is not connected. Run npm run setup in CMD.");
  check(
    ["register", "otpLogin", "reset", "verify"].includes(purpose) ||
      purpose.startsWith("track:"),
  );
  const now = Date.now(),
    key = hash(email),
    prev = await db.get("otp", key);
  check(
    !prev || now - prev.sent >= 60000,
    "Please wait 60 seconds before resending.",
  );
  const account = await db.get("user", email);
  const code = String(randomInt(100000, 1000000));
  const nonce = token();
  const allowed = purpose.startsWith("track:")
    ? (await db.get("order", purpose.slice(6)))?.email === email
    : purpose === "register"
      ? !account
      : !!account;
  await db.put("otp", key, {
    nonce,
    digest: hash(nonce + code),
    purpose,
    owner,
    sent: now,
    attempts: 0,
    allowed,
  });
  if (allowed) {
    if (mode === "Terminal") console.log("LOCAL OTP PREVIEW ONLY", email, code);
    else
      await send({
        to: email,
        subject: th
          ? "รหัสยืนยัน Hnnan Loom"
          : "Your Hnnan Loom verification code",
        text: th
          ? "รหัสยืนยันของคุณคือ " + code + " ใช้ได้ 5 นาที กรุณาอย่าแชร์รหัสนี้"
          : "Your verification code is " +
            code +
            ". It expires in 5 minutes. Never share this code. If you did not request it, ignore this message.",
      });
  }
  return { delivery: mode };
}
export async function useCode(db, email, purpose, owner, code) {
  const key = hash(email),
    row = await db.get("otp", key);
  if (
    !row ||
    !row.allowed ||
    row.owner !== owner ||
    row.purpose !== purpose ||
    Date.now() - row.sent > 300000 ||
    row.attempts >= 5
  )
    return false;
  if (row.digest !== hash(row.nonce + String(code))) {
    row.attempts++;
    await db.put("otp", key, row);
    return false;
  }
  await db.del("otp", key);
  return true;
}
