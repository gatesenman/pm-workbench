// 今日工作台（左栏）+ 上下文面板（右栏）—— 面向全日使用的三位布局（v1.5）
import React, { useMemo } from 'react';
import { Inbox, Play, Pin, FileDown, Clock, AlertTriangle, BookOpen, ListTree, Flag, StickyNote, FolderOpen, Sparkles, ArrowRight, RotateCcw } from 'lucide-react';
import { AGENTS, summarize } from './agents.js';
import { AgentIcon, Ico } from './icons.jsx';
import { DecisionAdd } from './features160.jsx';

export const TEMPLATES = [
  { id: 'prd', name: 'PRD 大纲模板', desc: '问题 · 目标 · 非目标 · 指标 · 范围 · 风险', icon: FileDown, body: '# PRD · {{name}}\n\n## 1. 问题陈述\n\n## 2. 目标 / 非目标\n- 目标：\n- 非目标：\n\n## 3. 成功指标\n\n## 4. 范围（MVP）\n\n## 5. 风险与依赖\n' },
  { id: 'storymap', name: '故事地图模板', desc: '活动 → 任务 → 故事分层', icon: ListTree, body: '# 故事地图 · {{name}}\n\n| 活动 | 任务 | 故事 |\n|---|---|---|\n|  |  |  |\n' },
  { id: 'release', name: '发布说明模板', desc: '面向用户的 Release Notes', icon: Flag, body: '# {{name}} · 发布说明\n\n## 新功能\n- \n\n## 改进\n- \n\n## 已知问题\n- \n' },
  { id: 'meeting', name: '会议纪要模板', desc: '决策 · 行动项 · 待确认', icon: StickyNote, body: '# 会议纪要 · {{name}}\n\n- 时间：\n- 参与人：\n\n## 决策\n1. \n\n## 行动项\n| 事项 | 负责人 | 截止 |\n|---|---|---|\n|  |  |  |\n\n## 待确认\n- \n' },
];

function inboxScore(p) {
  const done = AGENTS.filter((a) => p.status[a.id] === 'done').length;
  const next = AGENTS.find((a) => p.status[a.id] !== 'done');
  const last = p.updatedAt || p.createdAt || '';
  // 验收完成但未签核 → 逾期感加权
  const overdueAccept = p.outputs?.accept && !p.signoff ? 1 : 0;
  const ageH = last ? (Date.now() - new Date(last).getTime()) / 3600000 : 99;
  // 越高越靠前：逾期验收 > 最近活跃 > 进度未满
  return overdueAccept * 1000 + (done < 6 ? 100 : 0) + Math.max(0, 48 - ageH) + done * 0.01;
}

