const names = ["Anika", "Meera", "Kavya", "Tara", "Noor"];
const colors = [
  "Ruby",
  "Jade",
  "Pearl",
  "Saffron",
  "Rose",
  "Ruby",
  "Jade",
  "Pearl",
  "Midnight",
];
export const products = Array.from({ length: 50 }, (_, i) => {
  const bag = i >= 25,
    k = i % 25,
    img = bag ? 5 + (k % 4) : k % 5,
    kind = bag ? "Bags" : "Sarees",
    type = (
      bag
        ? ["Potli", "Clutch", "Tote", "Shoulder"]
        : ["Banarasi", "Silk", "Handloom", "Cotton", "Festive"]
    )[img - (bag ? 5 : 0)];
  const name =
    names[Math.floor(k / 5)] +
    " " +
    colors[img] +
    " " +
    type +
    (bag ? " bag" : " saree") +
    (bag && k % 5 === 4 ? " II" : "");
  return {
    id: "HL" + (101 + i),
    name,
    thai:
      (bag ? "กระเป๋า" : "ส่าหรี") +
      " " +
      [
        "สีแดง",
        "สีเขียว",
        "สีงาช้าง",
        "สีเหลือง",
        "สีชมพู",
        "สีแดง",
        "สีเขียว",
        "สีครีม",
        "สีน้ำเงิน",
      ][img] +
      " " +
      type +
      " " +
      (i + 1),
    kind,
    type,
    video: [0, 1, 2, 25, 26, 27].includes(i) ? "/film" + img + ".mp4" : "",
    price: (bag ? 1290 : 3290) + k * 80,
    was: i % 3 ? 0 : (bag ? 1890 : 4290) + k * 80,
    images: ["/" + img + ".webp"],
    color: colors[img],
    fabric: bag ? "Brocade" : "Silk blend",
    care: "Dry clean only · Store away from direct sunlight",
    careTh: "ซักแห้งเท่านั้น เก็บให้พ้นแสงแดด",
    description: bag
      ? "A compact companion for evening occasions. Ornate textile detailing and a softly structured silhouette."
      : "A fluid drape framed with delicate woven details. Style with gold jewellery for an evening celebration.",
    descriptionTh: bag
      ? "กระเป๋าผ้าดีไซน์ประณีตสำหรับงานพิเศษ"
      : "ส่าหรีเนื้อนุ่มพร้อมลวดลายทอที่ประณีต เหมาะสำหรับโอกาสพิเศษ",
    size: bag ? "22 × 16 cm" : "5.5 m",
    featured: k < 6,
    active: true,
    variants: [
      {
        sku: "HL" + (101 + i) + "-A",
        label: "Classic",
        th: "คลาสสิก",
        stock: 10,
        extra: 0,
      },
      {
        sku: "HL" + (101 + i) + "-B",
        label: "Gift box",
        th: "กล่องของขวัญ",
        stock: 3,
        extra: 150,
      },
    ],
  };
});
export const settings = {
  brand: "Hnnan Loom",
  logo: "/logo.png",
  notice: "Complimentary delivery across Thailand on orders over ฿3,000",
  noticeTh: "จัดส่งฟรีทั่วประเทศไทยเมื่อซื้อครบ ฿3,000",
  hero: "Woven in India.\nWorn with grace.",
  heroTh: "เสน่ห์แห่งอินเดีย\nสง่างามทุกครั้งที่สวมใส่",
  slides: "/hero.webp,/1.webp,/5.webp",
  sections:
    "Hero,Categories,New,Sarees,Reels,Bags,Story,Lookbook,Reviews,Journal,Newsletter",
  shipping: 90,
  free: 3000,
  tax: 0,
  cod: true,
  bank: "",
  email: "",
  line: "",
  instagram: "",
  accent: "#691c32",
  zones: "{}",
};
export const pages = [
  [
    "about",
    "Our story",
    "เรื่องราวของเรา",
    "Hnnan Loom brings Indian sarees and handmade bags to Thailand. Discover the collection through its colours, drapes and details.",
    "Hnnan Loom นำเสนอส่าหรีและกระเป๋าแฮนด์เมดจากอินเดียสู่ประเทศไทย",
  ],
  [
    "care",
    "Caring for silk",
    "การดูแลผ้าไหม",
    "Check the garment label before cleaning. Store your saree loosely folded in a dry cotton cover.",
    "อ่านฉลากก่อนทำความสะอาด เก็บส่าหรีในถุงผ้าฝ้ายที่แห้ง",
  ],
  [
    "style",
    "An evening in ruby",
    "ค่ำคืนสีทับทิม",
    "Pair a ruby drape with a pearl-handled potli. Let the embroidered border take centre stage.",
    "จับคู่ส่าหรีสีแดงกับกระเป๋าหูหิ้วมุก",
  ],
  [
    "shipping",
    "Shipping",
    "การจัดส่ง",
    "Enter your province at checkout to see delivery charges.",
    "กรอกจังหวัดเพื่อดูค่าจัดส่ง",
  ],
  ...[
    "Privacy",
    "Terms",
    "Returns",
    "Cookies",
    "FAQ",
    "Craftsmanship",
    "Artisans",
    "Measurements",
    "Gift guide",
  ].map((s, i) => [
    s.toLowerCase().replace(" ", "-"),
    s,
    [
      "ความเป็นส่วนตัว",
      "เงื่อนไข",
      "การคืนสินค้า",
      "คุกกี้",
      "คำถามที่พบบ่อย",
      "งานฝีมือ",
      "ช่างฝีมือ",
      "ขนาด",
      "คู่มือของขวัญ",
    ][i],
    "Demo • Contact us for details before ordering.",
    "ตัวอย่าง • โปรดติดต่อเราก่อนสั่งซื้อ",
  ]),
].map(([id, title, thai, body, bodyTh], i) => ({
  id,
  title,
  thai,
  body,
  bodyTh,
  image: "/" + (i % 9) + ".webp",
  blog: i === 1 || i === 2,
}));
