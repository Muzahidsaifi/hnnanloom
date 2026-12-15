import { readFileSync } from "node:fs";
import path from "node:path";
const ddl = readFileSync(path.join(process.cwd(), "database/001.sql"), "utf8");
export async function migrate(q, all) {
  for (const stmt of ddl.split(";")) if (stmt.trim()) await q(stmt);
  for (const kind of ["product", "order"])
    for (const obj of await all(kind)) await project(q, kind, obj);
}
export async function project(q, kind, o) {
  if (kind === "product") {
    await q(
      "INSERT INTO hl_products VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET name=excluded.name,kind=excluded.kind,active=excluded.active",
      o.id,
      o.name,
      o.kind,
      Number(o.active),
    );
    for (const v of o.variants)
      await q(
        "INSERT INTO hl_skus VALUES($1,$2,$3,$4) ON CONFLICT(sku) DO UPDATE SET available=excluded.available,price=excluded.price",
        v.sku,
        o.id,
        v.stock,
        o.price + v.extra,
      );
  }
  if (kind === "order") {
    await q(
      "INSERT INTO hl_orders VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO UPDATE SET owner=excluded.owner,stage=excluded.stage,payment=excluded.payment",
      o.id,
      o.owner,
      o.date,
      o.stage,
      o.payment,
      o.total,
      "THB",
      o.session || null,
    );
    for (const i of o.items)
      await q(
        "INSERT INTO hl_lines VALUES($1,$2,$3,$4,$5) ON CONFLICT(order_id,sku) DO NOTHING",
        o.id,
        i.sku,
        i.qty,
        i.price,
        i.name,
      );
  }
}
