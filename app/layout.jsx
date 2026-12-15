import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/noto-sans-thai/thai-400.css";
import "./style.css";
export const metadata = {
  title: "Hnnan Loom • Elegance of Sarees",
  description: "Indian sarees and handcrafted bags in Thailand",
  icons: { icon: "/logo.png" },
};
export default function Root({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