export function TodayRail({ ctx }) {
  const { st, setSt, proj, go, run, running, flash } = ctx;
  const unfinished = useMemo(() => st.projects.map((p) => {
    const done = AGENTS.filter((a) => p.status[a.id] === 'done').length;
    const next = AGENTS.find((a) => p.status[a.id] !== 'done');
    const overdue = !!(p.outputs?.accept && !p.signoff);
    return { ...p, done, next, overdue };
  }).filter((p) => p.done < 6 || p.overdue).sort((a, b) => inboxScore(b) - inboxScore(a)), [st.projects]);

  const lastResume = st.lastResume; // { projectId, route, agentId, at }
  const nextAgent = AGENTS.find((a) => proj.status[a.id] !== 'done');

  function continueLast() {
    const lr = lastResume;
    if (lr?.projectId && st.projects.some((p) => p.id === lr.projectId)) {
      setSt((s) => ({ ...s, currentId: lr.projectId }));
      const p = st.projects.find((x) => x.id === lr.projectId) || proj;
      const n = AGENTS.find((a) => p.status[a.id] !== 'done');
      const route = lr.route || (n ? 'agent:' + n.id : 'dashboard');
      go(route);
      flash('已回到上次位置');
      return;
    }
    if (nextAgent) { go('agent:' + nextAgent.id); flash('定位到未完成步骤'); }
  }

  const pins = proj.pins || [];
  const exports = (st.recentExports || []).slice(0, 5);

  return (
    <aside className="today" data-testid="today-rail">
      <div className="today-sec"><Ico as={Inbox} size={13} /> 今日收件箱</div>
      <button className="btn pri cont" data-testid="resume-last" onClick={continueLast}>
        <Ico as={RotateCcw} /> 继续上次{lastResume?.agentId ? ` · ${AGENTS.find((a) => a.id === lastResume.agentId)?.name.replace('智能体', '') || lastResume.agentId}` : (nextAgent ? ` · ${nextAgent.name.replace('智能体', '')}` : '')}
      </button>
      {unfinished.length ? unfinished.slice(0, 8).map((p) => (
        <button key={p.id} className={'today-it ' + (p.id === proj.id ? 'on' : '') + (p.overdue ? ' overdue' : '')} data-today={p.id}
          onClick={() => { setSt((s) => ({ ...s, currentId: p.id })); go(p.next ? 'agent:' + p.next.id : (p.overdue ? 'agent:accept' : 'dashboard')); }}>
          <div className="ti-t">{p.overdue ? <><Ico as={AlertTriangle} size={12} /> </> : null}{p.name}</div>
          <div className="ti-m"><span className="num">{p.done}/6</span>
            <span className="muted">{p.overdue ? '待签核' : p.next ? `下一步：${p.next.name.replace('智能体', '')}` : '已完成'}</span>
            <span className="muted num">{(p.updatedAt || p.createdAt || '').slice(5, 16).replace('T', ' ')}</span>
          </div>
          <div className="mini-bar"><i style={{ width: (p.done / 6) * 100 + '%' }} /></div>
        </button>
      )) : <div className="today-empty" data-testid="inbox-clear">收件箱清空 · <button className="link" onClick={() => go('dashboard')}>新建下一个项目</button> 或导出上会包归档</div>}

      <button className="btn cont2" data-testid="continue" disabled={!!running || !nextAgent}
        onClick={() => { if (!nextAgent) return; run([nextAgent.id]); go('agent:' + nextAgent.id); }}>
        <Ico as={Play} /> 继续：{nextAgent ? nextAgent.name.replace('智能体', '') : '无待办'}
      </button>
      {nextAgent && <button className="btn ghost cont2" data-testid="continue-all" disabled={!!running}
        onClick={() => { const from = AGENTS.findIndex((a) => a.id === nextAgent.id); ctx.requestRun?.(AGENTS.slice(from).map((a) => a.id), 'orch'); }}>
        <Ico as={ArrowRight} /> 从此处跑到结束
      </button>}

      <div className="today-sec"><Ico as={Pin} size={13} /> 置顶产出</div>
      {pins.length ? pins.map((pin) => (
        <button key={pin.id} className="today-it" onClick={() => go('agent:' + pin.agent)}>
          <div className="ti-t ic"><AgentIcon id={pin.agent} size={13} /> {pin.title}</div>
          <div className="ti-m muted">{pin.at?.slice(0, 16)?.replace('T', ' ')}</div>
        </button>
      )) : <p className="today-empty">在智能体输出中点击置顶</p>}

      <div className="today-sec"><Ico as={Sparkles} size={13} /> 模板</div>
      {TEMPLATES.map((t) => { const C = t.icon; return (
        <button key={t.id} className="today-it" data-tpl={t.id} onClick={() => { ctx.openTemplate?.(t); }}>
          <div className="ti-t ic"><C size={13} /> {t.name}</div>
          <div className="ti-m muted">{t.desc}</div>
        </button>); })}

      <div className="today-sec"><Ico as={FileDown} size={13} /> 最近导出</div>
      {exports.length ? exports.map((e, i) => (
        <div key={i} className="today-it static"><div className="ti-t">{e.name}</div><div className="ti-m muted">{e.at}</div></div>
      )) : <p className="today-empty">导出报告后会出现在这里</p>}

      <div className="grow" />
      <div className="today-sec">智能体</div>
      <div className="today-agents">
        {AGENTS.map((a, k) => (
          <button key={a.id} data-nav={'agent:' + a.id} className={'t-agent ' + (ctx.agentRoute === a.id ? 'on' : '') + ' ' + (proj.status[a.id] || '')}
            onClick={() => go('agent:' + a.id)} title={`${k + 1}. ${a.name}`}>
            <AgentIcon id={a.id} size={14} style={{ color: a.color }} /><span>{a.name.replace('智能体', '')}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}

export function ContextRail({ ctx, open }) {
  if (!open) return null;
  const { proj, go, agentRoute, patchProj, flash } = ctx;
  const focus = agentRoute || 'plan';
  const plan = proj.outputs.plan?.data;
  const story = proj.outputs.story?.data?.stories || [];
  const decisions = (proj.decisions || []).slice(0, 12);
  const risks = plan?.risks || [];
  const glossary = plan?.features?.slice(0, 8) || [];
  // sticky：随当前智能体切换上游摘要焦点
  const idx = AGENTS.findIndex((a) => a.id === focus);
  const ups = (idx > 0 ? AGENTS.slice(0, idx) : AGENTS).filter((a) => proj.outputs[a.id]).slice(-3);

  return (
    <aside className="ctx" data-testid="ctx-rail" data-focus={focus}>
      <div className="ctx-sec sticky-h"><Ico as={ListTree} size={13} /> 上下文 · {AGENTS.find((a) => a.id === focus)?.name.replace('智能体', '') || '总览'}</div>
      {ups.length ? ups.map((a) => (
        <button key={a.id} className={'ctx-card ' + (a.id === focus ? 'on' : '')} onClick={() => go('agent:' + a.id)}>
          <div className="ic"><AgentIcon id={a.id} size={13} style={{ color: a.color }} /><b>{a.name.replace('智能体', '')}</b></div>
          <div className="muted small">{summarize(a.id, proj.outputs[a.id])}</div>
        </button>
      )) : <p className="today-empty">运行智能体后显示上游交接</p>}

      {focus === 'story' && story.length > 0 && <>
        <div className="ctx-sec"><Ico as={Flag} size={13} /> 故事摘要</div>
        <ul className="ctx-list">{story.slice(0, 6).map((s) => <li key={s.id}><code>{s.id}</code> {s.want}<span className="tag">{s.priority}</span></li>)}</ul>
      </>}

      <div className="ctx-sec"><Ico as={BookOpen} size={13} /> 术语 / 功能</div>
      {glossary.length ? <ul className="ctx-list">{glossary.map((f) => <li key={f.id}><code>{f.id}</code> {f.name}<span className="tag">{f.priority}</span></li>)}</ul> : <p className="today-empty">规划完成后生成</p>}

      <div className="ctx-sec"><Ico as={Flag} size={13} /> 决策日志</div>
      <DecisionAdd proj={proj} patchProj={ctx.patchProj} flash={ctx.flash} />
      {decisions.length ? <ul className="ctx-list">{decisions.map((d, i) => <li key={i}><time>{d.at?.slice(5, 16)?.replace('T', ' ')}</time> {d.text}</li>)}</ul>
        : <p className="today-empty">规划/签核会自动写入；也可上方补录</p>}

      <div className="ctx-sec"><Ico as={AlertTriangle} size={13} /> 风险</div>
      {risks.length ? <ul className="ctx-list risks">{risks.slice(0, 5).map((r, i) => <li key={i}><b>{r.prob || '中'}</b> {typeof r === 'string' ? r : r.risk}{r.owner ? <span className="muted"> · {r.owner}</span> : null}{r.timebox ? <span className="tag">{r.timebox}</span> : null}</li>)}</ul>
        : <p className="today-empty">规划风险矩阵生成后显示</p>}

      {proj.clarify?.answers?.length > 0 && <>
        <div className="ctx-sec"><Ico as={FolderOpen} size={13} /> 澄清结论</div>
        <ul className="ctx-list">{proj.clarify.answers.map((a, i) => <li key={i}><b>Q{i + 1}</b> {a.q}<div className="muted">{a.a}</div></li>)}</ul>
      </>}
    </aside>
  );
}
