// v1.7.0：AI 评审打分 + 一键改进、行内 AI 操作、文档追问、提示词库、项目记忆、版本差异、友好错误
import React, { useEffect, useRef, useState } from 'react';
import { Wand2, Maximize2, Minimize2, Table2, BookOpen, ShieldAlert, Sparkles, X, Copy, Replace, CornerDownRight, Send, Square, RotateCcw, Brain, Library, BookmarkPlus, Gauge, AlertTriangle, CheckCircle2, Loader2, MessagesSquare, FileDiff, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import { Ico } from './icons.jsx';
import { renderMd } from './md.js';
import { llmReady } from './llm.js';
import { reviewOutput, improveFeedback, inlineAction, INLINE_ACTIONS, replaceInMd, docChat, PROMPT_LIBRARY, projectMemory, memoryCount, lineDiff, friendlyError, estTokens } from './ai.js';

const ICONS = { Wand2, Maximize2, Minimize2, Table2, BookOpen, ShieldAlert };
const sevCls = { 高: 'bad', 中: 'warnc', 低: 'muted' };
export const scoreCls = (s) => (s >= 88 ? 'ok' : s >= 75 ? 'mid' : 'low');

export function ScoreBadge({ review }) {
  if (!review) return null;
  return <span className={'score-badge ' + scoreCls(review.score)} data-testid="score-badge" title={review.mode === 'llm' ? 'AI 评审分' : '规则评审分'}><Ico as={Gauge} size={12} />{review.score}</span>;
}

/** 写入 out 的辅助：保存新的 md 并记录为一个版本 */
export function commitMd(ctx, aid, md, label, extra = {}) {
  const { proj, patchProj } = ctx;
  patchProj(proj.id, (p) => {
    const o = p.outputs[aid]; const vs = p.versions?.[aid] || []; const at = new Date().toISOString();
    const next = { ...o, md, at, review: null, ...extra };
    return { ...p, outputs: { ...p.outputs, [aid]: next }, versions: { ...(p.versions || {}), [aid]: [...vs, { v: vs.length + 1, at, mode: o.mode, feedback: label, md, data: o.data, usage: extra.usage, cost: extra.cost }].slice(-20) } };
  });
}

export function ReviewPanel({ ctx, agent, out }) {
  const { proj, patchProj, st, run, running, flash } = ctx; const [busy, setBusy] = useState(false); const ctl = useRef(null);
  const r = out?.review; const llm = llmReady(st.settings);
  async function doReview() {
    setBusy(true); ctl.current = new AbortController();
    try { const rv = await reviewOutput(agent.id, proj, st.settings, { signal: ctl.current.signal });
      patchProj(proj.id, (p) => ({ ...p, outputs: { ...p.outputs, [agent.id]: { ...p.outputs[agent.id], review: rv } }, reviewLog: [{ aid: agent.id, score: rv.score, at: rv.at, mode: rv.mode }, ...(p.reviewLog || [])].slice(0, 60) }));
      flash(`评审完成：${rv.score} 分`); } catch (e) { flash(friendlyError(e.message).title, 'warn'); } finally { setBusy(false); }
  }
  const improve = () => { const fb = improveFeedback(r, llm, agent.id) || '按 AI 评审意见改进'; run([agent.id], fb); };
  return <div className="review" data-testid="review-panel">
    <div className="acts" style={{ marginBottom: 12 }}>
      <button className="btn" data-testid="review-run" disabled={busy || !!running} onClick={doReview}>{busy ? <><Loader2 size={14} className="spin" /> 评审中…</> : <><Ico as={Gauge} /> {r ? '重新评审' : '运行 AI 评审'}</>}</button>
      {busy && <button className="btn sm" onClick={() => ctl.current?.abort()}><Ico as={Square} size={12} /> 停止</button>}
      {r && <button className="btn pri" data-testid="review-improve" disabled={!!running} onClick={improve}><Ico as={Sparkles} /> 一键按评审改进</button>}
      <span className="small muted">{llm ? '由模型以评审委员会视角逐维度打分' : '离线模式：规则评审（启用 LLM 可获得模型评审）'}</span>
    </div>
    {!r ? <p className="muted small">评审会从 {agent.id === 'plan' ? '问题、竞品、优先级、指标口径、风险' : '多个专业维度'} 给出 0-100 分与可执行的修改建议；「一键改进」将把建议作为修订意见重新生成并保留版本。</p> :
      <div className="rv-grid">
        <div className="rv-score"><div className={'rv-ring ' + scoreCls(r.score)} data-testid="review-score"><b className="num">{r.score}</b><span>/ 100</span></div>
          <p className="small">{r.summary}</p><p className="small muted">{r.mode === 'llm' ? 'AI 评审' : '规则评审'} · {new Date(r.at).toLocaleString('zh-CN', { hour12: false })}</p>{r.note && <p className="small warn">{r.note}</p>}</div>
        <div><h4>维度评分</h4>{r.dims.map((d) => <div key={d.name} className="rv-dim"><span>{d.name}</span><div className="bar"><i className={scoreCls(d.score)} style={{ width: d.score + '%' }} /></div><b className="num">{d.score}</b><div className="small muted rv-c">{d.comment}</div></div>)}</div>
        <div className="rv-issues"><h4>改进建议（{r.issues.length}）</h4>{r.issues.length ? <ul>{r.issues.map((i, k) => <li key={k} data-testid="review-issue"><span className={'sev ' + sevCls[i.severity]}>{i.severity}</span><div><b>{i.problem}</b><div className="small muted">{i.suggestion}</div></div></li>)}</ul> : <p className="small okc ic"><Ico as={CheckCircle2} size={13} /> 未发现明显问题</p>}
          {r.strengths?.length ? <><h4>亮点</h4><ul className="small">{r.strengths.map((x, k) => <li key={k}>{x}</li>)}</ul></> : null}</div>
      </div>}
  </div>;
}

/** 选中文字 → 浮动 AI 工具条 */
export function InlineAI({ ctx, agent, out, children }) {
  const { proj, st, flash } = ctx; const box = useRef(null);
  const [sel, setSel] = useState(null); const [res, setRes] = useState(null); const [custom, setCustom] = useState(''); const ctl = useRef(null);
  const onUp = () => { setTimeout(() => { const s = window.getSelection(); const t = s?.toString().trim(); if (!t || t.length < 4 || !box.current?.contains(s.anchorNode)) return; const rc = s.getRangeAt(0).getBoundingClientRect(); const br = box.current.getBoundingClientRect(); setSel({ text: t, x: Math.max(0, rc.left - br.left), y: rc.bottom - br.top + box.current.scrollTop + 6 }); setRes(null); }, 0); };
  async function act(kind, instr = '') {
    const a = INLINE_ACTIONS.find((x) => x.id === kind); ctl.current = new AbortController();
    setRes({ kind, name: a?.name || '自定义', text: '', busy: true });
    try { const r = await inlineAction(kind, sel.text, proj, st.settings, { signal: ctl.current.signal, onDelta: (d, _a, notice) => { if (!notice) setRes((x) => x && { ...x, text: x.text + d }); } }, instr);
      setRes({ kind, name: a?.name || '自定义', text: r.text, busy: false, usage: r.usage, cost: r.cost }); }
    catch (e) { setRes(null); flash(friendlyError(e.message).title, 'warn'); }
  }
  const apply = (mode) => {
    let md = out.md; if (mode === 'replace') { const n = replaceInMd(md, sel.text, res.text); if (n == null) { md = md + `\n\n## AI ${res.name}（替换未定位到原文，已追加）\n${res.text}\n`; flash('未在源文中精确定位，已追加到文末', 'info'); } else md = n; }
    else md = md + `\n\n> AI ${res.name} · 针对「${sel.text.slice(0, 24)}…」\n\n${res.text}\n`;
    commitMd(ctx, agent.id, md, `AI 行内编辑：${res.name}`, { usage: res.usage, cost: res.cost }); flash(mode === 'replace' ? '已替换并保存为新版本' : '已插入并保存为新版本'); setSel(null); setRes(null);
  };
  return <div className="inline-wrap" ref={box} onMouseUp={onUp}>
    {children}
    {sel && <div className="inline-bar" data-testid="inline-bar" style={{ left: Math.min(sel.x, 520), top: sel.y }} onMouseUp={(e) => e.stopPropagation()}>
      {!res ? <><span className="ib-h"><Ico as={Sparkles} size={13} /> AI</span>
        {INLINE_ACTIONS.map((a) => <button key={a.id} data-inline={a.id} onClick={() => act(a.id)}><Ico as={ICONS[a.icon]} size={13} />{a.name}</button>)}
        <input data-testid="inline-custom" placeholder="自定义指令，回车执行" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) act('custom', custom.trim()); }} />
        <button className="x" onClick={() => setSel(null)} aria-label="关闭"><X size={13} /></button></>
        : <div className="ib-res" data-testid="inline-result"><div className="ib-rh"><b>{res.name}</b>{res.busy ? <Loader2 size={13} className="spin" /> : <span className="small muted num">{res.usage ? `${res.usage.prompt_tokens + res.usage.completion_tokens} tokens` : '离线规则'}</span>}<div className="grow" />
          {res.busy ? <button onClick={() => ctl.current?.abort()}><Ico as={Square} size={12} /> 停止</button> : <><button data-testid="inline-replace" onClick={() => apply('replace')}><Ico as={Replace} size={13} /> 替换原文</button><button data-testid="inline-insert" onClick={() => apply('insert')}><Ico as={CornerDownRight} size={13} /> 插入文末</button><button onClick={() => { navigator.clipboard?.writeText(res.text); flash('已复制'); }}><Ico as={Copy} size={13} /> 复制</button><button onClick={() => act(res.kind)}><Ico as={RotateCcw} size={13} /> 重写</button></>}
          <button className="x" onClick={() => { ctl.current?.abort(); setSel(null); setRes(null); }}><X size={13} /></button></div>
          <article className="md" dangerouslySetInnerHTML={{ __html: renderMd(res.text || '…') }} /></div>}
    </div>}
  </div>;
}

