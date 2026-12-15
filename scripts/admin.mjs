import { transaction, password, token } from "../lib/db.mjs";
import { createInterface } from "node:readline/promises";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = (process.env.ADMIN_EMAIL || (await rl.question("Admin email: ")))
  .trim()
  .toLowerCase();
if (!/^\S+@\S+\.\S+$/.test(email)) throw Error("Invalid email");
const pass = process.env.ADMIN_PASSWORD || token().slice(0, 20);
if (pass.length < 12) throw Error("12+ characters required");
await transaction(async ({ get, put }) => {
  if (await get("user", email))
    throw Error("Account already exists. Choose another email.");
  await put("user", email, {
    email,
    name: "Owner",
    role: "Owner",
    pass: password(pass),
  });
});
console.log(
  "Admin created:",
  email,
  process.env.ADMIN_PASSWORD ? "" : "\nSave this password now: " + pass,
);
process.exit();
