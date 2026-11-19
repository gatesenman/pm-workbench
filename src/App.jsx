import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AGENTS, UPSTREAM, summarize, evaluate } from './agents.js';
import { runAgent } from './pipeline.js';
import { PRESETS, llmReady, testConnection } from './llm.js';
import { renderMd } from './md.js';
import { wireframeSvg } from './wireframe.js';
import { buildReportMd, buildReportHtml, buildMeetingPackMd, buildMeetingPackHtml } from './report.js';
import { CommandPalette, Tour, Toasts, Donut, HBars, StreamMd, Empty } from './ux.jsx';
import { TodayRail, ContextRail, TEMPLATES } from './today.jsx';
import { runClarify } from './pipeline.js';
import { loadState, saveState, STORAGE_KEY } from './storage.js';
import { CheatSheet, CostEstimateModal, FallbackBanner, PrdOutlineEditor, StoryBulkEdit, SnippetButtons, SHORTCUTS } from './features150.jsx';
import { FirstValueCard, MeetingPackBtn, UsageToday, DecisionAdd } from './features160.jsx';
import { VirtualList } from './perf.jsx';
import { ReviewPanel, InlineAI, DocChat, PromptLib, MemoryCard, DiffView, ErrorCard, LiveMeter, ScoreBadge } from './features170.jsx';
import { heuristicReview, reviewOutput, friendlyError } from './ai.js';
import { Command, Keyboard, Loader2, Clock, Flag, Inbox, FolderPlus, Gauge, ListChecks, BarChart3, AgentIcon, Ico, LayoutDashboard, Workflow, KanbanSquare, Settings as SettingsIcon, Sun, Moon, Minus, Square, X, Check, ArrowRight, ArrowLeft, CheckCheck, FastForward, MessagesSquare, RefreshCw, AlertTriangle, PenLine, CheckCircle2, XCircle, Circle, Plus, Play, Download, Diamond, FileText, Info, Search, Sparkles, MessageSquareQuote, PanelRight, Pin, GitCompare, Save } from './icons.jsx';

const KEY = STORAGE_KEY;
const uid = () => Math.random().toString(36).slice(2, 9);
const COLS = [{ id: 'todo', name: '待办' }, { id: 'doing', name: '进行中' }, { id: 'testing', name: '测试中' }, { id: 'done', name: '已完成' }];
const SAMPLE = { name: '校园二手交易小程序', requirement: '做一个面向学生的校园二手交易平台，支持商品发布、商品搜索与分类浏览、站内私信沟通、订单与担保交易、信用评价，管理员可以审核商品和处理举报' };
const newProject = (p) => ({ id: uid(), name: p.name, requirement: p.requirement, outputs: {}, status: {}, tasks: [], log: [], versions: {}, testRuns: {}, signoff: null, createdAt: new Date().toISOString() });

function defaultState() {
  const p = newProject(SAMPLE);
  return { onboarded: false, projects: [p], currentId: p.id, theme: 'dark', lastResume: null, settings: { useLLM: false, preset: 'deepseek', baseUrl: 'https://api.deepseek.com', apiKey: '', model: 'deepseek-chat', priceIn: 2, priceOut: 8 } };
}
function load() { return loadState(defaultState).state; }
const fmt = (iso) => iso ? new Date(iso).toLocaleString('zh-CN', { hour12: false }) : '';

