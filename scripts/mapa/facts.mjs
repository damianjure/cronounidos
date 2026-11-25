// Mechanical facts per page: route, title, lines, links in/out, RPCs, tables, tests.
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2];
const appDir = path.join(root, "src/app");
const walk = (d, out = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      walk(p, out);
    } else if (/\.(tsx?|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
};
const srcFiles = walk(path.join(root, "src"));
const testFiles = fs.existsSync(path.join(root, "tests"))
  ? walk(path.join(root, "tests"))
  : [];
const read = (f) => fs.readFileSync(f, "utf8");
const srcText = new Map(srcFiles.map((f) => [f, read(f)]));
const testText = new Map(testFiles.map((f) => [f, read(f)]));

const pages = srcFiles.filter(
  (f) => f.startsWith(appDir) && f.endsWith("/page.tsx"),
);
const routeOf = (f) =>
  "/" +
  path
    .relative(appDir, path.dirname(f))
    .split(path.sep)
    .filter((s) => !/^\(.*\)$/.test(s))
    .join("/");
// Route pattern: [id] segments match ${...} or any segment.
const toRegex = (route) =>
  new RegExp(
    "[\"'`]" +
      route
        .split("/")
        .map((s) =>
          /^\[.*\]$/.test(s)
            ? "(\\$\\{[^}]+\\}|[^/\"'`?]+)"
            : s.replace(/[.*+?^${}()|\\]/g, "\\$&"),
        )
        .join("/") +
      "(?:[?\"'`#]|$)",
  );
const rel = (f) => path.relative(root, f);
const dirOf = (f) => path.dirname(f);

const rows = pages
  .map((f) => {
    const route = routeOf(f) === "/" ? "/" : routeOf(f);
    const text = srcText.get(f);
    const own = dirOf(f);
    // Files that belong to this page: same folder, non-page files.
    const ownFiles = srcFiles.filter((g) => dirOf(g) === own);
    const ownText = ownFiles.map((g) => srcText.get(g)).join("\n");
    const title = (text.match(/title:\s*"([^"]+)"/) || [])[1] ?? "";
    const re = toRegex(route);
    const inbound =
      route === "/"
        ? []
        : [...srcText.entries()]
            .filter(([g, t]) => !ownFiles.includes(g) && re.test(t))
            .map(([g]) => rel(g));
    const outbound = [
      ...new Set(
        [...text.matchAll(/href=\{?[`"](\/[a-z0-9\-/]*)/g)].map((m) => m[1]),
      ),
    ];
    const rpcs = [
      ...new Set(
        [...ownText.matchAll(/\.rpc\(\s*"([a-z_0-9]+)"/g)].map((m) => m[1]),
      ),
    ];
    const tables = [
      ...new Set(
        [...ownText.matchAll(/\.from\(\s*"([a-z_0-9]+)"/g)].map((m) => m[1]),
      ),
    ];
    const tests =
      route === "/"
        ? []
        : [...testText.entries()]
            .filter(([, t]) => re.test(t))
            .map(([g]) => rel(g));
    return {
      route,
      file: rel(f),
      title,
      lines: text.split("\n").length,
      inbound,
      outbound,
      rpcs,
      tables,
      tests,
    };
  })
  .sort((a, b) => a.route.localeCompare(b.route));
fs.writeFileSync(process.argv[3], JSON.stringify(rows, null, 1));
console.log(rows.length, "pages");
