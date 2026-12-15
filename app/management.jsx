import { useState } from "react";
import { labels } from "../lib/labels.mjs";
export function Translations({ d, act }) {
  const [changes, set] = useState({ ...labels, ...d.cfg.dictionary }),
    [q, filter] = useState("");
  const missing = d.products.filter(
    (x) =>
      !x.thai ||
      !x.descriptionTh ||
      !x.altThai ||
      x.variants.some((v) => !v.th),
  );
  return (
    <div className="panel">
      <h3>English → ไทย</h3>
      <details>
        <summary>{missing.length} products need Thai content</summary>
        {missing.map((x) => (
          <p key={x.id}>
            {x.id} · {x.name}
          </p>
        ))}
      </details>
      <input
        placeholder="Search label"
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      <button
        className="btn"
        onClick={() => act("translate", { value: changes }, null, "Saved")}
      >
        Save dictionary
      </button>
      <div className="fields">
        {Object.entries(changes)
          .filter(([k, v]) => (k + v).toLowerCase().includes(q.toLowerCase()))
          .map(([k, v]) => (
            <label key={k}>
              {k}
              <input
                value={v}
                onChange={(e) => set({ ...changes, [k]: e.target.value })}
              />
            </label>
          ))}
      </div>
    </div>
  );
}
export function MediaGrid({ d, act, toast }) {
  const [q, filter] = useState("");
  return (
    <>
      <input
        placeholder="Search media or alt text"
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="grid">
        {d.library
          .filter((m) =>
            JSON.stringify(m).toLowerCase().includes(q.toLowerCase()),
          )
          .map((m) => (
            <div key={m.id}>
              <img src={m.url} alt={m.alt || ""} />
              <p>
                {m.width} × {m.height} · {Math.round(m.bytes / 1024)} KB
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act(
                    "mediaAlt",
                    { id: m.id, ...Object.fromEntries(new FormData(e.target)) },
                    null,
                    "Saved",
                  );
                }}
              >
                <input name="alt" defaultValue={m.alt} placeholder="Alt EN" />
                <input
                  name="altThai"
                  defaultValue={m.altThai}
                  placeholder="Alt TH"
                />
                <button>Save</button>
              </form>
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(m.url)
                    .then(() => toast("URL copied"))
                }
              >
                Copy URL
              </button>
              <button
                onClick={() =>
                  confirm("Delete unused image?") &&
                  act("mediaDelete", { id: m.id })
                }
              >
                Delete
              </button>
            </div>
          ))}
      </div>
    </>
  );
}
function readCsv(str) {
  const rows = [],
    row = [];
  let field = "",
    quoted = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"') {
      if (quoted && str[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\n")) {
      row.push(field.trim());
      field = "";
      if (ch === "\n") rows.push(row.splice(0));
    } else field += ch;
  }
  if (quoted) throw Error("Unclosed CSV quote");
  if (field || row.length) rows.push([...row, field.trim()]);
  const [header, ...values] = rows;
  if (header.join(",") !== "id,name,thai,kind,type,price,sku,stock,image")
    throw Error("Use the template header");
  return values
    .filter((r) => r.some(Boolean))
    .map((r, i) => {
      if (r.length !== header.length)
        throw Error("Column count on row " + (i + 2));
      return Object.fromEntries(header.map((h, j) => [h, r[j]]));
    });
}
export function Import({ act, toast }) {
  return (
    <details>
      <summary>CSV import · new products</summary>
      <p>
        One variant per new product. Use a public URL from Media. New products
        start hidden until reviewed. Up to 200 rows per batch.
      </p>
      <a className="underline" download href="/catalog.csv">
        Download empty template
      </a>
      <input
        type="file"
        accept=".csv"
        onChange={async (e) => {
          try {
            const rows = readCsv(await e.target.files[0].text());
            if (confirm("Import " + rows.length + " products?"))
              await act("import", { rows }, null, "Imported");
          } catch (error) {
            toast(error.message);
          }
        }}
      />
    </details>
  );
}
