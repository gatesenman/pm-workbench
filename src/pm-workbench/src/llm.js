// LLM 传输层：OpenAI 兼容 /chat/completions，SSE 真流式；Electron 下经主进程转发（无 CORS，密钥不出主进程）
export const PRESETS = [
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', priceIn: 2, priceOut: 8 },
  { id: 'qwen', name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', priceIn: 0.8, priceOut: 2 },
  { id: 'kimi', name: 'Kimi (Moonshot)', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-32k', priceIn: 24, priceOut: 24 },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', priceIn: 1.1, priceOut: 4.4 },
  { id: 'ollama', name: '本地 Ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b', priceIn: 0, priceOut: 0 },
];
export const llmReady = (s) => !!(s?.useLLM && s.baseUrl && (s.apiKey || s.keyStored));
export const cost = (u, s) => (u ? ((u.prompt_tokens || 0) * (Number(s?.priceIn) || 0) + (u.completion_tokens || 0) * (Number(s?.priceOut) || 0)) / 1e6 : 0);

export class LLMError extends Error { constructor(msg, retryable) { super(msg); this.retryable = retryable; } }

// 解析 SSE 文本块；返回剩余未完成部分
export function parseSSE(buf, onEvent) {
  const parts = buf.split(/\r?\n\r?\n/); const rest = parts.pop();
  for (const p of parts) for (const line of p.split(/\r?\n/)) { if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue; try { onEvent(JSON.parse(d)); } catch {} }
  return rest;
}

async function webOnce(req, onDelta, signal, idleMs = 90000) {
  const res = await fetch(req.baseUrl.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + req.apiKey }, body: JSON.stringify(req.body) });
  if (!res.ok) { const t = await res.text().catch(() => ''); throw new LLMError(`HTTP ${res.status} ${t.slice(0, 160)}`, res.status === 429 || res.status >= 500 || res.status === 503); }
  if (!(res.headers.get('content-type') || '').includes('event-stream')) { const j = await res.json(); const text = j.choices?.[0]?.message?.content || ''; onDelta(text); return { text, usage: j.usage || null }; }
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '', text = '', usage = null, last = Date.now();
  for (;;) {
    const left = idleMs - (Date.now() - last); if (left <= 0) { try { reader.cancel(); } catch {} throw new LLMError(`流式空闲超时（${idleMs / 1000}s）`, true); }
    const race = await Promise.race([reader.read(), new Promise((_, rej) => setTimeout(() => rej(new LLMError(`流式空闲超时（${idleMs / 1000}s）`, true)), left))]);
    const { done, value } = race; if (done) break; last = Date.now();
    const chunk = dec.decode(value, { stream: true }); // keep-alive 行也会刷新 last
    buf = parseSSE(buf + chunk, (ev) => { const d = ev.choices?.[0]?.delta?.content; if (d) { text += d; onDelta(d); } if (ev.usage) usage = ev.usage; });
  }
  return { text, usage };
}

/** 流式对话。onDelta(片段) 实时回调；signal 用于取消；自动重试网络错误 / 429 / 5xx / 超时 */
export async function chatStream({ settings, messages, json = false, onDelta = () => {}, signal, timeoutMs = 300000, idleMs = 90000, retries = 3, maxTokens = 8000, temperature = 0.4 }) {
  const body = { model: settings.model, messages, temperature, max_tokens: maxTokens, stream: settings.stream !== false, ...(settings.stream !== false ? { stream_options: { include_usage: true } } : {}), ...(json ? { response_format: { type: 'json_object' } } : {}) };
  const t0 = performance.now(); let last;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    if (signal?.aborted) throw new LLMError('已取消', false);
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort('timeout'), timeoutMs); const onAbort = () => ctl.abort('user'); signal?.addEventListener('abort', onAbort);
    let got = '';
    try {
      const d = (x) => { got += x; onDelta(x, attempt); };
      let r;
      if (typeof window !== 'undefined' && window.desktop?.llmStream) {
        const id = Math.random().toString(36).slice(2); const stop = () => window.desktop.llmCancel(id); ctl.signal.addEventListener('abort', stop);
        r = await window.desktop.llmStream(id, { baseUrl: settings.baseUrl, apiKey: settings.apiKey || '', body, timeoutMs, idleMs }, d);
        if (r?.error) throw new LLMError(r.error, r.retryable !== false && !/已取消|HTTP 4(0[0-3]|22)/.test(r.error));
      } else r = await webOnce({ baseUrl: settings.baseUrl, apiKey: settings.apiKey, body }, d, ctl.signal, idleMs);
      return { ...r, ms: Math.round(performance.now() - t0), attempts: attempt };
    } catch (e) {
      if (signal?.aborted || e?.message === '已取消') throw new LLMError('已取消', false);
      const timeout = ctl.signal.aborted && !signal?.aborted; last = timeout ? new LLMError(`请求超时（${timeoutMs / 1000}s）`, true) : e instanceof LLMError ? e : new LLMError('网络错误：' + (e.message || e), /terminat|fetch|network|ECONN|socket|aborted/i.test(String(e.message || e)));
      if (last.message === '已取消' || !last.retryable || attempt > retries) throw last;
      onDelta(`\n\n[第 ${attempt} 次请求失败：${last.message}，正在重试…]\n\n`, attempt, true);
      await new Promise((r) => setTimeout(r, (/429/.test(last.message) ? 4000 : 1200) * attempt));
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); }
  }
  throw last;
}

export async function testConnection(settings) {
  if (typeof window !== 'undefined' && window.desktop?.llmTest) return window.desktop.llmTest({ baseUrl: settings.baseUrl, apiKey: settings.apiKey || '', model: settings.model });
  const r = await chatStream({ settings, messages: [{ role: 'user', content: '只回复：OK' }], maxTokens: 5, retries: 0, timeoutMs: 20000 });
  return { ok: true, text: r.text, ms: r.ms };
}