export default function App() {
  const boot = useRef(null); if (!boot.current) boot.current = loadState(defaultState);
  const [st, setSt] = useState(() => boot.current.state);
  const revRef = useRef(boot.current.rev);
  const [route, setRoute] = useState(() => location.hash.slice(1) || 'dashboard');
  const [running, setRunning] = useState(null); const [live, setLive] = useState(null); const abortRef = useRef(null);
  const [toasts, setToasts] = useState([]); const [cmdk, setCmdk] = useState(false); const [ctxOpen, setCtxOpen] = useState(true); const [tpl, setTpl] = useState(null);
  const [cheat, setCheat] = useState(false); const [costAsk, setCostAsk] = useState(null); const [fallbackNote, setFallbackNote] = useState('');
  const stRef = useRef(st); stRef.current = st;
  useEffect(() => {
    const t = setTimeout(() => {
      const r = saveState(st, revRef.current);
      if (r.ok) { revRef.current = r.rev; setSavedAt(new Date()); if (r.conflict) setToasts((l) => [...l.slice(-3), { id: Math.random().toString(36).slice(2), msg: '检测到其他标签页写入，已合并项目列表', type: 'warn' }]); }
    }, 280);
    document.documentElement.dataset.theme = st.theme;
    return () => clearTimeout(t);
  }, [st]);
  useEffect(() => { const f = () => setRoute(location.hash.slice(1) || 'dashboard'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const go = (r, extra = null) => {
    location.hash = r; setRoute(r);
    setSt((s) => {
      const lastResume = { projectId: s.currentId, route: r, agentId: r.startsWith('agent:') ? r.slice(6) : null, at: new Date().toISOString() };
      const next = { ...s, lastResume, ...(extra || {}) };
      if (s.lastResume?.route === r && s.lastResume?.projectId === s.currentId && !extra) return s;
      return next;
    });
  };
  const dismiss = (id) => { setToasts((l) => l.map((t) => (t.id === id ? { ...t, out: true } : t))); setTimeout(() => setToasts((l) => l.filter((t) => t.id !== id)), 220); };
  const flash = (msg, type = 'ok') => { const id = uid(); setToasts((l) => [...l.slice(-3), { id, msg, type }]); setTimeout(() => dismiss(id), 2800); };
  const proj = st.projects.find((p) => p.id === st.currentId) || st.projects[0];
  const patchProj = (id, fn) => setSt((s) => ({ ...s, projects: s.projects.map((p) => (p.id === id ? { ...fn(p), updatedAt: new Date().toISOString() } : p)) }));
  const [savedAt, setSavedAt] = useState(null);

  async function run(agentIds, feedback = '') {
    if (running) return;
    const pid = proj.id;
    for (const aid of agentIds) {
      setRunning(aid);
      patchProj(pid, (p) => ({ ...p, status: { ...p.status, [aid]: 'running' } }));
      await new Promise((r) => setTimeout(r, 50));
      const cur = stRef.current.projects.find((p) => p.id === pid);
      const ctl = new AbortController(); abortRef.current = ctl; const prevStatus = cur.outputs[aid] ? 'done' : 'idle';
      let liveAttempt = 1; setLive({ aid, text: '', t0: Date.now() });
      const onDelta = (d, attempt, notice) => { if (attempt !== liveAttempt && !notice) liveAttempt = attempt; setLive((l) => (l && l.aid === aid ? { ...l, text: l.text + d } : l)); };
      let out;
      try { out = await runAgent(aid, cur, stRef.current.settings, agentIds.length === 1 ? feedback : '', { onDelta, signal: ctl.signal }); }
      catch (e) { patchProj(pid, (p) => ({ ...p, status: { ...p.status, [aid]: prevStatus } })); setRunning(null); setLive(null); abortRef.current = null; flash(e.message === '已取消' ? '已停止生成，可随时重试' : friendlyError(e.message).title + '：' + friendlyError(e.message).hint, e.message === '已取消' ? 'warn' : 'err'); return; }
      try { out = { ...out, review: heuristicReview(aid, out, cur) }; } catch {}
      setLive(null);
      if (out?.mode === 'template' && out?.note && /LLM 失败|回退/.test(out.note)) setFallbackNote(out.note);
      patchProj(pid, (p) => {
        let tasks = p.tasks;
        if (aid === 'dev') { const old = Object.fromEntries(p.tasks.map((t) => [t.id, t.status])); tasks = out.data.tasks.map((t) => ({ ...t, status: old[t.id] || 'todo' })); }
        let testRuns = p.testRuns || {};
        if (aid === 'test') { const ids = new Set(out.data.cases.map((c) => c.id)); testRuns = Object.fromEntries(Object.entries(testRuns).filter(([k]) => ids.has(k))); }
        const vs = p.versions?.[aid] || []; const versions = { ...(p.versions || {}), [aid]: [...vs, { v: vs.length + 1, at: out.at, mode: out.mode, feedback: out.feedback, md: out.md, data: out.data, usage: out.usage, cost: out.cost, ms: out.ms }].slice(-20) };
        const signoff = aid === 'accept' ? null : p.signoff;
        let decisions = p.decisions || [];
        if (aid === 'plan' && out.data?.decisions?.length) decisions = [...out.data.decisions.map((t) => ({ at: out.at, text: t })), ...decisions].slice(0, 40);
        const idx = AGENTS.findIndex((a) => a.id === aid); const next = AGENTS[idx + 1];
        const log = [{ t: out.at, from: aid, to: next?.id || null, msg: summarize(aid, out), mode: out.mode, note: out.note, ms: out.ms, tokens: out.usage ? out.usage.prompt_tokens + out.usage.completion_tokens : 0 }, ...p.log].slice(0, 200);
        return { ...p, tasks, log, testRuns, versions, signoff, decisions, outputs: { ...p.outputs, [aid]: out }, status: { ...p.status, [aid]: 'done' } };
      });
      if (stRef.current.settings.autoReview && llmReady(stRef.current.settings) && out.mode === 'llm' && aid !== 'accept') {
        try { const p2 = stRef.current.projects.find((p) => p.id === pid); const rv = await reviewOutput(aid, p2, stRef.current.settings, { signal: ctl.signal }); patchProj(pid, (p) => ({ ...p, outputs: { ...p.outputs, [aid]: { ...p.outputs[aid], review: rv } }, reviewLog: [{ aid, score: rv.score, at: rv.at, mode: rv.mode }, ...(p.reviewLog || [])].slice(0, 60) })); } catch {}
      }
      await new Promise((r) => setTimeout(r, 60));
    }
    setRunning(null); flash(agentIds.length > 1 ? '流水线运行完成' : '智能体运行完成');
  }

  async function saveFile(name, content, mime) {
    if (window.desktop?.saveFile) { const f = await window.desktop.saveFile(name, content); if (f) { flash('已保存：' + f); setSt((s) => ({ ...s, recentExports: [{ name, at: new Date().toLocaleString('zh-CN', { hour12: false }) }, ...(s.recentExports || [])].slice(0, 10) })); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; a.click(); flash('已导出 ' + name); setSt((s) => ({ ...s, recentExports: [{ name, at: new Date().toLocaleString('zh-CN', { hour12: false }) }, ...(s.recentExports || [])].slice(0, 10) }));
  }
  const exportMd = () => saveFile(`${proj.name}-项目报告.md`, buildReportMd(proj), 'text/markdown');
  const exportHtml = () => saveFile(`${proj.name}-项目报告.html`, buildReportHtml(proj), 'text/html');
  async function exportPdf() {
    const html = buildReportHtml(proj);
    if (window.desktop?.printPdf) { const f = await window.desktop.printPdf(`${proj.name}-项目报告.pdf`, html); if (f) flash('已保存：' + f); return; }
    const w = window.open('', '_blank'); if (!w) return flash('请允许弹出窗口'); w.document.write(html); w.document.close(); setTimeout(() => w.print(), 400);
  }
  async function exportMeetingPack() {
    const md = buildMeetingPackMd(proj); const html = buildMeetingPackHtml(proj);
    await saveFile(`${proj.name}-上会包.md`, md, 'text/markdown');
    await saveFile(`${proj.name}-上会包.html`, html, 'text/html');
    flash('已导出上会包（Markdown + HTML）');
  }
  const doneCount = AGENTS.filter((a) => proj.status[a.id] === 'done').length;
  const agentRoute = route.startsWith('agent:') ? route.slice(6) : null;
  const openTemplate = (t) => setTpl({ ...t, body: t.body.replace(/\{\{name\}\}/g, proj.name) });
  const flushSave = (override) => { const r = saveState(override || stRef.current, revRef.current); if (r.ok) { revRef.current = r.rev; setSavedAt(new Date()); } return r; };
  const requestRun = (ids, afterRoute) => {
    if (running) return;
    const doRun = () => { if (afterRoute) go(afterRoute); run(ids); };
    if (llmReady(st.settings) && ids.length >= 3) setCostAsk({ ids, afterRoute, confirm: doRun });
    else doRun();
  };
  const ctx = { live, cancel: () => { abortRef.current?.abort(); }, st, setSt, proj, patchProj, run, running, go, flash, exportMd, exportHtml, exportPdf, exportMeetingPack, agentRoute, openTemplate, savedAt, requestRun, setCheat, flushSave };

  const commands = [
    { id: 'go-dashboard', group: '导航', title: '前往 项目仪表盘', icon: LayoutDashboard, keys: ['G', 'D'], run: () => go('dashboard') },
    { id: 'go-orch', group: '导航', title: '前往 编排视图', icon: Workflow, keys: ['G', 'O'], run: () => go('orch') },
    { id: 'go-kanban', group: '导航', title: '前往 看板', icon: KanbanSquare, keys: ['G', 'K'], run: () => go('kanban') },
    { id: 'go-settings', group: '导航', title: '打开 设置', icon: SettingsIcon, keys: ['G', 'S'], run: () => go('settings') },
    { id: 'go-clarify', group: '导航', title: '需求澄清', icon: MessageSquareQuote, keys: ['G', 'C'], run: () => go('clarify') },
    { id: 'continue', group: '操作', title: '继续下一个未完成智能体', icon: Play, keys: ['Ctrl', 'Shift', 'C'], run: () => { const n = AGENTS.find((a) => proj.status[a.id] !== 'done'); if (n) { run([n.id]); go('agent:' + n.id); } } },
    { id: 'resume', group: '操作', title: '继续上次位置', icon: Play, run: () => document.querySelector('[data-testid=resume-last]')?.click() },
    { id: 'cheat', group: '帮助', title: '键盘快捷键速查', icon: Keyboard, keys: ['?'], run: () => setCheat(true) },
    ...AGENTS.map((a, k) => ({ id: 'go-' + a.id, group: '智能体', title: `打开 ${a.name}`, kw: a.desc, icon: (pp) => <AgentIcon id={a.id} {...pp} />, keys: ['Ctrl', String(k + 1)], run: () => go('agent:' + a.id) })),
    { id: 'run-all', group: '操作', title: '运行完整流水线', icon: Play, keys: ['Ctrl', 'Shift', 'Enter'], run: () => requestRun(AGENTS.map((a) => a.id), 'orch') },
    ...(agentRoute ? [{ id: 'run-cur', group: '操作', title: `运行 ${AGENTS.find((a) => a.id === agentRoute).name}`, icon: Play, keys: ['Ctrl', 'Enter'], run: () => run([agentRoute]) }] : []),
    { id: 'new-proj', group: '操作', title: '新建项目', icon: FolderPlus, run: () => { go('dashboard'); setTimeout(() => document.querySelector('[data-testid=new-project]')?.click(), 50); } },
    { id: 'theme', group: '操作', title: st.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题', icon: st.theme === 'dark' ? Sun : Moon, keys: ['Ctrl', 'J'], run: () => setSt((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' })) },
    { id: 'exp-md', group: '导出', title: '导出完整报告 Markdown', icon: Download, run: exportMd },
    { id: 'exp-meeting', group: '导出', title: '导出上会包', icon: Download, run: exportMeetingPack },
    { id: 'exp-html', group: '导出', title: '导出完整报告 HTML', icon: Download, run: exportHtml },
    { id: 'exp-pdf', group: '导出', title: '导出完整报告 PDF', icon: Download, run: exportPdf },
    { id: 'tour', group: '帮助', title: '重新播放新手引导', icon: Sparkles, run: () => { go('dashboard'); setSt((s) => ({ ...s, onboarded: false })); } },
    ...st.projects.filter((p) => p.id !== proj.id).map((p) => ({ id: 'proj-' + p.id, group: '切换项目', title: p.name, icon: FolderPlus, run: () => setSt((s) => ({ ...s, currentId: p.id })) })),
  ];
  const keyRef = useRef({}); keyRef.current = { commands, agentRoute, route, run, go, setSt, running };
  useEffect(() => {
    let gAt = 0;
    const h = (e) => {
      const k = keyRef.current; const mod = e.ctrlKey || e.metaKey; const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (e.key === 'Escape') { setCmdk(false); setCheat(false); setCostAsk(null); }
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdk((v) => !v); return; }
      if (mod && e.key.toLowerCase() === 'j') { e.preventDefault(); k.setSt((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' })); return; }
      if (mod && /^[1-6]$/.test(e.key)) { e.preventDefault(); k.go('agent:' + AGENTS[+e.key - 1].id); return; }
      if (mod && e.key === 'Enter') { e.preventDefault(); if (k.running) return; if (e.shiftKey || !k.agentRoute) k.run(AGENTS.map((a) => a.id)); else k.run([k.agentRoute]); return; }
      if (typing || mod || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); setCheat(true); return; }
      if (e.key.toLowerCase() === 'g') { gAt = Date.now(); return; }
      if (Date.now() - gAt < 900) { const m = { d: 'dashboard', o: 'orch', k: 'kanban', s: 'settings', c: 'clarify' }[e.key.toLowerCase()]; if (m) { k.go(m); gAt = 0; } }
    };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, []);

  return (
    <div className={'app' + (window.desktop?.platform === 'win32' ? ' mica' : '')}>
      <TitleBar ctx={ctx} openCmdk={() => setCmdk(true)} />
      <div className="body">
        <TodayRail ctx={ctx} />
        <div className="center">
          <FallbackBanner note={fallbackNote} onDismiss={() => setFallbackNote('')} />
          <nav className="topnav">
            {[['dashboard', LayoutDashboard, '仪表盘'], ['orch', Workflow, '编排'], ['kanban', KanbanSquare, '看板'], ['clarify', MessageSquareQuote, '需求澄清']].map(([r, i, n]) => (
              <button key={r} data-nav={r} className={'tnav ' + (route === r ? 'on' : '')} onClick={() => go(r)}><Ico as={i} size={14} />{n}</button>))}
            <div className="grow" />
            <span className="autosave" data-testid="autosave">{savedAt ? <><Ico as={Save} size={12} /> 已自动保存 {savedAt.toLocaleTimeString('zh-CN', { hour12: false })}</> : '…'}</span>
            <button className={'tb ' + (ctxOpen ? 'on' : '')} data-testid="toggle-ctx" onClick={() => setCtxOpen((v) => !v)} title="上下文面板"><Ico as={PanelRight} size={14} /> 上下文</button>
            <button className="tb" data-testid="cheat-btn" onClick={() => setCheat(true)} title="快捷键"><Ico as={Keyboard} size={14} /></button>
            <button data-nav="settings" className={'tb ' + (route === 'settings' ? 'on' : '')} onClick={() => go('settings')}><Ico as={SettingsIcon} size={14} /> 设置</button>
          </nav>
          <main className="main" key={route} data-tour="agents">
            {route === 'dashboard' && <Dashboard ctx={ctx} />}
            {route === 'orch' && <Orchestration ctx={ctx} />}
            {route === 'kanban' && <Kanban ctx={ctx} />}
            {route === 'clarify' && <Clarify ctx={ctx} />}
            {agentRoute && <AgentPanel key={agentRoute} ctx={ctx} agent={AGENTS.find((a) => a.id === agentRoute)} />}
            {route === 'settings' && <Settings ctx={ctx} />}
          </main>
        </div>
        <ContextRail ctx={ctx} open={ctxOpen} />
        {tpl && <TemplateModal tpl={tpl} onClose={() => setTpl(null)} flash={flash} />}
      </div>
      <footer className="status">
        <span className="sb"><Circle size={9} fill={llmReady(st.settings) ? '#3ccf91' : '#ffb547'} stroke="none" />{llmReady(st.settings) ? `LLM 模式 · ${st.settings.model}` : '离线模板模式'}</span>
        <span>项目：{proj.name}</span>
        <span>流水线进度：{doneCount}/6{running ? ` · 正在运行 ${AGENTS.find((a) => a.id === running)?.name}…` : ''}</span>
        <span className="grow" />{(() => { const u = projUsage(proj); return u.tokens ? <span className="num">本项目 LLM 用量 {u.tokens.toLocaleString()} tokens · 约 ¥{u.cost.toFixed(3)}</span> : null; })()}<span>本地存储 · {st.projects.length} 个项目</span>
      </footer>
      <Toasts items={toasts} dismiss={dismiss} />
      <CommandPalette open={cmdk} onClose={() => setCmdk(false)} commands={commands} />
      <CheatSheet open={cheat} onClose={() => setCheat(false)} />
      <CostEstimateModal open={!!costAsk} onClose={() => setCostAsk(null)} onConfirm={() => costAsk?.confirm?.()} project={proj} settings={st.settings} agentIds={costAsk?.ids} />
      {st.onboarded === false && <Tour onDone={() => go('dashboard', { onboarded: true })} />}
    </div>
  );
}

function TitleBar({ ctx, openCmdk }) {
  const { st, setSt, proj } = ctx; const d = window.desktop;
  return (
    <header className="titlebar">
      <div className="logo"><img src="./icon.png" alt="" width="20" height="20" /></div><b>PM 专属工作台</b><span className="sub">AI 多智能体产品工作流</span>
      <select className="proj-sel nodrag" value={proj.id} onChange={(e) => setSt((s) => ({ ...s, currentId: e.target.value }))}>
        {st.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <div className="grow" />
      <button className="cmdk-btn nodrag" data-tour="cmdk" data-testid="cmdk-btn" onClick={openCmdk}><Ico as={Search} size={14} />搜索或执行命令…<span className="keys"><kbd>Ctrl</kbd><kbd>K</kbd></span></button>
      <div className="grow" />
      <button className="tb nodrag" data-testid="theme" title="切换主题" onClick={() => setSt((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))}>{st.theme === 'dark' ? <><Ico as={Sun} size={13} /> 浅色</> : <><Ico as={Moon} size={13} /> 深色</>}</button>
      {d?.isElectron && <div className="winbtns nodrag"><button onClick={() => d.win('min')}><Minus size={15} /></button><button onClick={() => d.win('max')}><Square size={12} /></button><button className="x" onClick={() => d.win('close')}><X size={16} /></button></div>}
    </header>
  );
}

function Dashboard({ ctx }) {
  const { st, setSt, proj, run, running, go } = ctx;
  const [form, setForm] = useState(null);
  const tasks = proj.tasks; const byCol = (c) => tasks.filter((t) => t.status === c).length;
  const acc = proj.outputs.accept?.data;
  return (<div className="page">
    <div className="page-h"><div><h1>项目仪表盘</h1><p className="muted">管理产品项目，一键驱动 6 个智能体完成从需求到验收的全流程</p></div>
      <div className="acts"><button className="btn" onClick={() => setForm({ name: '', requirement: '' })} data-testid="new-project"><Ico as={Plus} /> 新建项目</button>
        <MeetingPackBtn ctx={ctx} />
        <button className="btn pri" disabled={!!running} onClick={() => ctx.requestRun(AGENTS.map((a) => a.id), 'orch')} data-testid="run-all"><Ico as={Play} /> 运行流水线</button></div></div>
    <FirstValueCard ctx={ctx} />
    <div className="cards">
      <Stat label="项目总数" v={st.projects.length} />
      <Stat label="智能体完成度" v={`${AGENTS.filter((a) => proj.status[a.id] === 'done').length}/6`} bar={AGENTS.filter((a) => proj.status[a.id] === 'done').length / 6} />
      <Stat label="开发任务" v={tasks.length} sub={`已完成 ${byCol('done')} · 进行中 ${byCol('doing')}`} bar={tasks.length ? byCol('done') / tasks.length : 0} />
      <Stat label="验收通过" v={acc ? `${acc.pass}/${acc.total}` : '—'} sub={acc ? '按验收标准核对' : '尚未验收'} bar={acc?.total ? acc.pass / acc.total : 0} />
    </div>
    <Flow ctx={ctx} />
    <Insights proj={proj} />
    <div className="grid2">
      <section className="panel"><h3>当前项目 · {proj.name}</h3><p className="req">{proj.requirement}</p>
        <div className="pipe-mini">{AGENTS.map((a) => <div key={a.id} className={'pm ' + (proj.status[a.id] || 'idle')} onClick={() => go('agent:' + a.id)}><span><AgentIcon id={a.id} size={20} style={{ color: a.color }} /></span>{a.name.replace('智能体', '')}</div>)}</div>
        <div className="muted small">创建于 {fmt(proj.createdAt)}</div></section>
      <section className="panel"><h3>全部项目</h3>
        <table className="tbl"><thead><tr><th>项目</th><th>进度</th><th>任务</th><th></th></tr></thead><tbody>
          {st.projects.map((p) => { const n = AGENTS.filter((a) => p.status[a.id] === 'done').length; return (
            <tr key={p.id} className={p.id === proj.id ? 'cur' : ''}><td>{p.name}</td><td><div className="bar"><i style={{ width: n / 6 * 100 + '%' }} /></div></td><td>{p.tasks.length}</td>
              <td><button className="link" onClick={() => setSt((s) => ({ ...s, currentId: p.id }))}>切换</button>
                {st.projects.length > 1 && <button className="link danger" onClick={() => confirm('删除项目「' + p.name + '」？') && setSt((s) => { const ps = s.projects.filter((x) => x.id !== p.id); return { ...s, projects: ps, currentId: ps[0].id }; })}>删除</button>}</td></tr>); })}
        </tbody></table></section>
    </div>
    <section className="panel"><h3>最近交接动态</h3>{proj.log.length ? <ul className="log">{proj.log.slice(0, 6).map((l, i) => <LogItem key={i} l={l} />)}</ul> : <Empty icon={Inbox} title="还没有交接记录" desc="运行流水线后，智能体之间的每一次交接都会出现在这里。"><button className="btn pri" onClick={() => ctx.requestRun(AGENTS.map((a) => a.id), 'orch')}><Ico as={Play} /> 运行流水线</button></Empty>}</section>
    {form && <div className="modal-bg" onClick={() => setForm(null)}><div className="modal" onClick={(e) => e.stopPropagation()}>
      <h3>新建项目</h3>
      <label>项目名称<input data-testid="np-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="例如：智能记账 App" /></label>
      <label>需求描述（用逗号/顿号分隔功能点，智能体会自动拆解）<textarea data-testid="np-req" rows={5} value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value })} placeholder="例如：面向年轻人的记账应用，支持语音记账、预算提醒、账单统计、多人共享账本" /></label>
      <div className="acts"><button className="btn" onClick={() => setForm(null)}>取消</button>
        <button className="btn pri" data-testid="np-ok" disabled={!form.name.trim()} onClick={() => { const p = newProject(form); setSt((s) => ({ ...s, projects: [...s.projects, p], currentId: p.id })); setForm(null); }}>创建</button></div>
    </div></div>}
  </div>);
}
function Insights({ proj }) {
  const T = proj.tasks; const cases = proj.outputs.test?.data?.cases || []; const runs = proj.testRuns || {};
  const r = (k) => cases.filter((c) => (runs[c.id]?.result || 'pending') === k).length;
  const feats = [...(proj.outputs.plan?.data?.features || [])].sort((a, b) => b.rice - a.rice).slice(0, 6);
  const stories = proj.outputs.story?.data?.stories || []; const pts = ['Must', 'Should', 'Could'].map((p) => ({ k: p, v: stories.filter((s) => s.priority === p).reduce((a, s) => a + s.points, 0), c: { Must: 'var(--accent)', Should: '#8b7cf6', Could: 'var(--mu2)' }[p] }));
  return <div className="insights" data-testid="insights">
    <section className="panel"><h3><Ico as={KanbanSquare} /> 任务状态</h3>{T.length ? <Donut label={`${Math.round(T.filter((t) => t.status === 'done').length / T.length * 100)}%`} sub="已完成" data={[{ k: '已完成', v: T.filter((t) => t.status === 'done').length, c: 'var(--ok)' }, { k: '测试中', v: T.filter((t) => t.status === 'testing').length, c: '#8b7cf6' }, { k: '进行中', v: T.filter((t) => t.status === 'doing').length, c: 'var(--warn)' }, { k: '待办', v: T.filter((t) => t.status === 'todo').length, c: 'var(--mu2)' }]} /> : <p className="muted small">暂无任务</p>}</section>
    <section className="panel"><h3><Ico as={ListChecks} /> 测试执行</h3>{cases.length ? <Donut label={`${r('pass')}/${cases.length}`} sub="通过" data={[{ k: '通过', v: r('pass'), c: 'var(--ok)' }, { k: '失败', v: r('fail'), c: 'var(--bad)' }, { k: '未执行', v: r('pending'), c: 'var(--mu2)' }]} /> : <p className="muted small">暂无用例</p>}</section>
    <section className="panel"><h3><Ico as={BarChart3} /> RICE 优先级 Top {feats.length}</h3>{feats.length ? <HBars rows={feats.map((f) => ({ k: f.name, v: f.rice, c: f.priority === 'Must' ? 'var(--accent)' : f.priority === 'Should' ? '#8b7cf6' : 'var(--mu2)' }))} /> : <p className="muted small">运行规划智能体后显示</p>}</section>
    <section className="panel"><h3><Ico as={Gauge} /> 故事点分布</h3>{stories.length ? <HBars rows={pts.map((p) => ({ ...p, label: p.v + ' 点' }))} /> : <p className="muted small">运行用户故事智能体后显示</p>}</section>
  </div>;
}
function Flow({ ctx }) {
  const { proj, go } = ctx; const cases = proj.outputs.test?.data?.cases || []; const runs = proj.testRuns || {};
  const ex = cases.filter((c) => runs[c.id]?.result && runs[c.id].result !== 'pending').length; const td = proj.tasks.filter((t) => t.status === 'done').length;
  const steps = [['需求录入', !!proj.requirement?.trim(), 'agent:plan', proj.outputs.plan ? summarize('plan', proj.outputs.plan) : '填写需求'],
    ['用户故事', !!proj.outputs.story, 'agent:story', proj.outputs.story ? summarize('story', proj.outputs.story) : '待生成'], ['设计', !!proj.outputs.design, 'agent:design', proj.outputs.design ? summarize('design', proj.outputs.design) : '待生成'],
    ['任务入看板', proj.tasks.length > 0 && td === proj.tasks.length, 'kanban', proj.tasks.length ? `完成 ${td}/${proj.tasks.length}` : '待拆分'], ['测试执行', cases.length > 0 && ex === cases.length, 'agent:test', cases.length ? `已执行 ${ex}/${cases.length}` : '待设计'],
    ['验收签核', !!proj.signoff, 'agent:accept', proj.signoff ? proj.signoff.decision : proj.outputs.accept ? '待签核' : '待验收']];
  return <section className="panel"><h3>端到端流程</h3><div className="flow" data-testid="flow">{steps.map(([n, ok, r, sub], i) => <React.Fragment key={n}><div className={'fstep ' + (ok ? 'ok' : '')} onClick={() => go(r)}><b>{ok ? <Check size={14} strokeWidth={3} /> : i + 1}</b><div>{n}<div className="small muted">{sub}</div></div></div>{i < 5 && <span className="farr"><ArrowRight size={16} /></span>}</React.Fragment>)}</div>
    <div className="acts" style={{ marginTop: 12 }}><span className="small muted">完整项目报告：</span><ExportBtns ctx={ctx} /><MeetingPackBtn ctx={ctx} /></div></section>;
}
const Stat = ({ label, v, sub, bar }) => <div className="stat"><div className="muted">{label}</div><div className="big num">{v}</div>{sub && <div className="muted small">{sub}</div>}{bar !== undefined && <div className="bar"><i style={{ width: bar * 100 + '%' }} /></div>}</div>;
function projUsage(p) { let tokens = 0, cost = 0; Object.values(p.versions || {}).forEach((vs) => vs.forEach((v) => { if (v.usage) { tokens += v.usage.prompt_tokens + v.usage.completion_tokens; } })); Object.values(p.outputs || {}).forEach((o) => { cost += 0; }); Object.values(p.versions || {}).forEach((vs) => vs.forEach((v) => { cost += v.cost || 0; })); return { tokens, cost }; }
function LiveOut({ live, cancel, settings }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 200); return () => clearInterval(t); }, []);
  const ref = useRef(null); useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; });
  return <div className="live"><div className="live-h"><Loader2 size={14} className="spin" /><span>模型流式输出中</span><span className="num muted">{live.text.length.toLocaleString()} 字 · {((Date.now() - live.t0) / 1000).toFixed(1)} s</span><LiveMeter text={live.text} settings={settings} /><div className="grow" /><button className="btn sm" data-testid="cancel" onClick={cancel}><Ico as={X} size={13} /> 取消</button></div>
    <pre ref={ref} className="live-body" data-testid="live">{live.text}<span className="caret" /></pre></div>;
}
const LogItem = ({ l }) => { const f = AGENTS.find((a) => a.id === l.from), t = AGENTS.find((a) => a.id === l.to);
  return <li><span className="time">{fmt(l.t)}</span><b style={{ color: f?.color }}>{f?.name}</b> <Ico as={ArrowRight} size={13} /> {t ? <b style={{ color: t.color }}>{t.name}</b> : <b>交付</b>}<span className="msg">{l.msg}</span>{l.ms ? <span className="time">{(l.ms / 1000).toFixed(1)}s{l.tokens ? ` · ${l.tokens} tok` : ''}</span> : null}<span className={'tag ' + l.mode}>{l.mode === 'llm' ? 'LLM' : '模板'}</span>{l.note && <span className="warn">{l.note}</span>}</li>; };

