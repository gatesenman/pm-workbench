const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
// 表格中的结论单元格渲染为带矢量图标的徽标（替代 emoji）
const VC = { 通过: 'pass', 不通过: 'fail', 失败: 'fail', 待定: 'pending', 未执行: 'pending' };
const sv = (d) => `<svg class="vi" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const BADGE = { pass: sv('<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>'), fail: sv('<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>'), pending: sv('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>') };
export function renderMd(src = '', opt = {}) {
  const lines = src.split('\n'); let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith('```')) { let b = []; i++; while (i < lines.length && !lines[i].startsWith('```')) b.push(lines[i++]); i++; html += `<pre>${esc(b.join('\n'))}</pre>`; continue; }
    if (/^\|/.test(l)) { const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const body = rows.filter((r, k) => k !== 1 || !/^\|[\s\-:|]+\|\s*$/.test(r));
      html += '<table><thead><tr>' + cells(body[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + body.slice(1).map((r) => '<tr>' + cells(r).map((c) => `<td${VC[c] ? ` class="v-${VC[c]}"` : ''}>${VC[c] ? BADGE[VC[c]] : ''}${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>'; continue; }
    const w = l.match(/^\[\[wireframe:(\w+)\]\]$/); if (w) { html += `<div class="wf" data-wf="${w[1]}">${opt.wire ? opt.wire(w[1]) : ''}</div>`; i++; continue; }
    const h = l.match(/^(#{1,4})\s+(.*)/); if (h) { html += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`; i++; continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ord = /^\s*\d+\./.test(l); const items = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      html += `<${ord ? 'ol' : 'ul'}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`; continue; }
    if (l.startsWith('>')) { html += `<blockquote>${inline(l.replace(/^>\s?/, ''))}</blockquote>`; i++; continue; }
    if (l.trim() === '---') { html += '<hr/>'; i++; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`; i++;
  }
  return html;
}
