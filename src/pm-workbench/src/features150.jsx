// v1.5.0 UX：快捷键速查、成本预估、PRD 大纲跳转、故事批量编辑、离线回退条
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Keyboard, X, Play, AlertTriangle, Hash, Table2, Check, SkipForward } from 'lucide-react';
import { estimatePipelineCost, slackSnippet, notionSnippet, copyText } from './snippets.js';
import { AGENTS } from './agents.js';
import { Ico } from './icons.jsx';

export const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], desc: '打开命令面板' },
  { keys: ['?'], desc: '快捷键速查（本页）' },
  { keys: ['Ctrl', 'Enter'], desc: '运行当前智能体 / 流水线' },
  { keys: ['Ctrl', 'Shift', 'Enter'], desc: '运行完整流水线' },
  { keys: ['Ctrl', 'Shift', 'C'], desc: '继续上次未完成步骤' },
  { keys: ['Ctrl', '1…6'], desc: '跳到对应智能体' },
  { keys: ['G', 'D/O/K/C/S'], desc: '仪表盘 / 编排 / 看板 / 澄清 / 设置' },
  { keys: ['Ctrl', 'J'], desc: '切换深浅色主题' },
  { keys: ['Esc'], desc: '关闭面板 / 取消焦点' },
];

export function CheatSheet({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="modal-bg" data-testid="cheatsheet" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="page-h" style={{ marginBottom: 8 }}><h3 style={{ margin: 0 }}><Ico as={Keyboard} /> 键盘快捷键</h3>
          <button className="btn sm" onClick={onClose}><Ico as={X} size={14} /></button></div>
        <table className="tbl"><thead><tr><th>按键</th><th>作用</th></tr></thead><tbody>
          {SHORTCUTS.map((s) => <tr key={s.desc}><td><span className="keys">{s.keys.map((k) => <kbd key={k}>{k}</kbd>)}</span></td><td>{s.desc}</td></tr>)}
        </tbody></table>
        <p className="small muted">输入框聚焦时字母导航快捷键自动停用，避免误触。</p>
      </div>
    </div>
  );
}

export function CostEstimateModal({ open, onClose, onConfirm, project, settings, agentIds }) {
  if (!open) return null;
  const est = estimatePipelineCost(project, settings, agentIds);
  return (
    <div className="modal-bg" data-testid="cost-estimate" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>运行前费用预估</h3>
        <p className="muted small">领域：{est.domain} · 将运行 {est.agents} 个智能体</p>
        {est.offline
          ? <p data-testid="cost-offline">当前为<strong>离线模板模式</strong>，不产生 API 费用。</p>
          : <p data-testid="cost-llm">粗估约 <b className="num">{est.tokens.toLocaleString()}</b> tokens · <b className="num">¥{est.costYuan.toFixed(3)}</b>{est.calibrated ? '（已按本项目历史用量校正）' : '（按结构化调用基线）'} · 实际以账单为准</p>}
        <div className="acts"><button className="btn" onClick={onClose}>取消</button>
          <button className="btn pri" data-testid="cost-confirm" onClick={() => { onClose(); onConfirm(); }}><Ico as={Play} /> 确认运行</button></div>
      </div>
    </div>
  );
}

export function FallbackBanner({ note, onDismiss }) {
  if (!note) return null;
  return (
    <div className="fallback-banner" data-testid="fallback-banner" role="status">
      <Ico as={AlertTriangle} size={14} />
      <span>{note}</span>
      <button className="link" onClick={onDismiss}>知道了</button>
    </div>
  );
}

export function PrdOutlineEditor({ md, onJump }) {
  const heads = useMemo(() => {
    const lines = String(md || '').split('\n'); const out = [];
    lines.forEach((ln, i) => { const m = /^(#{1,3})\s+(.+)/.exec(ln); if (m) out.push({ level: m[1].length, text: m[2], line: i }); });
    return out;
  }, [md]);
  if (!heads.length) return null;
  return (
    <nav className="prd-outline" data-testid="prd-outline">
      <div className="today-sec"><Ico as={Hash} size={13} /> PRD 大纲</div>
      {heads.map((h, i) => (
        <button key={i} className={'ol-it l' + h.level} onClick={() => onJump?.(h.text)}>{h.text}</button>
      ))}
    </nav>
  );
}

export function StoryBulkEdit({ stories, onChange }) {
  const [sel, setSel] = useState(() => new Set());
  const [prio, setPrio] = useState('Must');
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const apply = () => {
    if (!sel.size) return;
    onChange(stories.map((s) => (sel.has(s.id) ? { ...s, priority: prio } : s)));
    setSel(new Set());
  };
  return (
    <div className="story-bulk" data-testid="story-bulk">
      <div className="acts" style={{ marginBottom: 8 }}>
        <Ico as={Table2} size={14} /> <b>故事批量编辑</b>
        <select value={prio} onChange={(e) => setPrio(e.target.value)}>{['Must', 'Should', 'Could'].map((p) => <option key={p}>{p}</option>)}</select>
        <button className="btn sm" data-testid="bulk-prio" disabled={!sel.size} onClick={apply}>应用到已选（{sel.size}）</button>
        <button className="btn sm" onClick={() => setSel(new Set(stories.map((s) => s.id)))}>全选</button>
        <button className="btn sm" onClick={() => setSel(new Set())}>清空</button>
      </div>
      <table className="tbl dense"><thead><tr><th></th><th>ID</th><th>角色</th><th>想要</th><th>优先级</th><th>点</th></tr></thead><tbody>
        {stories.map((s) => (
          <tr key={s.id} data-story={s.id}><td><input type="checkbox" checked={sel.has(s.id)} onChange={() => toggle(s.id)} /></td>
            <td className="num">{s.id}</td><td>{s.role}</td><td>{s.want}</td>
            <td><select value={s.priority} onChange={(e) => onChange(stories.map((x) => (x.id === s.id ? { ...x, priority: e.target.value } : x)))}>{['Must', 'Should', 'Could'].map((p) => <option key={p}>{p}</option>)}</select></td>
            <td className="num">{s.points}</td></tr>
        ))}
      </tbody></table>
    </div>
  );
}

export function SnippetButtons({ proj, aid, flash }) {
  if (!proj.outputs?.[aid]) return null;
  return (
    <>
      <button className="btn sm" data-testid="exp-slack" onClick={() => { copyText(slackSnippet(proj, aid)); flash('已复制 Slack 片段'); }} title="复制 Slack 片段">Slack</button>
      <button className="btn sm" data-testid="exp-notion" onClick={() => { copyText(notionSnippet(proj, aid)); flash('已复制 Notion Markdown'); }} title="复制 Notion Markdown">Notion</button>
    </>
  );
}
