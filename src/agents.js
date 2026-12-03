// 智能体引擎：领域感知的模板生成（离线）+ 可选 OpenAI 兼容 LLM（结构化 JSON 输出，校验失败回退模板）
import { detectDomain, pageType, TYPE_NAME, AC_TPL } from './domain.js';

export const AGENTS = [
  { id: 'plan', name: '规划智能体', desc: '需求分析、用户画像、竞品、指标、RICE 优先级、PRD 大纲、路线图、风险', color: '#6c8cff' },
  { id: 'story', name: '用户故事智能体', desc: 'As a… 用户故事 / Given-When-Then 验收标准 / 故事点', color: '#a66cff' },
  { id: 'design', name: '设计智能体', desc: '信息架构、用户旅程、SVG 低保真线框图、设计规范', color: '#ff6cb5' },
  { id: 'dev', name: '开发智能体', desc: '技术方案、接口设计、任务拆分与迭代排期（同步到看板）', color: '#ffa94d' },
  { id: 'test', name: '测试智能体', desc: '测试用例设计 + 执行记录（逐条标记通过/失败）', color: '#3ccf91' },
  { id: 'accept', name: '验收智能体', desc: '按验收标准 × 测试结果 × 开发进度核对，出验收报告', color: '#2fb8d6' },
];
export const UPSTREAM = { plan: [], story: ['plan'], design: ['story'], dev: ['story', 'design'], test: ['story'], accept: ['story', 'test', 'dev'] };

const ROLE_WORDS = ['管理员', '运营', '商家', '买家', '卖家', '学生', '老师', '教师', '医生', '患者', '会员', '客服', '销售', '经理', '员工', '家长', '创作者'];
const NOISE = /^(我们|需要|希望|做一个|做一款|开发|一个|一款|系统|平台|应用|产品|功能|用户|管理员|可以|可|能)+/;
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const today = () => new Date().toISOString().slice(0, 10);
const pad = (n, w = 2) => String(n).padStart(w, '0');

// ---------- 反馈指令解析（离线模式下让“对话修订”真正改变结构化结果） ----------
export function parseFeedback(fb = '') {
  const add = [], remove = [], flags = [];
  for (const m of fb.matchAll(/(?:增加|新增|添加|补充)(?:一个|功能|模块)?[「“"']?([^，。,;；\n「」“”"']{2,16})[」”"']?/g)) if (!/验收|用例|测试|性能|安全|细节/.test(m[1])) add.push(m[1].replace(/功能$/, '').trim());
  for (const m of fb.matchAll(/(?:删除|去掉|移除|砍掉)[「“"']?([^，。,;；\n「」“”"']{2,16})[」”"']?/g)) remove.push(m[1].replace(/功能$/, '').trim());
  if (/性能/.test(fb)) flags.push('perf'); if (/安全/.test(fb)) flags.push('sec'); if (/兼容/.test(fb)) flags.push('compat');
  if (/(更多|补充|细化|增加).{0,4}验收/.test(fb)) flags.push('moreAC'); if (/(估时|工期).{0,4}(翻倍|加倍|保守)/.test(fb)) flags.push('conservative');
  return { add, remove, flags };
}

