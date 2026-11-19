// 导出片段 + 流水线成本预估
import { AGENTS } from './agents.js';
import { detectDomain } from './domain.js';

/** 粗估完整流水线 token / 费用（未真正调用模型时） */
export function estimatePipelineCost(project, settings, agentIds = AGENTS.map((a) => a.id)) {
  const reqLen = (project.requirement || '').length + (project.clarify?.answers || []).reduce((n, a) => n + (a.a?.length || 0) + (a.q?.length || 0), 0);
  // 基准：结构化 JSON 智能体实测约 2.5k–6k completion；按需求长度与上游上下文放大
  const baseTok = { plan: 4200, story: 3800, design: 3600, dev: 4500, test: 4000, accept: 1800 };
  let tokens = 0;
  for (const id of agentIds) {
    const upstreamBoost = id === 'plan' ? 0 : Math.min(2500, Object.keys(project.outputs || {}).length * 400);
    tokens += Math.round((baseTok[id] || 3000) + reqLen * 0.55 + upstreamBoost);
  }
  // 若该项目已有历史用量，用均值校正（更贴近真实账单）
  const hist = [];
  Object.values(project.versions || {}).forEach((vs) => vs.forEach((v) => { if (v.usage) hist.push((v.usage.prompt_tokens || 0) + (v.usage.completion_tokens || 0)); }));
  if (hist.length >= 2) {
    const avg = hist.reduce((a, b) => a + b, 0) / hist.length;
    tokens = Math.round(avg * agentIds.length * 0.92);
  }
  const pin = Number(settings?.priceIn) || 0, pout = Number(settings?.priceOut) || 0;
  // DeepSeek 等：输入约 35%、输出约 65%（结构化 JSON 偏输出）
  const costYuan = (tokens * 0.35 * pin + tokens * 0.65 * pout) / 1e6;
  const offline = !(settings?.useLLM && (settings.apiKey || settings.keyStored) && settings.baseUrl);
  return { tokens, costYuan, offline, agents: agentIds.length, domain: detectDomain(project.requirement || '').name, calibrated: hist.length >= 2 };
}

export function slackSnippet(proj, aid) {
  const o = proj.outputs?.[aid]; if (!o) return '';
  const title = ((o.md.match(/^#\s+(.+)/m) || [])[1] || aid).slice(0, 60);
  const body = o.md.replace(/^#.*/m, '').trim().slice(0, 2800);
  return `*${proj.name} · ${title}*\n\`\`\`\n${body}\n\`\`\`\n_来自 PM 专属工作台_`;
}

export function notionSnippet(proj, aid) {
  const o = proj.outputs?.[aid]; if (!o) return '';
  return o.md.replace(/\[\[wireframe:[^\]]+\]\]/g, '（线框图见工作台）').trim();
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
}
