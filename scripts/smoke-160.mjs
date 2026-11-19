// 1.6.0 DeepSeek 短冒烟：一个短需求跑完 6 智能体；不写密钥到任何文件
import { _electron as electron } from 'playwright';
import fs from 'fs'; import os from 'os'; import path from 'path';
const KEY = process.env.DEEPSEEK_API_KEY;
if (!KEY) { console.log('SKIP no key'); process.exit(0); }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pmw-smoke-'));
const exp = fs.mkdtempSync(path.join(os.tmpdir(), 'pmw-smoke-exp-'));
const app = await electron.launch({ args: ['.', '--no-sandbox'], env: { ...process.env, PMW_DATA_DIR: data, PMW_EXPORT_DIR: exp } });
const w = await app.firstWindow(); w.setDefaultTimeout(120000);
const ok = (id, c, m) => console.log((c ? 'PASS ' : 'FAIL ') + id + ' ' + m);
try {
  await w.waitForSelector('.titlebar');
  if (await w.locator('[data-testid=tour-skip]').count()) await w.click('[data-testid=tour-skip]');
  await w.click('[data-nav=settings]');
  await w.click('[data-preset=deepseek]');
  await w.check('[data-testid=use-llm]');
  await w.fill('[data-testid=api-key]', KEY);
  await w.click('[data-testid=save-settings]');
  await w.waitForSelector('[data-testid=key-stored]', { timeout: 10000 });
  const ls = await w.evaluate(() => localStorage.getItem('pm-workbench-v1'));
  ok('SM-01', !ls.includes(KEY), '密钥未进 localStorage');
  await w.click('[data-testid=ping]');
  await w.waitForFunction(() => /连接成功/.test(document.body.innerText), null, { timeout: 30000 });
  ok('SM-02', true, 'DeepSeek 连接成功');
  await w.click('[data-nav=dashboard]');
  await w.click('[data-testid=new-project]');
  await w.fill('[data-testid=np-name]', '团队周报助手');
  await w.fill('[data-testid=np-req]', '一个给小团队用的周报助手：成员每周五填写本周完成/下周计划/风险，负责人可一键汇总并导出 Markdown，支持飞书机器人提醒。');
  await w.click('[data-testid=np-ok]');
  await w.click('[data-testid=run-all]');
  try { await w.waitForSelector('[data-testid=cost-estimate]', { timeout: 4000 }); await w.click('[data-testid=cost-confirm]'); } catch {}
  await w.waitForFunction(() => document.body.innerText.includes('流水线进度：6/6') && !document.body.innerText.includes('正在运行'), null, { timeout: 900000, polling: 2000 });
  const P = await w.evaluate(() => { const s = JSON.parse(localStorage.getItem('pm-workbench-v1')); return s.projects.find((p) => p.id === s.currentId); });
  const modes = ['plan','story','design','dev','test','accept'].map((a) => P.outputs[a]?.mode);
  const risks = P.outputs.plan?.data?.risks || [];
  const md = P.outputs.plan?.md || '';
  ok('SM-03', modes.every((m) => m === 'llm'), '全员 LLM: ' + modes.join(','));
  ok('SM-04', risks.some((r) => r.owner && r.timebox) && /统计口径/.test(md), '风险 owner+timebox；指标统计口径');
  ok('SM-05', (P.outputs.plan?.data?.domain?.competitors?.length || 0) >= 2, '竞品 ≥2');
  await w.screenshot({ path: 'screenshots/20-1.6-DeepSeek冒烟-仪表盘.png' });
  // meeting pack
  await w.click('[data-testid=exp-meeting]');
  await w.waitForTimeout(1500);
  const files = fs.readdirSync(exp);
  ok('SM-06', files.some((f) => /上会包/.test(f)), '上会包已导出: ' + files.filter((f) => /上会包/.test(f)).join(', '));
  // score sketch for QUALITY note
  const score = {
    name: '团队周报助手',
    modes,
    features: P.outputs.plan?.data?.features?.length,
    stories: P.outputs.story?.data?.stories?.length,
    hasMetricDef: /统计口径/.test(md),
    hasRiskOwner: risks.some((r) => r.owner && r.timebox),
    competitors: P.outputs.plan?.data?.domain?.competitors?.length,
    at: new Date().toISOString(),
  };
  fs.writeFileSync('samples/smoke-160-metrics.json', JSON.stringify(score, null, 2));
  console.log('SMOKE_SCORE', JSON.stringify(score));
} catch (e) {
  ok('CRASH', false, e.message.slice(0, 400));
  await w.screenshot({ path: 'screenshots/zz-smoke-crash.png' }).catch(() => {});
}
await app.close();
