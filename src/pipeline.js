// 智能体运行编排：LLM（结构化 JSON + 流式）优先，失败回退模板
import { jsonrepair } from 'jsonrepair';
import { GEN, UPSTREAM, AGENTS, analyze, parseFeedback, mdStories, mdTasks, mdCases, evaluate } from './agents.js';
import { pageType, TYPE_NAME, detectDomain } from './domain.js';
import { chatStream, llmReady, cost } from './llm.js';
import { projectMemory } from './ai.js';

const pad = (n, w = 2) => String(n).padStart(w, '0');
const str = (x) => typeof x === 'string' && x.trim().length > 0;
const s = (x, d = '') => (str(x) ? x.trim() : d);
const arr = (x) => (Array.isArray(x) ? x : []);
const TYPES = ['list', 'form', 'auth', 'chat', 'dash', 'admin', 'detail'];
const today = () => new Date().toISOString().slice(0, 10);
const cell = (x) => String(x ?? '').replace(/\|/g, '/').replace(/\n+/g, ' ');

/** 从模型输出中提取 JSON：去围栏 → 截取最外层对象 → 直接解析 → jsonrepair 修复 */
export function extractJson(txt) {
  const raw = String(txt || '').replace(/^\uFEFF/, '');
  // 1) 逐个 { 起点做「字符串感知」的括号配对，取第一个能直接解析的完整对象：
  //    前后的说明文字里出现 {…} 或围栏标记都不会干扰
  for (let a = raw.indexOf('{'); a >= 0; a = raw.indexOf('{', a + 1)) {
    const end = balancedEnd(raw, a);
    if (end < 0) continue;
    try { const v = JSON.parse(raw.slice(a, end + 1)); if (v && typeof v === 'object') return v; } catch { /* 试下一个起点 */ }
  }
  // 2) 兜底：去围栏 → 截取最外层 → jsonrepair（截断/单引号等损坏输出）
  let t = raw.replace(/```(?:json|JSON)?/g, '').trim();
  const a = t.indexOf('{'); if (a < 0) throw new Error('输出中未找到 JSON 对象');
  const b = t.lastIndexOf('}'); t = b > a ? t.slice(a, b + 1) : t.slice(a);
  try { return JSON.parse(t); } catch { try { return JSON.parse(jsonrepair(t)); } catch (e) { throw new Error('JSON 无法解析/修复：' + e.message.slice(0, 80)); } }
}

function balancedEnd(s, start) {
  let depth = 0, inStr = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === '{') depth++; else if (ch === '}' && --depth === 0) return i;
  }
  return -1;
}

// ---------------- 提示词 ----------------
const BASE = `你是国内一线互联网公司产品研发团队中的资深专家。写作原则：
- 简体中文；具体、可落地、贴合该业务与「项目记忆」（已拍板决策、澄清结论、团队背景知识必须遵守，不得与之矛盾）；
- 每条内容都要能回答「谁 / 做什么 / 怎么衡量」，有数字的地方给出数字或区间，未知信息写明假设；
- 禁止空话套话（如「提升用户体验」「打造闭环」「赋能」），禁止占位符（如「产品A」「XXX」），不使用 emoji；
- 输出前按质量标准自检一遍再输出。只输出一个 JSON 对象，不要任何解释或 Markdown 围栏。`;
const PROMPT = {
  clarify: `${BASE}
角色：资深产品经理。在写 PRD 之前，对模糊需求提出 4-6 个高质量澄清问题。输出 JSON：
{"questions":[{"id":"Q1","question":"问题（具体、可回答）","why":"为什么要问（影响什么决策）","options":["可选答案A","可选答案B","可选答案C"],"default":"若用户跳过时的合理默认假设"}]}
要求：问题覆盖目标用户、核心场景/边界、成功指标、平台与约束、非目标；options 3 个且互斥；default 必须可直接用于后续规划。禁止空泛问题（如「有什么其他需求吗」）。每个 why 必须点名会影响的具体决策（范围/指标/权限/合规之一）。`,
  plan: `${BASE}
角色：有 10 年经验的资深产品经理（规划智能体）。产出可直接贴到 Notion/飞书评审的 PRD 原料，而非空话。输出 JSON：
{"domain":"行业领域","summary":"一句话产品定义（谁·做什么·带来什么结果）",
"problem":"问题陈述：谁在什么场景下遇到什么痛苦，现有方案为何不够",
"goals":["可衡量的目标1","目标2"],"nonGoals":["明确不做的事1","不做的事2"],
"value":"价值主张（相对竞品的差异化一句话）",
"personas":[{"name":"化名","role":"真实职衔/身份","age":30,"goal":"可验证的目标","pain":"具体痛点（含频率/代价）"}],
"competitors":[{"name":"真实竞品名","strength":"优势","weakness":"不足","opportunity":"我们可切入的差异点（可验证）"}],
"features":[{"name":"4-12字功能名","desc":"用户价值一句话（非实现细节）","type":"list|form|auth|chat|dash|admin|detail","reach":季度触达用户数,"impact":0.25|0.5|1|2|3,"confidence":50-100,"effort":人周0.5-8,"moscow":"Must|Should|Could"}],
"northStar":"北极星指标名","northStarDef":"统计口径：分子/分母/时间窗/排除规则","metrics":[{"name":"过程指标名","def":"统计口径（如何算、数据源）"}],"guardrails":[{"name":"护栏名","threshold":"阈值与口径"}],
"compliance":"相关法规/合规/隐私要求","decisions":["已拍板的关键决策（可进决策日志）"],
"roadmap":[{"phase":"MVP|V1.1|V1.2","weeks":"第X-Y周","scope":"功能名顿号分隔","goal":"阶段可验证目标"}],
"risks":[{"risk":"具体风险","prob":"高|中|低","impact":"高|中|低","owner":"建议负责人角色","timebox":"应对时间盒如 2 周内","mitigation":"可执行的应对","signal":"早期预警信号"}],
"assumptions":[{"assumption":"关键假设","validate":"验证方式与通过标准"}],"openQuestions":["上会需拍板的待决问题"],
"mvpRationale":"MVP 范围取舍理由（为什么先做这些、为什么不做那些）"}
质量标准（会议可直接投影）：
1) competitors ≥3 且必须是中国市场真实产品名（禁止「产品A/竞品B」占位），strength/weakness/opportunity 各一句可验证事实；
2) features 覆盖需求全部能力且 6-9 个，desc 写用户价值不是实现；
3) goals/nonGoals 各 ≥2，goals 含可量化口径；personas 3 且 pain 含频率或代价；
4) risks 4，每条必须含 owner（角色）与 timebox（如「2 周内」），mitigation 可执行；decisions ≥2 可进决策日志；
5) roadmap 至少 MVP + V1.1，每阶段 goal 含数值；northStar + northStarDef 必须写清统计口径（分子/分母/时间窗/排除规则）；metrics 3-4 个，def 同理且注明数据源；guardrails ≥2；\n6) goals 写成「指标 + 基线/目标值 + 时间」，如「上线 8 周内周活跃班级 ≥ 300」；\n7) 一致性：moscow=Must 的功能必须且只能出现在 MVP 范围，支撑 goals 与北极星的功能必须是 Must；路线图、目标、优先级三者不得互相矛盾；\n8) assumptions 3 条（含验证方式）、openQuestions 2-4 条、mvpRationale 必填；compliance 点名具体法规条目（如《个人信息保护法》《未成年人保护法》）及落地要求。
type 规则：列表=list 表单=form 登录=auth 会话=chat 统计=dash 后台审核=admin 详情流程=detail。`,
  story: `${BASE}
