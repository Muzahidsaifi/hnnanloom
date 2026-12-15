export const resources = [
  "Overview",
  "Orders",
  "Products",
  "Inventory",
  "Customers",
  "Coupons",
  "Pages",
  "Media",
  "Reviews",
  "Inbox",
  "Outbox",
  "Settings",
  "Activity",
  "Reports",
  "Gift cards",
  "Translations",
  "Refund",
  "Export",
];
export const defaults = {
  Manager: resources,
  Operations: ["Overview", "Orders", "Products", "Inventory", "Media"],
  Editor: ["Products", "Pages", "Media", "Reviews", "Translations"],
};
export function permissions(user, rules = defaults) {
  if (!user || user.role === "Customer") return [];
  if (user.role === "Owner") return [...resources, "Staff"];
  return rules[user.role] || defaults[user.role] || [];
}