/** 文档多轮追问 */
export function DocChat({ ctx, agent, out }) {
  const { proj, patchProj, st, flash } = ctx; const hist = proj.chats?.[agent.id] || [];
  const [q, setQ] = useState(''); const [stream, setStream] = useState(null); const ctl = useRef(null); const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [hist.length, stream?.text]);
  const save = (list) => patchProj(proj.id, (p) => ({ ...p, chats: { ...(p.chats || {}), [agent.id]: list.slice(-40) } }));
  async function ask(text) {
    const question = (text || q).trim(); if (!question || stream) return; setQ(''); const base = [...hist, { role: 'user', content: question, at: new Date().toISOString() }]; save(base);
    ctl.current = new AbortController(); setStream({ text: '', err: null, question });
    try { const r = await docChat(agent.id, proj, hist, question, st.settings, { signal: ctl.current.signal, onDelta: (d, _a, n) => { if (!n) setStream((s) => s && { ...s, text: s.text + d }); } });
      save([...base, { role: 'assistant', content: r.text, at: new Date().toISOString(), usage: r.usage, cost: r.cost, mode: r.mode }]); setStream(null); }
    catch (e) { const fe = friendlyError(e.message); setStream({ text: '', err: fe, question }); }
  }
  const SUG = { plan: ['这份 PRD 最可能在评审会上被挑战的 3 个点是什么？', '如果只有 2 周，MVP 应该砍掉什么？', '北极星指标的口径有什么漏洞？'], story: ['哪些故事不满足 INVEST？', '还缺哪些异常场景？'], design: ['核心旅程中哪一步流失风险最高？'], dev: ['关键路径是什么？最大的排期风险？'], test: ['哪些验收标准的覆盖最薄弱？'], accept: ['上线后应重点观察哪些指标？'] }[agent.id];
  return <div className="docchat" data-testid="doc-chat">
    <div className="dc-list">{!hist.length && !stream && <div className="dc-empty"><Ico as={MessagesSquare} size={18} /><p className="small muted">针对当前文档连续追问，AI 会结合项目记忆回答并引用文档条目。回答可一键写入文档。</p><div className="opts">{SUG.map((s) => <button key={s} className="chip" data-testid="chat-suggest" onClick={() => ask(s)}>{s}</button>)}</div></div>}
      {hist.map((m, i) => <div key={i} className={'dc-msg ' + m.role}>{m.role === 'user' ? <div className="bubble me">{m.content}</div> : <div className="bubble bot"><article className="md" dangerouslySetInnerHTML={{ __html: renderMd(m.content) }} />
        <div className="dc-acts"><span className="small muted num">{m.mode === 'template' ? '离线检索' : m.usage ? `${m.usage.prompt_tokens + m.usage.completion_tokens} tokens · ¥${(m.cost || 0).toFixed(4)}` : ''}</span><div className="grow" /><button className="link" data-testid="chat-append" onClick={() => { commitMd(ctx, agent.id, out.md + `\n\n## 追问补充：${hist[i - 1]?.content?.slice(0, 30) || ''}\n${m.content}\n`, 'AI 追问写入'); flash('已写入文档（新版本）'); }}>写入文档</button><button className="link" onClick={() => { navigator.clipboard?.writeText(m.content); flash('已复制'); }}>复制</button></div></div>}</div>)}
      {stream && <div className="dc-msg assistant"><div className="bubble bot">{stream.err ? <div className="err-card" data-testid="chat-error"><Ico as={AlertTriangle} size={14} /><div><b>{stream.err.title}</b><div className="small muted">{stream.err.hint}</div></div><button className="btn sm" onClick={() => { setStream(null); patchProj(proj.id, (p) => ({ ...p, chats: { ...(p.chats || {}), [agent.id]: hist } })); ask(stream.question); }}><Ico as={RotateCcw} size={12} /> 重试</button></div> : <><article className="md" dangerouslySetInnerHTML={{ __html: renderMd(stream.text || '思考中…') }} /><span className="caret" /></>}</div></div>}
      <div ref={end} /></div>
    <div className="dc-in"><textarea rows={2} data-testid="chat-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="追问这份文档…（Enter 发送，Shift+Enter 换行）" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
      {stream && !stream.err ? <button className="btn" data-testid="chat-stop" onClick={() => ctl.current?.abort()}><Ico as={Square} size={13} /> 停止</button> : <button className="btn pri" data-testid="chat-send" disabled={!q.trim()} onClick={() => ask()}><Ico as={Send} size={14} /> 发送</button>}
      {hist.length > 0 && !stream && <button className="btn ghost" title="清空对话" onClick={() => save([])}><Ico as={Trash2} size={14} /></button>}</div>
  </div>;
}