export function analyze(req, edits = { add: [], remove: [] }) {
  const text = (req || '').trim();
  const domain = detectDomain(text);
  const roles = ROLE_WORDS.filter((r) => text.includes(r)); if (!roles.length) roles.push('用户');
  let parts = text.split(/[，,。；;、\n]|以及|并且|和|支持|包括|可以|能够|提供/).map((s) => s.trim().replace(NOISE, '').replace(NOISE, '')).filter((s) => s.length >= 2 && s.length <= 20 && !/面向|(应用|平台|系统|小程序|App|APP)$/.test(s));
  parts = [...new Set([...parts, ...edits.add])].filter((p) => !edits.remove.some((r) => p.includes(r) || r.includes(p)));
  if (parts.length < 3) parts = [...new Set([...parts, '账号注册与登录', '核心内容搜索与浏览', '消息通知', '数据统计看板'])].slice(0, Math.max(4, parts.length));
  const features = parts.slice(0, 10).map((name, i) => {
    const h = hash(name), type = pageType(name);
    const reach = [8000, 5000, 3000, 1500][(i + (h % 2)) % 4], impact = [3, 2, 2, 1, 0.5][(h >> 3) % 5] + (i === 0 ? 1 : 0), conf = [100, 80, 80, 50][(h >> 5) % 4], effort = { dash: 3, chat: 4, admin: 2, auth: 1.5, form: 2, detail: 3, list: 2 }[type];
    return { id: 'F' + (i + 1), name, type, reach, impact, conf, effort, rice: Math.round((reach * impact * conf / 100) / effort), added: edits.add.includes(name) };
  });
  const sorted = [...features].sort((a, b) => b.rice - a.rice);
  sorted.forEach((f, k) => { f.priority = k < Math.ceil(sorted.length * 0.4) ? 'Must' : k < Math.ceil(sorted.length * 0.75) ? 'Should' : 'Could'; });
  const personas = domain.personas.map(([n, role, age, goal, pain]) => ({ name: n, role, age, goal, pain }));
  return { domain: { id: domain.id, name: domain.name, metrics: domain.metrics, compliance: domain.compliance, competitors: domain.competitors }, roles, personas, features };
}

// ---------- 渲染器（模板与 LLM 结构化输出共用） ----------
export function mdStories(stories) {
  const pts = stories.reduce((a, s) => a + (s.points || 0), 0);
  return `# 用户故事与验收标准\n\n共 **${stories.length}** 个故事，合计 **${pts}** 故事点。每条验收标准都会被测试智能体映射为测试用例。\n\n| 故事 | 角色 | 内容 | 优先级 | 故事点 | 验收标准 |\n|---|---|---|---|---|---|\n${stories.map((s) => `| ${s.id} | ${s.role} | ${s.want} | ${s.priority} | ${s.points} | ${s.ac.length} |`).join('\n')}\n\n` +
    stories.map((s) => `## ${s.id} · ${s.want}  \`${s.priority}\` \`${s.points} 点\`\n**作为** ${s.role}，**我想要** ${s.want}，**以便** ${s.so}。\n\n**验收标准**\n${s.ac.map((a, j) => `${j + 1}. **Given** ${a.given}，**When** ${a.when}，**Then** ${a.then}`).join('\n')}\n${s.notes ? `\n> 备注：${s.notes}\n` : ''}`).join('\n');
}
export function mdTasks(tasks, stories = []) {
  const total = tasks.reduce((a, t) => a + Number(t.est || 0), 0); const sprints = [...new Set(tasks.map((t) => t.sprint))].sort();
  return `## 任务拆分（共 ${tasks.length} 项，约 ${total} 人日，${sprints.length} 个迭代）\n| 任务 | 标题 | 类型 | 估时(人日) | 关联故事 | 迭代 | 依赖 |\n|---|---|---|---|---|---|---|\n${tasks.map((t) => `| ${t.id} | ${t.title} | ${t.type} | ${t.est} | ${t.story} | ${t.sprint || '-'} | ${t.deps || '-'} |`).join('\n')}\n\n## 迭代计划\n${sprints.map((s) => `- **${s}**：${tasks.filter((t) => t.sprint === s).map((t) => t.id).join('、')}（${tasks.filter((t) => t.sprint === s).reduce((a, t) => a + Number(t.est), 0)} 人日）`).join('\n')}\n`;
}
export function mdCases(cases, stories = []) {
  const acTotal = stories.reduce((a, s) => a + s.ac.length, 0); const covered = new Set(cases.filter((c) => c.story !== '-').map((c) => c.story + '#' + c.ac)).size;
  return `# 测试用例\n\n- 功能用例 ${cases.filter((c) => c.story !== '-').length} 条，非功能用例 ${cases.filter((c) => c.story === '-').length} 条\n- 验收标准覆盖率：**${acTotal ? Math.round(covered / acTotal * 100) : 0}%**（${covered}/${acTotal}）\n- 执行方式：在本面板「执行」页签中逐条标记 通过 / 失败，结果会被验收智能体读取\n\n| 用例 | 关联 | 标题 | 前置条件 | 步骤 | 预期结果 | 级别 |\n|---|---|---|---|---|---|---|\n${cases.map((c) => `| ${c.id} | ${c.story === '-' ? '非功能' : c.story + '/AC' + c.ac} | ${c.title} | ${c.pre} | ${c.steps} | ${c.expect} | ${c.level} |`).join('\n')}\n`;
}