function Orchestration({ ctx }) {
  const { proj, run, running, go, requestRun } = ctx;
  const W = 1000, pos = AGENTS.map((a, i) => ({ x: 90 + (i % 3) * 400 - (i >= 3 ? 0 : 0), y: i < 3 ? 70 : 230 }));
  pos[3] = { x: 920, y: 230 }; pos[4] = { x: 520, y: 230 }; pos[5] = { x: 120, y: 230 }; pos[0] = { x: 120, y: 70 }; pos[1] = { x: 520, y: 70 }; pos[2] = { x: 920, y: 70 };
  const P = Object.fromEntries(AGENTS.map((a, i) => [a.id, pos[i]]));
  const edges = []; Object.entries(UPSTREAM).forEach(([to, froms]) => froms.forEach((f) => edges.push([f, to])));
  return (<div className="page">
    <div className="page-h"><div><h1>智能体编排视图</h1><p className="muted">可视化 6 个智能体的流水线与交接（handoff），箭头表示上游输出作为下游输入</p></div>
      <div className="acts"><button className="btn" data-testid="batch-regen" disabled={!!running || !Object.keys(proj.outputs).length} onClick={() => run(AGENTS.filter((a) => proj.outputs[a.id]).map((a) => a.id))} title="仅重跑已有产出的智能体"><Ico as={RefreshCw} /> 批量重跑已产出</button>
        <button className="btn pri" disabled={!!running} onClick={() => ctx.requestRun(AGENTS.map((a) => a.id))} data-testid="run-all-orch"><Ico as={Play} /> 运行流水线</button></div></div>
    <section className="panel graph"><div className="orch-prog"><div><b className="num">{Math.round(AGENTS.filter((a) => proj.status[a.id] === 'done').length / 6 * 100)}%</b><span className="muted">{running ? `正在运行 · ${AGENTS.find((a) => a.id === running).name}` : '流水线进度'}</span></div><div className={'pbar' + (running ? ' live' : '')}><i style={{ width: AGENTS.filter((a) => proj.status[a.id] === 'done').length / 6 * 100 + '%' }} /></div></div><svg viewBox={`0 0 ${W + 40} 310`}>
      <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="currentColor" /></marker></defs>
      {edges.map(([f, t], i) => { const a = P[f], b = P[t]; const active = proj.status[f] === 'done';
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ox = dx / len * 105, oy = dy / len * 38;
        return <line key={i} x1={a.x + ox} y1={a.y + oy} x2={b.x - ox} y2={b.y - oy} className={'edge ' + (active ? 'on' : '') + (running === t ? ' flow' : '')} markerEnd="url(#arr)" />; })}
      {AGENTS.map((a, i) => { const p = pos[i], s = proj.status[a.id] || 'idle'; return (
        <g key={a.id} className={'node ' + s} transform={`translate(${p.x - 100},${p.y - 34})`} onClick={() => go('agent:' + a.id)}>
          <rect width="200" height="68" rx="12" style={{ stroke: s === 'idle' ? undefined : a.color }} /><rect className="nglow" width="200" height="68" rx="12" style={{ stroke: a.color }} />
          <AgentIcon id={a.id} x={14} y={13} size={22} color={a.color} /><text x="48" y="28" className="nt">{i + 1}. {a.name}</text>
          <text x="48" y="50" className="ns">{s === 'done' ? summarize(a.id, proj.outputs[a.id]) : s === 'running' ? '运行中…' : '等待中'}</text>
        </g>); })}
    </svg></section>
    <div className="grid2">
      <section className="panel"><h3>交接日志</h3>{proj.log.length ? <VirtualList className="log" items={proj.log} rowHeight={52} height={Math.min(420, 52 * Math.min(proj.log.length, 8))} renderRow={(l, i) => <ul key={i} className="log" style={{ margin: 0 }}><LogItem l={l} /></ul>} /> : <Empty icon={Inbox} title="暂无交接记录" desc="点击右上角「运行流水线」开始。" />}</section>
      <section className="panel"><h3>数据契约</h3><table className="tbl"><thead><tr><th>智能体</th><th>输入（上游）</th><th>输出</th></tr></thead><tbody>
        {AGENTS.map((a) => <tr key={a.id}><td className="ic"><AgentIcon id={a.id} size={15} style={{ color: a.color }} /> {a.name}</td><td>{UPSTREAM[a.id].map((u) => AGENTS.find((x) => x.id === u).name.replace('智能体', '')).join(' + ') || '需求描述'}</td><td>{a.desc}</td></tr>)}
      </tbody></table></section>
    </div>
  </div>);
}

