import { useState } from "react";
import { money } from "./api";
import { resources } from "../lib/access.mjs";
export function AddressSearch({ t, set }) {
  const [rows, load] = useState([]),
    [query, find] = useState("");
  return (
    <div>
      <input
        placeholder={t(
          "Search Thai locality or postcode",
          "ค้นหาตำบล อำเภอ หรือรหัสไปรษณีย์",
        )}
        value={query}
        onFocus={() => {
          if (!rows.length)
            fetch("/thai-addresses.json")
              .then((r) => r.json())
              .then(load)
              .catch(() => {});
        }}
        onChange={(e) => find(e.target.value)}
      />
      {query.length > 1 &&
        rows
          .filter((row) => row.some((v) => v.includes(query.trim())))
          .slice(0, 8)
          .map(([p, d, s, z], i) => (
            <button
              key={i}
              type="button"
              className="wide"
              onClick={(e) => {
                const form = e.currentTarget.form;
                form.province.value = p;
                form.zip.value = z;
                form.address.value = [form.address.value, s, d]
                  .filter(Boolean)
                  .join(" ");
                set(p);
                find("");
              }}
            >
              {s} • {d} • {p} {z}
            </button>
          ))}
    </div>
  );
}
export function Mfa({ d, act, t }) {
  const [key, show] = useState("");
  if (d.user.mfa)
    return <p>✓ {t("Authenticator enabled", "เปิดการยืนยันสองขั้นตอนแล้ว")}</p>;
  return (
    <details>
      <summary>{t("Set up two-step sign in", "ตั้งค่าการยืนยันสองขั้นตอน")}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act(
            key ? "mfaConfirm" : "mfaStart",
            Object.fromEntries(new FormData(e.target)),
            (r) => show(r.key || ""),
          );
        }}
      >
        <input
          required
          placeholder={t("Current password", "รหัสผ่านปัจจุบัน")}
          type="password"
          name="password"
        />
        {key && (
          <>
            <p>
              {t(
                "Enter this setup key in an authenticator app. Use time-based codes.",
                "ใส่คีย์ในแอปยืนยันตัวตนแบบตามเวลา",
              )}
            </p>
            <code>{key}</code>
            <input
              required
              name="authenticator"
              placeholder="6 digits"
              pattern="[0-9]{6}"
            />
          </>
        )}
        <button className="btn">
          {key ? t("Verify", "ยืนยัน") : t("Generate key", "สร้างคีย์")}
        </button>
      </form>
    </details>
  );
}
export function Staff({ d, act }) {
  return (
    <>
      <div className="panel">
        <h3>Staff permissions</h3>
        <p>
          Changes apply immediately to this role. Orders includes customer
          addresses. Refund requires Orders.
        </p>
        {Object.entries(d.roles).map(([role, rights]) => (
          <details key={role}>
            <summary>
              {role} · {rights.length} permissions
            </summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "acl",
                  { role, rights: new FormData(e.target).getAll("right") },
                  null,
                  "Updated",
                );
              }}
            >
              <div className="fields">
                {resources.map((r) => (
                  <label key={r}>
                    <input
                      type="checkbox"
                      name="right"
                      value={r}
                      defaultChecked={rights.includes(r)}
                    />
                    {r}
                  </label>
                ))}
              </div>
              <button className="btn">Save permissions</button>
            </form>
          </details>
        ))}
      </div>
      {d.customers
        .filter((u) => u.role !== "Owner")
        .map((u) => (
          <div key={u.email} className="row item">
            {u.email} · {u.role} · MFA {u.mfa ? "on" : "off"}
            <button
              onClick={() => act("revoke", { email: u.email }, null, "Revoked")}
            >
              Revoke sessions
            </button>
            <button
              onClick={() =>
                confirm("Change access?") && act("disable", { email: u.email })
              }
            >
              {u.disabled ? "Enable" : "Disable"}
            </button>
          </div>
        ))}
    </>
  );
}
export function Gift({ d, act }) {
  const [key, show] = useState("");
  return (
    <div className="panel">
      <h3>Issue a gift card</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (confirm("Issue this store credit?"))
            act(
              "giftIssue",
              {
                amount: +e.target.amount.value,
                expires: e.target.expires.value,
              },
              (r) => show(r.code),
            );
        }}
      >
        <label>
          THB
          <input name="amount" type="number" min="1" required />
        </label>
        <label>
          Expires
          <input name="expires" type="date" required />
        </label>
        <button className="btn">Issue</button>
      </form>
      {key && <h3>Copy once · {key}</h3>}
      {d.gifts.map((g) => (
        <details key={g.id}>
          <summary>
            •••• {g.suffix} · {money(g.balance)} · {g.expires}
          </summary>
          {g.ledger.map((r, i) => (
            <p key={i}>
              {new Date(r.date).toLocaleString()}　{r.order || "Issue"}　
              {money(r.amount)}
            </p>
          ))}
        </details>
      ))}
    </div>
  );
}
function csv(name, rows) {
  const body = rows
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x ?? "")
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + body], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const day = (ms) => new Date(ms + 25200000).toISOString().slice(0, 10);
function period(ms, unit) {
  if (unit === "Month") return day(ms).slice(0, 7);
  if (unit === "Week")
    return day(ms - ((new Date(ms + 25200000).getUTCDay() + 6) % 7) * 86400000);
  return day(ms);
}
export function Reports({ d }) {
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [unit, set] = useState("Day"),
    [metric, pick] = useState("Net");
  const rows = d.orders.filter(
    (o) =>
      (!from || day(o.date) >= from) &&
      (!to || day(o.date) <= to) &&
      !!o.live === d.live,
  );
  const series = {},
    products = {},
    regions = {};
  for (const o of rows) {
    const k = period(o.date, unit),
      r = (series[k] ??= {
        Orders: 0,
        Gross: 0,
        Net: 0,
        Refunds: 0,
        Customers: new Set(),
      });
    r.Orders++;
    r.Customers.add(o.email);
    if (
      o.method === "Demo" ||
      !["Paid", "Partially refunded", "Refunded", "Refund recorded"].includes(
        o.payment,
      )
    )
      continue;
    r.Gross += o.total;
    r.Refunds += o.refunded || 0;
    r.Net += o.total - (o.refunded || 0);
    regions[o.province] =
      (Number(regions[o.province]) || 0) + o.total - (o.refunded || 0);
    for (const i of o.items)
      products[i.name] = (Number(products[i.name]) || 0) + i.qty;
  }
  const values = Object.entries(series)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, r]) => ({ period: k, ...r, Customers: r.Customers.size }));
  const max = Math.max(1, ...values.map((x) => x[metric]));
  const rank = (title, obj) => (
    <div className="panel">
      <h3>{title}</h3>
      {Object.entries(obj)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, v]) => (
          <div key={k} className="row line">
            {k}
            <b>{v}</b>
          </div>
        ))}
    </div>
  );
  return (
    <>
      <div className="fields">
        <label>
          From
          <input type="date" onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" onChange={(e) => end(e.target.value)} />
        </label>
        <select value={unit} onChange={(e) => set(e.target.value)}>
          {["Day", "Week", "Month"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select value={metric} onChange={(e) => pick(e.target.value)}>
          {["Net", "Gross", "Refunds", "Orders", "Customers"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="panel">
        <h3>{metric} · Thailand</h3>
        <p>
          By order date. Monetary figures use settled amounts in THB.
          Simulations excluded from money totals.
        </p>
        {!values.length && "No orders in this period"}
        {values.map((r) => (
          <div className="row line" key={r.period}>
            <time>{r.period}</time>
            <meter
              style={{ width: "50%" }}
              min="0"
              max={max}
              value={r[metric]}
            />
            <b>{r[metric]}</b>
          </div>
        ))}
        {values.length > 0 && d.rights.includes("Export") && (
          <button
            className="outline"
            onClick={() =>
              csv("sales", [
                Object.keys(values[0]),
                ...values.map(Object.values),
              ])
            }
          >
            Export CSV
          </button>
        )}
      </div>
      <div className="fields">
        {rank("Units sold", products)}
        {rank("Net by province", regions)}
      </div>
    </>
  );
}
export function ProductExport({ d }) {
  return (
    d.rights.includes("Export") && (
      <button
        className="outline"
        onClick={() =>
          csv("inventory", [
            ["Product", "Name", "Thai", "SKU", "Stock", "THB"],
            ...d.products.flatMap((p) =>
              p.variants.map((v) => [
                p.id,
                p.name,
                p.thai,
                v.sku,
                v.stock,
                p.price + v.extra,
              ]),
            ),
          ])
        }
      >
        Export inventory
      </button>
    )
  );
}
