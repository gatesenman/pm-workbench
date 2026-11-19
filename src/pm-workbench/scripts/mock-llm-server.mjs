// 本地模拟 OpenAI 兼容 SSE 服务：用于离线验证真流式、keep-alive、JSON 修复、取消、用量统计
import http from 'http';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function build(sys, user) {
  let ctx = {}; try { ctx = JSON.parse(user); } catch {}
  const TY = ['form', 'list', 'chat', 'dash', 'admin', 'detail'];
  if (sys.includes('"features"')) return { domain: '测试领域', summary: '一句话定义', problem: '问题', value: '价值', personas: [{ name: '甲', role: '老师', age: 35, goal: '高效', pain: '繁琐' }, { name: '乙', role: '学生', age: 12, goal: '提交', pain: '易忘' }], competitors: [{ name: '作业帮', strength: '题库大', weakness: '偏C端', opportunity: '校内闭环' }, { name: '晓黑板', strength: '家校', weakness: '重', opportunity: '批改闭环' }, { name: '班级小管家', strength: '通知', weakness: '弱批改', opportunity: '自动批改' }], features: ['布置作业', '提交作业', '自动批改', '批注打分', '错题本', '班级统计'].map((n, i) => ({ name: n, desc: n + '说明', type: TY[i], reach: 1000 * (6 - i), impact: 2, confidence: 80, effort: 2 })), northStar: '周活跃班级数', northStarDef: '当周有布置或批改行为的班级数', metrics: [{ name: '提交率', def: '已交份数/应交份数' }], guardrails: [{ name: '崩溃率', threshold: '<0.1%' }], compliance: '未成年人保护', decisions: ['先做布置+批改'], roadmap: [{ phase: 'MVP', weeks: '1-4', scope: '布置作业', goal: '验证' }], risks: [{ risk: 'OCR 准确率', prob: '中', impact: '高', owner: '算法', timebox: '2 周内', mitigation: '人工复核' }] };
  if (sys.includes('"stories"')) return { stories: (ctx.功能清单 || []).map((f) => ({ feature: f.id, role: '老师', want: f.name, so: '提效', priority: f.priority, points: 3, ac: [1, 2, 3].map((k) => ({ given: `前置${k}`, when: `操作${k}`, then: `结果${k}` })) })) };
  if (sys.includes('"pages"')) return { ia: [{ module: '底部Tab', pages: (ctx.用户故事 || []).map((s) => s.want) }], journey: ['登录', '布置', '批改'], pages: (ctx.用户故事 || []).map((s) => ({ story: s.id, name: s.want, type: s.type, components: ['列表', '按钮', '筛选'], interaction: '点击提交' })), guidelines: ['8px 栅格', '空状态'] };
  if (sys.includes('"tasks"')) return { architecture: { frontend: '小程序', backend: 'NestJS', data: 'MySQL', infra: 'K8s', security: '鉴权' }, apis: (ctx.用户故事 || []).map((s, i) => ({ method: 'POST', path: '/api/v1/r' + i, desc: s.want, story: s.id })), tasks: [{ title: '搭建工程', type: '基础', est: 1, story: '-' }, ...(ctx.用户故事 || []).flatMap((s) => [{ title: s.want + '接口', type: '后端', est: 2, story: s.id }, { title: s.want + '页面', type: '前端', est: 2, story: s.id }]), { title: '联调', type: '联调', est: 2, story: '-' }], risks: ['OCR'] };
  if (sys.includes('"cases"')) { const c = []; (ctx.用户故事 || []).forEach((s, si) => s.ac.forEach((a, k) => { if (!(si === 0 && k === 2)) c.push({ story: s.id, ac: k + 1, title: `${s.want}-${k + 1}`, pre: a.given, steps: a.when, expect: a.then, level: 'P0' }); })); c.push({ story: '-', ac: 0, title: '性能', pre: '-', steps: '压测', expect: 'P95<300ms', level: 'P1' }); return { cases: c }; }
  return null;
}
export function startMock(port = 0) {
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const ch of req) body += ch; let j = {}; try { j = JSON.parse(body); } catch {}
    if (!/chat\/completions/.test(req.url)) { res.writeHead(404); return res.end(); }
    if (req.headers.authorization !== 'Bearer sk-mock-123456') { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":{"message":"bad key"}}'); }
    const sys = j.messages?.[0]?.content || '', user = j.messages?.[1]?.content || ''; const slow = user.includes('慢速');
    const obj = build(sys, user); let text = obj ? '```json\n' + JSON.stringify(obj, null, 1).replace(/\]\n\}$/, '],\n}') + '\n```' : (j.max_tokens <= 5 ? 'OK' : '## AI 验收结论\n整体达到上线标准。\n\n## 风险与遗留\n- 无\n\n## 上线前检查清单\n- 回归测试');
    if (!j.stream) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 100, completion_tokens: 50 } })); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write(': keep-alive\n\n'); await sleep(slow ? 300 : 30);
    for (let i = 0; i < text.length; i += 24) { if (res.destroyed) return; res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: text.slice(i, i + 24) } }] })}\n\n`); await sleep(slow ? 120 : 3); }
    res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: Math.round(user.length / 1.5), completion_tokens: Math.round(text.length / 1.5) } })}\n\n`); res.end('data: [DONE]\n\n');
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)));
}
