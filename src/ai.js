// v1.7.0 AI 能力层：项目记忆、AI 评审打分、一键改进、行内 AI 操作、文档追问、提示词库、版本差异、友好错误
import { jsonrepair } from 'jsonrepair';
import { chatStream, llmReady, cost } from './llm.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x) => typeof x === 'string' && x.trim().length > 0;
export const estTokens = (t) => Math.ceil(String(t || '').length / 1.6);
function parseJson(txt) {
  let t = String(txt || '').replace(/```(?:json|JSON)?/g, '').trim(); const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0) throw new Error('输出中未找到 JSON'); t = b > a ? t.slice(a, b + 1) : t.slice(a);
  try { return JSON.parse(t); } catch { return JSON.parse(jsonrepair(t)); }
}

// ---------------- 友好错误 ----------------
export function friendlyError(msg = '') {
  const m = String(msg);
  if (/已取消/.test(m)) return { title: '已停止生成', hint: '可随时点击「重试」继续。', retryable: true };
  if (/401|invalid.*key|Unauthorized|未配置 API Key|authentication/i.test(m)) return { title: 'API Key 无效或未配置', hint: '请到「设置」重新填写密钥并点「测试连接」。', retryable: false, settings: true };
  if (/402|Insufficient|余额/i.test(m)) return { title: '账户余额不足', hint: '请到服务商控制台充值后重试。', retryable: false };
  if (/429|rate limit|Too Many/i.test(m)) return { title: '请求过于频繁（限流）', hint: '已自动退避重试；稍候 30 秒再试，或降低并发。', retryable: true };
  if (/超时|timeout|timed out/i.test(m)) return { title: '模型响应超时', hint: '网络较慢或输出过长，可重试；长需求建议分段运行。', retryable: true };
  if (/HTTP 5\d\d|502|503|504/i.test(m)) return { title: '服务商暂时不可用', hint: '服务端错误，稍后重试即可。', retryable: true };
  if (/HTTP 400|context|maximum.*length|too long/i.test(m)) return { title: '请求被拒绝（输入过长或参数错误）', hint: '可精简需求/项目记忆后重试，或换用长上下文模型。', retryable: false };
  if (/网络|fetch|ECONN|ENOTFOUND|network|socket/i.test(m)) return { title: '网络连接失败', hint: '检查网络 / 代理 / Base URL 是否正确。', retryable: true };
  if (/JSON|校验|解析/.test(m)) return { title: '模型输出格式异常', hint: '已自动修复重试仍失败，建议重试一次。', retryable: true };
  return { title: '生成失败', hint: m.slice(0, 120), retryable: true };
}

// ---------------- 项目记忆（跨智能体知识） ----------------
export function projectMemory(p) {
  const pl = p.outputs?.plan?.data; const m = {};
  if (str(p.knowledge)) m.团队背景知识 = p.knowledge.trim().slice(0, 1500);
  if (p.clarify?.answers?.length) m.澄清结论 = p.clarify.answers.map((a) => `${a.q}：${a.a}`).slice(0, 8);
  if (pl) {
    if (pl.summary) m.产品定义 = pl.summary;
    if (pl.problem) m.问题陈述 = pl.problem;
    if (pl.goals?.length) m.目标 = pl.goals.slice(0, 4);
    if (pl.nonGoals?.length) m.非目标 = pl.nonGoals.slice(0, 4);
    if (pl.domain?.metrics?.[0]) m.北极星 = pl.domain.metrics[0] + (pl.domain.metricDefs?.[0]?.def ? '（' + pl.domain.metricDefs[0].def + '）' : '');
    if (pl.domain?.compliance) m.合规 = pl.domain.compliance;
    if (pl.personas?.length) m.核心画像 = pl.personas.slice(0, 3).map((x) => `${x.role}：${x.pain || x.goal || ''}`);
    if (pl.assumptions?.length) m.关键假设 = pl.assumptions.slice(0, 4);
  }
  const ds = (p.decisions || []).map((d) => (typeof d === 'string' ? d : d.text)).filter(str).slice(0, 8); if (ds.length) m.已拍板决策 = ds;
  const rv = Object.entries(p.outputs || {}).filter(([, o]) => o?.review?.issues?.length).flatMap(([k, o]) => o.review.issues.filter((i) => i.severity === '高').slice(0, 2).map((i) => `${k}：${i.problem}`)); if (rv.length) m.评审遗留高优问题 = rv.slice(0, 4);
  return m;
}
export const memoryCount = (p) => Object.values(projectMemory(p)).reduce((a, v) => a + (Array.isArray(v) ? v.length : 1), 0);

// ---------------- AI 评审（质量打分） ----------------
export const REVIEW_DIMS = {
  plan: ['问题与目标清晰度', '竞品与差异化', '优先级与范围', '指标与口径', '风险与决策'],
  story: ['INVEST 符合度', '验收标准可测性', '边界与异常覆盖', '优先级与估点', '依赖说明'],
  design: ['信息架构', '旅程完整性', '页面与故事映射', '状态设计', '可访问性'],
  dev: ['架构合理性', '接口覆盖', '任务粒度', '依赖与排期', '技术风险'],
  test: ['验收标准覆盖', '步骤可执行', '预期可判定', '非功能覆盖', '优先级分层'],
  accept: ['结论明确', '证据充分', '风险识别', '上线清单', '可追溯'],
};
const VAGUE = /成功|正常|正确|合理|良好|友好|及时|等等/;
export function heuristicReview(aid, out, p) {
  const d = out?.data || {}; const md = out?.md || ''; const issues = []; const dims = REVIEW_DIMS[aid].map((name) => ({ name, score: 85, comment: '' }));
  const hit = (i, pen, sev, problem, suggestion) => { dims[i].score -= pen; dims[i].comment = problem; issues.push({ severity: sev, problem, suggestion }); };
  if (aid === 'plan') {
    if (!str(d.problem)) hit(0, 25, '高', '缺少问题陈述（谁在什么场景遇到什么痛苦）', '补充问题陈述，量化频率或代价');
    if ((d.goals || []).length < 2) hit(0, 15, '中', '目标少于 2 条或不可量化', '目标写成「指标 + 基线 + 目标值 + 时间」');
    if ((d.domain?.competitors || []).length < 3) hit(1, 20, '中', '竞品少于 3 个', '补充 3 个真实竞品并写清差异点');
    if ((d.features || []).length > 10 || (d.features || []).length < 5) hit(2, 15, '中', `功能数 ${(d.features || []).length} 个，范围不够聚焦`, '控制在 6-9 个，并标注 MVP 范围');
    if ((d.domain?.metricDefs || []).some((m) => !m.def || /待/.test(m.def))) hit(3, 20, '高', '部分指标缺统计口径', '为每个指标写清分子/分母/时间窗/排除规则');
    if ((d.risks || []).some((r) => !r.owner || /待/.test(r.owner + r.timebox))) hit(4, 15, '中', '风险缺负责人或时间盒', '每条风险指定负责人角色与时间盒');
    if (!(d.assumptions || []).length) hit(4, 8, '低', '未列出关键假设与待验证问题', '列出 3 条关键假设及验证方式');
  } else if (aid === 'story') {
    const st = d.stories || []; const vague = st.flatMap((s) => s.ac).filter((a) => VAGUE.test(a.then) && !/\d/.test(a.then));
    if (st.some((s) => s.ac.length < 3)) hit(1, 20, '高', '部分故事验收标准少于 3 条', '每个故事覆盖主流程 / 异常 / 权限或一致性');
    if (vague.length) hit(1, Math.min(25, vague.length * 4), '中', `${vague.length} 条 Then 含空泛词（如「成功」）`, 'Then 写成可观测状态或数值');
    if (!st.some((s) => s.ac.some((a) => /失败|异常|超时|断网|弱网|无权限|错误/.test(a.given + a.when + a.then)))) hit(2, 20, '高', '缺少异常 / 边界场景', '为每个故事补充 1 条异常或边界 AC');
    if (st.some((s) => s.points >= 13)) hit(0, 12, '中', '存在 13 点大故事，不满足 Small', '拆分为 2-3 个更小的故事');
    if (st.filter((s) => !str(s.notes)).length > st.length / 2) hit(4, 10, '低', '多数故事缺少依赖 / 边界备注', '在 notes 写清依赖与不做什么');
  } else if (aid === 'design') {
    const pg = d.pages || [];
    if (!(d.ia || []).length && !/信息架构/.test(md)) hit(0, 20, '中', '缺少信息架构', '补充模块 → 页面层级');
    if (pg.some((x) => (x.components || []).length < 3)) hit(2, 10, '低', '部分页面关键组件少于 3 个', '补充核心组件');
    if (!/空状态|加载|错误|骨架/.test(md + JSON.stringify(pg))) hit(3, 20, '高', '未定义空 / 加载 / 错误状态', '为关键页面写明三态');
    if (!/对比度|可访问|无障碍|热区/.test(md)) hit(4, 15, '中', '未涉及可访问性', '补充对比度、热区、读屏要点');
  } else if (aid === 'dev') {
    const tk = d.tasks || [];
    if ((d.missing || []).length) hit(1, 20, '高', `${d.missing.join('、')} 未拆分任务`, '为每个故事补齐前后端任务');
    if (tk.some((t) => t.est > 5)) hit(2, 15, '中', '存在超过 5 人日的任务', '拆分到 ≤3 人日便于跟踪');
    if (!tk.some((t) => str(t.deps))) hit(3, 12, '中', '任务缺少依赖关系', '标注关键路径依赖');
    if (!(d.risks || []).length && !/技术风险/.test(md)) hit(4, 15, '中', '未识别技术风险', '列出预研项与降级方案');
  } else if (aid === 'test') {
    const cs = d.cases || [];
    if (!cs.some((c) => c.story === '-')) hit(3, 20, '高', '缺少非功能用例', '补充性能、安全、兼容用例');
    if (cs.filter((c) => VAGUE.test(c.expect) && !/\d/.test(c.expect)).length > cs.length / 3) hit(2, 18, '中', '较多预期结果不可判定', '预期写成可断言的数值或状态');
    if (cs.some((c) => !/\d\)|1\./.test(c.steps))) hit(1, 10, '低', '部分步骤未编号', '使用 1) 2) 3) 编号并给出测试数据');
  } else if (aid === 'accept') {
    if (!/AI 验收结论|验收建议/.test(md)) hit(0, 20, '中', '缺少明确结论', '给出上线 / 有条件 / 不上线结论');
    if (!/检查清单/.test(md)) hit(3, 15, '中', '缺少上线前检查清单', '补充 5-8 条上线检查项');
  }
  dims.forEach((x) => { x.score = Math.max(30, Math.min(95, x.score)); if (!x.comment) x.comment = '达到评审要求'; });
  const score = Math.round(dims.reduce((a, x) => a + x.score, 0) / dims.length);
  return { score, dims, issues, summary: issues.length ? `发现 ${issues.length} 个可改进点` : '结构完整，可直接用于评审', mode: 'heuristic', at: new Date().toISOString() };
}

const REVIEW_SYS = (aid) => `你是一位挑剔但建设性的产品评审委员会主席（20 年经验，曾任大厂产品总监）。对给定的「${{ plan: 'PRD / 需求分析', story: '用户故事与验收标准', design: '交互设计说明', dev: '技术方案与任务拆分', test: '测试用例', accept: '验收报告' }[aid]}」做会前评审。
按以下维度逐项 0-100 打分（90+ 可直接上会；75-89 小改；<75 需返工），必须指出具体位置与改法，不说空话，不使用 emoji，简体中文。
维度：${REVIEW_DIMS[aid].join('、')}
只输出一个 JSON 对象：{"score":总分,"summary":"一句话结论","dimensions":[{"name":"维度名","score":分数,"comment":"一句具体评价"}],"issues":[{"severity":"高|中|低","problem":"具体问题（指明章节/条目）","suggestion":"可直接执行的修改方式"}],"strengths":["亮点"]}
issues 3-6 条，按严重度排序。`;

export async function reviewOutput(aid, p, settings, hooks = {}) {
  const out = p.outputs?.[aid]; if (!out) throw new Error('尚无产出可评审');
  const h = heuristicReview(aid, out, p);
  if (!llmReady(settings)) return h;
  try {
    const r = await chatStream({ settings, messages: [{ role: 'system', content: REVIEW_SYS(aid) }, { role: 'user', content: JSON.stringify({ 项目: p.name, 需求: p.requirement, 项目记忆: projectMemory(p), 文档: out.md.slice(0, 14000) }) }], json: true, onDelta: hooks.onDelta, signal: hooks.signal, maxTokens: 2500, temperature: 0.2 });
    const j = parseJson(r.text);
    const dims = arr(j.dimensions).filter((x) => str(x?.name)).map((x) => ({ name: x.name, score: Math.max(0, Math.min(100, Number(x.score) || 0)), comment: String(x.comment || '') }));
    const issues = arr(j.issues).filter((x) => str(x?.problem)).map((x) => ({ severity: ['高', '中', '低'].includes(x.severity) ? x.severity : '中', problem: x.problem, suggestion: String(x.suggestion || '') }));
    if (!dims.length) throw new Error('评审维度为空');
    const score = Math.round(Number(j.score) || dims.reduce((a, x) => a + x.score, 0) / dims.length);
    return { score, dims, issues, strengths: arr(j.strengths).filter(str), summary: String(j.summary || ''), mode: 'llm', usage: r.usage, cost: cost(r.usage, settings), at: new Date().toISOString() };
  } catch (e) { if (/已取消/.test(e.message)) throw e; return { ...h, note: '模型评审失败，已用规则评审：' + e.message.slice(0, 60) }; }
}
const OFFLINE_IMPROVE = { story: '细化验收标准', test: '补充性能、安全与兼容测试', dev: '', design: '', plan: '', accept: '' };
export function improveFeedback(review, llm = true, aid = '') {
  if (!llm) return OFFLINE_IMPROVE[aid] || '';
  const list = (review?.issues || []).filter((i) => i.severity !== '低').concat((review?.issues || []).filter((i) => i.severity === '低')).slice(0, 6);
  return `根据评审意见逐条修改（保留其余内容不变）：\n${list.map((i, k) => `${k + 1}. [${i.severity}] ${i.problem} → ${i.suggestion}`).join('\n')}`;
}

// ---------------- 行内 AI 操作 ----------------
export const INLINE_ACTIONS = [
  { id: 'polish', name: '润色', icon: 'Wand2', sys: '把文本润色为专业、简洁、可直接上会的产品文档语言，保留事实与数字，不新增信息。' },
  { id: 'expand', name: '扩写', icon: 'Maximize2', sys: '在原意基础上扩写：补充具体场景、边界条件、数据口径或示例，信息密度高，避免套话，长度约为原文 2 倍。' },
  { id: 'shorten', name: '精简', icon: 'Minimize2', sys: '精简到原文 50% 以内，保留关键结论、数字和行动项。' },
  { id: 'table', name: '转表格', icon: 'Table2', sys: '把文本整理为一个 Markdown 表格，自行选择最合适的列（如 项目/说明/负责人/时间），不要表格以外的内容。' },
  { id: 'story', name: '转用户故事', icon: 'BookOpen', sys: '把文本转为用户故事：「作为…，我想要…，以便…」，并给出 3 条 Given-When-Then 验收标准（主流程/异常/边界），Then 必须可观测。用 Markdown 列表输出。' },
  { id: 'risk', name: '找风险', icon: 'ShieldAlert', sys: '找出该段内容的潜在风险、漏洞与待确认问题，每条给出应对建议，用 Markdown 列表输出，最多 5 条。' },
];
const INLINE_BASE = '你是资深产品经理的写作助手。只输出处理后的结果正文（Markdown），不要解释、不要前言、不要代码围栏，不使用 emoji，简体中文。';
function offlineInline(kind, text) {
  const t = text.trim(); const sents = t.split(/(?<=[。；;！!？?\n])/).map((x) => x.trim()).filter(Boolean);
  if (kind === 'polish') return t.replace(/\s+/g, ' ').replace(/，，+/g, '，').replace(/([。！？])\1+/g, '$1').replace(/非常|十分|其实|基本上/g, '');
  if (kind === 'shorten') return sents.slice(0, Math.max(1, Math.ceil(sents.length / 2))).join('').slice(0, Math.max(20, Math.ceil(t.length * 0.5)));
  if (kind === 'expand') return `${t}\n\n- **适用场景**：核心用户在高频路径中使用该能力\n- **边界条件**：空数据、无权限、网络异常时给出明确提示\n- **衡量口径**：以使用该能力的去重用户数 / 活跃用户数衡量，按自然周统计`;
  if (kind === 'table') { const rows = (sents.length > 1 ? sents : t.split(/[，,、]/)).map((x) => x.replace(/[。；;]$/, '').trim()).filter(Boolean); return `| 序号 | 内容 | 负责人 | 时间 |\n|---|---|---|---|\n${rows.map((r, i) => `| ${i + 1} | ${r.replace(/\|/g, '/')} | 待定 | 待定 |`).join('\n')}`; }
  if (kind === 'story') return `- **作为** 目标用户，**我想要** ${t.slice(0, 40)}，**以便** 更高效地完成任务\n  1. **Given** 已登录，**When** 执行主流程，**Then** 3 秒内看到结果并记录状态\n  2. **Given** 网络中断，**When** 提交操作，**Then** 提示「网络异常，已保存草稿」\n  3. **Given** 无权限账号，**When** 访问该功能，**Then** 返回 403 并提示申请权限`;
  if (kind === 'risk') return `- **范围风险**：「${t.slice(0, 20)}」描述未定义边界 → 明确不做什么\n- **口径风险**：缺少可量化验收口径 → 补充指标定义\n- **依赖风险**：可能依赖外部系统 → 提前确认接口与排期`;
  return t;
}
export async function inlineAction(kind, text, p, settings, hooks = {}, custom = '') {
  const a = INLINE_ACTIONS.find((x) => x.id === kind);
  if (!llmReady(settings)) { await new Promise((r) => setTimeout(r, 150)); return { text: offlineInline(kind, text), mode: 'template' }; }
  const sys = `${INLINE_BASE}\n任务：${custom || a?.sys || '按用户指令改写。'}`;
  const r = await chatStream({ settings, messages: [{ role: 'system', content: sys }, { role: 'user', content: `项目背景：${p.name}——${(p.requirement || '').slice(0, 300)}\n\n待处理文本：\n${text}` }], onDelta: hooks.onDelta, signal: hooks.signal, maxTokens: 2000, temperature: 0.5, retries: 2 });
  return { text: r.text.replace(/^```\w*\n?|```$/g, '').trim(), mode: 'llm', usage: r.usage, cost: cost(r.usage, settings) };
}
/** 在 Markdown 中替换选中文本；找不到则返回 null */
export function replaceInMd(md, sel, rep) {
  if (!sel) return null; if (md.includes(sel)) return md.replace(sel, rep);
  const norm = sel.replace(/\s+/g, ' ').trim(); const flat = md.replace(/\*\*/g, '');
  if (flat.includes(norm)) return flat.replace(norm, rep);
  const first = sel.split('\n').map((x) => x.trim()).find((x) => x.length >= 4); if (first && md.includes(first)) return md.replace(first, rep);
  return null;
}

// ---------------- 文档追问（多轮） ----------------
const CHAT_SYS = '你是这份文档的作者兼资深产品顾问。基于给定文档和项目记忆回答追问：先给结论，再给依据（引用文档中的具体条目），必要时给出可直接粘贴进文档的修改稿。回答简洁专业，Markdown，简体中文，不使用 emoji。文档未覆盖的信息要明确说明是你的建议而非文档内容。';
export async function docChat(aid, p, history, question, settings, hooks = {}) {
  const out = p.outputs?.[aid]; const md = out?.md || '';
  if (!llmReady(settings)) {
    const kws = [...new Set(question.replace(/[？?，,。！!]/g, ' ').split(/\s+|的|吗|怎么|如何|是否|哪些|什么/).filter((x) => x.length >= 2))];
    const lines = md.split('\n').filter((l) => kws.some((k) => l.includes(k))).slice(0, 6);
    await new Promise((r) => setTimeout(r, 150));
    return { text: lines.length ? `**结论**：文档中与「${kws.slice(0, 3).join('、')}」相关的内容如下（离线检索）：\n\n${lines.map((l) => '> ' + l.replace(/^#+\s*/, '')).join('\n>\n')}\n\n启用 LLM 后可获得分析与修改建议。` : `**结论**：文档中未找到与该问题直接相关的内容。建议在对应章节补充，或启用 LLM 获得建议。`, mode: 'template' };
  }
  const msgs = [{ role: 'system', content: CHAT_SYS }, { role: 'user', content: `项目记忆：${JSON.stringify(projectMemory(p))}\n\n当前文档：\n${md.slice(0, 16000)}` }, { role: 'assistant', content: '已阅读文档，请提问。' },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: question }];
  const r = await chatStream({ settings, messages: msgs, onDelta: hooks.onDelta, signal: hooks.signal, maxTokens: 2500, temperature: 0.4, retries: 2 });
  return { text: r.text.trim(), mode: 'llm', usage: r.usage, cost: cost(r.usage, settings) };
}

// ---------------- 提示词模板库 ----------------
export const PROMPT_LIBRARY = {
  plan: [
    ['聚焦 MVP', '把范围收敛到 4 周可上线的 MVP，其余功能放入 V1.1/V1.2，并说明取舍理由'],
    ['补强指标口径', '为北极星和每个过程指标写清分子/分母/时间窗/排除规则与数据来源'],
    ['竞品深挖', '竞品增加到 4 个，补充定价与目标客群对比，opportunity 写成可验证假设'],
    ['风险上会版', '风险补充触发信号（早期预警指标），每条有负责人与时间盒'],
    ['B 端视角', '按 B 端采购决策链重写画像（使用者/决策者/付费者），补充权限与审计需求'],
  ],
  story: [['补异常场景', '请为每个故事补充一条网络中断或弱网场景下的验收标准，其他内容保持不变'], ['拆大故事', '把 8 点及以上的故事拆成更小的故事，保证 INVEST 中的 Small'], ['量化 Then', '把所有 Then 改写成可观测的状态或数值，去掉「成功」「正常」等空词'], ['补权限 AC', '为涉及数据的故事补充越权访问的验收标准']],
  design: [['补三态', '为每个页面补充加载 / 空 / 错误三态说明'], ['移动优先', '按移动端单手操作重排关键操作位置'], ['无障碍', '补充对比度、热区与读屏标签要求']],
  dev: [['估时保守', '估时保守一些，翻倍'], ['补可观测性', '补充日志、指标、告警与灰度发布任务'], ['安全加固', '补充鉴权、限流、敏感数据加密与审计日志任务']],
  test: [['性能安全', '增加性能和安全测试'], ['边界数据', '为每条用例给出具体测试数据（边界值、非法值）'], ['兼容回归', '补充多端兼容与回归用例']],
  accept: [['突出风险', '突出风险与遗留项，给出上线条件'], ['管理层摘要', '开头增加 3 行管理层摘要：结论、风险、需要的决策']],
};

// ---------------- 版本差异（行级 LCS） ----------------
export function lineDiff(a = '', b = '') {
  const A = a.split('\n'), B = b.split('\n'); const n = A.length, m = B.length;
  if (n * m > 4e6) return [...A.map((s) => ({ t: 'del', s })), ...B.map((s) => ({ t: 'add', s }))];
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: 'eq', s: A[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: 'del', s: A[i++] }); else out.push({ t: 'add', s: B[j++] }); }
  while (i < n) out.push({ t: 'del', s: A[i++] }); while (j < m) out.push({ t: 'add', s: B[j++] });
  return out;
}