角色：敏捷教练（用户故事智能体）。产出符合 INVEST 的用户故事 + 可测试的 Given-When-Then。输出 JSON：
{"stories":[{"feature":"F1","role":"来自画像的身份","want":"想要的能力","so":"业务价值","priority":"Must|Should|Could","points":1|2|3|5|8|13,"invest":{"independent":true,"negotiable":true,"valuable":true,"estimable":true,"small":true,"testable":true},"ac":[{"given":"前置","when":"操作","then":"可判定结果"}],"notes":"依赖/边界"}]}
要求：一功能一故事（feature 填功能清单 id）；role 用画像中的具体身份；so 写可衡量的业务价值；每故事 3-5 条 AC，必须依次覆盖：主流程、异常/边界（网络失败、空数据、超限、并发之一）、权限或数据一致性；Then 含可观测状态、文案或数值（禁止「成功」「正常」「正确」等空词）；given/when 给出具体数据示例；priority 对齐功能清单；points 用斐波那契且 ≤8（更大的需在 notes 建议拆分）；notes 写清依赖、非目标边界与埋点。`,
  design: `${BASE}
角色：交互设计师（设计智能体）。基于用户故事设计信息架构和页面，输出 JSON：
{"ia":[{"module":"一级模块（如：底部Tab/后台菜单）","pages":["页面名"]}],"journey":["核心用户旅程步骤"],
"pages":[{"story":"US-01","name":"页面名","type":"list|form|auth|chat|dash|admin|detail","components":["关键组件"],"interaction":"关键交互与状态说明"}],
"guidelines":["设计规范要点"]}
要求：每个故事至少对应 1 个页面（story 填故事 ID）；type 决定低保真线框模板，必须与页面形态一致；components 3-6 个且是具体组件（如「截止时间选择器」而非「表单」）；interaction 写清主操作、反馈与加载/空/错误三态；journey 5-8 步，覆盖首次使用到完成目标；guidelines 5-6 条，包含状态设计、可访问性（对比度≥4.5:1、热区≥44px）与平台规范。`,
  dev: `${BASE}
