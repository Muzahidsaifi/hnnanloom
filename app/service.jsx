import { useState } from "react";
export function Tracking({ act, t, d }) {
  const [step, set] = useState(null),
    [result, show] = useState(null);
  if (d.mailMode === "Off") return null;
  return (
    <section className="narrow">
      <h2>{t("Track a guest order", "ติดตามคำสั่งซื้อ")}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.target));
          if (!step)
            act(
              "trackingCode",
              { ...fields, th: t(false, true) },
              () => set(fields),
              t("Check the email used at checkout", "ตรวจสอบอีเมล"),
            );
          else
            act("tracking", { ...step, ...fields }, (r) => {
              show(r);
              set(null);
            });
        }}
      >
        {step ? (
          <input
            name="otp"
            autoComplete="one-time-code"
            placeholder="OTP"
            required
          />
        ) : (
          <>
            <input required name="id" placeholder="HL-…" />
            <input name="email" required type="email" placeholder="Email" />
          </>
        )}
        <button className="btn">
          {step ? t("Verify", "ยืนยัน") : t("Send code", "ส่งรหัส")}
        </button>
        {step && (
          <button type="button" onClick={() => set(null)}>
            Reset
          </button>
        )}
      </form>
      {result && (
        <div className="panel">
          <b>{result.id}</b>
          <p>
            {result.stage} · {result.payment}
          </p>
          <p>{result.tracking}</p>
        </div>
      )}
    </section>
  );
}
export function FAQ({ entry, t }) {
  const [term, set] = useState("");
  const items = t(entry.body, entry.bodyTh)
    .split("\n")
    .map((line) => line.split("|"))
    .filter((row) => row.join(" ").toLowerCase().includes(term.toLowerCase()));
  return (
    <div>
      <input
        value={term}
        onChange={(e) => set(e.target.value)}
        placeholder={t("Search questions", "ค้นหาคำถาม")}
      />
      {items.map(([group, question, answer], i) =>
        question ? (
          <details key={i}>
            <summary>
              {group} · {question}
            </summary>
            <p>{answer}</p>
          </details>
        ) : (
          <p key={i}>{group}</p>
        ),
      )}
    </div>
  );
}
export function Launch({ d, go }) {
  const checks = [
    [
      "Inventory",
      d.products.some((p) => p.active && p.variants.some((v) => v.stock)),
    ],
    ["Contact", d.cfg.email],
    ["Email OTP", ["Resend", "SMTP"].includes(d.mailMode)],
    ["Stripe", d.stripe],
    ["Staff MFA", d.user.mfa],
    ...["terms", "shipping", "returns", "privacy", "cookies"].map((id) => [
      id,
      d.pages.some((x) => x.id === id && !x.draft && x.body && x.bodyTh),
    ]),
  ];
  return (
    <details open={!d.products.length} className="panel">
      <summary>
        Launch checks · {checks.filter((x) => x[1]).length}/{checks.length}
      </summary>
      {checks.map(([k, v]) => (
        <div key={k} className="row line">
          {k}
          <b>{v ? "Configured" : "Required"}</b>
        </div>
      ))}
      <button onClick={() => go("profile")} className="underline">
        Set up authenticator
      </button>
      <p>
        Settings presence only. Test payments, delivery and email on your
        merchant account.
      </p>
    </details>
  );
}
