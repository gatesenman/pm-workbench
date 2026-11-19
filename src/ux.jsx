// 体验层组件：命令面板、新手引导、通知、图表、流式输出、空状态
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft, ArrowUp, ArrowDown, X, Sparkles, ArrowRight, CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { renderMd } from './md.js';

export function CommandPalette({ open, onClose, commands }) {
  const [q, setQ] = useState(''); const [i, setI] = useState(0); const inp = useRef(null);
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => inp.current?.focus(), 10); } }, [open]);
  const list = useMemo(() => { const k = q.trim().toLowerCase(); return commands.filter((c) => !k || (c.title + ' ' + (c.group || '') + ' ' + (c.kw || '')).toLowerCase().includes(k)); }, [q, commands]);
  if (!open) return null;
  const exec = (c) => { onClose(); setTimeout(() => c.run(), 0); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(list.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    else if (e.key === 'Enter' && list[i]) { e.preventDefault(); exec(list[i]); } else if (e.key === 'Escape') onClose();
  };
  let last = null;
  return <div className="cmdk-bg" onMouseDown={onClose}><div className="cmdk" role="dialog" aria-label="命令面板" onMouseDown={(e) => e.stopPropagation()}>
    <div className="cmdk-in"><Search size={17} /><input ref={inp} data-testid="cmdk-input" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={onKey} placeholder="搜索命令、页面、智能体…" aria-label="搜索命令" /><kbd>Esc</kbd></div>
    <div className="cmdk-list" role="listbox">{list.length ? list.map((c, k) => { const head = c.group !== last ? (last = c.group) : null; const C = c.icon; return <React.Fragment key={c.id}>
      {head && <div className="cmdk-g">{head}</div>}
      <div role="option" aria-selected={k === i} data-cmd={c.id} className={'cmdk-it ' + (k === i ? 'on' : '')} onMouseEnter={() => setI(k)} onClick={() => exec(c)}>{C && <C size={16} />}<span>{c.title}</span>{c.keys && <span className="keys">{c.keys.map((x) => <kbd key={x}>{x}</kbd>)}</span>}</div>
    </React.Fragment>; }) : <div className="cmdk-empty">没有匹配的命令</div>}</div>
    <div className="cmdk-f"><span><kbd><ArrowUp size={11} /></kbd><kbd><ArrowDown size={11} /></kbd> 选择</span><span><CornerDownLeft size={12} /> 执行</span><span><kbd>Ctrl</kbd><kbd>K</kbd> 打开 / 关闭</span></div>
  </div></div>;
}