角色：技术负责人（开发智能体）。基于用户故事与页面设计给出技术方案与任务拆分，输出 JSON：
{"architecture":{"frontend":"前端方案","backend":"后端方案","data":"数据存储","infra":"部署与运维","security":"安全与合规"},
"apis":[{"method":"GET|POST|PUT|PATCH|DELETE","path":"/api/v1/...","desc":"说明","story":"US-01"}],
"tasks":[{"title":"任务标题（动宾结构）","type":"前端|后端|数据|基础|联调|测试","est":人日(0.5-5),"story":"US-01 或 -","deps":"依赖的任务序号如 T-01，可空"}],
"risks":["技术风险与预研建议"]}
要求：架构各项写具体选型与理由（贴合项目记忆中的平台与合规）；每个故事至少 1 个前端任务和 1 个后端任务；另有基础设施、联调、测试各至少 1 个（story 填 "-"）；单任务 0.5-3 人日为宜、不超过 5；apis 覆盖所有故事，desc 注明关键入参与幂等/鉴权；任务按依赖顺序排列，从 T-01 开始编号，deps 写依赖任务号；risks 3-5 条，每条含预研或降级方案。`,
  test: `${BASE}
角色：测试负责人（测试智能体）。为每个故事的每条验收标准至少设计 1 条测试用例，另加 3-4 条非功能用例（story 填 "-"，ac 填 0），输出 JSON：
{"cases":[{"story":"US-01","ac":1,"title":"用例标题","pre":"前置条件","steps":"1) … 2) … 3) …","expect":"预期结果（可判定）","level":"P0|P1|P2"}]}
要求：ac 为该故事验收标准的序号（从 1 开始），每条 AC 至少 1 条用例；steps 用 1) 2) 3) 编号，具体到操作与测试数据（含边界值/非法值）；expect 必须可断言（状态、文案、数值、耗时）；主流程 P0、异常 P1、体验 P2；非功能用例覆盖性能（给出并发与 P95 阈值）、安全（越权/注入）、兼容或合规。`,
  accept: `你是验收负责人（验收智能体）。根据给定的逐条核对数据（验收标准覆盖、测试执行结果、开发任务完成度）和缺陷，用简体中文 Markdown 写一段验收结论，包含：## AI 验收结论（开头一句明确结论：同意上线 / 有条件上线 / 不建议上线，再用 1 段说明依据，引用具体故事与用例编号）、## 风险与遗留（要点列表，每条含影响与负责人）、## 上线前检查清单（5-8 条，与本项目业务与合规相关，可勾选）、## 上线后观察指标（2-3 个，含阈值与回滚条件）。不使用 emoji，不要重复输出逐条核对表。`,
};

// ---------------- 上游上下文（精简 JSON，减少 token） ----------------
function context(aid, p) {
  const o = p.outputs || {}; const pl = o.plan?.data, st = o.story?.data?.stories, ds = o.design?.data;
  const ctx = { 项目: p.name, 需求: p.requirement }; if (p.clarify?.answers?.length) ctx.澄清结论 = p.clarify.answers.map((a) => ({ 问题: a.q, 回答: a.a }));
  if (aid !== 'plan' && pl) { ctx.功能清单 = pl.features.map((f) => ({ id: f.id, name: f.name, desc: f.desc, type: f.type, priority: f.priority })); ctx.用户画像 = pl.personas.map((x) => x.role); ctx.领域 = pl.domain?.name; }
  if (['design', 'dev', 'test'].includes(aid) && st) ctx.用户故事 = st.map((x) => ({ id: x.id, role: x.role, want: x.want, priority: x.priority, ...(aid === 'test' ? { ac: x.ac } : { type: x.type }) }));
  if (aid === 'dev' && ds) ctx.页面 = ds.pages.map((x) => ({ id: x.id, name: x.name, story: x.story, type: x.type }));
  if (aid === 'dev' && pl?.compliance) ctx.合规 = pl.compliance;
  const mem = projectMemory(p); if (Object.keys(mem).length) ctx.项目记忆 = mem;
  return ctx;
}