// ---------- 各智能体模板 ----------
function genPlan(p, up, fb) {
  const prev = up.plan?.data?.edits || { add: [], remove: [] }; const d = parseFeedback(fb);
  const edits = { add: [...new Set([...prev.add.filter((x) => !d.remove.includes(x)), ...d.add])], remove: [...new Set([...prev.remove.filter((x) => !d.add.includes(x)), ...d.remove])] };
  const a = analyze(p.requirement, edits); const { domain, personas, features } = a;
  const must = features.filter((f) => f.priority === 'Must'), should = features.filter((f) => f.priority === 'Should'), could = features.filter((f) => f.priority === 'Could');
  const top = must[0] || features[0];
  const md = `# ${p.name} · 需求分析与 PRD

## 1. 需求理解
> ${p.requirement || '（未填写需求）'}

- **领域识别**：${domain.name}　**目标角色**：${a.roles.join('、')}
- **核心问题**：${personas[0].role}「${personas[0].pain}」，现有方案无法在一个产品内完成「${features.slice(0, 3).map((f) => f.name).join('、')}」闭环
- **价值主张**：以「${top.name}」为切入点，让${personas[0].role}${personas[0].goal}
${edits.add.length || edits.remove.length ? `- **已采纳的修订**：${edits.add.map((x) => '新增「' + x + '」').concat(edits.remove.map((x) => '移除「' + x + '」')).join('；')}\n` : ''}
## 2. 目标 / 非目标
**目标**
- 核心路径「${features[0].name}」完成率 ≥ 80%
- 目标用户周活跃达到验证阈值
- 关键流程可在 3 步内完成

**非目标（本期不做）**
- 不做复杂商业化计费
- 不做全平台原生 App 覆盖
- 不做与本需求无关的社交信息流

## 3. 用户画像
| 画像 | 身份 | 年龄 | 目标 | 痛点 |
|---|---|---|---|---|
${personas.map((x) => `| ${x.name} | ${x.role} | ${x.age} | ${x.goal} | ${x.pain} |`).join('\n')}

## 4. 竞品分析
| 竞品 | 优势 | 不足 | 我们的机会 |
|---|---|---|---|
${domain.competitors.map(([n, s, w], i) => `| ${n} | ${s} | ${w} | 以「${features[i % features.length].name}」形成差异化 |`).join('\n')}

**差异化定位**：聚焦${a.roles[0]}的${domain.name}场景，做「更可信、更轻量、更闭环」的产品。

## 5. 功能清单与优先级（RICE）
| 编号 | 功能 | 类型 | Reach | Impact | Confidence | Effort(人周) | RICE | MoSCoW |
|---|---|---|---|---|---|---|---|---|
${[...features].sort((x, y) => y.rice - x.rice).map((f) => `| ${f.id} | ${f.name}${f.added ? '（新增）' : ''} | ${TYPE_NAME[f.type]} | ${f.reach} | ${f.impact} | ${f.conf}% | ${f.effort} | **${f.rice}** | ${f.priority} |`).join('\n')}

## 6. 指标体系（含统计口径）
| 指标 | 类型 | 统计口径 |
|---|---|---|
| ${domain.metrics[0]} | 北极星 | 目标用户中完成核心路径人数 / 周活跃 · 排除测试账号 |
${domain.metrics.slice(1).map((m) => `| ${m} | 过程 | 待与业务对齐统计口径 |`).join('\n')}
- **护栏指标**：崩溃率 < 0.1%、核心接口 P95 < 300ms、投诉率不升高
- **埋点**：${features.slice(0, 4).map((f) => `\`${f.type}_${f.id.toLowerCase()}_submit\``).join('、')} 等

## 7. PRD 大纲
1. 文档信息（v1.0 · ${today()}）与修订记录
2. 背景、问题陈述与目标
3. 用户画像与核心场景（${personas.map((x) => x.role).join(' / ')}）
4. 功能需求：${features.length} 项（Must ${must.length} / Should ${should.length} / Could ${could.length}）
5. 非功能需求：性能、安全、可用性 99.9%、可访问性
6. 数据与指标、埋点方案
7. 合规要求：${domain.compliance}
8. 风险、依赖与里程碑

