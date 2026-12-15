import { useState, useEffect } from "react";
export function Journal({ posts, stories, t }) {
  const [search, q] = useState(""),
    [group, g] = useState(""),
    [limit, more] = useState(8);
  const list = posts
    .filter(
      (p) =>
        (!group || group === p.category) &&
        [p.title, p.thai, p.body, p.bodyTh, p.author]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(!!b.featured) - Number(!!a.featured) ||
        String(b.publishAt).localeCompare(String(a.publishAt)),
    );
  return (
    <section>
      <h2>{t("Journal", "บทความ")}</h2>
      <div className="fields">
        <input
          value={search}
          placeholder={t("Search articles", "ค้นหาบทความ")}
          onChange={(e) => q(e.target.value)}
        />
        <select onChange={(e) => g(e.target.value)}>
          <option value="">{t("All topics", "ทุกหมวดหมู่")}</option>
          {Array.from(
            new Set(posts.map((p) => p.category).filter(Boolean)),
          ).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {stories(list.slice(0, limit))}
      {list.length > limit && (
        <button onClick={() => more(limit + 8)}>+ {t("More", "เพิ่มเติม")}</button>
      )}
    </section>
  );
}
export function Look({ cfg, products, t, peek }) {
  if (!cfg.lookImage) return null;
  return (
    <section className="detail">
      <div className="scene">
        <img src={cfg.lookImage} alt="Lookbook" />
        {products
          .filter((p) => p.spotlight)
          .map((p) => (
            <button
              key={p.id}
              aria-label={p.name}
              style={{ top: p.spotY + "%", left: p.spotX + "%" }}
              onClick={() => peek(p)}
            >
              +
            </button>
          ))}
      </div>
      <div>
        <small>HNNAN LOOM</small>
        <h2>{t("Shop the look", "เลือกซื้อตามลุค")}</h2>
        {products
          .filter((p) => p.spotlight)
          .map((p) => (
            <button key={p.id} className="item wide" onClick={() => peek(p)}>
              <img src={p.images[0]} alt="" />
              {t(p.name, p.thai)}　↗
            </button>
          ))}
      </div>
    </section>
  );
}
export function FilterShop({
  page,
  t,
  products,
  cards,
  wish,
  reviews,
  best = [],
  recent = [],
  look,
}) {
  const [f, set] = useState({}),
    [limit, show] = useState(12),
    [ready, start] = useState(false);
  useEffect(() => {
    set(Object.fromEntries(new URLSearchParams(location.search)));
    start(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const query = new URLSearchParams(Object.entries(f).filter(([k, v]) => v));
    history.replaceState(
      {},
      "",
      location.pathname + (query.size ? "?" + query : ""),
    );
  }, [f, ready]);
  const change = (k, v) => {
    set({ ...f, [k]: v });
    show(12);
  };
  const scope = products.filter((p) =>
    page === "wishlist"
      ? wish.includes(p.id)
      : page === "sale"
        ? p.was > p.price
        : page === "lookbook"
          ? p.featured
          : page === "best"
            ? best.includes(p.id)
            : page === "recent"
              ? recent.includes(p.id)
              : ["sarees", "bags"].includes(page)
                ? p.kind.toLowerCase() === page
                : true,
  );
  const rank = (list, k) => (list.includes(k) ? list.indexOf(k) : 99999);
  const ratings = {};
  for (const r of reviews.filter((r) => r.approved)) {
    const value = (ratings[r.product] ??= { count: 0, sum: 0 });
    value.count++;
    value.sum += r.rating;
  }
  const stars = (p) =>
    ratings[p.id] ? ratings[p.id].sum / ratings[p.id].count : 0;
  const fields = {
    type: t("All styles", "ทุกแบบ"),
    color: t("Colour", "สี"),
    fabric: t("Fabric", "ผ้า"),
    occasion: t("Occasion", "โอกาส"),
    size: t("Size", "ขนาด"),
  };
  const list = scope.filter(
    (p) =>
      Object.keys(fields).every((k) => !f[k] || p[k] === f[k]) &&
      (!f.min || p.price >= Number(f.min)) &&
      (!f.max || p.price <= Number(f.max)) &&
      (!f.stock || p.variants.some((v) => v.stock)) &&
      (!f.sale || p.was > p.price) &&
      (!f.stars || stars(p) >= +f.stars) &&
      [
        p.name,
        p.thai,
        p.fabric,
        p.color,
        p.type,
        p.tags,
        p.description,
        p.descriptionTh,
        p.id,
        p.kind,
        p.brand,
        p.occasion,
        ...p.variants.map((v) => v.sku),
      ]
        .join(" ")
        .toLowerCase()
        .includes((f.q || "").trim().toLowerCase()),
  );
  const sort = f.sort || page;
  if (sort === "new") list.reverse();
  else if (sort === "rating") list.sort((a, b) => stars(b) - stars(a));
  else if (sort === "best" || sort === "recent") {
    const ids = sort === "best" ? best : recent;
    list.sort((a, b) => rank(ids, a.id) - rank(ids, b.id));
  } else if (sort === "az")
    list.sort((a, b) => t(a.name, a.thai).localeCompare(t(b.name, b.thai)));
  else if (["1", "-1"].includes(sort))
    list.sort((a, b) => (a.price - b.price) * Number(sort));
  return (
    <>
      {page === "lookbook" && look}
      <section>
        <h2>
          {t(
            {
              best: "Best sellers",
              recent: "Recently viewed",
              new: "New arrivals",
            }[page] || page[0].toUpperCase() + page.slice(1),
            {
              sarees: "ส่าหรี",
              bags: "กระเป๋า",
              wishlist: "รายการโปรด",
              sale: "ลดราคา",
              shop: "สินค้าทั้งหมด",
              new: "สินค้าใหม่",
              search: "ค้นหา",
              lookbook: "ลุคบุ๊ก",
              best: "ขายดี",
              recent: "ดูล่าสุด",
            }[page],
          )}{" "}
          <small>{list.length}</small>
        </h2>
        <div className="filters">
          <input
            autoFocus={page === "search"}
            placeholder={t("Search name, SKU, fabric", "ค้นหาสินค้า")}
            value={f.q || ""}
            onChange={(e) => change("q", e.target.value)}
          />
          {Object.entries(fields).map(([k, label]) => (
            <select
              key={k}
              aria-label={label}
              value={f[k] || ""}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">{label}</option>
              {Array.from(new Set(scope.map((p) => p[k]).filter(Boolean))).map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          ))}
          {["min", "max"].map((k) => (
            <input
              key={k}
              type="number"
              min="0"
              value={f[k] || ""}
              placeholder={k + " ฿"}
              onChange={(e) => change(k, e.target.value)}
            />
          ))}
          <select
            value={f.stars || ""}
            onChange={(e) => change("stars", e.target.value)}
          >
            <option value="">{t("Ratings", "คะแนน")}</option>
            {[5, 4, 3, 2, 1].map((x) => (
              <option value={x} key={x}>
                {x} ★ +
              </option>
            ))}
          </select>
          <select
            value={f.sort || ""}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="">{t("Sort", "เรียงลำดับ")}</option>
            <option value="1">฿ ↑</option>
            <option value="-1">฿ ↓</option>
            <option value="new">{t("New", "ใหม่")}</option>
            <option value="best">{t("Best sellers", "ขายดี")}</option>
            <option value="az">A–Z</option>
            <option value="rating">★</option>
          </select>
        </div>
        <div className="tools">
          {["stock", "sale"].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!f[k]}
                onChange={(e) => change(k, e.target.checked ? "1" : "")}
              />
              {k === "stock" ? t("In stock", "มีสินค้า") : t("On sale", "ลดราคา")}
            </label>
          ))}
          <button className="underline" onClick={() => set({})}>
            {t("Clear filters", "ล้างตัวกรอง")}
          </button>
        </div>
        <div className="grid">{cards(list.slice(0, limit))}</div>
        {!list.length && <h3>{t("No pieces found", "ไม่พบสินค้า")}</h3>}
        {limit < list.length && (
          <button className="btn" onClick={() => show(limit + 12)}>
            {t("Show more", "ดูเพิ่มเติม")}
          </button>
        )}
      </section>
    </>
  );
}
