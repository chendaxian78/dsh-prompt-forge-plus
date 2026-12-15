import { readFileSync } from "node:fs";

import { parseMarketIndex, marketInstallTarget } from "@deepseek-ai/dsh-plugin-market-index";
const INDEX_URL = "https://chendaxian78.github.io/dsh-prompt-forge-plus/index.json";
const raw = readFileSync(process.argv[2] || new URL("../docs/index.json", import.meta.url), "utf8");
const idx = parseMarketIndex(JSON.parse(raw), INDEX_URL);
console.log("OK format", JSON.parse(raw).format, "| plugins", idx.plugins.length);
for (const p of idx.plugins) {
  console.log(`${p.name} — ${p.title?.zh || p.title?.en} | icon ${p.icon}`);
  for (const v of p.versions) {
    const t = marketInstallTarget(p.name, v);
    console.log(`   ${v.version} ${v.source.type} → ${t.spec}`);
  }
}
