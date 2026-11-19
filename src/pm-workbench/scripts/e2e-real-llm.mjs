// 真实 LLM 端到端（Electron）。密钥只从环境变量 DEEPSEEK_API_KEY 读取；未设置时跳过。
// 用法：set -a; . /workspace/.deepseek.env; set +a; xvfb-run -a node scripts/e2e-real-llm.mjs
import { _electron as electron } from 'playwright';
import fs from 'fs'; import os from 'os'; import path from 'path';
const KEY = process.env.DEEPSEEK_API_KEY;
if (!KEY) { console.log('SKIP: 未设置 DEEPSEEK_API_KEY，跳过真实 LLM 测试'); process.exit(0); }
const ONLY = process.env.REAL_ONLY; // 可选：只跑第 N 个需求
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pmw-real-')); const out = path.resolve('samples'); fs.mkdirSync(out, { recursive: true });
const results = []; const ok = (id, c, m) => { results.push({ id, pass: !!c, msg: m }); console.log((c ? 'PASS ' : 'FAIL ') + id + ' ' + m); };
const REQS = [
  { name: '中小学作业批改小程序', requirement: '一个面向中小学的作业批改小程序：老师可以布置作业并设置截止时间，学生拍照或在线提交作业，系统用 OCR 识别并对客观题自动批改，老师对主观题进行批注打分，家长可以查看孩子的作业完成情况和错题本，学校管理员可以查看各班级的作业统计数据。' },
  { name: '跨境电商订单与库存管理后台', requirement: '一个跨境电商卖家的订单与库存管理后台：对接亚马逊、Shopee、TikTok Shop 等多平台订单自动同步，支持多仓库（国内仓、海外仓、FBA）库存管理与安全库存预警，订单合并拆分与批量打印面单，采购补货建议，多币种利润报表，以及子账号权限管理。' },
];
const metrics = { model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com', runAt: new Date().toISOString(), projects: [] };
const app = await electron.launch({ args: ['.', '--no-sandbox'], env: { ...process.env, PMW_DATA_DIR: data, PMW_EXPORT_DIR: out, DEEPSEEK_API_KEY: '' } });
const w = await app.firstWindow(); w.setDefaultTimeout(60000);
const S = () => w.evaluate(() => { const s = JSON.parse(localStorage.getItem('pm-workbench-v1')); return s.projects.find((p) => p.id === s.currentId); });
const nav = async (r) => { await w.click(`[data-nav="${r}"]`); await w.waitForTimeout(250); };
const idle = (t = 900000) => w.waitForFunction(() => !document.body.innerText.includes('正在运行'), null, { timeout: t, polling: 1000 });
try {
  await w.waitForSelector('.titlebar'); if (await w.locator('[data-testid=tour-skip]').count()) await w.click('[data-testid=tour-skip]');
  await nav('settings'); await w.click('[data-preset=deepseek]'); await w.check('[data-testid=use-llm]'); await w.fill('[data-testid=api-key]', KEY); await w.click('[data-testid=save-settings]');
  await w.waitForSelector('[data-testid=key-stored]');
  const ls = await w.evaluate(() => localStorage.getItem('pm-workbench-v1')); const kf = fs.readFileSync(path.join(data, 'llm-key.bin'));
  ok('RL-01', !ls.includes(KEY) && !kf.toString('latin1').includes(KEY) && (await w.inputValue('[data-testid=api-key]')) === '', '密钥经 safeStorage 加密保存于主进程，localStorage/界面无明文');
  await w.click('[data-testid=ping]'); await w.waitForFunction(() => /连接成功|HTTP|错误|error/i.test(document.querySelector('.okc, .badc')?.textContent || ''), null, { timeout: 30000 });
  ok('RL-02', /连接成功/.test(await w.textContent('.panel')), '主进程转发测试连接 DeepSeek 成功');
  for (const [k, R] of REQS.entries()) {
    if (ONLY && String(k + 1) !== ONLY) continue;
    await nav('dashboard'); await w.click('[data-testid=new-project]'); await w.fill('[data-testid=np-name]', R.name); await w.fill('[data-testid=np-req]', R.requirement); await w.click('[data-testid=np-ok]');
    if (k === 0 || ONLY) { // 取消测试
      await nav('agent:plan'); await w.click('[data-testid=run-agent]'); await w.waitForFunction(() => (document.querySelector('[data-testid=live]')?.textContent || '').length > 80, null, { timeout: 60000 });
      await w.screenshot({ path: 'screenshots/20-真实LLM-流式输出.png' });
      await w.click('[data-testid=cancel]'); await idle(30000); const P0 = await S();
      ok('RL-03', !P0.outputs.plan && P0.status.plan !== 'running', '流式输出中途可取消，状态回滚');
    }
    const t0 = Date.now(); await nav('dashboard'); await w.click('[data-testid=run-all]');
    // v1.5：LLM 批量运行前确认费用预估
    try { await w.waitForSelector('[data-testid=cost-estimate]', { timeout: 4000 }); await w.click('[data-testid=cost-confirm]'); } catch {}
    await w.waitForTimeout(2500); await w.screenshot({ path: `screenshots/2${k + 1}-真实LLM-编排运行中.png` });
    await w.waitForFunction(() => document.body.innerText.includes('流水线进度：6/6') && !document.body.innerText.includes('正在运行'), null, { timeout: 1200000, polling: 2000 });
    const wall = Date.now() - t0; let P = await S();
    const per = Object.fromEntries(['plan', 'story', 'design', 'dev', 'test', 'accept'].map((a) => [a, { mode: P.outputs[a].mode, ms: P.outputs[a].ms, calls: P.outputs[a].calls, usage: P.outputs[a].usage, note: P.outputs[a].note || '' }]));
    const allLlm = Object.values(per).every((x) => x.mode === 'llm');
    const st = P.outputs.story.data.stories, cs = P.outputs.test.data.cases, tk = P.tasks, pg = P.outputs.design.data.pages;
    const cover = st.every((s) => s.ac.every((_, j) => cs.some((c) => c.story === s.id && c.ac === j + 1)));
    ok(`RL-1${k}a`, allLlm, `[${R.name}] 6 个智能体全部由 LLM 生成：${Object.entries(per).map(([a, x]) => `${a}=${x.mode}${x.note ? '(' + x.note + ')' : ''}`).join(', ')}`);
    ok(`RL-1${k}b`, P.outputs.plan.data.features.length >= 5 && st.length >= 5 && st.every((s) => s.ac.length >= 2) && pg.length >= st.length && tk.length >= st.length * 2 && cover, `[${R.name}] 结构完整：${P.outputs.plan.data.features.length} 功能 / ${st.length} 故事 / ${pg.length} 页面 / ${tk.length} 任务 / ${cs.length} 用例，验收标准覆盖=${cover}`);
    await nav('agent:design'); await w.click('[data-tab=wire]'); await w.waitForTimeout(400); await w.screenshot({ path: `screenshots/2${k + 3}-真实LLM-设计线框.png` });
    // 对话修订（仅第一个项目，控制费用）
    if (k === 0) {
      await nav('agent:story'); await w.fill('[data-testid=feedback]', '请为每个故事补充一条网络中断或弱网场景下的验收标准，其他内容保持不变'); await w.click('[data-testid=regen]'); await idle();
      P = await S(); const st2 = P.outputs.story.data.stories;
      ok('RL-04', P.outputs.story.mode === 'llm' && P.versions.story.length === 2 && st2.length === st.length && st2.every((s, i) => s.ac.length > st[i].ac.length) && st2.some((s) => s.ac.some((a) => /弱网|网络|断网|离线/.test(a.given + a.when + a.then))), `对话修订经 LLM 生效：验收标准 ${st.reduce((a, s) => a + s.ac.length, 0)} → ${st2.reduce((a, s) => a + s.ac.length, 0)} 条`);
      await w.click('text=运行到结束'); await w.waitForTimeout(1500); await idle(); P = await S();
      ok('RL-05', P.outputs.test.data.cases.filter((c) => c.story !== '-').length >= st2.reduce((a, s) => a + s.ac.length, 0), '修订后下游重新生成，用例覆盖新增验收标准');
    }
    // 测试执行 → 看板完成 → 复验 → 签核 → 导出
    await nav('agent:test'); await w.click('[data-tab=exec]'); await w.click('[data-testid=pass-all]');
    await nav('kanban'); await w.click('[data-testid=all-done]');
    await nav('agent:accept'); await w.click('[data-testid=run-agent]'); await idle(); P = await S();
    ok(`RL-1${k}c`, P.outputs.accept.mode === 'llm' && /AI 验收结论/.test(P.outputs.accept.md) && P.outputs.accept.data.pass === P.outputs.accept.data.total, `[${R.name}] 验收 ${P.outputs.accept.data.pass}/${P.outputs.accept.data.total} 通过，含 LLM 结论`);
    await w.waitForTimeout(500); await w.screenshot({ path: `screenshots/2${k + 5}-真实LLM-验收报告.png` });
    await w.click('[data-tab=sign]'); await w.fill('[data-testid=signer]', '产品总监 · 王敏'); await w.click('[data-testid=sign]');
    await w.click('[data-testid=exp-md]'); await w.waitForTimeout(500); await w.click('[data-testid=exp-html]'); await w.waitForTimeout(800);
    P = await S();
    const usage = Object.values(P.versions).flat().reduce((a, v) => ({ prompt: a.prompt + (v.usage?.prompt_tokens || 0), completion: a.completion + (v.usage?.completion_tokens || 0), cost: a.cost + (v.cost || 0) }), { prompt: 0, completion: 0, cost: 0 });
    metrics.projects.push({ name: R.name, pipelineWallMs: wall, perAgent: per, totalUsageAllRuns: usage, counts: { features: P.outputs.plan.data.features.length, stories: P.outputs.story.data.stories.length, pages: P.outputs.design.data.pages.length, tasks: P.tasks.length, cases: P.outputs.test.data.cases.length } });
  }
  const files = fs.readdirSync(out).filter((f) => /项目报告\.(md|html)$/.test(f));
  const leak = files.some((f) => fs.readFileSync(path.join(out, f), 'utf8').includes(KEY));
  ok('RL-06', files.length >= (ONLY ? 2 : 4) && !leak, `导出报告 ${files.length} 份到 samples/，不含密钥`);
} catch (e) { ok('CRASH', false, e.message.slice(0, 500)); await w.screenshot({ path: 'screenshots/zz-real-crash.png' }).catch(() => {}); }
await app.close();
fs.writeFileSync(path.join(out, 'real-llm-metrics.json'), JSON.stringify(metrics, null, 1));
fs.writeFileSync('test-results-real-llm.json', JSON.stringify(results, null, 1));
const f = results.filter((r) => !r.pass).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