## 8. 路线图
| 阶段 | 时间 | 范围 | 目标 |
|---|---|---|---|
| MVP | 第 1-4 周 | ${must.map((f) => f.name).join('、')} | 验证核心价值，种子用户 200 人 |
| V1.1 | 第 5-8 周 | ${should.map((f) => f.name).join('、') || '体验优化'} | 提升留存与活跃 |
| V1.2 | 第 9-12 周 | ${could.map((f) => f.name).join('、') || '增长与商业化'} | ${domain.metrics[0]} 提升 30% |

## 9. 关键决策
1. MVP 优先交付 Must 功能，Should/Could 放入后续版本
2. 指标以「${domain.metrics[0]}」为北极星，护栏指标不突破

## 10. 风险评估
| 风险 | 概率 | 影响 | 负责人 | 时间盒 | 应对 |
|---|---|---|---|---|---|
| 冷启动用户不足 | 高 | 高 | 运营负责人 | 上线前 4 周 | 种子用户运营 + ${domain.competitors[0][0]}用户迁移激励 |
| 合规风险（${domain.compliance.split('、')[0]}） | 中 | 高 | 法务/合规 | 提测前 | 上线前合规评审，最小化采集 |
| 「${top.name}」实现复杂度超预期 | 中 | 中 | 技术负责人 | 2 周内 | 技术预研 1 周，必要时降级方案 |
| 需求范围蔓延 | 中 | 中 | 产品负责人 | 每迭代 | 严格按 MoSCoW 控制，每迭代评审 |
`;
  const goals = ['核心路径完成率 ≥ 80%', `提升「${features[0].name}」使用频次`, '新用户 7 日留存达标'];
  const nonGoals = ['本期不做复杂商业化', '不做全端原生覆盖', '不做无关社交信息流'];
  const decisions = ['MVP 仅含 Must 功能', `北极星：${domain.metrics[0]}`];
  const risks = [
    { risk: '冷启动用户不足', prob: '高', impact: '高', owner: '运营负责人', timebox: '上线前 4 周', mitigation: '种子用户运营 + ' + domain.competitors[0][0] + '用户迁移激励' },
    { risk: '合规风险（' + domain.compliance.split('、')[0] + '）', prob: '中', impact: '高', owner: '法务/合规', timebox: '提测前', mitigation: '上线前合规评审，最小化采集' },
    { risk: '「' + top.name + '」实现复杂度超预期', prob: '中', impact: '中', owner: '技术负责人', timebox: '2 周内', mitigation: '技术预研 1 周，必要时降级方案' },
    { risk: '需求范围蔓延', prob: '中', impact: '中', owner: '产品负责人', timebox: '每迭代', mitigation: '严格按 MoSCoW 控制，每迭代评审' },
  ];
  const metricDefs = [{ name: domain.metrics[0], def: '统计口径：目标用户中完成核心路径的人数 / 活跃用户 · 按自然周 · 排除测试账号' }, ...domain.metrics.slice(1).map((m) => ({ name: m, def: '待与业务对齐统计口径' }))];
  return { md, data: { ...a, edits, goals, nonGoals, decisions, risks, domain: { ...a.domain, metricDefs } } };
}

function genStories(p, up, fb) {
  const plan = up.plan?.data || analyze(p.requirement); const { features, personas } = plan; const flags = parseFeedback(fb).flags;
  const admin = personas.find((x) => /管理|运营|审核|IT/.test(x.role)) || personas[personas.length - 1];
  const stories = features.map((f, i) => {
    const role = f.type === 'admin' ? admin.role : personas[i % Math.max(1, personas.length - 1)].role;
    let ac = AC_TPL[f.type].map(([g, w, t]) => ({ given: g.replace('{f}', f.name), when: w.replace('{f}', f.name), then: t.replace('{f}', f.name) }));
    if (flags.includes('moreAC')) ac.push({ given: `「${f.name}」页面已加载`, when: '在弱网 (3G) 环境下操作', then: '关键操作 3 秒内响应或给出加载反馈' });
    return { id: 'US-' + pad(i + 1), feature: f.id, type: f.type, role, want: f.name, so: personas.find((x) => x.role === role)?.goal || '更高效地完成目标', priority: f.priority,
      points: { auth: 3, form: 3, list: 5, detail: 5, admin: 5, dash: 8, chat: 8 }[f.type], ac, notes: f.type === 'chat' ? '依赖消息推送通道' : f.type === 'dash' ? '依赖埋点数据' : '' };
  });
  return { data: { stories }, md: mdStories(stories) };
}

function genDesign(p, up) {
  const stories = up.story?.data?.stories || genStories(p, up).data.stories;
  const pages = stories.map((s) => ({ id: 'P' + s.id.slice(3), name: s.want, story: s.id, type: s.type || pageType(s.want) }));
  const front = pages.filter((x) => x.type !== 'admin' && x.type !== 'auth'), back = pages.filter((x) => x.type === 'admin'), auth = pages.filter((x) => x.type === 'auth');
  const tree = [`${p.name}`, ...(auth.length ? ['├─ 启动 / 认证', ...auth.map((x) => `│  └─ ${x.id} ${x.name}`)] : []), '├─ 主界面（底部 Tab）', ...front.map((x, i) => `│  ${i === front.length - 1 ? '└─' : '├─'} ${x.id} ${x.name}`), '├─ 我的 / 个人中心', ...(back.length ? ['└─ 管理后台', ...back.map((x) => `   └─ ${x.id} ${x.name}`)] : [])].join('\n');
  const md = `# 交互设计说明

