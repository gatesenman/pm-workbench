// 用同一 AI 评审器（v1.7 评审委员会提示词，temperature 0.2）对旧版/新版样本报告逐章节打分，便于前后对比。
// 用法：set -a; . /workspace/.deepseek.env; set +a; node scripts/score-compare.mjs <旧样本目录> <新样本目录>
import fs from 'fs'; import path from 'path';
import { reviewOutput } from '../src/ai.js';
const KEY = process.env.DEEPSEEK_API_KEY; if (!KEY) { console.log('SKIP: 无 DEEPSEEK_API_KEY'); process.exit(0); }
const settings = { useLLM: true, baseUrl: 'https://api.deepseek.com', apiKey: KEY, model: 'deepseek-chat', priceIn: 2, priceOut: 8, stream: false };
const IDS = ['plan', 'story', 'design', 'dev', 'test'];
const [oldDir, newDir] = process.argv.slice(2);
function sections(md) { const parts = md.split(/^# (\d)\. /m); const o = {}; for (let i = 1; i < parts.length; i += 2) { const k = IDS[Number(parts[i]) - 1]; if (k) o[k] = '# ' + parts[i + 1]; } return o; }
const res = {};
for (const f of fs.readdirSync(newDir).filter((x) => x.endsWith('-项目报告.md'))) {
  const name = f.replace('-项目报告.md', ''); res[name] = {};
  for (const [label, dir] of [['before', oldDir], ['after', newDir]]) {
    const fp = path.join(dir, f); if (!fs.existsSync(fp)) continue; const sec = sections(fs.readFileSync(fp, 'utf8'));
    for (const id of IDS) { if (!sec[id]) continue; const p = { name, requirement: '', outputs: { [id]: { md: sec[id], data: {} } } };
      let r; for (let t = 0; t < 2; t++) { r = await reviewOutput(id, p, settings); if (r.mode === 'llm') break; }
      (res[name][id] ||= {})[label] = r.score; console.log(name, id, label, r.score, r.mode); }
  }
}
for (const n in res) { for (const lb of ['before', 'after']) { const v = IDS.map((i) => res[n][i]?.[lb]).filter((x) => x != null); res[n]['avg_' + lb] = Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10; } }
fs.writeFileSync(path.join(newDir, 'quality-compare-1.7.0.json'), JSON.stringify(res, null, 1)); console.log(JSON.stringify(res));
