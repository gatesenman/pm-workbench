// 无 UI 样本生成：真实 DeepSeek（若可用）或高质量模板回退。密钥仅来自 DEEPSEEK_API_KEY。
import fs from 'fs'; import path from 'path';
import { runAgent, runClarify } from '../src/pipeline.js';
import { AGENTS } from '../src/agents.js';
import { buildReportMd, buildReportHtml } from '../src/report.js';
import { PRESETS } from '../src/llm.js';
import { reviewOutput, heuristicReview, improveFeedback } from '../src/ai.js';

const KEY = process.env.DEEPSEEK_API_KEY || '';
const outDir = path.resolve('samples'); fs.mkdirSync(outDir, { recursive: true });
const race = (pr, ms, tag) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error(tag + ' timeout')), ms))]);
const settings = { useLLM: !!KEY, preset: 'deepseek', baseUrl: 'https://api.deepseek.com', apiKey: KEY, model: process.env.DEEPSEEK_MODEL || 'deepseek-chat', priceIn: 2, priceOut: 8, stream: process.env.PMW_STREAM === '1' };
const REQS = [
  { name: '中小学作业批改小程序', requirement: '一个面向中小学的作业批改小程序：老师可以布置作业并设置截止时间，学生拍照或在线提交作业，系统用 OCR 识别并对客观题自动批改，老师对主观题进行批注打分，家长可以查看孩子的作业完成情况和错题本，学校管理员可以查看各班级的作业统计数据。' },
  { name: '跨境电商订单与库存管理后台', requirement: '一个跨境电商卖家的订单与库存管理后台：对接亚马逊、Shopee、TikTok Shop 等多平台订单自动同步，支持多仓库（国内仓、海外仓、FBA）库存管理与安全库存预警，订单合并拆分与批量打印面单，采购补货建议，多币种利润报表，以及子账号权限管理。' },
];

async function probe() {
  if (!KEY) return false;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: settings.model, messages: [{ role: 'user', content: '只回复OK' }], max_tokens: 5 }), signal: AbortSignal.timeout(45000) });
      if (r.ok) return true;
      console.log('probe HTTP', r.status, '(retry', i + 1, ')');
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    } catch (e) { console.log('probe err', e.name, '(retry', i + 1, ')'); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  }
  return false;
}