/** 提示词模板库：内置 + 我的模板 */
export function PromptLib({ aid, ctx, current, onPick }) {
  const { st, setSt, flash } = ctx; const mine = (st.myPrompts || []).filter((x) => x.aid === aid || x.aid === '*');
  return <div className="plib" data-testid="prompt-lib"><div className="small muted ic"><Ico as={Library} size={12} /> 提示词库</div>
    <div className="opts">{(PROMPT_LIBRARY[aid] || []).map(([n, t]) => <button key={n} className="chip" data-prompt={n} title={t} onClick={() => onPick(t)}>{n}</button>)}
      {mine.map((x) => <button key={x.id} className="chip mine" title={x.text} onClick={() => onPick(x.text)} onContextMenu={(e) => { e.preventDefault(); setSt((s) => ({ ...s, myPrompts: (s.myPrompts || []).filter((y) => y.id !== x.id) })); flash('已删除模板'); }}>{x.name}</button>)}
      <button className="chip ghost" data-testid="prompt-save" disabled={!current?.trim()} onClick={() => { const name = current.trim().slice(0, 8); setSt((s) => ({ ...s, myPrompts: [...(s.myPrompts || []), { id: Math.random().toString(36).slice(2, 8), aid, name, text: current.trim() }].slice(-30) })); flash('已保存到我的模板（右键可删除）'); }}><Ico as={BookmarkPlus} size={12} /> 存为模板</button></div></div>;
}

