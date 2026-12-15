/**
 * Build the DSH plugin-market index for this package.
 *
 *   node scripts/build-index.mjs            # npm source, reads live registry
 *   node scripts/build-index.mjs --git      # git source, pinned to HEAD
 *
 * Output: docs/index.json, served next to docs/icons/ so the relative icon
 * path resolves from any static host. No dependencies: the official generator
 * needs a pnpm monorepo checkout, this does not.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const useGit = process.argv.includes("--git");

const OWNER = "chendaxian78";
const REPO = "dsh-prompt-forge-plus";
const REPO_URL = `https://github.com/${OWNER}/${REPO}`;
const REGISTRY = "https://registry.npmjs.org";

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

async function getJson(url) {
  const headers = { "user-agent": "dsh-prompt-forge-plus/index-builder" };
  if (process.env.GITHUB_TOKEN && url.includes("api.github.com")) {
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) return null;
  return res.json();
}

/* ---------- versions ---------- */

const versions = [];
let weekly = null;

if (useGit) {
  const commit = git(["rev-parse", "HEAD"]);
  const timestamp = Number(git(["log", "-1", "--format=%ct"]));
  versions.push({
    version: pkg.version,
    publishTimestamp: timestamp,
    source: { type: "git", url: REPO_URL, commit },
  });
} else {
  const meta = await getJson(`${REGISTRY}/${encodeURIComponent(pkg.name)}`);
  if (!meta) {
    console.error(`not on npm yet: ${pkg.name} — run with --git, or publish first`);
    process.exit(1);
  }
  for (const [version, info] of Object.entries(meta.time || {})) {
    if (!meta.versions?.[version]) continue;
    if (version === "created" || version === "modified") continue;
    versions.push({
      version,
      publishTimestamp: Math.floor(new Date(info).getTime() / 1000),
      source: { type: "npm" },
    });
  }
  weekly = (await getJson(`${REGISTRY}/-/v1/downloads/point/last-week/${pkg.name}`))?.downloads ?? null;
}

versions.sort((a, b) => b.publishTimestamp - a.publishTimestamp);

/* ---------- repo metrics ---------- */

const repo = await getJson(`https://api.github.com/repos/${OWNER}/${REPO}`);
const stars = typeof repo?.stargazers_count === "number" ? repo.stargazers_count : null;

/* ---------- index ---------- */

const plugins = [
  {
    name: pkg.name,
    title: { en: "Prompt Forge", zh: "提示词锻造" },
    description: {
      en: "One click in the composer: rewrite a short draft into a complete requirement, using the session history, the project and the model you are about to send to.",
      zh: "输入框里一键把短草稿改写成完整需求：读会话上下文、项目上下文，用你即将发送的那款模型。返工、纠偏、追问都按需处理。",
    },
    icon: "icons/dsh-prompt-forge-plus.svg",
    author: "chendaxian78",
    homepage: `${REPO_URL}#readme`,
    repository: { url: REPO_URL },
    metadata: {
      category: "prompts",
      labels: ["composer", "chinese", "context-aware"],
      /* The validator wants a finite number when the key is present, so an
       * unavailable metric is omitted rather than sent as null. */
      sortKeys: {
        ...(typeof weekly === "number" ? { npm_weekly_downloads: weekly } : {}),
        ...(typeof stars === "number" ? { github_stars: stars } : {}),
      },
    },
    versions,
  },
];

const index = {
  format: 1,
  title: { en: "chendaxian78 plugins", zh: "chendaxian78 插件" },
  description: {
    en: "Small, opinionated DSH plugins by chendaxian78.",
    zh: "chendaxian78 自用的 DSH 插件。",
  },
  metadata: {
    categories: {
      prompts: { title: { en: "Prompting", zh: "提示词" } },
    },
    labels: {
      composer: { title: { en: "Composer", zh: "输入框" } },
      chinese: { title: { en: "Chinese-first", zh: "中文优先" } },
      "context-aware": { title: { en: "Context aware", zh: "读上下文" } },
    },
    sortKeys: {
      npm_weekly_downloads: { title: { en: "Weekly downloads", zh: "周下载" }, order: "desc" },
      github_stars: { title: { en: "GitHub stars", zh: "GitHub 星标" }, order: "desc" },
    },
  },
  plugins,
};

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "index.json"), `${JSON.stringify(index, null, 2)}\n`, "utf8");
writeFileSync(join(OUT, ".nojekyll"), "", "utf8");

const v = versions[0];
console.log(`wrote docs/index.json — ${pkg.name}@${v.version} via ${v.source.type}` +
  `${useGit ? ` (${v.source.commit.slice(0, 7)})` : ""}` +
  `${weekly === null ? "" : `, ${weekly} weekly downloads`}` +
  `${stars === null ? "" : `, ${stars} stars`}`);