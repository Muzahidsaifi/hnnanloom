import { transaction, token } from "./db.mjs";
import { send, mailMode } from "./mail.mjs";
import { stock, saveOrder } from "./commerce.mjs";
export async function dispatch(id, manual = false) {
  if (
    !id ||
    (!manual && process.env.ORDER_EMAILS !== "true") ||
    !["SMTP", "Resend"].includes(mailMode())
  )
    return false;
  const lease = token();
  const mail = await transaction(async ({ get, put }) => {
    const m = await get("mail", id);
    if (
      !m ||
      m.leaseUntil > Date.now() ||
      (!manual && (m.status === "Sent" || m.retry > Date.now() || m.tries >= 6))
    )
      return;
    Object.assign(m, {
      lease,
      leaseUntil: Date.now() + 120000,
      status: "Sending",
      tries: (m.tries || 0) + 1,
    });
    await put("mail", id, m);
    return m;
  });
  if (!mail) return false;
  try {
    await send(mail);
    mail.status = "Sent";
    mail.sent = Date.now();
  } catch {
    mail.status = "Failed";
    mail.retry = Date.now() + Math.min(3600, 60 * 2 ** mail.tries) * 1000;
  }
  await transaction(async ({ get, put }) => {
    if ((await get("mail", id))?.lease === lease)
      await put("mail", id, { ...mail, leaseUntil: 0 });
  });
  return mail.status === "Sent";
}
export async function jobs() {
  const now = Date.now();
  const ids = await transaction(async (db) => {
    for (const kind of ["session", "otp", "challenge"]) {
      for (const row of await db.query(
        "SELECT id,body FROM loom WHERE kind=$1",
        kind,
      )) {
        const v = JSON.parse(row.body);
        if ((v.until || v.sent + 300000) < now) await db.del(kind, row.id);
      }
    }
    for (const o of await db.all("order")) {
      if (
        o.stage === "Pending" &&
        o.method === "Bank" &&
        !o.slip &&
        o.holdUntil < now
      ) {
        o.stage = "Cancelled";
        o.reason = "Transfer hold expired";
        await stock(db, o, 1);
        await saveOrder(db, o);
      }
    }
    return (await db.all("mail"))
      .filter(
        (m) =>
          m.status !== "Sent" &&
          !(m.leaseUntil > now) &&
          !(m.retry > now) &&
          !(m.tries >= 6),
      )
      .slice(0, 30)
      .map((m) => m.id);
  });
  let sent = 0;
  for (const id of ids) if (await dispatch(id)) sent++;
  return { sent, examined: ids.length };
}
