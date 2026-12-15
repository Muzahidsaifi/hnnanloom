import { labels } from "../lib/labels.mjs";
import { Privacy } from "./privacy";
import { Mfa } from "./tools";
import { useState, useEffect } from "react";
import { Package, Truck, Mail, ChevronRight } from "lucide-react";
import { money } from "./api";
export function Login({ admin, d, act, go, t, toast, busy }) {
  const [mode, change] = useState("login"),
    [email, set] = useState(""),
    [sent, sentTo] = useState(""),
    [seconds, tick] = useState(0);
  const otp = mode !== "login" && d.mailMode !== "Off";
  const choices = {
    login: t("Sign in", "เข้าสู่ระบบ"),
    register: t("Create account", "สมัครสมาชิก"),
    otpLogin: t("Sign in with OTP", "เข้าสู่ระบบด้วย OTP"),
    reset: t("Reset password", "รีเซ็ตรหัสผ่าน"),
  };
  useEffect(() => {
    if (seconds) {
      const id = setTimeout(() => tick(seconds - 1), 1000);
      return () => clearTimeout(id);
    }
  }, [seconds]);
  function request() {
    act("code", { purpose: mode, email, th: t(false, true) }, (r) => {
      sentTo(email);
      tick(60);
      toast(
        r.delivery === "Terminal"
          ? "Local code in CMD"
          : t("Check your inbox if eligible", "ตรวจสอบอีเมลของคุณ"),
      );
    });
  }
  return (
    <div className="auth">
      <img src="/1.webp" alt="" />
      <form
        key={mode}
        onSubmit={(e) => {
          e.preventDefault();
          if (otp && sent !== email) return request();
          act(
            mode,
            { ...Object.fromEntries(new FormData(e.target)), email },
            (r) => go(admin && r.role !== "Customer" ? "admin" : "account"),
          );
        }}
      >
        <small>HNNAN LOOM　/　{admin ? "STAFF" : t("MY ACCOUNT", "บัญชี")}</small>
        <h2>{admin ? "Admin sign in" : choices[mode]}</h2>
        {mode === "register" && (
          <label>
            {t("Full name", "ชื่อ")}
            <input name="name" required autoComplete="name" />
          </label>
        )}
        <label>
          {t("Email address", "อีเมล")}
          <input
            type="email"
            name="email"
            required
            value={email}
            onChange={(e) => set(e.target.value)}
            autoComplete="email"
          />
        </label>
        {mode !== "otpLogin" && (
          <label>
            {mode === "reset"
              ? t("New password", "รหัสผ่านใหม่")
              : t("Password", "รหัสผ่าน")}
            <input
              type="password"
              name="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        {mode !== "register" && (
          <label>
            {t("Authenticator code if enabled", "รหัสแอปยืนยันตัวตน (ถ้ามี)")}
            <input
              name="authenticator"
              pattern="[0-9]{6}"
              inputMode="numeric"
            />
          </label>
        )}
        {otp && sent === email && email && (
          <>
            <label>
              {t(
                "6-digit code • expires in 5 minutes",
                "รหัส 6 หลัก • หมดอายุใน 5 นาที",
              )}
              <input
                name="otp"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
            <button type="button" disabled={seconds > 0} onClick={request}>
              {t("Resend code", "ส่งรหัสอีกครั้ง")} {seconds || ""}
            </button>
          </>
        )}
        <button className="btn wide" disabled={busy}>
          {otp && sent !== email
            ? t("Send OTP", "ส่ง OTP")
            : t("Continue", "ดำเนินการต่อ")}
        </button>
        <div className="tools">
          {Object.entries(choices).map(
            ([k, v]) =>
              k !== mode &&
              (!admin || k !== "register") && (
                <button
                  key={k}
                  type="button"
                  className="underline"
                  onClick={() => {
                    if (
                      ["otpLogin", "reset"].includes(k) &&
                      d.mailMode === "Off"
                    )
                      return toast(
                        t(
                          "Email unavailable. Contact the store.",
                          "อีเมลยังไม่พร้อมใช้งาน",
                        ),
                      );
                    change(k);
                    sentTo("");
                  }}
                >
                  {v}
                </button>
              ),
          )}
        </div>
        {d.mailMode === "Terminal" && (
          <p>Local preview · OTP prints in the server terminal.</p>
        )}
        <button type="button" onClick={() => go("")}>
          ← {t("Back to store", "กลับหน้าร้าน")}
        </button>
      </form>
    </div>
  );
}
export function Account({ d, t, go, link, act, page }) {
  const { user: u, orders, wish } = d;
  const [address, edit] = useState(null),
    [verify, setVerify] = useState(false);
  const nav = {
    account: t("My profile", "โปรไฟล์"),
    orders: t("My orders", "คำสั่งซื้อ"),
    addresses: t("Saved addresses", "ที่อยู่"),
    wishlist: t("Wishlist", "รายการโปรด"),
    profile: t("Edit profile & security", "แก้ไขข้อมูล"),
  };
  const labels = [
    t("Full name", "ชื่อ"),
    t("Phone", "โทรศัพท์"),
    t("House, road, district", "ที่อยู่"),
    t("Province", "จังหวัด"),
    t("Postal code", "รหัสไปรษณีย์"),
  ];
  const inputs = (obj, required) =>
    ["name", "phone", "address", "province", "zip"].map((k, i) => (
      <label key={k}>
        {labels[i]}
        <input
          name={k}
          defaultValue={obj[k]}
          required={required || !i}
          pattern={i === 4 ? "[0-9]{5}" : undefined}
        />
      </label>
    ));
  return (
    <section className="my">
      <div className="myMenu">
        <div className="initial">{(u.name || u.email)[0].toUpperCase()}</div>
        <h3>{u.name}</h3>
        <p>{u.email}</p>
        {Object.entries(nav).map(([k, l]) => (
          <button
            key={k}
            className={page === k ? "current" : ""}
            onClick={() => go(k)}
          >
            {l}
            <ChevronRight size={15} />
          </button>
        ))}
        {u.role !== "Customer" && (
          <button onClick={() => go("admin")}>Admin ↗</button>
        )}
        <button onClick={() => act("logout", {}, () => go(""))}>
          {t("Sign out", "ออกจากระบบ")}
        </button>
      </div>
      <div>
        <small>HNNAN LOOM / {t("ACCOUNT", "บัญชี")}</small>
        <h2>{nav[page]}</h2>
        {page === "account" && (
          <>
            <div className="accountStats">
              {[
                ["orders", orders.length],
                ["wishlist", wish.length],
                ["addresses", u.addresses?.length || 0],
              ].map(([k, n]) => (
                <button key={k} onClick={() => go(k)}>
                  <strong>{n}</strong>
                  {nav[k]}
                </button>
              ))}
            </div>
            <div className="panel">
              <div className="row">
                <b>{u.name}</b>
                {link("profile", t("Edit profile", "แก้ไขข้อมูล"), "underline")}
              </div>
              <p>
                {u.email} ·{" "}
                {u.verified
                  ? t("Verified", "ยืนยันแล้ว")
                  : t("Unverified", "ยังไม่ยืนยัน")}
              </p>
              {!u.verified &&
                d.mailMode !== "Off" &&
                (verify ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("verify", {
                        email: u.email,
                        otp: e.target.otp.value,
                      });
                    }}
                  >
                    <input name="otp" required placeholder="OTP" />
                    <button className="btn">Verify</button>
                  </form>
                ) : (
                  <button
                    className="underline"
                    onClick={() =>
                      act("code", { email: u.email, purpose: "verify" }, () =>
                        setVerify(true),
                      )
                    }
                  >
                    {t("Verify email", "ยืนยันอีเมล")}
                  </button>
                ))}
              <p>
                {[u.phone, u.address, u.province, u.zip]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <h3>{t("Recent orders", "คำสั่งซื้อล่าสุด")}</h3>
          </>
        )}
        {["orders", "account"].includes(page) &&
          (!orders.length
            ? link("shop", t("Start shopping", "เลือกซื้อสินค้า"), "btn")
            : orders.slice(0, page === "orders" ? undefined : 3).map((o) => (
                <button
                  key={o.id}
                  className="row item wide"
                  onClick={() => go("order/" + o.id)}
                >
                  <img src={o.items[0]?.image} alt="" />
                  <div>
                    {o.id}
                    <br />
                    {t(o.stage, labels[o.stage] || o.stage)} ·{" "}
                    {t(o.payment, labels[o.payment] || o.payment)}
                  </div>
                  {money(o.total)} <ChevronRight />
                </button>
              )))}
        {page === "profile" && <Mfa {...{ d, act, t }} />}
        {page === "profile" && (
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "profile",
                Object.fromEntries(new FormData(e.target)),
                () => go("account"),
                t("Profile updated", "บันทึกแล้ว"),
              );
            }}
          >
            {inputs(u, false)}
            <details>
              <summary>{t("Change password", "เปลี่ยนรหัสผ่าน")}</summary>
              <input
                type="password"
                name="current"
                placeholder="Current password"
              />
              <input
                type="password"
                name="newPass"
                minLength={8}
                maxLength={128}
                placeholder="New password"
              />
            </details>
            <button className="btn wide">{t("Save changes", "บันทึก")}</button>
          </form>
        )}
        {page === "addresses" && (
          <>
            {address ? (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  act(
                    "address",
                    {
                      ...Object.fromEntries(new FormData(e.target)),
                      id: address.id,
                    },
                    () => edit(null),
                  );
                }}
              >
                {inputs(address, true)}
                <button className="btn">{t("Save", "บันทึก")}</button>
                <button type="button" onClick={() => edit(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <button className="btn" onClick={() => edit({})}>
                  + {t("Add address", "เพิ่มที่อยู่")}
                </button>
                {u.addresses?.map((a, i) => (
                  <div className="panel" key={a.id}>
                    <b>
                      {a.name} {i === 0 ? " • " + t("Default", "ค่าเริ่มต้น") : ""}
                    </b>
                    <p>
                      {a.address}, {a.province} {a.zip} · {a.phone}
                    </p>
                    <button onClick={() => edit(a)}>Edit</button>
                    <button
                      onClick={() =>
                        confirm("Remove?") &&
                        act("address", { id: a.id, remove: true })
                      }
                    >
                      Remove
                    </button>
                    {i !== 0 && (
                      <button onClick={() => act("address", a)}>
                        Set default
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
export function Footer({ d, t, link, go }) {
  const { cfg } = d;
  const groups = [
    [
      t("Collections", "คอลเลกชัน"),
      ["sarees", t("Indian sarees", "ส่าหรี")],
      ["bags", t("Handmade bags", "กระเป๋า")],
      ["new", t("New arrivals", "สินค้าใหม่")],
      ["sale", t("Offers", "ข้อเสนอ")],
      ["best", t("Best sellers", "ขายดี")],
      ["lookbook", t("Lookbook", "ลุคบุ๊ก")],
    ],
    [
      t("Customer care", "บริการลูกค้า"),
      ["account", t("My account", "บัญชีของฉัน")],
      ["recent", t("Recently viewed", "ดูล่าสุด")],
      ["orders", t("Track an order", "ติดตามคำสั่งซื้อ")],
      ["shipping", t("Delivery", "การจัดส่ง")],
      ["returns", t("Returns", "คืนสินค้า")],
      ["contact", t("Get in touch", "ติดต่อเรา")],
    ],
    [
      t("The house", "เกี่ยวกับเรา"),
      ["about", t("Our story", "เรื่องราว")],
      ["journal", t("The journal", "บทความ")],
      ["care", t("Fabric care", "การดูแล")],
      ["faq", t("FAQs", "คำถามที่พบบ่อย")],
    ],
  ];
  return (
    <div className="end">
      <div className="promises">
        {[
          [Truck, "shipping", t("Thailand delivery", "จัดส่งในประเทศไทย")],
          [Package, "orders", t("Track your order", "ติดตามคำสั่งซื้อ")],
          [Mail, "contact", t("Personal assistance", "ติดต่อเรา")],
        ].map(([Icon, p, label]) => (
          <button key={p} onClick={() => go(p)}>
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <footer>
        <div>
          <img className="footLogo" src={cfg.logo} alt={cfg.brand} />
          <p>
            {t(cfg.footerText, cfg.footerThai)}
            <br />
            Thailand　·　THB ฿
          </p>
          {cfg.phone && <a href={"tel:" + cfg.phone}>{cfg.phone}</a>}
          {cfg.facebook && <a href={cfg.facebook}>Facebook ↗</a>}
          {cfg.whatsapp && <a href={cfg.whatsapp}>WhatsApp ↗</a>}
          {cfg.email && <a href={"mailto:" + cfg.email}>{cfg.email}</a>}
          {cfg.instagram && <a href={cfg.instagram}>Instagram ↗</a>}
          {cfg.line && <a href={cfg.line}>LINE ↗</a>}
        </div>
        {groups.map(([heading, ...items]) => (
          <div key={heading}>
            <h3>{heading}</h3>
            {items
              .filter(
                ([k]) =>
                  !["about", "faq", "shipping", "returns", "care"].includes(
                    k,
                  ) || d.pages.some((p) => p.id === k),
              )
              .map(([k, v]) => (
                <div key={k}>{link(k, v)}</div>
              ))}
          </div>
        ))}
        <div className="legal">
          <Privacy
            {...{ cfg, t }}
            page={
              typeof location === "undefined"
                ? ""
                : location.pathname.split("/")[2]
            }
          />
          <span>
            © {new Date().getFullYear()} {cfg.brand}
          </span>
          {d.pages.some((p) => p.id === "privacy") &&
            link("privacy", t("Privacy", "ความเป็นส่วนตัว"))}
          {d.pages.some((p) => p.id === "terms") &&
            link("terms", t("Terms", "เงื่อนไข"))}
          {d.pages.some((p) => p.id === "cookies") &&
            link("cookies", t("Cookies", "คุกกี้"))}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            {t("Back to top", "กลับด้านบน")} ↑
          </button>
        </div>
      </footer>
    </div>
  );
}
