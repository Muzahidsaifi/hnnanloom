import { BlockEditor } from "./blocks";
import { Launch } from "./service";
import { labels } from "../lib/labels.mjs";
import { Import, Translations, MediaGrid } from "./management";
import { createContext, useContext } from "react";
const Words = createContext((x) => x);
import { Gift, Staff, Reports, ProductExport } from "./tools";
import { Sections } from "./extras";
import { useState } from "react";
import { money, upload } from "./api";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Settings,
  Users,
  BookOpen,
  Ticket,
  Mail,
  FileText,
  Images,
  History,
  Star,
  Inbox,
  Boxes,
} from "lucide-react";
const menu = {
  Overview: LayoutDashboard,
  Translations: BookOpen,
  Orders: ShoppingBag,
  Products: Package,
  Inventory: Boxes,
  Customers: Users,
  Coupons: Ticket,
  Pages: BookOpen,
  Media: Images,
  Reviews: Star,
  Inbox: Inbox,
  Outbox: Mail,
  Settings,
  Activity: History,
  Reports: LayoutDashboard,
  Staff: Users,
  "Gift cards": Ticket,
};
const fresh = {
  product: {
    id: "HL" + Date.now(),
    name: "",
    video: "",
    thai: "",
    kind: "Sarees",
    type: "Silk",
    price: 1000,
    was: 0,
    images: ["/0.webp"],
    color: "",
    size: "",
    fabric: "",
    description: "",
    descriptionTh: "",
    care: "",
    careTh: "",
    active: true,
    featured: false,
    variants: [],
  },
  coupon: {
    id: "",
    percent: 10,
    min: 0,
    limit: 100,
    fixed: 0,
    expires: "2030-01-01",
  },
  page: {
    id: "",
    title: "",
    thai: "",
    body: "",
    bodyTh: "",
    image: "/0.webp",
    blog: false,
  },
};
function Table({ rows, headers }) {
  const tr = useContext(Words);
  const [n, setPage] = useState(0);
  const current = Math.max(0, Math.min(n, Math.ceil(rows.length / 20) - 1));
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((k) => (
              <th key={k}>{tr(k)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(current * 20, current * 20 + 20).map((r, i) => (
            <tr key={i}>
              {r.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>{tr("No records yet")}</p>}
      {rows.length > 20 && (
        <div className="tools">
          <button disabled={!current} onClick={() => setPage(current - 1)}>
            ←
          </button>
          {current + 1} / {Math.ceil(rows.length / 20)}
          <button
            disabled={(current + 1) * 20 >= rows.length}
            onClick={() => setPage(current + 1)}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}
function Editor({ type, initial, close, act, toast, d, load }) {
  const tr = useContext(Words);
  const extended = {
    product: {
      weight: 0,
      brand: "Hnnan Loom",
      spotlight: false,
      spotX: 50,
      spotY: 50,
      saleFrom: "",
      saleUntil: "",
      taxOverride: false,
      taxPercent: 0,
      adjustmentReason: "",
      publishAt: "",
      tags: "",
      occasion: "",
      seoTitle: "",
      seoDescription: "",
      alt: "",
      altThai: "",
    },
    page: {
      draft: false,
      publishAt: "",
      category: "",
      author: "",
      featured: false,
      seoTitle: "",
      seoDescription: "",
    },
    coupon: {
      starts: "",
      productId: "",
      category: "",
      customer: "",
      firstOrder: false,
      perCustomer: 0,
      maxDiscount: 0,
      freeShipping: false,
      buyQty: 0,
      getQty: 0,
    },
  };
  const [data, set] = useState(() => ({
    ...extended[type],
    ...fresh[type],
    ...initial,
    ...(type === "product" && !initial
      ? { id: "HL" + Date.now(), images: d.sample ? ["/0.webp"] : [] }
      : {}),
    ...(type === "product" ? { adjustmentReason: "" } : {}),
  }));
  const edit = (k, v) => set((x) => ({ ...x, [k]: v }));
  function field(k, v, change, disabled = false) {
    return (
      <label key={k}>
        {{
          was: "Compare price",
          weight: "Shipping weight (g)",
          publishAt: "Publish at • ISO date and timezone",
          mobileSlides: "Mobile image URLs • comma separated",
          storeMenu: "Navigation • path|English|Thai, one per line",
          analyticsId: "Google Analytics ID",
          trackingBase: "Carrier tracking URL prefix",
          orderMail: "Order email • {name} {order} {summary}",
          returnDays: "Return days • 0 unlimited",
          zones: "Province rules • see OPERATIONS.md",
          sections: "Homepage order • comma separated",

          free: "Free shipping threshold",
          slides: "Hero slides • comma separated URLs",
          bank: "Bank instructions",
          extra: "Added price",
          th: "Thai label",
        }[k] || tr(k)}
        {typeof v === "boolean" ? (
          <input
            type="checkbox"
            checked={v}
            onChange={(e) => change(e.target.checked)}
          />
        ) : k === "kind" ? (
          <select value={v} onChange={(e) => change(e.target.value)}>
            <option>Sarees</option>
            <option>Bags</option>
          </select>
        ) : /body|description|sections|hero|slides|zones|storeMenu|orderMail/.test(
            k,
          ) ? (
          <textarea value={v} onChange={(e) => change(e.target.value)} />
        ) : (
          <input
            disabled={disabled}
            value={v}
            type={
              typeof v === "number"
                ? "number"
                : k === "expires"
                  ? "date"
                  : k === "accent"
                    ? "color"
                    : "text"
            }
            onChange={(e) =>
              change(
                typeof v === "number" ? Number(e.target.value) : e.target.value,
              )
            }
          />
        )}
      </label>
    );
  }
  const imageField =
    type === "config" ? "logo" : type === "page" ? "image" : "images";
  function add(url) {
    edit(imageField, imageField === "images" ? [...data.images, url] : url);
  }
  return (
    <div className="panel">
      <h3>
        {initial ? "Edit" : "New"} {type}
      </h3>
      <div className="fields">
        {Object.entries(data)
          .filter(
            ([k]) =>
              ![
                "blocks",
                "dictionary",
                "sections",
                "variants",
                "images",
                "version",
                "used",
              ].includes(k),
          )
          .map(([k, v]) =>
            field(k, v, (x) => edit(k, x), !!initial && k === "id"),
          )}
      </div>
      {type === "config" && <BlockEditor {...{ data, edit }} />}
      {type === "config" && <Sections data={data} edit={edit} />}
      {type !== "coupon" && (
        <>
          <h3>Media</h3>
          <div className="tools">
            {(data.images || [data[imageField]]).map((x, i) => (
              <div key={i}>
                <img width="84" src={x} alt="" />
                {data.images && (
                  <button
                    onClick={() =>
                      edit(
                        "images",
                        data.images.filter((_, j) => i !== j),
                      )
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <input
            type="file"
            accept="image/*"
            onChange={(e) =>
              upload(e.target.files[0])
                .then((r) => {
                  add(r.url);
                  load();
                })
                .catch((e) => toast(e.message))
            }
          />
          <details>
            <summary>Select existing image</summary>
            {[
              ...d.media,
              ...Array.from({ length: 9 }, (_, i) => "/" + i + ".webp"),
            ].map((x) => (
              <button key={x} onClick={() => add(x)}>
                <img width="65" src={x} alt="" />
              </button>
            ))}
          </details>
        </>
      )}
      {data.variants && (
        <>
          <h3>Stock & variants</h3>
          {data.variants.map((v, i) => (
            <div className="fields" key={i}>
              {Object.entries({ imageIndex: 0, ...v }).map(([k, val]) =>
                field(
                  k,
                  val,
                  (x) =>
                    edit(
                      "variants",
                      data.variants.map((w, j) =>
                        j === i ? { ...w, [k]: x } : w,
                      ),
                    ),
                  k === "sku" && !!initial?.variants[i],
                ),
              )}
            </div>
          ))}
          <button
            className="outline"
            onClick={() =>
              edit("variants", [
                ...data.variants,
                {
                  sku: data.id + "-" + (data.variants.length + 1),
                  label: "Standard",
                  th: "มาตรฐาน",
                  stock: 10,
                  extra: 0,
                },
              ])
            }
          >
            + Add variant
          </button>
        </>
      )}
      <div className="tools">
        <button
          className="btn"
          onClick={() =>
            act(
              type,
              { value: data, version: initial?.version || 0 },
              close,
              "Saved",
            )
          }
        >
          {tr("Save changes")}
        </button>
        <button onClick={close}>Cancel</button>
      </div>
    </div>
  );
}
export default function Admin(props) {
  const { d, Order, act, go, toast, load } = props;
  const [thai, switchLang] = useState(false);
  const tr = (k) => (thai ? d.cfg.dictionary?.[k] || labels[k] || k : k);
  const [tab, choose] = useState(
      Object.keys(menu).find((k) => d.rights?.includes(k)) || "Access",
    ),
    [q, search] = useState(""),
    [edit, set] = useState(null),
    [selected, view] = useState(""),
    [status, filterStatus] = useState(""),
    [days, range] = useState(0);
  function switchTo(k) {
    choose(k);
    filterStatus("");
    search("");
    set(null);
    view("");
  }
  const {
    orders,
    products,
    customers,
    moves,
    messages,
    mails,
    logs,
    coupons,
    pages,
    reviews,
  } = d;
  const filter = (rows) =>
    rows.filter((x) =>
      JSON.stringify(x).toLowerCase().includes(q.toLowerCase()),
    );
  const date = (n) =>
    new Date(n).toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" });
  const list = filter(
    orders.filter(
      (o) =>
        (!status || o.stage === status) &&
        (!days || Date.now() - o.date < days * 86400000),
    ),
  );
  const sum = (status) =>
    money(list.reduce((a, o) => (o.payment === status ? a + o.total : a), 0));
  const variants = products.flatMap((p) => p.variants);
  const add = (type) => (
    <button className="btn" onClick={() => set({ type })}>
      + New {type}
    </button>
  );
  const change = (type, initial) => (
    <button className="underline" onClick={() => set({ type, initial })}>
      Edit
    </button>
  );
  const simple = (rows) => (
    <Table
      headers={Object.keys(rows[0] || {})}
      rows={filter(rows)
        .reverse()
        .map((r) =>
          Object.entries(r).map(([k, v]) =>
            k === "date" ? date(v) : String(v),
          ),
        )}
    />
  );
  const orderTable = (
    <Table
      headers={["Order", "Date", "Customer", "Status", "Payment", "Value"]}
      rows={list.map((o) => [
        <button className="underline" onClick={() => view(o.id)}>
          {o.id}
        </button>,
        date(o.date),
        o.name,
        <span className={"statusTag " + o.stage}>{o.stage}</span>,
        o.payment,
        money(o.total),
      ])}
    />
  );
  function body() {
    if (edit) return <Editor {...props} {...edit} close={() => set(null)} />;
    if (selected)
      return (
        <>
          <button className="noPrint" onClick={() => view("")}>
            ← Back
          </button>
          <Order {...props} admin o={orders.find((x) => x.id === selected)} />
        </>
      );
    switch (tab) {
      case "Overview":
      case "Orders":
        return (
          <>
            {tab === "Overview" && d.user.role === "Owner" && (
              <Launch {...props} />
            )}
            <select
              style={{ width: 165 }}
              value={days}
              onChange={(e) => range(+e.target.value)}
            >
              <option value="0">All dates</option>
              {[1, 7, 30, 365].map((x) => (
                <option key={x} value={x}>
                  Last {x} days
                </option>
              ))}
            </select>
            <select
              aria-label="Order status"
              style={{ width: 180 }}
              value={status}
              onChange={(e) => filterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {[
                "Pending",
                "Confirmed",
                "Rejected",
                "Processing",
                "Packed",
                "Shipped",
                "Delivered",
                "Cancelled",
                "Return requested",
                "Returned",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button onClick={() => load()}>↻ Refresh</button>
            <div className="row">
              <button
                className="outline"
                onClick={() => filterStatus("Pending")}
              >
                {orders.filter((o) => o.stage === "Pending").length} awaiting
                approval
              </button>
              <button onClick={() => filterStatus("Rejected")}>
                Rejected orders
              </button>
            </div>
            <div className="stats">
              {Object.entries({
                [d.live ? "Paid" : "Paid • test"]: money(
                  list
                    .filter(
                      (o) =>
                        o.payment === "Paid" ||
                        o.payment === "Partially refunded",
                    )
                    .reduce((a, o) => a + o.total - (o.refunded || 0), 0),
                ),
                Simulated: sum("Simulated"),
                Orders: list.length,
                "To fulfil": list.filter((o) =>
                  ["Confirmed", "Processing", "Packed"].includes(o.stage),
                ).length,
                Products: products.length,
                Customers: customers.length,
                "Low stock": variants.filter((x) => x.stock > 0 && x.stock < 5)
                  .length,
                "Sold out": variants.filter((x) => !x.stock).length,
              }).map(([k, v]) => (
                <div className="panel" key={k}>
                  {k}
                  <h3>{v}</h3>
                </div>
              ))}
            </div>
            {tab === "Overview" && (
              <div className="panel">
                <h3>Order pipeline</h3>
                {[
                  "Pending",
                  "Confirmed",
                  "Processing",
                  "Packed",
                  "Shipped",
                  "Delivered",
                  "Cancelled",
                ].map((k) => {
                  const n = list.filter((x) => x.stage === k).length;
                  return (
                    <div key={k} className="line row">
                      {k}
                      <meter min="0" max={list.length || 1} value={n} />
                      {n}
                    </div>
                  );
                })}
              </div>
            )}
            <h3>Orders</h3>
            {orderTable}
          </>
        );
      case "Access":
        return <p>Contact the owner to assign access.</p>;
      case "Translations":
        return <Translations {...props} />;
      case "Reports":
        return <Reports d={d} />;
      case "Staff":
        return <Staff {...props} />;
      case "Gift cards":
        return <Gift {...props} />;
      case "Products":
        return (
          <>
            {add("product")} <ProductExport d={d} />
            <Import {...props} />
            <Table
              headers={["", "Product", "Price", "Units", "Visibility", ""]}
              rows={filter(products).map((p) => [
                <img width="52" src={p.images[0]} alt="" />,
                p.name,
                money(p.price),
                p.variants.reduce((s, v) => s + v.stock, 0),
                p.active ? "Listed" : "Hidden",
                change("product", p),
              ])}
            />
          </>
        );
      case "Inventory":
        return (
          <>
            <h3>Order movements</h3>
            {simple(moves)}
            <h3>Available units</h3>
            {simple(variants)}
          </>
        );
      case "Pages":
        return (
          <>
            {add("page")}
            <details>
              <summary>Page revisions</summary>
              {d.revisions.map((v) => (
                <div className="row" key={v.id}>
                  {v.page.title} · {new Date(v.date).toLocaleString()}
                  <button
                    onClick={() =>
                      confirm("Restore?") &&
                      act("restorePage", { id: v.id }, null, "Restored")
                    }
                  >
                    Restore
                  </button>
                </div>
              ))}
            </details>
            <Table
              headers={["Page", "Thai", "URL", ""]}
              rows={filter(pages).map((p) => [
                p.title,
                p.thai,
                "/en/" + p.id,
                change("page", p),
              ])}
            />
          </>
        );
      case "Media":
        return (
          <>
            <input
              type="file"
              onChange={(e) =>
                upload(e.target.files[0])
                  .then(() => load())
                  .catch((e) => toast(e.message))
              }
            />
            <MediaGrid {...props} />
          </>
        );
      case "Customers":
        return (
          <Table
            headers={["Name", "Email", "Role"]}
            rows={filter(customers).map((c) => [
              c.name,
              c.email,
              d.user.role === "Owner" && c.role !== "Owner" ? (
                <select
                  value={c.role}
                  onChange={(e) =>
                    confirm("Change staff access?") &&
                    act("role", { role: e.target.value, email: c.email })
                  }
                >
                  {["Manager", "Operations", "Editor", "Customer"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ) : (
                c.role
              ),
            ])}
          />
        );
      case "Coupons":
        return (
          <>
            {add("coupon")}
            <Table
              headers={["Code", "%", "Fixed", "Minimum", "Used", "Expires", ""]}
              rows={filter(coupons).map((c) => [
                c.id,
                c.percent,
                c.fixed,
                c.min,
                c.used,
                c.expires,
                change("coupon", c),
              ])}
            />
          </>
        );
      case "Reviews":
        return (
          <Table
            headers={["Product", "Rating", "Review", ""]}
            rows={filter(reviews).map((r) => [
              r.product,
              r.rating,
              <div>
                {r.text}
                {r.image && <img width="80" src={r.image} alt="" />}
                <button
                  onClick={() => {
                    const reply = prompt("Reply", r.reply || "");
                    if (reply !== null) act("moderate", { id: r.id, reply });
                  }}
                >
                  Reply
                </button>
              </div>,
              <button onClick={() => act("moderate", { id: r.id })}>
                {r.approved ? "Hide" : "Publish"}
              </button>,
            ])}
          />
        );
      case "Inbox":
        return simple(messages);
      case "Outbox":
        return (
          <Table
            headers={["Recipient", "Message", "Status", ""]}
            rows={filter(mails)
              .reverse()
              .map((m) => [
                m.to,
                m.subject + " " + m.text,
                m.status,
                <button
                  onClick={() =>
                    confirm("Send email?") && act("mail", { id: m.id })
                  }
                >
                  Send
                </button>,
              ])}
          />
        );
      case "Activity":
        return simple(logs);
      case "Settings":
        return (
          <>
            <div className="panel">
              <h3>Payments & email</h3>
              <p>
                Stripe Checkout ·{" "}
                {d.stripe
                  ? d.live
                    ? "Live keys set"
                    : "Test keys set"
                  : "Disabled"}
                　/　PromptPay · {d.stripe && d.promptpay ? "Requested" : "Off"}
              </p>
              <p>Email OTP · {d.mailMode}</p>
              <p>
                Configure provider secrets on the server with{" "}
                <code>npm run setup</code> and restart. Check delivery and
                callbacks before launch.
              </p>
              <button
                className="outline"
                onClick={() =>
                  act("testEmail", {}, null, "Provider accepted test email")
                }
              >
                Test email to my account
              </button>
            </div>
            <Editor
              {...props}
              type="config"
              initial={d.cfg}
              close={() => switchTo("Overview")}
            />
          </>
        );
    }
  }
  return (
    <Words.Provider value={tr}>
      <div className="admin">
        <div className="side">
          <h3>Hnnan Loom</h3>
          {Object.entries(menu)
            .filter(([k]) => d.rights?.includes(k))
            .map(([k, Icon]) => (
              <button
                className={k === tab ? "active" : ""}
                key={k}
                onClick={() => switchTo(k)}
              >
                <Icon size={17} />
                {tr(k)}
              </button>
            ))}
        </div>
        <div className="workspace">
          <div className="row noPrint">
            <small>
              {d.user.role} · {d.live ? "LIVE" : "TEST"}
            </small>
            <button onClick={() => switchLang(!thai)}>
              {thai ? "EN" : "ไทย"}
            </button>
            <button onClick={() => go("")}>{tr("Visit store")} ↗</button>
            <button onClick={() => act("logout", {}, () => go("admin"))}>
              Sign out
            </button>
          </div>
          <div className="row noPrint">
            <h2>{tr(tab)}</h2>
            <input
              placeholder={tr("Search records")}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {body()}
        </div>
      </div>
    </Words.Provider>
  );
}
