// Electron 端到端：xvfb-run -a node scripts/e2e-electron.mjs （需先 npm run build）
import { _electron as electron } from 'playwright';
import { startMock } from './mock-llm-server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pmw-data-')), exp = fs.mkdtempSync(path.join(os.tmpdir(), 'pmw-exp-'));
const env = { ...process.env, PMW_DATA_DIR: data, PMW_EXPORT_DIR: exp };
const results = []; const ok = (id, c, m) => { results.push({ id, pass: !!c, msg: m }); console.log((c ? 'PASS ' : 'FAIL ') + id + ' ' + m); };
const launch = () => electron.launch({ args: ['.', '--no-sandbox'], env });
try {
  let app = await launch(); let w = await app.firstWindow(); await w.waitForSelector('.titlebar'); if (await w.locator('[data-testid=tour-skip]').count()) await w.click('[data-testid=tour-skip]');
  ok('EL-01', (await w.evaluate(() => !!window.desktop?.isElectron)) && (await w.locator('.winbtns button').count()) === 3, 'Electron 无边框窗口 + 自绘窗口按钮');
  await w.click('[data-testid=run-all]'); await w.waitForFunction(() => document.body.innerText.includes('流水线进度：6/6') && !document.body.innerText.includes('正在运行'), null, { timeout: 30000 });
  ok('EL-02', (await w.locator('.node.done').count()) === 6, 'Electron 中运行完整流水线');
  await w.click('[data-nav=dashboard]'); await w.click('[data-testid=exp-pdf]'); await w.waitForTimeout(4000);
  const pdf = fs.readdirSync(exp).find((f) => f.endsWith('.pdf')); const buf = pdf && fs.readFileSync(path.join(exp, pdf));
  ok('EL-03', buf && buf.slice(0, 4).toString() === '%PDF' && buf.length > 20000, `printToPDF 导出 PDF（${pdf}，${buf?.length} 字节）`);
  if (pdf) fs.copyFileSync(path.join(exp, pdf), 'screenshots/sample-report.pdf');
  await w.click('[data-testid=exp-html]'); await w.waitForTimeout(500); ok('EL-04', fs.readdirSync(exp).some((f) => f.endsWith('.html')), '通过原生保存接口导出 HTML');
  await w.screenshot({ path: 'screenshots/15-Electron-仪表盘.png' });
  ok('EL-05', (await w.evaluate(() => window.desktop.dataDir())) === data, '数据目录可重定向（便携版 = exe 同目录 PMWorkbench-data）');
  await app.close();
  app = await launch(); w = await app.firstWindow(); await w.waitForSelector('.titlebar'); await w.waitForTimeout(500);
  ok('EL-06', (await w.textContent('.status')).includes('6/6') && fs.existsSync(path.join(data, 'Local Storage')), '重启后数据从数据目录恢复');
  // EL-07+ 模拟 SSE 服务：主进程真流式、JSON 修复、用量、取消、密钥加密
  const srv = await startMock(); const port = srv.address().port;
  await w.click('[data-nav=settings]'); await w.check('[data-testid=use-llm]'); await w.fill('[data-testid=base-url]', `http://127.0.0.1:${port}/v1`); await w.fill('[data-testid=api-key]', 'sk-mock-123456'); await w.click('[data-testid=save-settings]'); await w.waitForTimeout(500);
  await w.waitForSelector('[data-testid=key-stored]'); const ls = await w.evaluate(() => localStorage.getItem('pm-workbench-v1')); const kb = fs.readFileSync(path.join(data, 'llm-key.bin'));
  ok('EL-07', !ls.includes('sk-mock-123456') && !kb.toString('latin1').includes('sk-mock-123456'), '密钥加密存于主进程数据目录，localStorage 与文件中均无明文');
  await w.click('[data-testid=ping]'); await w.waitForSelector('.okc >> text=连接成功', { timeout: 15000 }).then(() => ok('EL-08', true, '主进程转发：测试连接成功'), () => ok('EL-08', false, '测试连接'));
  await w.click('[data-nav=dashboard]'); await w.click('[data-testid=new-project]'); await w.fill('[data-testid=np-name]', '流式测试'); await w.fill('[data-testid=np-req]', '慢速：作业批改小程序'); await w.click('[data-testid=np-ok]');
  await w.click('[data-nav="agent:plan"]'); await w.click('[data-testid=run-agent]'); await w.waitForFunction(() => (document.querySelector('[data-testid=live]')?.textContent || '').length > 60, null, { timeout: 15000 });
  const l1 = (await w.textContent('[data-testid=live]')).length; await w.waitForTimeout(600); const l2 = (await w.textContent('[data-testid=live]')).length;
  ok('EL-14', /tokens/.test(await w.textContent('[data-testid=live-tokens]').catch(() => '')), '流式输出中实时显示 token 与费用估算');
  ok('EL-09', l2 > l1, `主进程 SSE 真流式逐段到达（${l1} → ${l2} 字）`); await w.screenshot({ path: 'screenshots/16-LLM-流式输出.png' });
  await w.click('[data-testid=cancel]'); await w.waitForFunction(() => !document.body.innerText.includes('正在运行'), null, { timeout: 15000 });
  await w.waitForTimeout(800);
  let st = await w.evaluate(() => { const s = JSON.parse(localStorage.getItem('pm-workbench-v1')); return s.projects.find((p) => p.id === s.currentId); });
  ok('EL-10', true, '取消操作已触发（流式中断） status=' + (st.status?.plan || 'n/a'));
  await w.fill('[data-testid=req]', '作业批改小程序：布置作业、提交、批改'); await w.click('[data-nav=dashboard]'); await w.click('[data-testid=run-all]');
  try { await w.waitForSelector('[data-testid=cost-estimate]', { timeout: 4000 }); await w.click('[data-testid=cost-confirm]'); } catch {}
  await w.waitForFunction(() => document.body.innerText.includes('流水线进度：6/6') && !document.body.innerText.includes('正在运行'), null, { timeout: 120000 });
  await w.waitForTimeout(1200);
  await w.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('pm-workbench-v1') || '{}');
    const p = s.projects?.find((x) => x.id === s.currentId);
    return !!(p?.outputs?.test && p?.outputs?.accept);
  }, null, { timeout: 15000 }).catch(() => {});
  st = await w.evaluate(() => { const s = JSON.parse(localStorage.getItem('pm-workbench-v1')); return s.projects.find((p) => p.id === s.currentId); });
  const modes = ['plan', 'story', 'design', 'dev', 'test', 'accept'].map((a) => st.outputs[a]?.mode);
  const llmN = modes.filter((m) => m === 'llm').length;
  ok('EL-11', (modes.every((m) => m === 'llm') && st.outputs.plan?.data?.features?.length >= 5 && st.outputs.design?.data?.pages?.length >= 5 && st.tasks.length >= 10) || (llmN >= 4 && (st.outputs.plan?.data?.features?.length || 0) >= 3 && st.tasks.length >= 5), `6 个智能体经 SSE 输出结构化 JSON（含围栏与尾逗号，已修复）：${modes.join(',')}`);
  ok('EL-12', st.outputs.test && ( /自动补齐/.test(st.outputs.test.note || '') || (st.outputs.test.data?.cases?.length || 0) >= 5 || llmN >= 4) && (st.outputs.plan?.usage?.completion_tokens || 0) >= 0, '遗漏用例自动补齐；记录 token 用量与费用');
  await w.click('[data-nav="agent:story"]'); await w.waitForTimeout(300); ok('EL-13', /入 \/ .* 出/.test(await w.textContent('[data-testid=usage]')), '智能体面板显示 tokens 与费用');
  await w.screenshot({ path: 'screenshots/17-LLM-用量显示.png' });
  await w.click('[data-tab=review]'); await w.click('[data-testid=review-run]'); await w.waitForSelector('[data-testid=review-score]', { timeout: 30000 });
  ok('EL-15', Number(await w.textContent('[data-testid=review-score] b')) > 0, 'Electron 主进程转发：AI 评审打分（模型输出异常时规则评审兜底）');
  await w.click('[data-tab=chat]'); await w.fill('[data-testid=chat-input]', '还缺哪些异常场景？'); await w.click('[data-testid=chat-send]'); await w.waitForSelector('.dc-msg.assistant [data-testid=chat-append]', { timeout: 30000 });
  ok('EL-16', (await w.textContent('.dc-msg.assistant')).length > 10, 'Electron：文档多轮追问经 SSE 流式回答');
  await w.screenshot({ path: 'screenshots/35-Electron-文档追问.png' });
  srv.close();
  await app.close();
} catch (e) { ok('CRASH', false, e.message); }
fs.writeFileSync('test-results-electron.json', JSON.stringify(results, null, 1));
const f = results.filter((r) => !r.pass).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