function Kanban({ ctx }) {
  const { proj, patchProj, go } = ctx; const sp = Object.fromEntries((proj.outputs.story?.data?.stories || []).map((x) => [x.id, x.priority])); const prio = (t) => sp[t.story]; const [drag, setDrag] = useState(null);
  const move = (id, status) => patchProj(proj.id, (p) => ({ ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, status } : t)) }));
  return (<div className="page">
    <div className="page-h"><div><h1>看板</h1><p className="muted">任务由开发智能体自动拆分生成，可拖拽卡片调整状态；验收智能体会读取完成情况</p></div>
      <div className="acts"><button className="btn" data-testid="all-done" disabled={!proj.tasks.length} onClick={() => patchProj(proj.id, (p) => ({ ...p, tasks: p.tasks.map((t) => ({ ...t, status: 'done' })) }))}><Ico as={CheckCheck} /> 全部标记完成</button><button className="btn" onClick={() => go('agent:dev')}><AgentIcon id="dev" size={15} /> 打开开发智能体</button></div></div>
    {!proj.tasks.length ? <section className="panel"><Empty icon={KanbanSquare} title="看板还是空的" desc="开发智能体拆分出的任务会自动同步到这里。"><button className="btn pri" onClick={() => go('agent:dev')}><AgentIcon id="dev" size={15} /> 打开开发智能体</button></Empty></section> :
      <div className="kanban">{COLS.map((c) => { const ts = proj.tasks.filter((t) => t.status === c.id); return (
        <div key={c.id} className="col" data-col={c.id} onDragOver={(e) => e.preventDefault()} onDrop={() => { drag && move(drag, c.id); setDrag(null); }}>
          <div className="col-h">{c.name}<span className="cnt">{ts.length}</span></div>
          {ts.map((t) => <div key={t.id} className="kcard" draggable data-task={t.id} onDragStart={() => setDrag(t.id)}>
            <div className="kc-top"><span className="kid num">{t.id}</span><span className={'ty ty-' + t.type}>{t.type}</span>{prio(t) && <span className={'prio p-' + prio(t)} title={'优先级 ' + prio(t)}><Flag size={11} />{prio(t)}</span>}</div>
            <div className="kt">{t.title.replace(/^\[[^\]]+\]\s*/, '')}</div>
            <div className="km"><span className="kstory">{t.story === '-' ? '公共' : t.story}</span><span className="grow" /><span className="kest"><Clock size={11} />{t.est}d</span><span className={'av av-' + t.type}>{t.type.slice(0, 1)}</span></div>
            <div className="kmv">{COLS.filter((x) => x.id !== c.id).map((x) => <button key={x.id} onClick={() => move(t.id, x.id)}><ArrowRight size={11} />{x.name}</button>)}</div>
          </div>)}
        </div>); })}</div>}
  </div>);
}

