// v1.6.0：首次价值路径、上会包、今日用量、决策补录
import React, { useState } from 'react';
import { Play, Package, Sparkles, ArrowRight, Flag, Plus } from 'lucide-react';
import { AGENTS } from './agents.js';
import { Ico } from './icons.jsx';

/** 冷启动 / 零产出时的 2 分钟上手卡 */
export function FirstValueCard({ ctx }) {
  const { proj, requestRun, go, running, flash } = ctx;
  const hasPlan = !!proj.outputs?.plan;
  if (hasPlan) return null;
  return (
    <section className="panel first-value" data-testid="first-value">
      <div className="fv-h"><Ico as={Sparkles} size={18} /><div><h3>2 分钟上手：生成第一份 PRD</h3>
        <p className="muted small">示例项目已就绪。按下方路径跑通「规划 → 导出」，即可带走可讨论的 PRD。</p></div></div>
      <ol className="fv-steps">
        <li className={proj.requirement?.trim() ? 'ok' : ''}><b>1</b> 确认需求描述（可直接用示例）</li>
        <li className={proj.outputs?.plan ? 'ok' : ''}><b>2</b> 运行规划智能体，生成 PRD</li>
        <li><b>3</b> 导出 Markdown / 上会包，投屏或转发</li>
      </ol>
      <div className="acts">
        <button className="btn pri" data-testid="fv-run-plan" disabled={!!running || !proj.requirement?.trim()}
          onClick={() => { go('agent:plan'); requestRun(['plan'], 'agent:plan'); }}>
          <Ico as={Play} /> 生成第一份 PRD
        </button>
        <button className="btn" data-testid="fv-run-pipe" disabled={!!running}
          onClick={() => requestRun(AGENTS.map((a) => a.id), 'orch')}>
          <Ico as={ArrowRight} /> 或一键跑完全流程
        </button>
        <button className="btn ghost" onClick={() => { go('clarify'); flash('可先澄清再规划，也可跳过'); }}>先去澄清（可跳过）</button>
      </div>
    </section>
  );
}

/** 决策日志补录（始终可见） */
export function DecisionAdd({ proj, patchProj, flash }) {
  const [text, setText] = useState('');
  return (
    <div className="decision-add" data-testid="decision-add">
      <div className="acts" style={{ gap: 6 }}>
        <input data-testid="decision-input" placeholder="补录一条决策…" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { patchProj(proj.id, (p) => ({ ...p, decisions: [{ at: new Date().toISOString(), text: text.trim() }, ...(p.decisions || [])].slice(0, 40) })); setText(''); flash?.('已写入决策日志'); } }} />
        <button className="btn sm" data-testid="decision-save" disabled={!text.trim()}
          onClick={() => { patchProj(proj.id, (p) => ({ ...p, decisions: [{ at: new Date().toISOString(), text: text.trim() }, ...(p.decisions || [])].slice(0, 40) })); setText(''); flash?.('已写入决策日志'); }}>
          <Ico as={Plus} size={13} /> 记录
        </button>
      </div>
    </div>
  );
}

export function UsageToday({ st }) {
  const day = new Date().toISOString().slice(0, 10);
  let tokens = 0, cost = 0, calls = 0;
  (st.projects || []).forEach((p) => {
    Object.values(p.versions || {}).forEach((vs) => vs.forEach((v) => {
      if (!v.at || !String(v.at).startsWith(day)) return;
      if (v.usage) { tokens += (v.usage.prompt_tokens || 0) + (v.usage.completion_tokens || 0); calls++; }
      cost += v.cost || 0;
    }));
  });
  return (
    <p className="small muted num" data-testid="usage-today">今日 LLM 用量：{tokens.toLocaleString()} tokens · {calls} 次调用 · 约 ¥{cost.toFixed(3)}</p>
  );
}

export function MeetingPackBtn({ ctx }) {
  const disabled = !ctx.proj.outputs?.plan && !ctx.proj.outputs?.story;
  return (
    <button className="btn pri" data-testid="exp-meeting" disabled={disabled} title="导出 PRD + 故事 + 风险 + 决策 + 行动清单"
      onClick={() => ctx.exportMeetingPack?.()}>
      <Ico as={Package} size={14} /> 导出上会包
    </button>
  );
}