// ---------------- 校验 + 规范化 + 渲染 ----------------
function priorityByRice(fs) { const sorted = [...fs].sort((a, b) => b.rice - a.rice); sorted.forEach((f, k) => { f.priority = k < Math.ceil(fs.length * 0.4) ? 'Must' : k < Math.ceil(fs.length * 0.75) ? 'Should' : 'Could'; }); }
const NORM = {
  plan(j, p) {
    const features = arr(j.features).filter((f) => str(f?.name)).slice(0, 12).map((f, i) => {
      const reach = Math.max(1, Math.round(Number(f.reach) || 1000)), impact = Math.min(3, Math.max(0.25, Number(f.impact) || 1)), conf = Math.min(100, Math.max(10, Number(f.confidence) || 80)), effort = Math.min(12, Math.max(0.5, Number(f.effort) || 2));
      return { id: 'F' + (i + 1), name: f.name.trim().slice(0, 20), desc: s(f.desc), type: TYPES.includes(f.type) ? f.type : pageType(f.name), reach, impact, conf, effort, rice: Math.round((reach * impact * conf / 100) / effort), moscow: ['Must', 'Should', 'Could'].includes(f.moscow) ? f.moscow : '' };
    });
    if (features.length < 3) throw new Error(`功能点过少（${features.length}）`);
    if (features.every((f) => f.moscow) && features.some((f) => f.moscow === 'Must')) features.forEach((f) => { f.priority = f.moscow; }); else priorityByRice(features);
    features.forEach((f) => delete f.moscow);
    const personas = arr(j.personas).filter((x) => str(x?.role)).slice(0, 5).map((x) => ({ name: s(x.name, '用户'), role: x.role.trim(), age: Number(x.age) || '', goal: s(x.goal), pain: s(x.pain) }));
    if (!personas.length) throw new Error('缺少用户画像');
    const dom = detectDomain(p.requirement);
    const competitors = arr(j.competitors).filter((c) => str(c?.name)).map((c) => [c.name, s(c.strength), s(c.weakness), s(c.opportunity)]);
    const metricDefs = arr(j.metrics).map((m) => (typeof m === 'string' ? { name: m, def: '' } : { name: s(m?.name || m?.metric), def: s(m?.def || m?.definition) })).filter((m) => m.name);
    const north = s(j.northStar, metricDefs[0]?.name || dom.metrics?.[0] || '核心任务完成率');
    const northDef = s(j.northStarDef, metricDefs[0]?.def || '待补充分子/分母/时间窗');
    const guardrails = arr(j.guardrails).map((g) => (typeof g === 'string' ? g : `${s(g?.name)}${g?.threshold ? '=' + s(g.threshold) : ''}`)).filter(str);
    const risks = arr(j.risks).filter((r) => r && str(r.risk)).map((r) => ({ risk: r.risk.trim(), prob: s(r.prob, '中'), impact: s(r.impact, '中'), owner: s(r.owner, '待指派'), timebox: s(r.timebox, '待定'), mitigation: s(r.mitigation), signal: s(r.signal) }));
    return { llm: true, summary: s(j.summary), problem: s(j.problem), value: s(j.value), goals: arr(j.goals).filter(str), nonGoals: arr(j.nonGoals).filter(str), decisions: arr(j.decisions).filter(str), roles: personas.map((x) => x.role), personas, features,
      domain: { id: dom.id, name: s(j.domain, dom.name), metrics: [north, ...metricDefs.map((m) => m.name)], metricDefs: [{ name: north, def: northDef }, ...metricDefs.filter((m) => m.name !== north)], compliance: s(j.compliance, dom.compliance), competitors },
      guardrails, roadmap: arr(j.roadmap).filter((r) => r && str(r.phase)), risks, edits: { add: [], remove: [] },
      assumptions: arr(j.assumptions).map((a) => (typeof a === 'string' ? { assumption: a, validate: '' } : { assumption: s(a?.assumption), validate: s(a?.validate) })).filter((a) => a.assumption), openQuestions: arr(j.openQuestions).filter(str), mvpRationale: s(j.mvpRationale) };
  },
  story(j, p) {
    const fmap = Object.fromEntries((p.outputs.plan?.data?.features || []).map((f) => [f.id, f]));
    const stories = arr(j.stories).filter((x) => str(x?.want)).map((x, i) => {
      const ac = arr(x.ac).filter((c) => str(c?.given) && str(c?.when) && str(c?.then)).map((c) => ({ given: c.given.trim(), when: c.when.trim(), then: c.then.trim() }));
      if (!ac.length) throw new Error(`故事「${x.want}」缺少有效验收标准`);
      const f = fmap[x.feature] || Object.values(fmap)[i];
      return { id: 'US-' + pad(i + 1), feature: f?.id || 'F' + (i + 1), type: f?.type || pageType(x.want), role: s(x.role, '用户'), want: x.want.trim(), so: s(x.so, '完成目标'), priority: ['Must', 'Should', 'Could'].includes(x.priority) ? x.priority : f?.priority || 'Should', points: [1, 2, 3, 5, 8, 13].includes(Number(x.points)) ? Number(x.points) : 3, ac, notes: s(x.notes) };
    });
    if (!stories.length) throw new Error('stories 为空');
    return { stories };
  },
  design(j, p) {
    const st = p.outputs.story?.data?.stories || []; const ids = new Set(st.map((x) => x.id));
    let pages = arr(j.pages).filter((x) => str(x?.name)).map((x) => ({ name: x.name.trim().slice(0, 16), story: ids.has(x.story) ? x.story : '-', type: TYPES.includes(x.type) ? x.type : pageType(x.name), components: arr(x.components).filter(str).slice(0, 8), interaction: s(x.interaction) }));
    const repaired = []; st.forEach((x) => { if (!pages.some((pg) => pg.story === x.id)) { pages.push({ name: x.want.slice(0, 16), story: x.id, type: x.type, components: [], interaction: '' }); repaired.push(x.id); } });
    pages = pages.map((pg, i) => ({ id: 'P' + pad(i + 1), ...pg }));
    return { pages, ia: arr(j.ia).filter((m) => m && str(m.module)), journey: arr(j.journey).filter(str), guidelines: arr(j.guidelines).filter(str), repaired };
  },
  dev(j, p) {
    const ids = new Set((p.outputs.story?.data?.stories || []).map((x) => x.id)); let cap = 0, sp = 1;
    const tasks = arr(j.tasks).filter((t) => str(t?.title)).map((t, i) => { const est = Math.min(5, Math.max(0.5, Math.round((Number(t.est) || 1) * 2) / 2)); if (cap + est > 12) { sp++; cap = 0; } cap += est;
      return { id: 'T-' + pad(i + 1), title: t.title.trim(), type: ['前端', '后端', '数据', '基础', '联调', '测试'].includes(t.type) ? t.type : '前端', est, story: ids.has(t.story) ? t.story : '-', deps: s(t.deps), sprint: 'Sprint ' + sp }; });
    if (tasks.length < 3) throw new Error('任务过少');
    const missing = [...ids].filter((id) => !tasks.some((t) => t.story === id));
    return { tasks, architecture: j.architecture && typeof j.architecture === 'object' ? j.architecture : {}, apis: arr(j.apis).filter((a) => a && str(a.path)), risks: arr(j.risks).filter(str), missing };
  },
  test(j, p) {
    const st = p.outputs.story?.data?.stories || []; const ids = new Set(st.map((x) => x.id));
    let cases = arr(j.cases).filter((c) => str(c?.title)).map((c) => { const sid = ids.has(c.story) ? c.story : '-'; return { story: sid, ac: sid === '-' ? 0 : Math.max(1, parseInt(c.ac) || 1), title: c.title.trim(), pre: s(c.pre, '-'), steps: s(c.steps, '-'), expect: s(c.expect, '-'), level: ['P0', 'P1', 'P2'].includes(c.level) ? c.level : 'P1' }; });
    const filled = [];
    st.forEach((x) => x.ac.forEach((a, k) => { if (!cases.some((c) => c.story === x.id && c.ac === k + 1)) { cases.push({ story: x.id, ac: k + 1, title: `${x.want} - AC${k + 1}（自动补齐）`, pre: a.given, steps: `1) 以${x.role}身份进入 2) ${a.when}`, expect: a.then, level: k === 0 ? 'P0' : 'P1' }); filled.push(`${x.id}/AC${k + 1}`); } }));
    const order = (c) => (c.story === '-' ? 1e6 : st.findIndex((x) => x.id === c.story) * 100 + c.ac);
    cases = cases.sort((a, b) => order(a) - order(b)).map((c, i) => ({ id: 'TC-' + pad(i + 1, 3), ...c }));
    if (!cases.length) throw new Error('cases 为空');
    return { cases, filled };
  },
};

