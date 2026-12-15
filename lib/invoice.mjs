import PDF from "pdfkit";
import path from "node:path";
export function invoice(o, th, brand) {
  const doc = new PDF({ size: "A4", margin: 50 });
  const data = [];
  const result = new Promise((resolve, reject) => {
    doc.on("data", (x) => data.push(x));
    doc.on("end", () => resolve(Buffer.concat(data)));
    doc.on("error", reject);
  });
  for (const script of ["thai", "latin"])
    doc.registerFont(
      script,
      path.join(
        process.cwd(),
        "lib/fonts",
        "noto-sans-thai-" + script + "-400-normal.woff",
      ),
    );
  const t = (a, b) => (th ? b : a);
  const text = (s, size = 12) => {
    const runs = String(s).match(/[\u0E00-\u0E7F]+|[^\u0E00-\u0E7F]+/gu) || [];
    runs.forEach((x, i) =>
      doc
        .font(/[\u0E00-\u0E7F]/u.test(x) ? "thai" : "latin")
        .fontSize(size)
        .text(x, { continued: i < runs.length - 1 }),
    );
    doc.moveDown(0.45);
  };
  doc.fillColor("#68152b");
  text(brand, 26);
  text(
    (o.live ? t("Receipt", "ใบรับเงิน") : t("Demo invoice", "ใบแจ้งหนี้ตัวอย่าง")) +
      "  /  " +
      o.id,
    15,
  );
  doc.fillColor("#392821");
  text(
    new Date(o.date).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" }) +
      "  /  " +
      o.method +
      "  /  " +
      o.payment,
  );
  text(o.name + "  " + o.phone);
  text(o.address + " " + o.province + " " + o.zip);
  if (o.billing) text(t("Billing", "ที่อยู่เรียกเก็บเงิน") + "  " + o.billing);
  doc.moveDown();
  for (const i of o.items)
    text(
      t(i.name, i.thai) +
        "  " +
        i.sku +
        "  " +
        i.label +
        "  " +
        i.qty +
        " x " +
        i.price +
        " = " +
        i.qty * i.price +
        " THB",
    );
  doc.moveDown();
  if (o.credit) text("Gift card -" + o.credit + " THB");
  if (o.taxIncluded) text("Tax included");
  if (o.refunded) text("Refunded " + o.refunded + " THB");
  ["subtotal", "discount", "shipping", "tax", "total"].forEach((k, i) =>
    text(
      t(k, ["ยอดรวม", "ส่วนลด", "ค่าจัดส่ง", "ภาษี", "ยอดชำระ"][i]) +
        "     " +
        o[k] +
        " THB",
      i === 4 ? 18 : 12,
    ),
  );
  doc.end();
  return result;
}