async function one(R) {
  let p = { id: 'x', name: R.name, requirement: R.requirement, outputs: {}, status: {}, tasks: [], log: [], versions: {}, testRuns: {}, decisions: [], clarify: null };
  const metrics = { name: R.name, mode: settings.useLLM ? 'llm' : 'template', agents: {} };
  console.log('\n===', R.name, settings.useLLM ? '(LLM)' : '(template)', '===');
  if (settings.useLLM) {
    try {
      const c = await Promise.race([runClarify(p, settings), new Promise((_, rej) => setTimeout(() => rej(new Error('clarify timeout 120s')), 120000))]);
      const answers = c.questions.map((q) => ({ id: q.id, q: q.question, a: q.default || q.options?.[0] || '按默认假设' }));
      p.clarify = { questions: c.questions, answers, mode: c.mode };
      p.decisions.push({ at: new Date().toISOString(), text: '需求澄清完成（' + answers.length + ' 问，采用默认/首选答案）' });
      console.log(' clarify', c.mode, answers.length, 'qs');
    } catch (e) { console.log(' clarify failed → disable LLM for rest', e.message); settings.useLLM = false; }
  }
  for (const a of AGENTS) {
    const t0 = Date.now();
    process.stdout.write(`  ${a.id}... `);
    let live = '';
    let out; try { out = await Promise.race([runAgent(a.id, p, settings, '', { onDelta: (d, att, n) => { if (!n) live += d; } }), new Promise((_, rej) => setTimeout(() => rej(new Error('agent timeout')), 360000))]);
      if (out.mode === 'template' && settings.useLLM && /LLM 失败|terminated|网络/.test(out.note || '')) {
        console.log('retry…'); await new Promise((r) => setTimeout(r, 2500));
        out = await Promise.race([runAgent(a.id, p, settings, '', {}), new Promise((_, rej) => setTimeout(() => rej(new Error('agent timeout')), 360000))]);
      }
    } catch (e) { console.log('FAIL', e.message, '→ template'); const s2 = { ...settings, useLLM: false }; out = await runAgent(a.id, p, s2, ''); }
    let first = null;
    if (a.id !== 'accept') { try { out.review = settings.useLLM ? await race(reviewOutput(a.id, { ...p, outputs: { ...p.outputs, [a.id]: out } }, settings), 240000, 'review') : heuristicReview(a.id, out, p); } catch (e) { out.review = heuristicReview(a.id, out, p); } }
    // v1.7：首稿 → AI 评审 → 一键按评审改进（与界面「一键改进」同一路径）
    if (settings.useLLM && out.review && out.review.score < 90 && a.id !== 'accept') {
      first = out.review.score; p.outputs[a.id] = out; const fb = improveFeedback(out.review, true, a.id);
      try { const imp = await race(runAgent(a.id, p, settings, fb, {}), 420000, 'improve'); if (imp.mode === 'llm') { imp.review = await race(reviewOutput(a.id, { ...p, outputs: { ...p.outputs, [a.id]: imp } }, settings), 240000, 'review').catch(() => null); if (imp.review) { console.log(`   improve ${first} → ${imp.review.score}`); if (imp.review.score >= first) out = { ...imp, usage: { prompt_tokens: (out.usage?.prompt_tokens || 0) + (imp.usage?.prompt_tokens || 0), completion_tokens: (out.usage?.completion_tokens || 0) + (imp.usage?.completion_tokens || 0) } }; } } } catch (e) { console.log('   improve failed', e.message); }
    }
    p.outputs[a.id] = out; p.status[a.id] = 'done';
    p.versions[a.id] = [{ v: 1, at: out.at, mode: out.mode, md: out.md, data: out.data, usage: out.usage, cost: out.cost, ms: out.ms }];
    if (a.id === 'dev') p.tasks = out.data.tasks.map((t) => ({ ...t, status: 'done' }));
    if (a.id === 'test') out.data.cases.forEach((c) => { p.testRuns[c.id] = { result: 'pass', at: out.at }; });
    if (a.id === 'plan' && out.data?.decisions) p.decisions.push(...out.data.decisions.map((t) => ({ at: out.at, text: t })));
    metrics.agents[a.id] = { firstDraftScore: first, review: out.review ? { score: out.review.score, mode: out.review.mode, issues: out.review.issues?.map((i) => i.severity + ' ' + i.problem) } : null, mode: out.mode, ms: out.ms || Date.now() - t0, usage: out.usage, note: out.note, calls: out.calls };
    await new Promise((r) => setTimeout(r, 1200));
    console.log(out.mode, `${((out.ms || Date.now() - t0) / 1000).toFixed(1)}s`, out.usage ? `${out.usage.prompt_tokens}+${out.usage.completion_tokens}tok` : '', out.note || '');
  }
  // re-run accept after tasks/tests marked done
  const acc = await runAgent('accept', p, settings);
  p.outputs.accept = acc; p.versions.accept.push({ v: 2, at: acc.at, mode: acc.mode, md: acc.md, data: acc.data, usage: acc.usage, cost: acc.cost, ms: acc.ms });
  p.signoff = { signer: '产品总监 · 王敏', decision: '同意上线', comment: '样本签核', at: new Date().toISOString(), snapshot: acc.data.decision };
  const md = buildReportMd(p), html = buildReportHtml(p);
  const base = R.name.replace(/[\\/]/g, '_');
  fs.writeFileSync(path.join(outDir, base + '-项目报告.md'), md);
  fs.writeFileSync(path.join(outDir, base + '-项目报告.html'), html);
  // strip any accidental key
  for (const f of [base + '-项目报告.md', base + '-项目报告.html']) {
    let t = fs.readFileSync(path.join(outDir, f), 'utf8'); if (KEY && t.includes(KEY)) { t = t.split(KEY).join('[REDACTED]'); fs.writeFileSync(path.join(outDir, f), t); }
  }
  return metrics;
}

const up = await probe();
if (!up && KEY) { console.log('DeepSeek 当前不可用，回退模板生成样本（仍写出报告以便评审）'); settings.useLLM = false; }
else if (!KEY) console.log('无 DEEPSEEK_API_KEY，模板生成');
else console.log('DeepSeek 可用，真实 LLM 生成');
const all = [];
for (const R of REQS) all.push(await one(R));
fs.writeFileSync(path.join(outDir, 'sample-metrics.json'), JSON.stringify({ at: new Date().toISOString(), usedLLM: settings.useLLM, model: settings.model, projects: all }, null, 2));
console.log('\nDone →', outDir);
