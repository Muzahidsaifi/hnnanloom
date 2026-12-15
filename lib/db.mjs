import { migrate, project } from "./schema.mjs";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import {
  randomBytes,
  createHash,
  argon2Sync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { products, settings, pages } from "./seed.mjs";
export const token = () => randomBytes(24).toString("hex");
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export function password(s, salt = randomBytes(16).toString("hex")) {
  return (
    salt +
    ":" +
    argon2Sync("argon2id", {
      message: s,
      nonce: salt,
      parallelism: 1,
      tagLength: 32,
      memory: 32768,
      passes: 3,
    }).toString("hex")
  );
}
export function verify(s, p) {
  return timingSafeEqual(
    Buffer.from(p),
    Buffer.from(password(s, p.split(":")[0])),
  );
}
const create =
  "CREATE TABLE IF NOT EXISTS loom (kind TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(kind,id))";
function connect() {
  if (process.env.DATABASE_URL)
    return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  mkdirSync("data", { recursive: true });
  const db = new DatabaseSync(process.env.STORE_DB || "data/loom.sqlite");
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=8000; PRAGMA journal_mode=WAL;",
  );
  return db;
}
const g = globalThis;
export async function transaction(work) {
  const last = g.loomQueue || Promise.resolve();
  let done;
  g.loomQueue = new Promise((resolve) => (done = resolve));
  await last;
  let client;
  try {
    const db = (g.loomDB ??= connect()),
      remote = !!process.env.DATABASE_URL;
    client = remote ? await db.connect() : db;
    const query = async (sql, ...args) =>
      remote
        ? (await client.query(sql, args)).rows
        : client.prepare(sql.replace(/\$\d/g, "?")).all(...args);
    await query(remote ? "BEGIN" : "BEGIN IMMEDIATE");
    if (remote) await query("SELECT pg_advisory_xact_lock(832741)");
    await query(create);
    const get = async (k, id) =>
      JSON.parse(
        (await query("SELECT body FROM loom WHERE kind=$1 AND id=$2", k, id))[0]
          ?.body || "null",
      );
    const all = async (k) =>
      (await query("SELECT body FROM loom WHERE kind=$1 ORDER BY id", k)).map(
        (r) => JSON.parse(r.body),
      );
    if (!(await get("schema", "relational-v1"))) {
      await migrate(query, all);
      await query("INSERT INTO loom VALUES('schema','relational-v1','true')");
    }
    const put = async (k, id, obj) => {
      await project(query, k, obj);
      return query(
        "INSERT INTO loom VALUES($1,$2,$3) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body",
        k,
        id,
        JSON.stringify(obj),
      );
    };
    const del = (k, id) =>
      query("DELETE FROM loom WHERE kind=$1 AND id=$2", k, id);
    if (!(await get("config", "store"))) {
      const sample =
        process.env.SAMPLE_DATA === "true" &&
        process.env.PAYMENT_MODE !== "live";
      await put(
        "config",
        "store",
        sample
          ? settings
          : {
              ...settings,
              notice: "Hnnan Loom • Thailand",
              noticeTh: "Hnnan Loom • ประเทศไทย",
              slides: "/hero.webp",
              sections: "Hero,New,Sarees,Bags,Newsletter",
              cod: false,
              shipping: 0,
              free: 0,
            },
      );
      await put("meta", "origin", { sample });
      if (sample) {
        for (const p of products) await put("product", p.id, p);
        for (const p of pages) await put("page", p.id, p);
        await put("coupon", "LOOM10", {
          id: "LOOM10",
          percent: 10,
          fixed: 0,
          min: 500,
          limit: 100,
          used: 0,
          expires: "2030-12-31",
        });
      }
    }
    if (
      process.env.PAYMENT_MODE === "live" &&
      (await get("meta", "origin"))?.sample !== false
    )
      throw Error("Live mode requires an isolated, unseeded store");
    const result = await work({ get, put, all, del, query });
    await query("COMMIT");
    return result;
  } catch (e) {
    if (client) {
      if (client.release) await client.query("ROLLBACK");
      else client.exec("ROLLBACK");
    }
    throw e;
  } finally {
    client?.release?.();
    done();
  }
}