const ExportBtns = ({ ctx }) => <><button className="btn" data-testid="exp-md" onClick={ctx.exportMd} disabled={!Object.keys(ctx.proj.outputs).length}><Ico as={Download} /> Markdown</button>
  <button className="btn" data-testid="exp-html" onClick={ctx.exportHtml} disabled={!Object.keys(ctx.proj.outputs).length}><Ico as={Download} /> HTML</button>
  <button className="btn" data-testid="exp-pdf" onClick={ctx.exportPdf} disabled={!Object.keys(ctx.proj.outputs).length}><Ico as={Download} /> PDF</button></>;

function AgentPanel({ ctx, agent }) {
  const { proj, patchProj, run, running } = ctx;
  const out = proj.outputs[agent.id]; const ups = UPSTREAM[agent.id]; const versions = proj.versions?.[agent.id] || [];
  const [tab, setTab] = useState(agent.id === 'test' && out ? 'exec' : 'preview'); const [fb, setFb] = useState(''); const [viewV, setViewV] = useState(null); const idx = AGENTS.indexOf(agent);
  const pages = Object.fromEntries((proj.outputs.design?.data?.pages || []).map((x) => [x.id, x]));
  const wire = (id) => (pages[id] ? wireframeSvg(pages[id], proj.name) : '');
  const tabs = [['preview', '预览'], ...(versions.length >= 2 ? [['compare', '版本对比']] : []), ...(agent.id === 'design' && out ? [['wire', '线框图']] : []), ...(agent.id === 'test' && out ? [['exec', '执行']] : []), ...(agent.id === 'accept' && out ? [['sign', '签核']] : []), ...(out ? [['review', 'AI 评审'], ['chat', 'AI 追问']] : []), ['raw', 'Markdown 源'], ['hist', `版本历史 (${versions.length})`]];
  return (<div className="page agent">
    <div className="page-h"><div><h1><AgentIcon id={agent.id} size={22} style={{ color: agent.color, verticalAlign: '-3px' }} /> {idx + 1}. {agent.name} <ScoreBadge review={out?.review} /></h1><p className="muted">{agent.desc}</p></div>
      <div className="acts"><ExportBtns ctx={ctx} /><SnippetButtons proj={proj} aid={agent.id} flash={ctx.flash} />
        <button className="btn" data-testid="pin-out" disabled={!out} onClick={() => { const title = ((out.md.match(/^#\s+(.+)/m) || [])[1] || agent.name).slice(0, 40); patchProj(proj.id, (p) => ({ ...p, pins: [{ id: uid(), agent: agent.id, title, at: out.at }, ...(p.pins || []).filter((x) => !(x.agent === agent.id && x.title === title))].slice(0, 12) })); ctx.flash('已置顶到今日工作台'); }}><Ico as={Pin} size={14} /> 置顶</button>
        {versions.length >= 2 && <button className="btn" data-testid="compare" onClick={() => setTab('compare')}><Ico as={GitCompare} size={14} /> 对比版本</button>}
        <button className="btn" disabled={!!running} onClick={() => run(AGENTS.slice(idx).map((a) => a.id))}><Ico as={FastForward} /> 运行到结束</button>
        <button className="btn pri" data-testid="run-agent" disabled={!!running} onClick={() => run([agent.id])}>{running === agent.id ? '运行中…' : <><Ico as={Play} /> 运行此智能体</>}</button></div></div>
    <div className="split">
      <section className="panel left">
        <h3>输入</h3>
        {agent.id === 'plan' ? <><label className="small muted">需求描述</label>
          <textarea rows={6} value={proj.requirement} onChange={(e) => patchProj(proj.id, (p) => ({ ...p, requirement: e.target.value }))} data-testid="req" /></>
          : ups.map((u) => { const a = AGENTS.find((x) => x.id === u); const o = proj.outputs[u]; return (
            <div key={u} className={'upcard ' + (o ? 'ok' : '')}><b className="ic"><AgentIcon id={a.id} size={14} style={{ color: a.color }} /> {a.name}</b><div className="small">{o ? summarize(u, o) + ' · ' + fmt(o.at) : '尚未产出（将用模板推导）'}</div></div>); })}
        <div className="small kv" style={{ marginTop: 12 }}><span>状态</span><b className={'st ' + (proj.status[agent.id] || 'idle')}>{{ done: '已完成', running: '运行中', idle: '未运行' }[proj.status[agent.id] || 'idle']}</b>
          <span>引擎</span><b>{out ? (out.mode === 'llm' ? 'LLM（结构化）' : '内置模板') : '—'}</b>{out?.ms ? <><span>耗时</span><b className="num">{(out.ms / 1000).toFixed(1)} s{out.calls > 1 ? `（${out.calls} 次调用）` : ''}</b></> : null}{out?.usage ? <><span>Tokens</span><b className="num" data-testid="usage">{out.usage.prompt_tokens} 入 / {out.usage.completion_tokens} 出 · ¥{(out.cost || 0).toFixed(4)}</b></> : null}<span>版本</span><b>{versions.length ? 'v' + versions.length : '—'}</b></div>
        {out?.note && (/LLM 失败/.test(out.note) ? <ErrorCard note={out.note} go={ctx.go} onRetry={() => run([agent.id], out.feedback || '')} /> : <p className="warn">{out.note}</p>)}
        <MemoryCard ctx={ctx} />
        <h3 style={{ marginTop: 16 }}><Ico as={MessagesSquare} /> 对话修订</h3>
        <div className="chat">{versions.filter((v) => v.feedback).slice(-4).map((v) => <div key={v.v}><div className="bubble me">{v.feedback}</div><div className="bubble bot">已生成 v{v.v}（{v.mode === 'llm' ? 'LLM' : '模板'}）</div></div>)}
          {!versions.some((v) => v.feedback) && <p className="small muted">给出修改意见后重新生成，例如：{agent.id === 'plan' ? '“增加「会员积分」，删除「数据统计看板」”' : agent.id === 'story' ? '“补充更多验收标准”' : agent.id === 'test' ? '“增加性能和安全测试”' : agent.id === 'dev' ? '“估时保守一些，翻倍”' : '“突出风险与遗留项”'}</p>}</div>
        <PromptLib aid={agent.id} ctx={ctx} current={fb} onPick={(t) => setFb(t)} />
        <textarea rows={3} data-testid="feedback" value={fb} onChange={(e) => setFb(e.target.value)} placeholder="输入修订意见…" />
        <button className="btn pri" style={{ marginTop: 8, width: '100%' }} data-testid="regen" disabled={!!running || !fb.trim()} onClick={async () => { const f = fb; setFb(''); await run([agent.id], f); setTab('preview'); }}><Ico as={RefreshCw} /> 按反馈重新生成</button>
      </section>
      <section className="panel right">
        <div className="tabs">{tabs.map(([k, n]) => <button key={k} data-tab={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setViewV(null); }}>{n}</button>)}</div>
        {running === agent.id ? (ctx.live?.aid === agent.id && ctx.live.text ? <LiveOut live={ctx.live} cancel={ctx.cancel} settings={ctx.st.settings} /> : <div><div className="live-h"><Loader2 size={14} className="spin" />{llmReady(ctx.st.settings) ? '正在连接模型…' : '生成中…'}{llmReady(ctx.st.settings) && <button className="btn sm" data-testid="cancel" onClick={ctx.cancel}><Ico as={X} size={13} /> 取消</button>}</div><div className="skeleton"><i /><i /><i /><i /></div></div>)
          : !out ? <Empty icon={(pp) => <AgentIcon id={agent.id} {...pp} />} title="尚无输出" desc={`${agent.name}会读取上游交接内容并生成结果。快捷键 Ctrl + Enter。`}><button className="btn pri" onClick={() => run([agent.id])}><Ico as={Play} /> 运行此智能体</button></Empty>
          : tab === 'preview' ? <div className="preview-dense">{agent.id === 'plan' && <PrdOutlineEditor md={out.md} onJump={(text) => { const el = [...document.querySelectorAll('.md h1,.md h2,.md h3')].find((h) => h.textContent.includes(text)); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />}
            {agent.id === 'story' && out.data?.stories && <StoryBulkEdit stories={out.data.stories} onChange={(stories) => { const md = out.md; patchProj(proj.id, (p) => ({ ...p, outputs: { ...p.outputs, story: { ...out, data: { ...out.data, stories } } } })); ctx.flash('故事已批量更新'); }} />}
            <InlineAI ctx={ctx} agent={agent} out={out}>{out.mode === 'llm' ? <article className="md" dangerouslySetInnerHTML={{ __html: renderMd(out.md, { wire }) }} /> : <StreamMd md={out.md} at={out.at} opt={{ wire }} />}</InlineAI>
            <p className="small muted ic hint-inline"><Ico as={Sparkles} size={12} /> 选中任意文字可调用 AI：润色 / 扩写 / 精简 / 转表格 / 转用户故事 / 找风险</p></div>
          : tab === 'wire' ? <div className="wf-grid">{out.data.pages.map((pg) => <figure key={pg.id}><div dangerouslySetInnerHTML={{ __html: wireframeSvg(pg, proj.name) }} /><figcaption>{pg.id} {pg.name}<br /><span className="muted small">{pg.story}</span></figcaption></figure>)}</div>
          : tab === 'exec' ? <TestExec ctx={ctx} cases={out.data.cases} />
          : tab === 'sign' ? <SignOff ctx={ctx} />
          : tab === 'compare' ? <Compare versions={versions} wire={wire} />
          : tab === 'review' ? <ReviewPanel ctx={ctx} agent={agent} out={out} />
          : tab === 'chat' ? <DocChat ctx={ctx} agent={agent} out={out} />
          : tab === 'raw' ? <pre className="raw">{out.md}</pre>
          : <History versions={versions} view={viewV} setView={setViewV} wire={wire} restore={(v) => { patchProj(proj.id, (p) => ({ ...p, outputs: { ...p.outputs, [agent.id]: { ...p.outputs[agent.id], md: v.md, data: v.data, mode: v.mode, at: new Date().toISOString(), note: '' } }, ...(agent.id === 'dev' ? { tasks: v.data.tasks.map((t) => ({ ...t, status: p.tasks.find((x) => x.id === t.id)?.status || 'todo' })) } : {}) })); ctx.flash('已恢复 v' + v.v); }} />}
      </section>
    </div>
  </div>);
}

function Compare({ versions, wire }) {
  const [a, setA] = useState(versions[versions.length - 2]?.v); const [b, setB] = useState(versions[versions.length - 1]?.v);
  const A = versions.find((v) => v.v === a), B = versions.find((v) => v.v === b); const [mode, setMode] = useState('diff');
  return <div className="compare" data-testid="compare-view">
    <div className="acts"><label className="small">版本 A<select value={a} onChange={(e) => setA(+e.target.value)}>{versions.map((v) => <option key={v.v} value={v.v}>v{v.v}</option>)}</select></label>
      <label className="small">版本 B<select value={b} onChange={(e) => setB(+e.target.value)}>{versions.map((v) => <option key={v.v} value={v.v}>v{v.v}</option>)}</select></label>
      <div className="seg"><button data-testid="cmp-diff" className={mode === 'diff' ? 'on' : ''} onClick={() => setMode('diff')}>差异</button><button data-testid="cmp-side" className={mode === 'side' ? 'on' : ''} onClick={() => setMode('side')}>并排</button></div></div>
    {mode === 'diff' && <DiffView a={A} b={B} />}
    <div className="cmp-grid" style={mode === 'diff' ? { display: 'none' } : undefined}>
      <article className="md">{A && <><div className="cmp-h">v{A.v} · {A.mode}{A.feedback ? ' · 修订' : ''}</div><div dangerouslySetInnerHTML={{ __html: renderMd(A.md, { wire }) }} /></>}</article>
      <article className="md">{B && <><div className="cmp-h">v{B.v} · {B.mode}{B.feedback ? ' · 修订' : ''}</div><div dangerouslySetInnerHTML={{ __html: renderMd(B.md, { wire }) }} /></>}</article>
    </div></div>;
}
function History({ versions, view, setView, wire, restore }) {
  if (view) return <div><div className="acts" style={{ marginBottom: 10 }}><button className="btn" onClick={() => setView(null)}><Ico as={ArrowLeft} /> 返回</button><button className="btn pri" data-testid="restore" onClick={() => { restore(view); setView(null); }}>恢复为当前版本</button><b>v{view.v}</b></div><article className="md" dangerouslySetInnerHTML={{ __html: renderMd(view.md, { wire }) }} /></div>;
  return <table className="tbl"><thead><tr><th>版本</th><th>时间</th><th>引擎</th><th>修订意见</th><th></th></tr></thead><tbody>
    {[...versions].reverse().map((v, i) => <tr key={v.v}><td>v{v.v}{i === 0 && <span className="tag">最新</span>}</td><td>{fmt(v.at)}</td><td>{v.mode === 'llm' ? 'LLM' : '模板'}</td><td>{v.feedback || <span className="muted">（初次生成）</span>}</td><td><button className="link" data-testid={'view-v' + v.v} onClick={() => setView(v)}>查看</button></td></tr>)}
  </tbody></table>;
}

function TestExec({ ctx, cases }) {
  const { proj, patchProj } = ctx; const runs = proj.testRuns || {};
  const set = (ids, result) => patchProj(proj.id, (p) => ({ ...p, testRuns: { ...(p.testRuns || {}), ...Object.fromEntries(ids.map((id) => [id, { ...(p.testRuns?.[id] || {}), result, at: new Date().toISOString() }])) } }));
  const note = (id, v) => patchProj(proj.id, (p) => ({ ...p, testRuns: { ...(p.testRuns || {}), [id]: { ...(p.testRuns?.[id] || { result: 'pending' }), note: v } } }));
  const c = (r) => cases.filter((x) => (runs[x.id]?.result || 'pending') === r).length;
  return <div className="exec">
    <div className="acts" style={{ marginBottom: 10 }}><span className="pill ok">通过 {c('pass')}</span><span className="pill bad">失败 {c('fail')}</span><span className="pill">未执行 {c('pending')}</span><div className="grow" />
      <button className="btn" data-testid="pass-all" onClick={() => set(cases.filter((x) => !runs[x.id]?.result || runs[x.id].result === 'pending').map((x) => x.id), 'pass')}><Ico as={CheckCheck} /> 未执行的全部通过</button>
      <button className="btn" onClick={() => set(cases.map((x) => x.id), 'pending')}>重置</button></div>
    <table className="tbl"><thead><tr><th>用例</th><th>关联</th><th>标题 / 预期</th><th>级别</th><th>结果</th><th>备注</th></tr></thead><tbody>
      {cases.map((x) => { const r = runs[x.id]?.result || 'pending'; return <tr key={x.id} data-case={x.id} className={'r-' + r}><td>{x.id}</td><td>{x.story === '-' ? '非功能' : x.story + '/AC' + x.ac}</td><td>{x.title}<div className="small muted">{x.expect}</div></td><td>{x.level}</td>
        <td className="nowrap"><button className={'rb ' + (r === 'pass' ? 'on ok' : '')} data-act="pass" onClick={() => set([x.id], 'pass')}>通过</button><button className={'rb ' + (r === 'fail' ? 'on bad' : '')} data-act="fail" onClick={() => set([x.id], 'fail')}>失败</button></td>
        <td><input className="note" value={runs[x.id]?.note || ''} onChange={(e) => note(x.id, e.target.value)} placeholder={r === 'fail' ? '缺陷描述' : ''} /></td></tr>; })}
    </tbody></table></div>;
}

function SignOff({ ctx }) {
  const { proj, patchProj, flash } = ctx; const s = proj.signoff; const acc = proj.outputs.accept?.data; const rows = evaluate(proj);
  const [f, setF] = useState({ signer: '', decision: acc?.pass === acc?.total ? '同意上线' : '有条件通过', comment: '' });
  const stale = acc && rows.some((r, i) => r.verdict !== acc.rows[i]?.verdict);
  if (s) return <div className="signed"><div className="stamp">{s.decision}</div><p>签核人：<b>{s.signer}</b>　时间：{fmt(s.at)}</p><p>意见：{s.comment || '—'}</p><p className="small muted">签核时状态：{s.snapshot}</p>
    <div className="acts"><ExportBtns ctx={ctx} />
        <button className="btn danger" onClick={() => patchProj(proj.id, (p) => ({ ...p, signoff: null }))}>撤销签核</button></div></div>;
  return <div className="signform">
    <p>验收建议：<b>{acc?.decision}</b>（通过 {acc?.pass}/{acc?.total}）</p>
    {stale && <p className="warn"><Ico as={AlertTriangle} size={13} /> 测试结果或看板状态已变化，请先重新运行验收智能体以刷新报告。</p>}
    <label>签核人<input data-testid="signer" value={f.signer} onChange={(e) => setF({ ...f, signer: e.target.value })} placeholder="姓名 / 职位" /></label>
    <label>结论<select data-testid="decision" value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })}>{['同意上线', '有条件通过', '驳回'].map((d) => <option key={d}>{d}</option>)}</select></label>
    <label>意见<textarea rows={3} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} /></label>
    <button className="btn pri" data-testid="sign" disabled={!f.signer.trim()} onClick={() => { patchProj(proj.id, (p) => ({ ...p, signoff: { ...f, at: new Date().toISOString(), snapshot: `故事通过 ${acc.pass}/${acc.total}，${acc.decision}` } })); flash('已签核'); }}><Ico as={PenLine} /> 确认签核</button>
  </div>;
}


function TemplateModal({ tpl, onClose, flash }) {
  const [body, setBody] = useState(tpl.body);
  return <div className="modal-bg" onClick={onClose}><div className="modal wide" onClick={(e) => e.stopPropagation()}>
    <h3>{tpl.name}</h3><p className="muted small">{tpl.desc} · 可编辑后复制或下载</p>
    <textarea rows={14} value={body} onChange={(e) => setBody(e.target.value)} data-testid="tpl-body" />
    <div className="acts"><button className="btn" onClick={onClose}>关闭</button>
      <button className="btn" onClick={() => { navigator.clipboard?.writeText(body); flash('已复制到剪贴板'); }}>复制</button>
      <button className="btn pri" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/markdown' })); a.download = tpl.name + '.md'; a.click(); flash('已下载模板'); }}>下载 .md</button></div>
  </div></div>;
}

function Clarify({ ctx }) {
  const { proj, patchProj, run, running, go, flash, live, cancel, st } = ctx;
  const [qs, setQs] = useState(proj.clarify?.questions || null);
  const [ans, setAns] = useState(() => Object.fromEntries((proj.clarify?.answers || []).map((a) => [a.id, a.a])));
  const [busy, setBusy] = useState(false);
  async function gen() {
    setBusy(true);
    try {
      const ctl = new AbortController(); const r = await runClarify(proj, st.settings, { signal: ctl.signal, onDelta: () => {} });
      setQs(r.questions); const defs = Object.fromEntries(r.questions.map((q) => [q.id, ans[q.id] || q.default || q.options?.[0] || ''])); setAns(defs);
      patchProj(proj.id, (p) => ({ ...p, clarify: { questions: r.questions, answers: r.questions.map((q) => ({ id: q.id, q: q.question, a: defs[q.id] })), mode: r.mode }, decisions: [...(p.decisions || []), { at: new Date().toISOString(), text: '完成需求澄清（' + r.questions.length + ' 问）' }] }));
      flash(r.mode === 'llm' ? '已生成澄清问题（LLM）' : '已生成澄清问题（模板）');
    } catch (e) { flash('澄清失败：' + e.message, 'err'); } finally { setBusy(false); }
  }
  function save() {
    if (!qs) return;
    const answers = qs.map((q) => ({ id: q.id, q: q.question, a: ans[q.id] || q.default || '' }));
    patchProj(proj.id, (p) => ({ ...p, clarify: { ...(p.clarify || {}), questions: qs, answers } }));
    flash('澄清结论已保存，将注入规划智能体');
  }
  async function planNext() { save(); go('agent:plan'); await run(['plan']); }
  return (<div className="page">
    <div className="page-h"><div><h1><Ico as={MessageSquareQuote} /> 需求澄清</h1><p className="muted">规划前先对齐目标用户、MVP、指标与非目标——资深 PM 的必备步骤</p></div>
      <div className="acts"><button className="btn" data-testid="clarify-gen" disabled={busy || running} onClick={gen}>{busy ? '生成中…' : '生成澄清问题'}</button>
        <button className="btn" data-testid="clarify-skip" disabled={!!running} onClick={() => { patchProj(proj.id, (p) => ({ ...p, clarify: { ...(p.clarify || {}), skipped: true, answers: p.clarify?.answers || [] } })); flash('已跳过澄清，可直接规划', 'info'); go('agent:plan'); }}>跳过澄清</button>
        {qs && <button className="btn" onClick={save}>保存结论</button>}
        {qs && <button className="btn" data-testid="clarify-defaults" onClick={() => { const defs = Object.fromEntries(qs.map((q) => [q.id, q.default || q.options?.[0] || ''])); setAns(defs); flash('已填入各题默认假设'); }}>全部用默认</button>}
        {qs && <button className="btn pri" data-testid="clarify-plan" disabled={!!running} onClick={planNext}>保存并运行规划</button>}</div></div>
    <div className="panel"><p className="req">{proj.requirement}</p></div>
    {!qs ? <Empty icon={MessageSquareQuote} title="尚未澄清" desc="点击「生成澄清问题」。启用 LLM 时由模型针对本需求提问；否则使用通用模板。"><button className="btn pri" onClick={gen}>开始澄清</button></Empty>
      : <div className="clarify-list">{qs.map((q) => (
        <section key={q.id} className="panel clarify-q" data-qid={q.id}>
          <h3>{q.id}. {q.question}</h3>
          {q.why && <p className="muted small">为何要问：{q.why}</p>}
          <div className="opts">{(q.options || []).map((o) => <button key={o} className={'chip ' + (ans[q.id] === o ? 'on' : '')} onClick={() => setAns({ ...ans, [q.id]: o })}>{o}</button>)}</div>
          <label className="small">自定义回答<input value={ans[q.id] || ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} /></label>
        </section>))}</div>}
  </div>);
}

function Settings({ ctx }) {
  const { st, setSt, flash } = ctx;
  const [f, setF] = useState(st.settings); const [test, setTest] = useState(''); const D = window.desktop;
  async function save() {
    let next = { ...f };
    if (D?.keySet && f.apiKey) { const r = await D.keySet(f.apiKey); if (!r.ok) return flash('密钥保存失败：' + r.error, 'err'); next = { ...next, apiKey: '', keyStored: true, keyHint: r.hint, keyEncrypted: r.encrypted }; }
    setF(next); setSt((s) => { const ns = { ...s, settings: next }; setTimeout(() => ctx.flushSave?.(ns), 0); return ns; });
    flash('设置已保存');
  }
  async function clearKey() { if (D?.keyClear) await D.keyClear(); const next = { ...f, apiKey: '', keyStored: false, keyHint: '' }; setF(next); setSt((s) => ({ ...s, settings: next })); flash('已清除密钥', 'info'); }
  async function ping() { setTest('测试中…'); try { const r = await testConnection(f.apiKey ? f : { ...f, ...st.settings, baseUrl: f.baseUrl, model: f.model }); setTest(r.ok ? `ok:连接成功 · ${r.ms} ms` : 'err:' + r.error); } catch (e) { setTest('err:' + e.message); } }
  const tot = st.projects.reduce((a, p) => { const u = projUsage(p); return { tokens: a.tokens + u.tokens, cost: a.cost + u.cost }; }, { tokens: 0, cost: 0 });
  return (<div className="page">
    <div className="page-h"><div><h1>设置</h1><p className="muted">LLM 为可选项；未配置时，所有智能体使用内置模板引擎离线生成</p></div></div>
    <div className="grid2">
      <section className="panel"><h3>LLM 接口（OpenAI 兼容）</h3>
        <label className="chk"><input type="checkbox" checked={f.useLLM} onChange={(e) => setF({ ...f, useLLM: e.target.checked })} data-testid="use-llm" /> 启用 LLM 增强生成</label>
        <div className="presets">{PRESETS.map((x) => <button key={x.id} data-preset={x.id} className={'chip ' + (f.preset === x.id ? 'on' : '')} onClick={() => setF({ ...f, preset: x.id, baseUrl: x.baseUrl, model: x.model, priceIn: x.priceIn, priceOut: x.priceOut })}>{x.name}</button>)}</div>
        <label>Base URL<input data-testid="base-url" value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" /></label>
        <label>API Key<input type="password" value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} placeholder={f.keyStored ? `已安全保存（${f.keyHint || '****'}）· 输入新值以替换` : 'sk-…（仅保存在本机）'} data-testid="api-key" autoComplete="off" /></label>
        {f.keyStored && <p className="small okc ic" data-testid="key-stored"><Ico as={CheckCircle2} size={13} />密钥已{f.keyEncrypted ? '由系统密钥环加密（Electron safeStorage / Windows DPAPI）' : '以 AES-256-GCM 混淆加密（系统密钥环不可用）'}存储于本机，界面与本地数据中不保留明文 <button className="link danger" onClick={clearKey}>清除</button></p>}
        <label>模型<input value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} placeholder="deepseek-chat / qwen-plus / moonshot-v1-32k" list="model-list" /><datalist id="model-list">{["deepseek-chat", "deepseek-flash", "deepseek-v4-pro", "qwen-plus", "qwen-max", "moonshot-v1-32k", "kimi-k2-0905-preview", "gpt-4o-mini"].map((m) => <option key={m} value={m} />)}</datalist></label>
        <div className="grid2"><label>输入单价（元 / 百万 tokens）<input type="number" step="0.1" value={f.priceIn ?? 0} onChange={(e) => setF({ ...f, priceIn: e.target.value })} /></label><label>输出单价（元 / 百万 tokens）<input type="number" step="0.1" value={f.priceOut ?? 0} onChange={(e) => setF({ ...f, priceOut: e.target.value })} /></label></div>
        <label className="chk"><input type="checkbox" checked={!!f.autoReview} onChange={(e) => setF({ ...f, autoReview: e.target.checked })} data-testid="auto-review" /> 生成后自动 AI 评审打分（每个智能体额外 1 次调用）</label>
        <div className="acts"><button className="btn" data-testid="ping" onClick={ping} disabled={!f.apiKey && !f.keyStored}>测试连接</button><button className="btn pri" data-testid="save-settings" onClick={save}>保存</button><span className={'small ic ' + (test.startsWith('ok:') ? 'okc' : test.startsWith('err:') ? 'badc' : '')}>{test.startsWith('ok:') ? <Ico as={CheckCircle2} size={14} /> : test.startsWith('err:') ? <Ico as={XCircle} size={14} /> : null}{test.replace(/^(ok|err):/, '')}</span></div>
        <p className="small muted">所有智能体以结构化 JSON 调用模型（流式返回），自动修复/重试，失败回退模板。桌面版经主进程请求（无跨域限制）；浏览器版需要服务商支持 CORS。单价为估算，请以服务商账单为准。</p>
        <p className="small muted num" data-testid="usage-total">累计 LLM 用量：{tot.tokens.toLocaleString()} tokens · 约 ¥{tot.cost.toFixed(3)}</p>
        <UsageToday st={st} /></section>
      <section className="panel"><h3>外观</h3>
        <div className="themes">{['dark', 'light'].map((t) => <button key={t} className={'theme-card ' + t + (st.theme === t ? ' on' : '')} onClick={() => setSt((s) => ({ ...s, theme: t }))}><i /><span>{t === 'dark' ? '深色' : '浅色'}</span></button>)}</div>
        <h3 style={{ marginTop: 20 }}>数据</h3>
        <div className="acts"><button className="btn" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, (k, v) => (k === 'apiKey' ? '' : v), 1)])); a.download = 'pm-workbench-backup.json'; a.click(); }}>备份 JSON</button>
          <button className="btn danger" onClick={() => { if (confirm('清空全部数据并恢复示例项目？')) { localStorage.removeItem(STORAGE_KEY); location.reload(); } }}>重置数据</button></div>
        <p className="small muted">数据保存在本机（localStorage），备份文件不包含 API Key。</p></section>
    </div>
  </div>);
}
