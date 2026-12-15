import { api } from "./api";
import { useEffect, useState } from "react";
export function Privacy({ cfg, t, page }) {
  const [choice, set] = useState(null);
  const key = "loom-consent-v1";
  useEffect(() => {
    set(localStorage.getItem(key) || "ask");
  }, []);
  useEffect(() => {
    if (
      !cfg.analyticsId ||
      choice !== "yes" ||
      !/^G-[A-Z0-9]+$/.test(cfg.analyticsId)
    )
      return;
    const id = cfg.analyticsId;
    window["ga-disable-" + id] = false;
    window.dataLayer ??= [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    if (!document.getElementById("loomStats")) {
      const script = document.createElement("script");
      script.id = "loomStats";
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.append(script);
      window.gtag("js", new Date());
      window.gtag("config", id, {
        send_page_view: false,
        allow_google_signals: false,
      });
    }
    window.gtag("event", "page_view", {
      page_location:
        location.origin +
        "/" +
        (["order", "account", "checkout"].includes(page) ? "private" : page),
    });
  }, [choice, cfg.analyticsId, page]);
  function save(value) {
    if (value === "no") {
      window["ga-disable-" + cfg.analyticsId] = true;
      for (const key of document.cookie
        .split(";")
        .map((c) => c.trim().split("=")[0])
        .filter((k) => k.startsWith("_ga")))
        for (const domain of ["", ";domain=" + location.hostname])
          document.cookie = key + "=;max-age=0;path=/" + domain;
    }
    localStorage.setItem(key, value);
    api("consent", { choice: value }).catch(() => {});
    set(value);
  }
  return (
    <>
      <button className="underline" onClick={() => set("ask")}>
        {t("Cookie preferences", "ตั้งค่าคุกกี้")}
      </button>
      {choice === "ask" && cfg.analyticsId && (
        <div className="consent">
          <p>
            {t(
              "Essential cookies keep your cart and login working. Allow optional shopping analytics?",
              "เราใช้คุกกี้ที่จำเป็นสำหรับบัญชีและถุงสินค้า อนุญาตการวิเคราะห์หรือไม่",
            )}
          </p>
          <button className="outline" onClick={() => save("no")}>
            {t("Essential only", "จำเป็นเท่านั้น")}
          </button>
          <button className="btn" onClick={() => save("yes")}>
            {t("Allow analytics", "อนุญาต")}
          </button>
        </div>
      )}
    </>
  );
}