## 1. 信息架构
\`\`\`
${tree}
\`\`\`

## 2. 核心用户旅程
${[...front.slice(0, 4).map((x) => x.name), '完成目标', '反馈 / 分享'].map((x, i) => `${i + 1}) ${x}`).join('；')}

## 3. 页面清单
| 页面 | 名称 | 版式 | 对应故事 | 关键组件 |
|---|---|---|---|---|
${pages.map((x) => `| ${x.id} | ${x.name} | ${TYPE_NAME[x.type]} | ${x.story} | ${{ list: '搜索框、筛选标签、卡片列表、无限滚动', form: '表单项、校验提示、上传、主按钮', auth: '手机号、验证码、协议勾选', chat: '气泡列表、输入框、发送', dash: '时间筛选、指标卡、折线/柱状图', admin: '状态 Tab、批量勾选、通过/驳回', detail: '头图、状态进度条、底部操作栏' }[x.type]} |`).join('\n')}

## 4. 低保真线框（SVG）
${pages.map((x) => `### ${x.id} ${x.name}（${TYPE_NAME[x.type]}）\n[[wireframe:${x.id}]]`).join('\n\n')}

## 5. 设计规范
- 主色 #6C8CFF，辅助色 成功 #3CCF91 / 警告 #FFB547 / 错误 #FF6B6B
- 8px 栅格，圆角 8px，字号 12/14/16/20/24
- 状态完备：加载（骨架屏）、空状态、错误、无权限、弱网
- 可访问性：对比度 ≥ 4.5:1，点击热区 ≥ 44px
`;
  return { md, data: { pages } };
}

function genDev(p, up, fb) {
  const stories = up.story?.data?.stories || genStories(p, up).data.stories; const domain = up.plan?.data?.domain || analyze(p.requirement).domain;
  const k = parseFeedback(fb).flags.includes('conservative') ? 1.5 : 1;
  const tasks = []; let n = 1; const T = (title, type, est, story, deps) => tasks.push({ id: 'T-' + pad(n++), title, type, est: Math.round(est * k * 2) / 2, story, deps });
  T('工程初始化：脚手架、CI/CD、代码规范、环境', '基础', 2, '-');
  T('账号体系与鉴权中间件（JWT + RBAC）', '后端', 2, '-', 'T-01');
  stories.forEach((s) => {
    const base = { dash: 2, chat: 3, admin: 2, auth: 1.5, form: 2, detail: 2.5, list: 2 }[s.type || 'list'];
    T(`[后端] ${s.want}：数据模型与 API`, '后端', base, s.id, 'T-02');
    T(`[前端] ${s.want}：页面与交互`, '前端', base, s.id, 'T-' + pad(n - 1));
    if (s.type === 'chat') T(`[后端] ${s.want}：WebSocket 长连接与离线推送`, '后端', 2, s.id);
    if (s.type === 'dash') T(`[数据] ${s.want}：埋点与指标聚合任务`, '数据', 1.5, s.id);
  });
  T('联调、性能优化与埋点验证', '联调', 3, '-');
  let cap = 0, sp = 1; tasks.forEach((t) => { if (cap + t.est > 12) { sp++; cap = 0; } cap += t.est; t.sprint = 'Sprint ' + sp; });
  const ext = stories.some((s) => s.type === 'chat') ? '\n- 实时通信：WebSocket 网关 + Redis Pub/Sub，离线消息走厂商推送' : '';
  const md = `# 技术方案与任务拆分

