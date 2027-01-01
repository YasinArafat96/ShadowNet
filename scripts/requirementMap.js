// Finds every REQUIREMENT / FEATURE / EXTRA comment and writes REQUIREMENTS_MAP.md
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const hits = {};
for (const f of ['server', 'shared', 'client/src'].flatMap((d) => readdirSync(d, { recursive: true }).map((x) => `${d}/${x}`.replaceAll('\\', '/'))).filter((f) => /\.(js|jsx|css)$/.test(f) && !f.includes('node_modules'))) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const [, kind, nums] of line.matchAll(/\b(REQUIREMENT|FEATURE|EXTRA) (\d+(?: \+ \d+)*)/g)) for (const n of nums.split(' + ')) ((hits[kind] ??= {})[n] ??= []).push([f, i + 1, line.replace(/[╔╗║╚╝│┌┐└┘─═*/<>{}]/g, '').trim().replace(/\s{2,}/g, ' ')]);
  });
}
let md = '# Where each requirement is in the code\n\nMade by `npm run map`. In VS Code press Ctrl+Shift+F and search for `REQUIREMENT 5`, `FEATURE 2` and so on.\n';
for (const [kind, title] of [['REQUIREMENT', 'Requirements from the PDF'], ['FEATURE', 'Features from the project document'], ['EXTRA', 'Extra features']]) {
  md += `\n## ${title}\n`;
  for (const n of Object.keys(hits[kind] ?? {}).sort((a, b) => a - b)) md += `\n**${kind} ${n}**\n\n` + hits[kind][n].map(([f, l, t]) => `- \`${f}:${l}\` ${t}`).join('\n') + '\n';
}
writeFileSync('REQUIREMENTS_MAP.md', md);
for (const k in hits) console.log(k, Object.keys(hits[k]).join(' '));
