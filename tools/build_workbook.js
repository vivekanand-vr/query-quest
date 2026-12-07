// Builds WORKBOOK.md: every lesson, challenge, hint and solution as one readable Markdown file.
// Usage: node tools/build_workbook.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");

const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "app/worlds.js"), "utf8"), ctx);
for (const f of fs.readdirSync(path.join(ROOT, "app/worlds")).filter((f) => f.endsWith(".js")).sort())
  vm.runInContext(fs.readFileSync(path.join(ROOT, "app/worlds", f), "utf8"), ctx);

const XP = { 1: 10, 2: 20, 3: 35, 4: 60 };
const DIFF = { 1: "Easy", 2: "Medium", 3: "Hard", 4: "Boss" };
const ent = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const dedent = (s) => {
  const lines = String(s).replace(/^\n+|\s+$/g, "").split("\n");
  const ind = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return lines.map((l) => l.slice(ind)).join("\n");
};

function inline(h) {
  return ent(
    h.replace(/<br\s*\/?>/g, "  \n")
      .replace(/<(b|strong)>([\s\S]*?)<\/\1>/g, "**$2**")
      .replace(/<(i|em)>([\s\S]*?)<\/\1>/g, "*$2*")
      .replace(/<code>([\s\S]*?)<\/code>/g, (_, c) => "`" + c.replace(/<[^>]+>/g, "") + "`")
      .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, "[$2]($1)")
      .replace(/<[^>]+>/g, "")
  ).replace(/[ \t]+\n/g, "\n").trim();
}

function md(html, level = 3) {
  if (!html) return "";
  const blocks = [];
  const stash = (s) => `\u0000${blocks.push(s) - 1}\u0000`;
  let h = html
    .replace(/<pre class="sql[^"]*">([\s\S]*?)<\/pre>/g, (_, c) => stash("\n```sql\n" + dedent(ent(c.replace(/<[^>]+>/g, ""))) + "\n```\n"))
    .replace(/<table>([\s\S]*?)<\/table>/g, (_, t) => {
      const rows = [...t.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => inline(c[1]).replace(/\|/g, "\\|").replace(/\n/g, " ")));
      if (!rows.length) return "";
      const out = ["| " + rows[0].join(" | ") + " |", "|" + rows[0].map(() => "---").join("|") + "|", ...rows.slice(1).map((r) => "| " + r.join(" | ") + " |")];
      return stash("\n" + out.join("\n") + "\n");
    })
    .replace(/<div class="(tip|warn|info)">([\s\S]*?)<\/div>/g, (_, k, c) => {
      const icon = { tip: "💡", warn: "⚠️", info: "ℹ️" }[k];
      return stash("\n> " + icon + " " + md(c).trim().split("\n").join("\n> ") + "\n");
    })
    .replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => `\n${"#".repeat(level)} ${inline(t)}\n`)
    .replace(/<h3>([\s\S]*?)<\/h3>/g, (_, t) => `\n${"#".repeat(level + 1)} ${inline(t)}\n`)
    .replace(/<li>([\s\S]*?)<\/li>/g, (_, t) => `\n- ${inline(t)}`)
    .replace(/<\/?(ul|ol)>/g, "\n")
    .replace(/<p>([\s\S]*?)<\/p>/g, (_, t) => `\n${inline(t)}\n`);
  h = inline(h.replace(/\u0000(\d+)\u0000/g, (m) => m)); // inline formatting on the rest
  h = h.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
  for (let k = 0; k < 2; k++) h = h.replace(/(\n- [^\n]*)\n[ \t]*\n(?=- )/g, "$1\n"); // tight lists
  return h.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

const W = ctx.SQLG.worlds;
const total = W.reduce((s, w) => s + w.challenges.length, 0);
let out = `# SQL Ground: Workbook

All ${W.length} worlds and ${total} challenges in one file, with hints and every solution folded away.
Generated from \`app/worlds/*.js\` by \`node tools/build_workbook.js\`. Play the interactive version in **play.html**.

Try each challenge yourself first (in play.html or any SQLite tool with \`data/shopverse.db\`), and only then open the solutions.

## Contents
${W.map((w) => `- [World ${w.id}: ${w.title}](#world-${w.id}) (${w.challenges.length} challenges)`).join("\n")}

`;
for (const w of W) {
  out += `\n---\n\n<a id="world-${w.id}"></a>\n## World ${w.id}: ${w.icon} ${w.title}\n\n*${w.tagline}*\n\n**Keywords:** ${(w.keywords || []).map((k) => "`" + k + "`").join(" ")}\n\n### 📖 Lesson\n\n${md(w.lesson, 4)}\n### 🎯 Challenges\n`;
  w.challenges.forEach((c, i) => {
    out += `\n#### ${w.id}.${i + 1} ${c.title}  ·  ${DIFF[c.difficulty]} (${XP[c.difficulty]} XP)\n\n${md(c.prompt)}`;
    if (c.ordered) out += `\n*Row order matters.*\n`;
    if (c.setup) out += `\nSetup that runs first:\n\n\`\`\`sql\n${dedent(c.setup)}\n\`\`\`\n`;
    if (c.check) out += `\nChecked afterwards with:\n\n\`\`\`sql\n${dedent(c.check)}\n\`\`\`\n`;
    const hints = [].concat(c.hint || []);
    hints.forEach((h, j) => (out += `\n<details><summary>💡 Hint${hints.length > 1 ? " " + (j + 1) : ""}</summary>\n\n${md(h)}\n</details>\n`));
    out += `\n<details><summary>✅ Solution${c.solutions.length > 1 ? "s (" + c.solutions.length + " ways)" : ""}</summary>\n`;
    c.solutions.forEach((s, j) => {
      out += `\n**Way ${j + 1}${s.label ? ": " + s.label : ""}**\n\n\`\`\`sql\n${dedent(s.sql)}\n\`\`\`\n`;
      if (s.note) out += `\n${md(s.note)}`;
    });
    if (c.explain) out += `\n${md(c.explain)}`;
    out += `\n</details>\n`;
  });
}
fs.writeFileSync(path.join(ROOT, "WORKBOOK.md"), out);
console.log(`WORKBOOK.md written: ${W.length} worlds, ${total} challenges, ${(out.length / 1024).toFixed(0)} KB`);