## 1. 架构
- 前端：React + TypeScript + Vite，状态管理 Zustand，组件库 Ant Design Mobile
- 后端：Node.js (NestJS) REST API，PostgreSQL，Redis 缓存，对象存储 OSS${ext}
- 基础设施：Docker + K8s，GitHub Actions，Prometheus/Grafana 监控，Sentry 前端异常
- 安全与合规：${domain.compliance}；敏感字段 AES 加密，接口限流

\`\`\`
[App/Web] ──HTTPS──> [API 网关 / 鉴权] ──> [业务服务] ──> [PostgreSQL]
                                         ├──> [Redis 缓存]
                                         └──> [消息队列] ──> [异步任务/通知]
\`\`\`

## 2. 核心接口
| 接口 | 方法 | 说明 | 关联故事 |
|---|---|---|---|
${stories.map((s, i) => `| /api/v1/${['items', 'orders', 'users', 'messages', 'reports', 'files', 'reviews', 'admin/audits', 'tags', 'tasks'][i % 10]} | ${s.type === 'list' || s.type === 'dash' ? 'GET' : 'GET/POST/PATCH'} | ${s.want} | ${s.id} |`).join('\n')}

${mdTasks(tasks, stories)}
## 技术风险
- 「${stories.find((s) => s.type === 'chat' || s.type === 'dash')?.want || stories[0].want}」实现复杂度最高，建议 Sprint 1 先做技术预研
- 第三方服务（短信/推送/支付）需提前申请资质
`;
  return { md, data: { tasks } };
}

function genTest(p, up, fb) {
  const stories = up.story?.data?.stories || genStories(p, up).data.stories; const flags = parseFeedback(fb).flags;
  const cases = [];
  stories.forEach((s) => s.ac.forEach((a, j) => cases.push({ id: 'TC-' + pad(cases.length + 1, 3), story: s.id, ac: j + 1, title: `${s.want} - ${['主流程', '异常/边界', '扩展场景', '弱网/性能'][j] || '场景' + (j + 1)}`,
    pre: a.given, steps: `1) 以${s.role}身份进入「${s.want}」 2) ${a.when} 3) 观察结果`, expect: a.then, level: j === 0 ? 'P0' : j === 1 ? 'P1' : 'P2' })));
  const nf = [['核心接口性能', 'JMeter 200 并发压测 10 分钟', 'P95 < 300ms，错误率 < 0.1%'], ['越权访问', '使用 A 账号 token 访问 B 的资源', '返回 403，无数据泄露'], ['XSS / 注入', '在所有输入框提交脚本与 SQL 片段', '内容被转义，无执行']];
  if (flags.includes('perf')) nf.push(['首屏性能', '4G 网络冷启动 20 次', '首屏 < 2s']); if (flags.includes('sec')) nf.push(['敏感数据脱敏', '查看日志与接口响应', '手机号/证件号均已脱敏']); if (flags.includes('compat')) nf.push(['多端兼容', 'iOS 15+/Android 10+/主流浏览器回归', '布局与功能一致']);
  nf.forEach(([t, s, e]) => cases.push({ id: 'TC-' + pad(cases.length + 1, 3), story: '-', ac: 0, title: t, pre: '测试环境已部署', steps: s, expect: e, level: 'P1' }));
  return { md: mdCases(cases, stories), data: { cases } };
}

