import { jobs } from "../lib/worker.mjs";
do {
  console.log(await jobs());
  if (!process.argv.includes("--watch")) break;
  await new Promise((r) => setTimeout(r, 60000));
} while (true);
process.exit();
