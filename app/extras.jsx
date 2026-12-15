import { slots } from "./blocks";
import { useState, useRef } from "react";
import { ArrowRight, Play } from "lucide-react";
export function Reels({ products, t, go }) {
  const [item, set] = useState(null);
  const start = useRef(0);
  const reels = products.filter((p) => p.video);
  if (!reels.length) return null;
  return (
    <section>
      <small>IN MOTION</small>
      <h2>{t("Shop the films", "ช้อปจากวิดีโอ")}</h2>
      <div className="rail">
        {reels.map((p) => (
          <button className="reel" key={p.id} onClick={() => set(p)}>
            <img src={p.images[0]} alt={p.name} />
            <Play />
          </button>
        ))}
      </div>
      {item && (
        <div className="overlay" onClick={() => set(null)}>
          <div
            onTouchStart={(e) => (start.current = e.touches[0].clientY)}
            onTouchEnd={(e) => {
              const diff = start.current - e.changedTouches[0].clientY;
              if (Math.abs(diff) > 50)
                set(
                  reels[
                    (reels.indexOf(item) + reels.length + Math.sign(diff)) %
                      reels.length
                  ],
                );
            }}
            className="movie"
            onClick={(e) => e.stopPropagation()}
          >
            <video
              key={item.id}
              src={item.video}
              controls
              muted
              playsInline
              autoPlay
              loop
            />
            <button className="btn" onClick={() => go("product/" + item.id)}>
              {t(item.name, item.thai)} <ArrowRight />
            </button>
            <button
              aria-label="Next film"
              onClick={() =>
                set(reels[(reels.indexOf(item) + 1) % reels.length])
              }
            >
              ↓
            </button>
            <button onClick={() => set(null)}>{t("Close", "ปิด")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
export function Sections({ data, edit }) {
  const keys = [
    "Hero",
    "Recent",
    "Best",
    "Sale",
    "Hotspots",
    "Categories",
    "New",
    "Sarees",
    "Bags",
    "Story",
    "Lookbook",
    "Reviews",
    "Journal",
    "Newsletter",
    "Reels",
    ...slots,
  ];
  const rows = data.sections
    .split(",")
    .map((k) => k.trim())
    .filter((k) => keys.includes(k));
  const save = (rows) => edit("sections", rows.join(","));
  return (
    <div>
      <h3>Homepage layout</h3>
      {rows.map((k, i) => (
        <div
          key={k}
          className="row line"
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const key = e.dataTransfer.getData("text/plain");
            if (!rows.includes(key)) return;
            const list = rows.filter((x) => x !== key);
            list.splice(i, 0, key);
            save(list);
          }}
        >
          ⠿　{k}
          <div>
            {[-1, 1].map((n) => (
              <button
                key={n}
                disabled={!rows[i + n]}
                onClick={() => {
                  const list = [...rows];
                  list.splice(i, 1);
                  list.splice(i + n, 0, k);
                  save(list);
                }}
              >
                {n === 1 ? "↓" : "↑"}
              </button>
            ))}
            <button onClick={() => save(rows.filter((x) => x !== k))}>
              Hide
            </button>
          </div>
        </div>
      ))}
      {keys
        .filter((k) => !rows.includes(k))
        .map((k) => (
          <button key={k} onClick={() => save([...rows, k])}>
            + {k}
          </button>
        ))}
    </div>
  );
}