const TOUR = [
  { t: '欢迎使用 PM 专属工作台', d: '6 个 AI 智能体覆盖需求→验收。已准备示例「校园二手交易小程序」——2 分钟即可导出第一份 PRD。', sel: null },
  { t: '你的智能体团队', d: '规划、用户故事、设计、开发、测试、验收。每步可取消、带反馈重跑、版本恢复与置顶。', sel: '[data-tour=agents]' },
  { t: '一键运行或先生成 PRD', d: '可跑完整流水线，或只跑规划智能体快速拿到可讨论的 PRD；仪表盘有「2 分钟上手」引导。', sel: '[data-testid=run-all]' },
  { t: '上会包与命令面板', d: '「导出上会包」一键带走 PRD+故事+风险+决策。Ctrl+K 搜索任何操作。', sel: '[data-tour=cmdk]' },
];
export function Tour({ onDone }) {
  const [i, setI] = useState(0); const [rect, setRect] = useState(null); const s = TOUR[i];
  useEffect(() => { const el = s.sel && document.querySelector(s.sel); setRect(el ? el.getBoundingClientRect() : null); }, [i]);
  const pad = 6; const box = rect && { left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const card = !box ? { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' } : { left: Math.min(window.innerWidth - 380, Math.max(16, box.left + (box.left > window.innerWidth / 2 ? -360 + box.width : 0))), top: box.top + box.height + 12 > window.innerHeight - 220 ? Math.max(16, box.top - 200) : box.top + box.height + 12 };
  return <div className="tour" data-testid="tour" role="dialog" aria-label="新手引导">
    {box ? <div className="tour-hole" style={box} /> : <div className="tour-dim" />}
    <div className="tour-card" style={card}>
      <div className="tour-badge"><Sparkles size={14} /> 新手引导 · {i + 1}/{TOUR.length}</div>
      <h3>{s.t}</h3><p>{s.d}</p>
      <div className="tour-dots">{TOUR.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      <div className="acts"><button className="btn ghost" data-testid="tour-skip" onClick={onDone}>跳过</button><div className="grow" />
        {i > 0 && <button className="btn" onClick={() => setI(i - 1)}>上一步</button>}
        <button className="btn pri" data-testid="tour-next" onClick={() => { if (i >= TOUR.length - 1) onDone(); else setI((x) => Math.min(TOUR.length - 1, x + 1)); }}>{i === TOUR.length - 1 ? '开始使用' : '下一步'} <ArrowRight size={14} /></button></div>
    </div></div>;
}

const TI = { ok: CheckCircle2, warn: AlertTriangle, info: Info, err: XCircle };
export function Toasts({ items, dismiss }) {
  return <div className="toasts" aria-live="polite">{items.map((t) => { const C = TI[t.type] || Info; return <div key={t.id} className={'toast t-' + t.type + (t.out ? ' out' : '')}><C size={16} className="ti" /><span>{t.msg}</span><button aria-label="关闭" onClick={() => dismiss(t.id)}><X size={13} /></button><i className="tbar" /></div>; })}</div>;
}

export function Donut({ data, size = 132, label, sub }) {
  const total = data.reduce((a, d) => a + d.v, 0) || 1; const r = 52, c = 2 * Math.PI * r; let off = 0;
  return <div className="donut"><svg width={size} height={size} viewBox="0 0 132 132" role="img" aria-label={label}>
    <circle cx="66" cy="66" r={r} fill="none" stroke="var(--track)" strokeWidth="12" />
    {data.map((d) => { const len = (d.v / total) * c; const el = <circle key={d.k} cx="66" cy="66" r={r} fill="none" stroke={d.c} strokeWidth="12" strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 66 66)" strokeLinecap="round" className="arc" />; off += len; return d.v ? el : null; })}
    <text x="66" y="64" textAnchor="middle" className="dn-v">{label}</text><text x="66" y="82" textAnchor="middle" className="dn-s">{sub}</text></svg>
    <ul className="legend">{data.map((d) => <li key={d.k}><i style={{ background: d.c }} />{d.k}<b>{d.v}</b></li>)}</ul></div>;
}
export function HBars({ rows, max }) {
  const m = max || Math.max(1, ...rows.map((r) => r.v));
  return <div className="hbars">{rows.map((r, k) => <div key={r.k} className="hb"><span className="hb-k" title={r.k}>{r.k}</span><div className="hb-t"><i style={{ width: (r.v / m) * 100 + '%', background: r.c || 'var(--accent)', animationDelay: k * 60 + 'ms' }} /></div><b className="num">{r.label ?? r.v}</b></div>)}</div>;
}

// 流式（打字机）输出：刚生成的内容逐步显现
export function StreamMd({ md, at, opt, className = 'md' }) {
  const fresh = at && Date.now() - new Date(at).getTime() < 1500 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [n, setN] = useState(fresh ? 0 : md.length);
  useEffect(() => {
    if (!fresh) { setN(md.length); return; }
    let raf, t0 = performance.now(); const dur = Math.min(1100, 300 + md.length / 8);
    const tick = (t) => { const p = Math.min(1, (t - t0) / dur); setN(Math.floor(md.length * (1 - Math.pow(1 - p, 2)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [md, at]);
  const done = n >= md.length; const cut = done ? md : md.slice(0, md.lastIndexOf('\n', n) + 1 || n);
  return <article className={className + (done ? '' : ' streaming')} data-streaming={!done} dangerouslySetInnerHTML={{ __html: renderMd(cut, opt) + (done ? '' : '<span class="caret"></span>') }} />;
}

export function Empty({ icon: C, title, desc, children }) {
  return <div className="empty-st"><div className="empty-ic">{C && <C size={26} strokeWidth={1.6} />}</div><h4>{title}</h4>{desc && <p>{desc}</p>}{children && <div className="acts">{children}</div>}</div>;
}