const RENDER = {
  plan(d, p) {
    const fs = [...d.features].sort((a, b) => b.rice - a.rice);
    return `# ${p.name} · 需求分析与 PRD

## 1. 需求理解
> ${p.requirement}

- **产品定义**：${d.summary}
- **领域**：${d.domain.name}　**目标角色**：${d.roles.join('、')}
- **核心问题**：${d.problem}
- **价值主张**：${d.value}

## 2. 目标 / 非目标
**目标**
${(d.goals || []).map((x) => `- ${x}`).join('\n') || '- （未给出）'}

**非目标（本期不做）**
${(d.nonGoals || []).map((x) => `- ${x}`).join('\n') || '- （未给出）'}

## 3. 用户画像
| 画像 | 身份 | 年龄 | 目标 | 痛点 |
|---|---|---|---|---|
${d.personas.map((x) => `| ${cell(x.name)} | ${cell(x.role)} | ${x.age} | ${cell(x.goal)} | ${cell(x.pain)} |`).join('\n')}

## 4. 竞品分析
| 竞品 | 优势 | 不足 | 我们的机会 |
|---|---|---|---|
${d.domain.competitors.map((c) => `| ${c.map(cell).join(' | ')} |`).join('\n')}

## 5. 功能清单与优先级（RICE）
| 编号 | 功能 | 说明 | 类型 | Reach | Impact | Confidence | Effort(人周) | RICE | MoSCoW |
|---|---|---|---|---|---|---|---|---|---|
${fs.map((f) => `| ${f.id} | ${cell(f.name)} | ${cell(f.desc)} | ${TYPE_NAME[f.type]} | ${f.reach} | ${f.impact} | ${f.conf}% | ${f.effort} | **${f.rice}** | ${f.priority} |`).join('\n')}

## 6. 指标体系（含统计口径）
| 指标 | 类型 | 统计口径 |
|---|---|---|
| ${cell(d.domain.metrics[0])} | 北极星 | ${cell((d.domain.metricDefs || []).find((m) => m.name === d.domain.metrics[0])?.def || '待定义：分子/分母/时间窗')} |
${(d.domain.metricDefs || []).filter((m) => m.name !== d.domain.metrics[0]).map((m) => `| ${cell(m.name)} | 过程 | ${cell(m.def || '待定义')} |`).join('\n') || (d.domain.metrics.slice(1).map((m) => `| ${cell(m)} | 过程 | 待定义 |`).join('\n') || '| — | — | — |')}
- **护栏指标**：${d.guardrails.join('、') || '-'}

## 7. 合规要求
${d.domain.compliance}

## 8. 路线图
| 阶段 | 时间 | 范围 | 目标 |
|---|---|---|---|
${d.roadmap.map((r) => `| ${cell(r.phase)} | ${cell(r.weeks)} | ${cell(r.scope)} | ${cell(r.goal)} |`).join('\n')}
${d.mvpRationale ? `\n**MVP 取舍理由**：${d.mvpRationale}\n` : ''}
## 9. 关键决策
${(d.decisions || []).map((x, i) => `${i + 1}. ${x}`).join('\n') || '- （无）'}

## 10. 风险评估
| 风险 | 概率 | 影响 | 负责人 | 时间盒 | 应对 | 预警信号 |
|---|---|---|---|---|---|---|
${d.risks.map((r) => `| ${cell(r.risk)} | ${cell(r.prob)} | ${cell(r.impact)} | ${cell(r.owner || '待指派')} | ${cell(r.timebox || '待定')} | ${cell(r.mitigation)} | ${cell(r.signal || '-')} |`).join('\n')}
${(d.assumptions || []).length ? `\n## 11. 关键假设与验证\n| 假设 | 验证方式 / 通过标准 |\n|---|---|\n${d.assumptions.map((a) => `| ${cell(a.assumption)} | ${cell(a.validate || '待定')} |`).join('\n')}\n` : ''}${(d.openQuestions || []).length ? `\n## 12. 上会待决问题\n${d.openQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n` : ''}`;
  },
  story: (d) => mdStories(d.stories),
  design(d, p) {
    return `# 交互设计说明

## 1. 信息架构
\`\`\`
${p.name}
${d.ia.map((m, i) => `${i === d.ia.length - 1 ? '└─' : '├─'} ${m.module}\n${arr(m.pages).map((x, k) => `${i === d.ia.length - 1 ? '   ' : '│  '}${k === m.pages.length - 1 ? '└─' : '├─'} ${x}`).join('\n')}`).join('\n')}
\`\`\`

## 2. 核心用户旅程
${d.journey.map((x, i) => `${i + 1}. ${x}`).join('\n')}

## 3. 页面清单
| 页面 | 名称 | 版式 | 对应故事 | 关键组件 | 交互说明 |
|---|---|---|---|---|---|
${d.pages.map((x) => `| ${x.id} | ${cell(x.name)} | ${TYPE_NAME[x.type]} | ${x.story} | ${cell(x.components.join('、'))} | ${cell(x.interaction)} |`).join('\n')}

## 4. 低保真线框（SVG）
${d.pages.map((x) => `### ${x.id} ${x.name}（${TYPE_NAME[x.type]}）\n[[wireframe:${x.id}]]`).join('\n\n')}

## 5. 设计规范
${d.guidelines.map((x) => `- ${x}`).join('\n')}
`;
  },
  dev(d) {
    const a = d.architecture; const L = { frontend: '前端', backend: '后端', data: '数据存储', infra: '部署运维', security: '安全合规' };
    return `# 技术方案与任务拆分

## 1. 架构
${Object.entries(L).filter(([k]) => a[k]).map(([k, n]) => `- **${n}**：${cell(a[k])}`).join('\n')}

## 2. 核心接口
| 方法 | 路径 | 说明 | 关联故事 |
|---|---|---|---|
${d.apis.map((x) => `| ${cell(x.method || 'GET')} | \`${cell(x.path)}\` | ${cell(x.desc)} | ${cell(x.story || '-')} |`).join('\n')}

${mdTasks(d.tasks)}
## 技术风险
${d.risks.map((x) => `- ${x}`).join('\n') || '- 无'}
`;
  },
  test: (d, p) => mdCases(d.cases, p.outputs.story?.data?.stories || []),
};

/** 运行一个智能体。hooks: { onDelta(text, attempt, isNotice), signal } */
export async function runClarify(project, settings, hooks = {}) {
  if (!llmReady(settings)) {
    const qs = [
      { id: 'Q1', question: '主要服务谁？', why: '决定画像与权限模型', options: ['老师/学生/家长', '运营/商家', '企业内部员工'], default: '根据需求推断的核心角色' },
      { id: 'Q2', question: '第一期必须交付的最小闭环是什么？', why: '锁定 MVP 范围', options: ['核心任务完成闭环', '数据看板先行', '管理后台先行'], default: '核心任务完成闭环' },
      { id: 'Q3', question: '成功如何衡量？', why: '定义北极星与过程指标', options: ['周活跃与完成率', '收入/GMV', '效率（人时节省）'], default: '周活跃与完成率' },
      { id: 'Q4', question: '明确不做哪些？', why: '写清 non-goals', options: ['暂不做商业化', '暂不做多端全覆盖', '暂不做复杂审批流'], default: '暂不做商业化' },
    ];
    return { questions: qs, mode: 'template' };
  }
  const r = await chatStream({ settings, messages: [{ role: 'system', content: PROMPT.clarify }, { role: 'user', content: JSON.stringify({ 项目: project.name, 需求: project.requirement }) }], json: true, onDelta: hooks.onDelta, signal: hooks.signal, maxTokens: 2000 });
  const j = extractJson(r.text); const questions = arr(j.questions).filter((q) => str(q?.question)).slice(0, 8).map((q, i) => ({ id: q.id || 'Q' + (i + 1), question: q.question, why: s(q.why), options: arr(q.options).filter(str).slice(0, 4), default: s(q.default) }));
  if (questions.length < 3) throw new Error('澄清问题过少');
  return { questions, mode: 'llm', usage: r.usage, ms: r.ms };
}

export async function runAgent(aid, project, settings, feedback = '', hooks = {}) {
  const up = project.outputs || {}; const t0 = performance.now();
  const base = GEN[aid](project, up, feedback);
  if (!llmReady(settings)) {
    if (feedback && aid !== 'plan') base.md += `\n## 本轮修订说明\n> 用户反馈：${feedback}\n\n已根据反馈重新生成${parseFeedback(feedback).flags.length ? '（识别到指令：' + parseFeedback(feedback).flags.join(', ') + '）' : ''}。\n`;
    await new Promise((r) => setTimeout(r, 300));
    return { ...base, mode: 'template', note: '', feedback, at: new Date().toISOString(), ms: Math.round(performance.now() - t0) };
  }
  const usage = { prompt_tokens: 0, completion_tokens: 0 }; let calls = 0; let note = '';
  const add = (u) => { if (u) { usage.prompt_tokens += u.prompt_tokens || 0; usage.completion_tokens += u.completion_tokens || 0; } };
  const finish = (o, mode) => ({ ...o, mode, note, feedback, at: new Date().toISOString(), ms: Math.round(performance.now() - t0), usage, cost: cost(usage, settings), calls });
  try {
    if (aid === 'accept') {
      const rows = base.data.rows; const runs = project.testRuns || {};
      const defects = (up.test?.data?.cases || []).filter((c) => runs[c.id]?.result === 'fail').map((c) => ({ id: c.id, title: c.title, note: runs[c.id]?.note }));
      const user = JSON.stringify({ 项目: project.name, 需求: project.requirement, 逐条核对: rows.map((r) => ({ 故事: r.id, 内容: r.want, 结论: r.verdict, 说明: r.reason, 用例通过: `${r.passed}/${r.cases.length}`, 任务: r.tasks })), 缺陷: defects, 系统建议: base.data.decision, ...(feedback ? { 用户修订意见: feedback } : {}) });
      calls++; const r = await chatStream({ settings, messages: [{ role: 'system', content: PROMPT.accept }, { role: 'user', content: user }], onDelta: hooks.onDelta, signal: hooks.signal, maxTokens: 2000 });
      add(r.usage); return finish({ md: base.md + '\n' + r.text.trim() + '\n', data: base.data }, 'llm');
    }
    const ctx = context(aid, project);
    const msgs = [{ role: 'system', content: PROMPT[aid] }, { role: 'user', content: JSON.stringify(ctx) }];
    if (feedback && up[aid]?.data) msgs.push({ role: 'assistant', content: JSON.stringify(compact(aid, up[aid].data)) }, { role: 'user', content: `请根据以下修订意见修改上一版，未涉及的部分保持不变，仍然只输出完整 JSON：${feedback}` });
    let lastErr;
    for (let attempt = 1; attempt <= 2; attempt++) {
      calls++; const r = await chatStream({ settings, messages: msgs, json: true, onDelta: hooks.onDelta, signal: hooks.signal });
      add(r.usage);
      try {
        const data = NORM[aid](extractJson(r.text), project);
        if (data.repaired?.length) note = `已自动为 ${data.repaired.join('、')} 补齐页面`;
        if (data.filled?.length) note = `模型遗漏 ${data.filled.length} 条验收标准的用例，已自动补齐`;
        if (data.missing?.length) note = `注意：${data.missing.join('、')} 未拆分开发任务`;
        if (aid === 'design') delete data.repaired; if (aid === 'test') delete data.filled;
        return finish({ md: RENDER[aid](data, project), data }, 'llm');
      } catch (e) {
        lastErr = e; hooks.onDelta?.(`\n\n[输出校验失败：${e.message}，要求模型修正…]\n\n`, attempt, true);
        msgs.push({ role: 'assistant', content: r.text.slice(0, 6000) }, { role: 'user', content: `上面的输出不符合要求：${e.message}。请严格按约定结构重新输出完整、合法的 JSON。` });
      }
    }
    throw lastErr;
  } catch (e) {
    if (e.message === '已取消' || /已取消|aborted|AbortError|The operation was aborted/i.test(e.message || '')) { const err = new Error('已取消'); throw err; }
    note = 'LLM 失败，已回退模板：' + e.message;
    if (feedback && aid !== 'plan') base.md += `\n## 本轮修订说明\n> 用户反馈：${feedback}\n`;
    return finish(base, 'template');
  }
}
function compact(aid, d) {
  if (aid === 'plan') return { summary: d.summary, problem: d.problem, goals: d.goals, nonGoals: d.nonGoals, competitors: d.domain?.competitors, northStar: d.domain?.metrics?.[0], metrics: d.domain?.metricDefs, guardrails: d.guardrails, compliance: d.domain?.compliance, decisions: d.decisions, assumptions: d.assumptions, openQuestions: d.openQuestions, mvpRationale: d.mvpRationale, personas: d.personas, features: d.features.map(({ name, desc, type, reach, impact, conf, effort, priority }) => ({ name, desc, type, reach, impact, confidence: conf, effort, moscow: priority })), roadmap: d.roadmap, risks: d.risks };
  if (aid === 'story') return { stories: d.stories.map(({ feature, role, want, so, priority, points, ac, notes }) => ({ feature, role, want, so, priority, points, ac, notes })) };
  if (aid === 'design') return { ia: d.ia, journey: d.journey, pages: d.pages.map(({ story, name, type, components, interaction }) => ({ story, name, type, components, interaction })), guidelines: d.guidelines };
  if (aid === 'dev') return { architecture: d.architecture, apis: d.apis, tasks: d.tasks.map(({ title, type, est, story, deps }) => ({ title, type, est, story, deps })), risks: d.risks };
  if (aid === 'test') return { cases: d.cases.map(({ story, ac, title, pre, steps, expect, level }) => ({ story, ac, title, pre, steps, expect, level })) };
  return d;
}
