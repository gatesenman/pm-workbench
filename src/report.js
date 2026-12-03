import { AGENTS, evaluate } from './agents.js';
import { renderMd } from './md.js';
import { wireframeSvg } from './wireframe.js';
const escHtml = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Markdown 表格单元格：管道符转义、换行折叠，避免用户输入撕裂表格
const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\s*\n+\s*/g, ' ');
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('zh-CN', { hour12: false }) : '—');

export function buildReportMd(p) {
  const s = p.signoff; const runs = p.testRuns || {}; const cases = p.outputs.test?.data?.cases || [];
  const parts = [`# ${p.name} · 项目全流程报告\n\n> 需求：${p.requirement}\n\n- 生成时间：${fmt(new Date().toISOString())}\n- 流水线：${AGENTS.map((a) => `${a.name}（${p.outputs[a.id] ? '已完成' : '未运行'}）`).join(' > ')}\n- 验收签核：${s ? `**${s.decision}** · ${s.signer} · ${fmt(s.at)}${s.comment ? ' · ' + s.comment : ''}` : '未签核'}\n`];
  AGENTS.forEach((a, i) => { const o = p.outputs[a.id]; if (!o) return; parts.push(`\n---\n\n<!-- ${i + 1}. ${a.name} · ${o.mode === 'llm' ? 'LLM' : '模板'} · v${(p.versions?.[a.id] || []).length} -->\n` + o.md.replace(/^# /m, `# ${i + 1}. `)); });
  if (cases.length) parts.push(`\n---\n\n# 测试执行记录\n| 用例 | 标题 | 结果 | 备注 | 执行时间 |\n|---|---|---|---|---|\n${cases.map((c) => `| ${cell(c.id)} | ${cell(c.title)} | ${{ pass: '通过', fail: '失败' }[runs[c.id]?.result] || '未执行'} | ${cell(runs[c.id]?.note)} | ${runs[c.id]?.at ? fmt(runs[c.id].at) : ''} |`).join('\n')}\n`);
  if (p.tasks?.length) parts.push(`\n# 看板快照\n| 任务 | 标题 | 状态 |\n|---|---|---|\n${p.tasks.map((t) => `| ${cell(t.id)} | ${cell(t.title)} | ${{ todo: '待办', doing: '进行中', testing: '测试中', done: '已完成' }[t.status] || cell(t.status || '—')} |`).join('\n')}\n`);
  if (s) parts.push(`\n# 验收签核\n| 项 | 内容 |\n|---|---|\n| 结论 | **${cell(s.decision)}** |\n| 签核人 | ${cell(s.signer)} |\n| 时间 | ${fmt(s.at)} |\n| 意见 | ${cell(s.comment) || '—'} |\n| 签核时状态 | ${cell(s.snapshot)} |\n`);
  return parts.join('\n');
}

export function buildReportHtml(p) {
  const pages = Object.fromEntries((p.outputs.design?.data?.pages || []).map((x) => [x.id, x]));
  const body = renderMd(buildReportMd(p), { wire: (id) => (pages[id] ? wireframeSvg(pages[id], p.name) : '') });
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escHtml(p.name)} · 项目全流程报告</title><style>
body{font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;max-width:1000px;margin:30px auto;padding:0 24px;color:#1d2330;line-height:1.7;font-size:14px}
h1{border-bottom:2px solid #6c8cff;padding-bottom:6px;margin-top:36px}h2{color:#4a6cf7;margin-top:24px}table{border-collapse:collapse;width:100%;font-size:12.5px;margin:8px 0;page-break-inside:auto}
th,td{border:1px solid #d5dae3;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f1f3f8}pre{background:#f5f6f9;padding:10px;border-radius:6px;font-size:12px;overflow:auto}
blockquote{border-left:3px solid #6c8cff;background:#f5f7ff;margin:6px 0;padding:6px 12px}hr{border:0;border-top:1px dashed #ccd;margin:30px 0}.wf{display:inline-block;margin:6px 12px 6px 0}.wf svg{width:200px;height:auto}
td.v-pass{color:#1f9d63;font-weight:700}td.v-fail{color:#d64545;font-weight:700}td.v-pending{color:#c98a1a;font-weight:700}code{background:#eef0f5;padding:1px 5px;border-radius:4px}@media print{h1{page-break-before:always}h1:first-of-type{page-break-before:avoid}}</style></head><body>${body}</body></html>`;
}

/** 上会包：PRD + 故事 + 风险 + 决策 + 片段提示，适合同一文档投屏/转发 */
export function buildMeetingPackMd(p) {
  const plan = p.outputs?.plan; const story = p.outputs?.story;
  const risks = plan?.data?.risks || [];
  const decisions = p.decisions?.length ? p.decisions : (plan?.data?.decisions || []).map((text) => ({ at: plan?.at, text }));
  const stories = story?.data?.stories || [];
  const parts = [`# ${p.name} · 上会包\n\n> 需求：${p.requirement}\n\n- 生成时间：${fmt(new Date().toISOString())}\n- 用途：评审讨论稿（含 PRD 摘要、用户故事、风险、决策、行动建议）\n`];
  if (plan?.md) {
    const md = plan.md;
    // 抽取关键章节：1-10 若存在
    parts.push('\n---\n\n# 一、PRD 核心\n' + md.replace(/^# .+/m, '').trim());
  } else parts.push('\n---\n\n# 一、PRD 核心\n\n（尚未运行规划智能体）\n');
  parts.push('\n---\n\n# 二、用户故事（Must 优先）\n');
  if (stories.length) {
    const ord = ['Must', 'Should', 'Could'];
    [...stories].sort((a, b) => ord.indexOf(a.priority) - ord.indexOf(b.priority)).forEach((s) => {
      parts.push(`\n## ${s.id} · ${s.want}（${s.priority} · ${s.points} 点）\n作为 **${s.role}**，我想要 **${s.want}**，以便 **${s.so}**。\n`);
      (s.ac || []).forEach((a, i) => parts.push(`- AC${i + 1}: Given ${a.given} / When ${a.when} / Then ${a.then}`));
    });
  } else parts.push('\n（尚未生成用户故事）\n');
  parts.push('\n---\n\n# 三、风险与应对\n| 风险 | 概率 | 影响 | 负责人 | 时间盒 | 应对 |\n|---|---|---|---|---|---|\n');
  if (risks.length) {
    risks.forEach((r) => {
      if (typeof r === 'string') parts.push(`| ${r} | — | — | — | — | — |`);
      else parts.push(`| ${r.risk || ''} | ${r.prob || ''} | ${r.impact || ''} | ${r.owner || '待指派'} | ${r.timebox || '待定'} | ${r.mitigation || ''} |`);
    });
  } else parts.push('| （无） |  |  |  |  |  |');
  parts.push('\n---\n\n# 四、决策日志\n');
  if (decisions.length) decisions.forEach((d, i) => parts.push(`${i + 1}. ${typeof d === 'string' ? d : (d.text || '')}${d.at ? ' · _' + fmt(d.at) + '_' : ''}`));
  else parts.push('- （暂无记录，可在右侧上下文栏补充）');
  parts.push('\n---\n\n# 五、会后行动建议\n- [ ] 确认 Must 范围与非目标\n- [ ] 指派风险负责人与时间盒\n- [ ] 对齐北极星指标统计口径\n- [ ] 确认下一迭代交付物\n');
  parts.push('\n---\n\n# 六、分享片段\n- Slack / Notion：在对应智能体面板点击「Slack」「Notion」一键复制。\n- 完整报告：使用「导出 Markdown / HTML / PDF」。\n');
  return parts.join('\n');
}

export function buildMeetingPackHtml(p) {
  const body = renderMd(buildMeetingPackMd(p), {});
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escHtml(p.name)} · 上会包</title><style>
body{font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;max-width:960px;margin:28px auto;padding:0 22px;color:#1d2330;line-height:1.7;font-size:14px}
h1{border-bottom:2px solid #6c8cff;padding-bottom:6px;margin-top:32px}h2{color:#4a6cf7;margin-top:22px}
table{border-collapse:collapse;width:100%;font-size:12.5px;margin:8px 0}th,td{border:1px solid #d5dae3;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f1f3f8}
blockquote{border-left:3px solid #6c8cff;background:#f5f7ff;margin:6px 0;padding:6px 12px}@media print{h1{page-break-before:auto}}</style></head><body>${body}</body></html>`;
}