export function evaluate(p) {
  const stories = p.outputs.story?.data?.stories || []; const cases = p.outputs.test?.data?.cases || []; const runs = p.testRuns || {}; const tasks = p.tasks || [];
  return stories.map((s) => {
    const cs = cases.filter((c) => c.story === s.id); const acs = Array.isArray(s.ac) ? s.ac : []; const covered = acs.length > 0 && acs.every((_, j) => cs.some((c) => c.ac === j + 1)); // 无验收标准/无用例不得视为已覆盖
    const res = cs.map((c) => runs[c.id]?.result || 'pending'); const tk = tasks.filter((t) => t.story === s.id); const tdone = tk.filter((t) => t.status === 'done').length;
    let verdict = 'pass', reason = '验收标准全部覆盖，用例全部通过，开发任务全部完成';
    if (!covered) { verdict = 'fail'; reason = acs.length ? '存在未被用例覆盖的验收标准' : '故事缺少验收标准，无法验收'; }
    else if (res.includes('fail')) { verdict = 'fail'; reason = `失败用例：${cs.filter((c) => runs[c.id]?.result === 'fail').map((c) => c.id).join('、')}`; }
    else if (res.includes('pending')) { verdict = 'pending'; reason = `${res.filter((r) => r === 'pending').length} 条用例未执行`; }
    else if (tdone < tk.length) { verdict = 'pending'; reason = `开发任务完成 ${tdone}/${tk.length}`; }
    return { id: s.id, want: s.want, ac: acs.length, cases: cs.map((c) => c.id), passed: res.filter((r) => r === 'pass').length, tasks: `${tdone}/${tk.length}`, verdict, reason };
  });
}
const VERDICT = { pass: '通过', fail: '不通过', pending: '待定' };

function genAccept(p) {
  const rows = evaluate(p); const cases = p.outputs.test?.data?.cases || []; const runs = p.testRuns || {};
  const pass = rows.filter((r) => r.verdict === 'pass').length, fail = rows.filter((r) => r.verdict === 'fail').length;
  const executed = cases.filter((c) => runs[c.id]?.result && runs[c.id].result !== 'pending').length, failed = cases.filter((c) => runs[c.id]?.result === 'fail');
  const decision = !rows.length ? '缺少上游输入，无法验收' : pass === rows.length ? '建议同意上线' : fail ? '不建议上线：存在不通过项' : '有条件通过：关闭待定项后上线';
  const md = `# 验收报告

- 项目：**${p.name}**　日期：${today()}
- 故事：${rows.length}　通过 ${pass}　不通过 ${fail}　待定 ${rows.length - pass - fail}
- 测试执行：${executed}/${cases.length} 条已执行，失败 ${failed.length} 条
- 开发任务：${(p.tasks || []).filter((t) => t.status === 'done').length}/${(p.tasks || []).length} 已完成
- 验收建议：**${decision}**

## 逐条核对（验收标准 × 测试结果 × 开发进度）
| 故事 | 内容 | 验收标准 | 用例通过 | 任务完成 | 结论 | 说明 |
|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.id} | ${r.want} | ${r.ac} | ${r.passed}/${r.cases.length} | ${r.tasks} | ${VERDICT[r.verdict]} | ${r.reason} |`).join('\n')}

## 缺陷清单
${failed.length ? failed.map((c) => `- **${c.id}** ${c.title}：${runs[c.id]?.note || '实际结果与预期不符'}`).join('\n') : '- 无'}

## 遗留项
${rows.filter((r) => r.verdict !== 'pass').map((r) => `- ${r.id} ${r.want}：${r.reason}`).join('\n') || '- 无'}
`;
  return { md, data: { rows, pass, fail, total: rows.length, decision } };
}

const GEN = { plan: genPlan, story: genStories, design: genDesign, dev: genDev, test: genTest, accept: genAccept };

export { GEN };

export function summarize(agentId, out) {
  const d = out?.data || {};
  return { plan: `${d.features?.length || 0} 个功能点 · ${d.domain?.name || ''}`, story: `${d.stories?.length || 0} 个故事`, design: `${d.pages?.length || 0} 个页面线框`,
    dev: `${d.tasks?.length || 0} 个任务（已入看板）`, test: `${d.cases?.length || 0} 条用例`, accept: `${d.pass ?? 0}/${d.total ?? 0} 通过` }[agentId];
}