/** 项目记忆：跨智能体自动注入 */
export function MemoryCard({ ctx }) {
  const { proj, patchProj } = ctx; const [open, setOpen] = useState(false); const mem = projectMemory(proj); const n = memoryCount(proj);
  return <div className="memcard" data-testid="memory-card">
    <button className="memh" onClick={() => setOpen((v) => !v)}><Ico as={Brain} size={14} /><b>项目记忆</b><span className="tag">{n} 条</span><span className="small muted">自动注入所有智能体</span></button>
    {open && <div className="membody">
      {Object.entries(mem).filter(([k]) => k !== '团队背景知识').map(([k, v]) => <div key={k} className="small"><b>{k}</b>：{Array.isArray(v) ? v.join('；') : v}</div>)}
      <label className="small muted" style={{ marginTop: 8 }}>团队背景知识（技术栈、已有系统、组织约束、术语…）</label>
      <textarea rows={3} data-testid="knowledge" value={proj.knowledge || ''} onChange={(e) => patchProj(proj.id, (p) => ({ ...p, knowledge: e.target.value }))} placeholder="例如：已有微信小程序与 Java 后端；学校数据不可出境；本期团队 2 前端 2 后端" />
    </div>}
  </div>;
}

export function DiffView({ a, b }) {
  const d = lineDiff(a?.md || '', b?.md || ''); const add = d.filter((x) => x.t === 'add').length, del = d.filter((x) => x.t === 'del').length;
  const [only, setOnly] = useState(true); const rows = only ? d.filter((x, i) => x.t !== 'eq' || d[i - 1]?.t !== 'eq' && d[i - 1] || d[i + 1]?.t !== 'eq' && d[i + 1]) : d;
  return <div className="diff" data-testid="diff-view"><div className="acts small"><Ico as={FileDiff} size={13} /><span className="okc">+{add}</span><span className="badc">−{del}</span><label className="chk"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> 只看变更附近</label></div>
    <pre className="diff-body">{rows.map((x, i) => <div key={i} className={'dl ' + x.t}><span>{x.t === 'add' ? '+' : x.t === 'del' ? '−' : ' '}</span>{x.s || ' '}</div>)}</pre></div>;
}

export function ErrorCard({ note, onRetry, go }) {
  const fe = friendlyError(note.replace(/^LLM 失败，已回退模板：/, ''));
  return <div className="err-card" data-testid="error-card"><Ico as={AlertTriangle} size={15} /><div><b>{fe.title}，已用内置模板兜底</b><div className="small muted">{fe.hint}</div></div><div className="grow" />
    {fe.settings && <button className="btn sm" onClick={() => go('settings')}><Ico as={SettingsIcon} size={12} /> 去设置</button>}
    <button className="btn sm pri" data-testid="retry-llm" onClick={onRetry}><Ico as={RotateCcw} size={12} /> 重试</button></div>;
}

export function LiveMeter({ text, settings }) {
  const t = estTokens(text); const c = t * (Number(settings?.priceOut) || 0) / 1e6;
  return <span className="num muted small" data-testid="live-tokens">≈{t.toLocaleString()} tokens · ¥{c.toFixed(4)}</span>;
}
