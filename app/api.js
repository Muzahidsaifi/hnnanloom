export const money = (n) => "฿" + Number(n).toLocaleString("en-US");
export async function api(action, fields = {}) {
  const r = await fetch("/api/shop", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Loom": "1" },
    body: JSON.stringify({ ...fields, action }),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export function upload(file, order) {
  return new Promise((resolve, reject) => {
    if (!file || file.size > 4000000)
      return reject(Error("Choose an image below 4 MB"));
    const reader = new FileReader();
    reader.onload = () =>
      resolve(api("upload", { data: reader.result, order }));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
