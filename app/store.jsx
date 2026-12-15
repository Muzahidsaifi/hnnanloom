"use client";
import { Block } from "./blocks";
import { Tracking, FAQ } from "./service";
import { labels } from "../lib/labels.mjs";
import { FilterShop, Journal, Look } from "./discovery";
import { AddressSearch } from "./tools";
import { Account, Login, Footer } from "./account";
import { Reels } from "./extras";
import { useEffect, useState, useRef } from "react";
import {
  Heart,
  UserRound,
  ShoppingBag,
  Search,
  Menu,
  X,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Pause,
  Play,
  Trash2,
  Share2,
} from "lucide-react";
import { api, upload, money } from "./api";
import Admin from "./admin";
function Hero({ cfg, t, go }) {
  const [i, set] = useState(0),
    [pause, stop] = useState(false),
    touch = useRef(0),
    slides = cfg.slides.split(",");
  const mobile = cfg.mobileSlides?.split(",")[i];
  function move(n) {
    set((x) => (x + n + slides.length) % slides.length);
  }
  useEffect(() => {
    if (pause || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(
      () => move(1),
      Math.max(3, cfg.slideSeconds || 8) * 1000,
    );
    return () => clearInterval(id);
  }, [pause, slides.length]);
  return (
    <div
      className="hero"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const diff = touch.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 40) move(Math.sign(diff));
      }}
    >
      <img
        key={i}
        className={"cover slide" + i}
        srcSet={mobile ? mobile + " 640w, " + slides[i] + " 1600w" : undefined}
        sizes="100vw"
        src={slides[i]}
        alt="Hnnan Loom"
      />
      <div className="caption">
        <small>✦　 {t("INDIAN HANDCRAFT • THAILAND", "งานฝีมือจากอินเดีย")}</small>
        <h1>
          {i === 0
            ? t(cfg.hero, cfg.heroTh)
            : i % 2
              ? t("The saree edit", "คอลเลกชันส่าหรี")
              : t("Bags of distinction", "กระเป๋างานฝีมือ")}
        </h1>
        <button
          className="light"
          onClick={() => go(i === 0 ? "shop" : i % 2 ? "sarees" : "bags")}
        >
          {t("Explore collection", "ชมคอลเลกชัน")} <ArrowRight size={18} />
        </button>
      </div>
      <div className="heroArrows">
        <button aria-label="Previous slide" onClick={() => move(-1)}>
          ←
        </button>
        <button aria-label="Next slide" onClick={() => move(1)}>
          →
        </button>
      </div>
      <div className="dots">
        {slides.map((_, n) => (
          <button
            key={n}
            aria-label={"Slide " + (n + 1)}
            className={i === n ? "on" : ""}
            onClick={() => set(n)}
          />
        ))}
        <button aria-label="Pause or play" onClick={() => stop(!pause)}>
          {pause ? <Play size={14} /> : <Pause size={14} />}
        </button>
      </div>
    </div>
  );
}
function Rail({ title, children, more }) {
  const ref = useRef(null);
  return (
    <section>
      <div className="row">
        <h2>{title}</h2>
        <div className="tools">
          {more}
          {[-1, 1].map((x) => (
            <button
              key={x}
              aria-label={x === 1 ? "Next" : "Previous"}
              onClick={() =>
                ref.current.scrollBy({
                  left: x * ref.current.clientWidth * 0.8,
                  behavior: "smooth",
                })
              }
            >
              {x === 1 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
        </div>
      </div>
      <div className="rail" ref={ref}>
        {children}
      </div>
    </section>
  );
}
function Qty({ n, change, max }) {
  return (
    <div className="qty">
      <button
        aria-label="Decrease"
        disabled={n <= 1}
        onClick={() => change(n - 1)}
      >
        <Minus size={14} />
      </button>
      {n}
      <button
        aria-label="Increase"
        disabled={n >= max}
        onClick={() => change(n + 1)}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
export default function Store({
  initial = null,
  initialRoute = "",
  initialThai = false,
}) {
  const [d, set] = useState(initial),
    [path, route] = useState(initialRoute),
    [th, thai] = useState(initialThai),
    [modal, open] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [code, coupon] = useState(""),
    [quick, peek] = useState(null);
  const timer = useRef(),
    lock = useRef(false);
  const t = (a, b) => (th ? b : a);
  const [page, id] = path.split("/");
  const isAdmin = page === "admin";
  const [recent, remember] = useState([]);
  useEffect(() => {
    try {
      let ids = JSON.parse(sessionStorage.getItem("recent") || "[]");
      if (page === "product" && id)
        ids = [id, ...ids.filter((k) => k !== id)].slice(0, 16);
      remember(ids);
      sessionStorage.setItem("recent", JSON.stringify(ids));
    } catch {}
  }, [path]);
  function toast(s) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3500);
  }
  async function load(admin = isAdmin) {
    const data = await api("state", { admin });
    set(data);
    document.documentElement.style.setProperty("--wine", data.cfg.accent);
  }
  function navigate(p, lang = th, replace = false) {
    history[replace ? "replaceState" : "pushState"](
      {},
      "",
      p.startsWith("admin") ? "/" + p : "/" + (lang ? "th" : "en") + "/" + p,
    );
    route(p);
    thai(lang);
    document.documentElement.lang = lang ? "th" : "en";
    open("");
    peek(null);
    window.scrollTo(0, 0);
    if (isAdmin !== p.startsWith("admin"))
      load(p.startsWith("admin")).catch((e) => toast(e.message));
  }
  const go = (p) => navigate(p);
  useEffect(() => {
    const init = () => {
      const url = location.pathname.slice(1);
      const p = url.replace(/^(en|th)(\/|$)/, "");
      thai(url.startsWith("th"));
      route(p);
      document.documentElement.lang = url.startsWith("th") ? "th" : "en";
      load(p.startsWith("admin")).catch((e) => toast(e.message));
    };
    init();
    const close = (e) => {
      if (e.key === "Escape") {
        open("");
        peek(null);
      }
    };
    window.addEventListener("popstate", init);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("popstate", init);
      window.removeEventListener("keydown", close);
    };
  }, []);
  async function act(a, b = {}, after, message) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      const out = await api(a, b);
      await load();
      after?.(out);
      if (message) toast(message);
      return out;
    } catch (e) {
      toast(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  if (!d)
    return (
      <div className="center pad">
        <img width="120" src="/logo.png" alt="Hnnan Loom" />
        <p>{msg || "Opening the collection…"}</p>
      </div>
    );
  const { cfg, cart, wish, orders, user, pages, reviews } = d,
    products = d.products.filter((p) => p.active),
    name = (p) => t(p.name, p.thai);
  const product = (k) => d.products.find((p) => p.id === k);
  const total = cart.reduce((sum, i) => {
    const p = product(i.id);
    return (
      sum + i.qty * (p.price + p.variants.find((v) => v.sku === i.sku).extra)
    );
  }, 0);
  const link = (p, label, style = "") => (
    <a
      className={style}
      href={"/" + (th ? "th" : "en") + "/" + p}
      onClick={(e) => {
        e.preventDefault();
        go(p);
      }}
    >
      {label}
    </a>
  );
  const nav = cfg.storeMenu ? (
    cfg.storeMenu.split("\n").map((row) => {
      const [href, en, thai] = row.split("|");
      return <span key={row}>{link(href, t(en, thai || en))}</span>;
    })
  ) : (
    <>
      {link("shop", t("Shop all", "สินค้าทั้งหมด"))}
      {link("sarees", t("Sarees", "ส่าหรี"))}
      {link("bags", t("Handmade bags", "กระเป๋า"))}
      {link("new", t("New arrivals", "มาใหม่"))}
      {link("sale", t("Sale", "ลดราคา"))}
      {link("lookbook", t("Lookbook", "ลุคบุ๊ก"))}
      {pages.some((x) => x.id === "about") &&
        link("about", t("Our story", "เรื่องราว"))}
    </>
  );
  const heart = (p) => (
    <button
      aria-label="Wishlist"
      className="heart"
      onClick={() => act("wish", { id: p.id })}
    >
      <Heart size={18} fill={wish.includes(p.id) ? cfg.accent : "none"} />
    </button>
  );
  const cards = (list) =>
    list.map((p) => (
      <article key={p.id}>
        <div className="photo">
          <button onClick={() => go("product/" + p.id)}>
            <img
              loading="lazy"
              src={p.images[0]}
              alt={t(p.alt, p.altThai) || name(p)}
            />
          </button>
          {p.images[1] && (
            <img className="swap" loading="lazy" src={p.images[1]} alt="" />
          )}
          {heart(p)}
          {p.was > p.price && <small>{t("Sale", "ลดราคา")}</small>}
          <button
            className="plus"
            aria-label="Quick view"
            onClick={() => peek(p)}
          >
            <Plus size={18} />
          </button>
        </div>
        {link("product/" + p.id, name(p))}
        {reviews.some((r) => r.product === p.id && r.approved) && (
          <div>
            ★{" "}
            {(
              reviews
                .filter((r) => r.product === p.id && r.approved)
                .reduce((a, r) => a + r.rating, 0) /
              reviews.filter((r) => r.product === p.id && r.approved).length
            ).toFixed(1)}
          </div>
        )}
        <p>
          {money(p.price)} {p.was > p.price && <del>{money(p.was)}</del>}
        </p>
      </article>
    ));
  const rail = (title, list, to = "shop") => (
    <Rail title={title} more={link(to, t("View all", "ดูทั้งหมด"), "underline")}>
      {cards(list)}
    </Rail>
  );
  const posts = pages.filter((x) => x.blog);
  const stories = (list) => (
    <div className="grid">
      {list.map((p) => (
        <article key={p.id}>
          {link(
            p.id,
            <>
              <img src={p.image} alt="" />
              <h3>{t(p.title, p.thai)}</h3>
            </>,
          )}
        </article>
      ))}
    </div>
  );
  const story = pages.find((p) => p.id === "about");
  const look = <Look {...{ cfg, products, t, peek }} />;
  const pickIds = (ids) =>
    (ids || []).map((id) => products.find((p) => p.id === id)).filter(Boolean);
  const sections = {
    Best:
      d.best?.length > 0 &&
      rail(t("Best sellers", "ขายดี"), pickIds(d.best), "best"),
    Recent:
      recent.length > 0 &&
      rail(t("Recently viewed", "ดูล่าสุด"), pickIds(recent), "recent"),
    Sale: rail(
      t("Seasonal offers", "ลดราคา"),
      products.filter((p) => p.was > p.price),
      "sale",
    ),
    Hotspots: look,
    Reels: <Reels {...{ products, t, go }} />,
    Hero: <Hero {...{ cfg, t, go }} />,
    Categories: (
      <section className="center">
        <small>✦　{t("THE HNNAN EDIT", "คอลเลกชันแนะนำ")}　✦</small>
        <h2>{t("Shop by collection", "เลือกตามคอลเลกชัน")}</h2>
        <div className="categories">
          {[
            ["sarees", t("Sarees", "ส่าหรี"), 1],
            ["bags", t("Handmade bags", "กระเป๋า"), 5],
            ["sale", t("Seasonal offers", "ข้อเสนอพิเศษ"), 2],
          ].map(([p, s, i]) => (
            <button key={p} onClick={() => go(p)}>
              <img src={"/" + i + ".webp"} alt="" />
              <div>
                {s} <ArrowRight />
              </div>
            </button>
          ))}
        </div>
      </section>
    ),
    New: rail(
      t("New arrivals", "สินค้าใหม่"),
      products.slice(-10).reverse(),
      "new",
    ),
    Sarees: rail(
      t("Signature sarees", "ส่าหรีแนะนำ"),
      products.filter((x) => x.kind === "Sarees"),
      "sarees",
    ),
    Bags: rail(
      t("Handcrafted bags", "กระเป๋าทำมือ"),
      products.filter((x) => x.kind === "Bags"),
      "bags",
    ),
    Story: story && (
      <div className="story">
        <img src={story.image} alt="" />
        <div>
          <small>HNNAN LOOM</small>
          <h2>{t(story.title, story.thai)}</h2>
          <p>{t(story.body, story.bodyTh)}</p>
          {link("about", t("Discover more", "อ่านเพิ่มเติม"), "underline")}
        </div>
      </div>
    ),
    Lookbook: rail(
      t("Shop the look", "เลือกซื้อตามลุค"),
      products.filter((p) => p.featured),
      "lookbook",
    ),
    Journal: (
      <section>
        <h2>{t("The journal", "บทความ")}</h2>
        {stories(posts)}
      </section>
    ),
    Reviews: reviews.length > 0 && (
      <Rail title={t("Customer notes", "รีวิวลูกค้า")}>
        {reviews.map((r) => (
          <blockquote key={r.id}>
            {"★".repeat(r.rating)}
            <h3>{r.text}</h3>
            {r.name}
          </blockquote>
        ))}
      </Rail>
    ),
    Newsletter: (
      <section className="center">
        <h2>{t("Letters from the Loom", "ข่าวสารจากเรา")}</h2>
        <form
          className="tools center"
          onSubmit={(e) => {
            e.preventDefault();
            act(
              "contact",
              { email: e.target.email.value, type: "Newsletter" },
              () => e.target.reset(),
              t("Subscription saved", "บันทึกแล้ว"),
            );
          }}
        >
          <input required name="email" type="email" placeholder="Email" />
          <button className="btn">{t("Subscribe", "สมัคร")}</button>
        </form>
      </section>
    ),
  };
  const add = (p, v, n, buy) =>
    act(
      "cart",
      {
        id: p.id,
        sku: v.sku,
        qty: n + (cart.find((x) => x.sku === v.sku)?.qty || 0),
      },
      () => {
        peek(null);
        buy ? go("checkout") : open("cart");
      },
    );
  const bag = (
    <>
      <h2>{t("Shopping bag", "ถุงช้อปปิ้ง")}</h2>
      {cart.map((i) => {
        const p = product(i.id),
          v = p.variants.find((v) => v.sku === i.sku);
        return (
          <div className="item" key={i.sku}>
            <img src={p.images[0]} alt="" />
            <div>
              {name(p)}
              <p>
                {t(v.label, v.th)} · {money((p.price + v.extra) * i.qty)}
              </p>
              <button className="underline" onClick={() => act("saveLater", i)}>
                {t("Save for later", "บันทึกไว้ภายหลัง")}
              </button>
              <Qty
                n={i.qty}
                max={v.stock}
                change={(qty) => act("cart", { ...i, qty })}
              />
            </div>
            <button
              aria-label="Remove"
              onClick={() => act("cart", { ...i, qty: 0 })}
            >
              <Trash2 size={17} />
            </button>
          </div>
        );
      })}
      {cart.length ? (
        <>
          {cfg.free > 0 && (
            <div>
              <progress
                style={{ width: "100%" }}
                max={cfg.free}
                value={Math.min(total, cfg.free)}
              />
              <p>
                {t(
                  "Free delivery threshold before discounts",
                  "เกณฑ์จัดส่งฟรีก่อนส่วนลด",
                )}{" "}
                · {money(cfg.free)}
              </p>
            </div>
          )}
          <h3>
            {t("Subtotal", "ยอดรวม")}　{money(total)}
          </h3>
          <button className="btn wide" onClick={() => go("checkout")}>
            {t("Checkout", "ชำระเงิน")} <ArrowRight size={18} />
          </button>
          {modal && link("cart", t("View bag", "ดูถุง"), "underline")}
        </>
      ) : (
        link("shop", t("Explore products", "เลือกสินค้า"), "btn")
      )}
    </>
  );
  const props = { d, t, go, act, link, load, toast, busy };
  const login = <Login {...props} admin={isAdmin} />;
  const entry = pages.find((p) => p.id === page);
  const productView = (p, small) => (
    <Product
      key={p.id}
      {...{ p, t, name, add, heart, toast, small, link, reviews }}
    />
  );
  function content() {
    if (!page)
      return cfg.sections
        .split(",")
        .map((k) => (
          <div key={k}>
            {sections[k.trim()] || (
              <Block
                block={cfg.blocks?.[k.trim()]}
                {...{ products, t, rail, cards, link }}
              />
            )}
          </div>
        ));
    if (
      [
        "shop",
        "sarees",
        "bags",
        "sale",
        "new",
        "wishlist",
        "search",
        "recent",
        "best",
        "lookbook",
      ].includes(page)
    )
      return (
        <FilterShop
          key={page}
          {...{
            page,
            t,
            products,
            cards,
            wish,
            look,
            recent,
            reviews,
            best: d.best,
          }}
        />
      );
    if (page === "reels") return sections.Reels;
    if (page === "product" && product(id)?.active)
      return (
        <>
          {productView(product(id))}
          {d.together?.[id]?.length > 0 &&
            rail(
              t("Frequently bought together", "มักซื้อด้วยกัน"),
              pickIds(d.together[id]),
            )}
          {rail(
            t("You may also like", "สินค้าแนะนำ"),
            products
              .filter((p) => p.kind === product(id).kind && p.id !== id)
              .slice(0, 8),
          )}
        </>
      );
    if (page === "cart")
      return (
        <>
          <section className="narrow">{bag}</section>
          {cart.length > 0 &&
            rail(
              t("Pair it with", "จับคู่กับ"),
              products
                .filter(
                  (p) =>
                    !cart.some((i) => i.id === p.id) &&
                    p.kind !== product(cart[0].id).kind,
                )
                .slice(0, 8),
            )}
        </>
      );
    if (page === "checkout")
      return cart.length ? (
        <Checkout {...props} {...{ code, coupon }} />
      ) : (
        <section>{bag}</section>
      );
    if (["account", "profile", "addresses", "orders"].includes(page)) {
      if (user) return <Account key={page} page={page} {...props} />;
      return (
        <>
          {page === "orders" && <Tracking {...props} />}
          {login}
          {page === "orders" && (
            <section>
              {orders.map((o) => (
                <div className="item" key={o.id}>
                  {link("order/" + o.id, o.id, "underline")}
                  {o.stage}
                </div>
              ))}
            </section>
          )}
        </>
      );
    }
    if (page === "order")
      return <Order {...props} o={orders.find((o) => o.id === id)} />;
    if (page === "journal") return <Journal {...{ posts, stories, t }} />;
    if (page === "contact")
      return (
        <section className="narrow">
          <h2>{t("Contact us", "ติดต่อเรา")}</h2>
          {cfg.email}
          {cfg.phone && (
            <p>
              <a href={"tel:" + cfg.phone}>{cfg.phone}</a>
            </p>
          )}
          {cfg.mapUrl && (
            <a className="underline" href={cfg.mapUrl}>
              Google Maps ↗
            </a>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "contact",
                {
                  email: e.target.email.value,
                  text: e.target.text.value,
                  type: e.target.topic.value,
                },
                () => e.target.reset(),
                t("Message received", "ได้รับข้อความแล้ว"),
              );
            }}
          >
            <input name="email" type="email" placeholder="Email" required />
            <select name="topic">
              <option value="Contact">{t("General enquiry", "สอบถาม")}</option>
              <option value="Bulk">{t("Bulk orders", "สั่งซื้อจำนวนมาก")}</option>
              <option value="Privacy">
                {t("Privacy or deletion request", "คำขอข้อมูลส่วนตัว")}
              </option>
            </select>
            <textarea
              name="text"
              required
              placeholder={t("Your enquiry", "ข้อความ")}
            />
            <button className="btn">{t("Send", "ส่ง")}</button>
          </form>
        </section>
      );
    if (entry)
      return (
        <section className="detail">
          <img src={entry.image} alt="" />
          <div>
            <h2>{t(entry.title, entry.thai)}</h2>
            {entry.id === "faq" ? (
              <FAQ {...{ entry, t }} />
            ) : (
              <p className="pre">{t(entry.body, entry.bodyTh)}</p>
            )}
            {link("shop", t("Explore collection", "ชมคอลเลกชัน"), "btn")}
          </div>
        </section>
      );
    return (
      <section>
        <h2>404</h2>
        {link("shop", "Shop")}
      </section>
    );
  }
  return (
    <>
      {isAdmin ? (
        user && user.role !== "Customer" ? (
          <Admin {...props} Order={Order} />
        ) : (
          <section>{login}</section>
        )
      ) : (
        <>
          <div className="notice">
            {!d.live && "TEST · "}
            {t(cfg.notice, cfg.noticeTh)}
          </div>
          <header>
            <div className="tools">
              <button
                className="mobile"
                aria-label="Menu"
                onClick={() => open("menu")}
              >
                <Menu />
              </button>
              <button onClick={() => navigate(path, !th)}>
                {th ? "EN" : "ไทย"}
              </button>
              <button aria-label="Search" onClick={() => go("search")}>
                <Search />
              </button>
            </div>
            {link("", <img src={cfg.logo} alt={cfg.brand} />, "logo")}
            <div className="tools">
              <button aria-label="Account" onClick={() => go("account")}>
                <UserRound />
                <span className="desktop">
                  {user
                    ? (user.name || user.email).split(" ")[0].slice(0, 14)
                    : t("Sign in", "เข้าสู่ระบบ")}
                </span>
              </button>
              <button
                className="desktop"
                aria-label="Saved"
                onClick={() => go("wishlist")}
              >
                <Heart />
                {wish.length || ""}
              </button>
              <button aria-label="Bag" onClick={() => open("cart")}>
                <ShoppingBag />
                {cart.reduce((a, i) => a + i.qty, 0)}
              </button>
            </div>
          </header>
          <nav>{nav}</nav>
          <main>{content()}</main>
          <Footer {...props} />
          {cfg.line && !["checkout", "order", "profile"].includes(page) && (
            <a
              className="lineSupport"
              href={cfg.line}
              rel="noopener"
              target="_blank"
            >
              LINE ↗
            </a>
          )}
          {(modal || quick) && (
            <div
              className="overlay"
              onClick={() => {
                open("");
                peek(null);
              }}
            >
              <aside
                role="dialog"
                className={quick ? "quick" : ""}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  aria-label="Close"
                  className="close"
                  onClick={() => {
                    open("");
                    peek(null);
                  }}
                >
                  <X />
                </button>
                {quick ? (
                  productView(quick, true)
                ) : modal === "menu" ? (
                  <div className="mobileLinks">
                    {nav}
                    {link("wishlist", t("Wishlist", "รายการโปรด"))}
                    {link("contact", t("Contact", "ติดต่อเรา"))}
                  </div>
                ) : (
                  bag
                )}
              </aside>
            </div>
          )}
        </>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
      {busy && <div className="saving" />}
    </>
  );
}
function Product({ p, t, name, add, heart, toast, small, link, reviews }) {
  const [n, set] = useState(1),
    [index, select] = useState(0),
    [photo, pick] = useState(0),
    [zoom, expand] = useState(false);
  const v = p.variants[index];
  const swipe = useRef(0);
  return (
    <section className="detail">
      <div>
        <button className={zoom ? "zoom" : ""} onClick={() => expand(!zoom)}>
          <img
            onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const n = swipe.current - e.changedTouches[0].clientX;
              if (Math.abs(n) > 45)
                pick(
                  (photo + p.images.length + Math.sign(n)) % p.images.length,
                );
            }}
            src={p.images[photo]}
            alt={t(p.alt, p.altThai) || name(p)}
          />
        </button>
        {p.images.length > 1 &&
          p.images.map((x, i) => (
            <button key={i} onClick={() => pick(i)}>
              <img style={{ width: 60 }} src={x} alt="" />
            </button>
          ))}
      </div>
      <div>
        <small>
          {p.type} · {v.sku}
        </small>
        <h2>{name(p)}</h2>
        <h3>{money(p.price + v.extra)}</h3>
        <p>{t(p.description, p.descriptionTh)}</p>
        <div className="tools">
          {p.variants.map((x, i) => (
            <button
              key={x.sku}
              className={index === i ? "btn" : "outline"}
              onClick={() => {
                select(i);
                pick(
                  x.imageIndex >= 0 && p.images[x.imageIndex]
                    ? x.imageIndex
                    : 0,
                );
                set(1);
              }}
            >
              {t(x.label, x.th)}
            </button>
          ))}
        </div>
        <p>
          {v.stock} {t("available", "ชิ้นพร้อมส่ง")}
        </p>
        <div className="tools">
          <Qty n={n} change={set} max={v.stock} />
          {heart(p)}
          <button
            aria-label="Share"
            onClick={() =>
              navigator.clipboard
                .writeText(location.origin + "/product/" + p.id)
                .then(() => toast("Copied"))
            }
          >
            <Share2 size={18} />
          </button>
        </div>
        <button
          className="btn wide"
          disabled={!v.stock}
          onClick={() => add(p, v, n, false)}
        >
          {t("Add to bag", "เพิ่มลงถุง")}
        </button>
        <button
          className="outline wide"
          disabled={!v.stock}
          onClick={() => add(p, v, n, true)}
        >
          {t("Buy now", "ซื้อเลย")}
        </button>
        {small ? (
          link("product/" + p.id, t("Full details", "รายละเอียด"), "underline")
        ) : (
          <>
            <details>
              <summary>{t("Material & size", "วัสดุและขนาด")}</summary>
              {p.fabric} · {p.color} · {p.size}
            </details>
            <details>
              <summary>{t("Care", "การดูแล")}</summary>
              {t(p.care, p.careTh)}
            </details>
            {reviews
              .filter((r) => r.product === p.id)
              .map((r) => (
                <p key={r.id}>
                  {"★".repeat(r.rating)} {r.text} — {r.name}
                  {r.image && (
                    <img src={r.image} style={{ maxWidth: 140 }} alt="" />
                  )}
                  {r.reply && <em> · {r.reply}</em>}
                </p>
              ))}
          </>
        )}
      </div>
    </section>
  );
}
function Summary({ o, t }) {
  return (
    <div>
      {o.items.map((i) => (
        <div className="item" key={i.sku}>
          <img src={i.image} alt="" />
          <div>
            {t(i.name, i.thai)}
            <p>
              {i.label} × {i.qty}
            </p>
          </div>
          {money(i.qty * i.price)}
        </div>
      ))}
      {o.delivery && <p>{o.delivery}</p>}
      {o.credit > 0 && <p>Gift card −{money(o.credit)}</p>}
      {o.taxIncluded && <p>{t("Tax included", "รวมภาษีแล้ว")}</p>}
      {["subtotal", "discount", "shipping", "tax", "total"].map((k, i) => (
        <div className="row line" key={k}>
          {t(k, ["ยอดรวม", "ส่วนลด", "ค่าจัดส่ง", "ภาษี", "ยอดชำระ"][i])}
          <b>{money(o[k])}</b>
        </div>
      ))}
    </div>
  );
}
function Checkout({ d, t, code, coupon, act, go, link, busy }) {
  const [gift, credit] = useState("");
  const addresses = d.user?.addresses || [];
  const [addressIndex, choose] = useState(0);
  const address = addresses[addressIndex] || d.user;
  const [q, quote] = useState(null),
    [error, fail] = useState(""),
    [province, set] = useState(address?.province || ""),
    [method, pay] = useState(
      d.stripe
        ? "Stripe"
        : d.cfg.cod
          ? "COD"
          : d.cfg.bank
            ? "Bank"
            : d.live
              ? ""
              : "Demo",
    );
  useEffect(() => {
    let active = true;
    quote(null);
    fail("");
    const id = setTimeout(
      () =>
        api("quote", { province, code, method, gift })
          .then((x) => active && quote(x))
          .catch((e) => active && fail(e.message)),
      220,
    );
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [province, code, method, gift]);
  return (
    <section>
      <h2>{t("Checkout", "ชำระเงิน")}</h2>
      <form
        className="detail"
        onSubmit={(e) => {
          e.preventDefault();
          act(
            "checkout",
            {
              ...Object.fromEntries(new FormData(e.target)),
              province,
              code,
              method,
              locale: t("en", "th"),
              gift,
              total: q.total,
            },
            (r) => {
              coupon("");
              if (r.url) location.href = r.url;
              else go("order/" + r.id);
            },
          );
        }}
      >
        <div>
          <h3>{t("Delivery in Thailand", "จัดส่งในประเทศไทย")}</h3>
          <AddressSearch t={t} set={set} />
          {addresses.length > 0 && (
            <select
              aria-label="Saved address"
              value={addressIndex}
              onChange={(e) => {
                choose(+e.target.value);
                set(addresses[e.target.value]?.province || "");
              }}
            >
              {addresses.map((a, i) => (
                <option key={a.id} value={i}>
                  {a.name} • {a.address}
                </option>
              ))}
            </select>
          )}
          {[
            "name",
            "email",
            "phone",
            "address",
            "province",
            "zip",
            "billing",
            "note",
          ].map((k, i) => (
            <label key={k}>
              {t(
                [
                  "Full name",
                  "Email",
                  "Phone",
                  "House, road, subdistrict, district",
                  "Province",
                  "Postcode",
                  "Billing address (optional)",
                  "Notes (optional)",
                ][i],
                [
                  "ชื่อ",
                  "อีเมล",
                  "โทรศัพท์",
                  "ที่อยู่ ตำบล อำเภอ",
                  "จังหวัด",
                  "รหัสไปรษณีย์",
                  "ที่อยู่ออกใบเสร็จ",
                  "หมายเหตุ",
                ][i],
              )}
              <input
                name={k}
                type={i === 1 ? "email" : "text"}
                required={i < 6}
                key={addressIndex + "-" + k}
                defaultValue={k === "email" ? d.user?.email : address?.[k]}
                pattern={i === 5 ? "[0-9]{5}" : undefined}
                onChange={i === 4 ? (e) => set(e.target.value) : undefined}
              />
            </label>
          ))}
        </div>
        <div className="panel">
          <h3>{t("Your order", "คำสั่งซื้อ")}</h3>
          {q && <Summary o={q} t={t} />}
          <input
            placeholder={t("Coupon code", "รหัสส่วนลด")}
            value={code}
            onChange={(e) => coupon(e.target.value)}
          />
          <input
            value={gift}
            onChange={(e) => credit(e.target.value)}
            placeholder={t("Gift card", "บัตรของขวัญ")}
          />
          {error}
          <h3>{t("Payment", "การชำระเงิน")}</h3>
          {[
            [
              d.stripe,
              "Stripe",
              "Stripe · Card" +
                (d.promptpay ? " / PromptPay" : "") +
                (d.live ? "" : " (test)"),
            ],
            [d.cfg.cod, "COD", t("Cash on delivery", "เก็บเงินปลายทาง")],
            [d.cfg.bank, "Bank", t("Bank transfer", "โอนเงิน")],
            [
              !d.live,
              "Demo",
              t("Simulate payment • no charge", "จำลองการจ่ายเงิน"),
            ],
          ].map(([visible, key, title]) =>
            visible ? (
              <label key={key} className="payOption">
                <input
                  type="radio"
                  name="payment"
                  checked={method === key}
                  onChange={() => pay(key)}
                />
                {title}
              </label>
            ) : null,
          )}
          {!method && (
            <p>Payment methods unavailable. Please contact the store.</p>
          )}
          <label>
            <input type="checkbox" name="terms" required />
            {t("I agree to the ", "ยอมรับ")}
            {d.pages.some((x) => x.id === "terms") ? (
              <a
                className="underline"
                href={t("/en/terms", "/th/terms")}
                target="_blank"
                rel="noopener"
              >
                {t("terms", "เงื่อนไข")}
              </a>
            ) : (
              t("terms", "เงื่อนไข")
            )}
          </label>
          <button
            className="btn wide"
            disabled={!q || busy || (!method && q.total > 0)}
          >
            {method === "Stripe" && q?.total > 0
              ? t("Continue to Stripe", "ไปที่ Stripe")
              : t("Place order", "สั่งซื้อ")}{" "}
            {q && money(q.total)}
          </button>
        </div>
      </form>
    </section>
  );
}
function Order({ d, t, act, o, admin, load, toast }) {
  useEffect(() => {
    if (!o || admin || o.stage !== "Pending") return;
    const timer = setInterval(() => {
      if (!document.hidden) load().catch(() => {});
    }, 12000);
    return () => clearInterval(timer);
  }, [o?.stage, o?.id, admin]);
  if (!o) return <section>Order unavailable</section>;
  const next = {
    Pending: "Confirmed",
    Confirmed: "Processing",
    Processing: "Packed",
    Packed: "Shipped",
    Shipped: "Delivered",
    "Return requested": "Returned",
  }[o.stage];
  const change = (next, extra) => act("order", { id: o.id, next, ...extra });
  return (
    <div className="invoice narrow panel">
      <small>
        {d.cfg.brand} · {!o.live && "TEST ·"}{" "}
        {new Date(o.date).toLocaleString(thLocale(t))}
      </small>
      <h3>{o.id}</h3>
      <b>
        <span className={"statusTag " + o.stage}>
          {t(o.stage, labels[o.stage] || o.stage)}
        </span>{" "}
        · {o.method} · {t(o.payment, labels[o.payment] || o.payment)}
      </b>
      <p>
        {o.name} · {o.phone}
        <br />
        {o.address}, {o.province} {o.zip}
        <br />
        {o.billing} {o.note}
      </p>
      <Summary o={o} t={t} />
      <p>{o.history.map((h) => h.stage + " · " + h.payment).join(" → ")}</p>
      {o.stage === "Pending" && (
        <p>
          {o.method === "Stripe" && o.payment !== "Paid"
            ? t("Waiting for payment", "รอชำระเงิน")
            : o.method === "Bank" && !o.slip
              ? t("Please upload your bank transfer slip", "โปรดอัปโหลดสลิป")
              : t("Awaiting store approval", "รอการยืนยันจากร้านค้า")}
        </p>
      )}
      {["Rejected", "Cancelled", "Returned"].includes(o.stage) &&
        o.payment === "Paid" && <p>Refund required</p>}
      {o.tracking && (
        <h3>
          Tracking ·{" "}
          {d.cfg.trackingBase ? (
            <a
              target="_blank"
              rel="noopener noreferrer"
              href={d.cfg.trackingBase + encodeURIComponent(o.tracking)}
            >
              {o.tracking} ↗
            </a>
          ) : (
            o.tracking
          )}
        </h3>
      )}
      {o.refunded > 0 && <p>Refunded {money(o.refunded)}</p>}
      {o.reason && (
        <p>
          {t("Reason", "เหตุผล")} · {o.reason}
        </p>
      )}
      <div className="noPrint">
        <div className="tools">
          <a
            className="btn"
            href={"/api/invoice/" + o.id + "?lang=" + t("en", "th")}
          >
            {t("Download PDF", "ดาวน์โหลด PDF")}
          </a>
          <button className="outline" onClick={() => window.print()}>
            {t("Print / Save PDF", "พิมพ์ / PDF")}
          </button>
          {o.stage === "Pending" &&
          o.method === "Stripe" &&
          o.payment !== "Paid" ? (
            admin ? (
              <span>Awaiting Stripe payment</span>
            ) : (
              <a href={o.url}>Resume Stripe</a>
            )
          ) : (
            ["Pending", "Confirmed", "Processing"].includes(o.stage) && (
              <button onClick={() => confirm("Cancel?") && change("Cancelled")}>
                {t("Cancel", "ยกเลิก")}
              </button>
            )
          )}
          {admin && o.stage === "Pending" && (
            <button
              className="outline"
              onClick={() => {
                const reason = prompt("Reason visible to the customer");
                if (reason?.trim()) change("Rejected", { reason });
              }}
            >
              Reject order
            </button>
          )}
          {admin &&
            next &&
            !(
              o.stage === "Pending" &&
              ((o.method === "Stripe" && o.payment !== "Paid") ||
                (o.method === "Bank" && !o.slip))
            ) && (
              <button
                className="btn"
                onClick={() =>
                  confirm("Confirm " + next + "?") &&
                  change(next, {
                    tracking:
                      next === "Shipped" ? prompt("Tracking number") : "",
                  })
                }
              >
                {next === "Confirmed"
                  ? o.method === "Bank"
                    ? "Verify transfer & confirm"
                    : "Confirm order"
                  : next === "Delivered" && o.method === "COD"
                    ? "Delivered & collected"
                    : next}
              </button>
            )}
          {admin &&
            ["Cancelled", "Rejected", "Returned"].includes(o.stage) &&
            d.rights.includes("Refund") &&
            [
              "Paid",
              "Partially refunded",
              "Simulated",
              "Refund failed",
              "Refund canceled",
            ].includes(o.payment) && (
              <>
                <button
                  className="outline"
                  onClick={() => {
                    const amount = Number(
                      prompt(
                        "Refund amount in THB. For cash or transfer, return funds externally first.",
                      ),
                    );
                    if (
                      amount > 0 &&
                      confirm("Confirm " + money(amount) + " refund?")
                    )
                      change("Refund", { amount });
                  }}
                >
                  Partial refund
                </button>
                <button
                  onClick={() =>
                    confirm(
                      "Refund? Manual payments must be returned separately.",
                    ) && change("Refund")
                  }
                >
                  Refund
                </button>
              </>
            )}
          {!admin && o.stage === "Delivered" && (
            <button
              onClick={() =>
                change("Return requested", { reason: prompt("Reason") })
              }
            >
              {t("Request return", "ขอคืนสินค้า")}
            </button>
          )}
        </div>
        {!admin &&
          o.stage === "Delivered" &&
          d.user &&
          o.items.map((i) => (
            <form
              key={i.sku}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.target;
                const file = form.querySelector("input[type=file]").files[0];
                let image;
                if (file) {
                  if (file.size > 3000000) return toast("Maximum 3 MB");
                  image = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.readAsDataURL(file);
                  });
                }
                act(
                  "review",
                  {
                    order: o.id,
                    image,
                    id: i.id,
                    ...Object.fromEntries(new FormData(e.target)),
                  },
                  null,
                  "Submitted",
                );
              }}
            >
              {i.name}
              <select name="rating">
                {[5, 4, 3, 2, 1].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input name="text" required />
              <input type="file" accept="image/*" />
              <button>{t("Submit review", "ส่งรีวิว")}</button>
            </form>
          ))}
        {o.method === "Bank" && o.stage === "Pending" && !admin && (
          <label>
            {d.cfg.bank} · Upload transfer slip
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                upload(e.target.files[0], o.id)
                  .then(() => load())
                  .catch((e) => toast(e.message))
              }
            />
          </label>
        )}
        {o.slip && <a href={o.slip}>View slip</a>}
        <button onClick={() => load()}>↻ {t("Refresh", "รีเฟรช")}</button>
      </div>
    </div>
  );
}
function thLocale(t) {
  return t("en-GB", "th-TH");
}
