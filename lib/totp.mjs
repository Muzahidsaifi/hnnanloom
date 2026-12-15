import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newKey() {
  const bytes = randomBytes(20);
  const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  return bits
    .match(/.{5}/g)
    .map((x) => alphabet[parseInt(x, 2)])
    .join("");
}
export function totp(secret, step) {
  const bytes = Buffer.from(
    [...secret]
      .map((x) => alphabet.indexOf(x).toString(2).padStart(5, "0"))
      .join("")
      .match(/.{8}/g)
      .map((x) => parseInt(x, 2)),
  );
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", bytes).update(buf).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}
export function match(secret, code, last = 0) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  const now = Math.floor(Date.now() / 30000);
  return [now, now - 1, now + 1].find(
    (i) =>
      i > last &&
      timingSafeEqual(Buffer.from(totp(secret, i)), Buffer.from(code)),
  );
}
