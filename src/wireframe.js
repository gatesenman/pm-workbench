// 生成 SVG 低保真线框（灰度、手机尺寸），返回 SVG 字符串，供面板与 HTML 报告复用
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function wireframeSvg(page, app = '') {
  const W = 260, H = 480, o = [];
  const R = (x, y, w, h, f = '#e4e7ec', r = 6) => o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`);
  const T = (x, y, t, s = 11, f = '#555', a = 'start', b = 400) => o.push(`<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="${a}" font-weight="${b}">${esc(t)}</text>`);
  const L = (x, y, w, f = '#cfd4dc') => R(x, y, w, 7, f, 3);
  R(0, 0, W, H, '#fafbfc', 18); o.push(`<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="#9aa3b2"/>`);
  R(95, 8, 70, 6, '#cfd4dc', 3); R(0, 24, W, 40, '#eef0f4', 0); o.push('<path d="M20 38 l-6 6 l6 6" fill="none" stroke="#666" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'); T(W / 2, 49, page.name.slice(0, 12), 13, '#333', 'middle', 700); [0, 6, 12].forEach((d) => o.push(`<circle cx="${W - 28 + d}" cy="44" r="1.8" fill="#666"/>`));
  const y0 = 76, t = page.type;
  if (t === 'list') { R(12, y0, 236, 30, '#eceff3', 15); o.push(`<circle cx="29" cy="${y0 + 14}" r="5" fill="none" stroke="#999" stroke-width="1.6"/><line x1="33" y1="${y0 + 18}" x2="37" y2="${y0 + 22}" stroke="#999" stroke-width="1.6" stroke-linecap="round"/>`); T(42, y0 + 19, '搜索' + page.name.slice(0, 6), 11, '#999');
    ['全部', '最新', '附近', '筛选'].forEach((c, i) => { R(12 + i * 60, y0 + 40, 52, 22, i ? '#eceff3' : '#c9d2e3', 11); T(38 + i * 60 - (i === 3 ? 4 : 0), y0 + 55, c, 10, '#555', 'middle'); if (i === 3) o.push(`<path d="M${12 + i * 60 + 38} ${y0 + 49} l3 3 l3 -3" fill="none" stroke="#555" stroke-width="1.4"/>`); });
    for (let i = 0; i < 4; i++) { const y = y0 + 74 + i * 78; R(12, y, 236, 70, '#fff'); o.push(`<rect x="12" y="${y}" width="236" height="70" rx="6" fill="none" stroke="#e1e4ea"/>`); R(20, y + 8, 54, 54, '#d9dde4'); o.push(`<path d="M20 ${y + 62} l18 -22 l12 12 l10 -8 l14 18z" fill="#c3c9d3"/>`); L(84, y + 12, 120); L(84, y + 28, 90, '#e1e4ea'); L(84, y + 48, 40, '#b8c4dc'); }
  } else if (t === 'form' || t === 'auth') {
    const fields = t === 'auth' ? ['手机号', '验证码', '密码（可选）'] : ['标题', '分类', '描述', '图片 / 附件'];
    fields.forEach((f, i) => { const y = y0 + 6 + i * 62; T(16, y + 10, f + (i < 2 ? ' *' : ''), 10, '#666'); R(12, y + 16, 236, f.includes('描述') ? 40 : 32, '#fff'); o.push(`<rect x="12" y="${y + 16}" width="236" height="${f.includes('描述') ? 40 : 32}" rx="6" fill="none" stroke="#cfd4dc"/>`);
      if (f.includes('验证码')) { R(170, y + 20, 72, 24, '#c9d2e3', 12); T(206, y + 36, '获取验证码', 9, '#445', 'middle'); }
      if (f.includes('图片')) for (let k = 0; k < 3; k++) { o.push(`<rect x="${20 + k * 56}" y="${y + 20}" width="46" height="24" rx="4" fill="none" stroke="#b8bfca" stroke-dasharray="3 2"/>`); } });
    R(12, H - 70, 236, 40, '#7b8bb5', 20); T(W / 2, H - 45, t === 'auth' ? '登录 / 注册' : '提交', 13, '#fff', 'middle', 700);
    T(W / 2, H - 14, '提交即表示同意《用户协议》', 9, '#999', 'middle');
  } else if (t === 'dash') {
    ['近7天', '近30天', '自定义'].forEach((c, i) => { R(12 + i * 66, y0, 58, 22, i ? '#eceff3' : '#c9d2e3', 11); T(41 + i * 66, y0 + 15, c, 10, '#555', 'middle'); });
    for (let i = 0; i < 4; i++) { const x = 12 + (i % 2) * 120, y = y0 + 32 + Math.floor(i / 2) * 58; R(x, y, 116, 52, '#fff'); o.push(`<rect x="${x}" y="${y}" width="116" height="52" rx="6" fill="none" stroke="#e1e4ea"/>`); L(x + 8, y + 10, 50, '#e1e4ea'); T(x + 8, y + 40, ['1,284', '36.5%', '¥89', '+12%'][i], 16, '#445', 'start', 700); }
    const cy = y0 + 156; R(12, cy, 236, 120, '#fff'); o.push(`<rect x="12" y="${cy}" width="236" height="120" rx="6" fill="none" stroke="#e1e4ea"/><polyline points="24,${cy + 100} 60,${cy + 70} 96,${cy + 82} 132,${cy + 45} 168,${cy + 58} 204,${cy + 30} 236,${cy + 40}" fill="none" stroke="#7b8bb5" stroke-width="2"/>`);
    for (let i = 0; i < 6; i++) { R(24 + i * 37, cy + 186 - [40, 60, 30, 70, 50, 80][i], 22, [40, 60, 30, 70, 50, 80][i], '#c9d2e3', 2); } R(12, cy + 128, 236, 64, 'none');
  } else if (t === 'chat') {
    for (let i = 0; i < 5; i++) { const me = i % 2; const y = y0 + 6 + i * 62; if (!me) R(12, y, 28, 28, '#d9dde4', 14); else R(220, y, 28, 28, '#c9d2e3', 14); R(me ? 92 : 46, y, 122, 36 + (i % 3) * 8, me ? '#c9d2e3' : '#fff', 10); if (!me) o.push(`<rect x="46" y="${y}" width="122" height="${36 + (i % 3) * 8}" rx="10" fill="none" stroke="#e1e4ea"/>`); L(me ? 102 : 56, y + 14, 90, me ? '#aab6cf' : '#e1e4ea'); }
    R(0, H - 56, W, 56, '#eef0f4', 0); R(12, H - 46, 180, 32, '#fff', 16); T(28, H - 26, '输入消息…', 10, '#aaa'); R(200, H - 46, 48, 32, '#7b8bb5', 16); T(224, H - 26, '发送', 10, '#fff', 'middle', 700);
  } else if (t === 'admin') {
    ['待审核 12', '已通过', '已驳回'].forEach((c, i) => { T(40 + i * 82, y0 + 14, c, 10, i ? '#888' : '#334', 'middle', i ? 400 : 700); }); R(12, y0 + 22, 60, 3, '#7b8bb5', 1);
    for (let i = 0; i < 6; i++) { const y = y0 + 34 + i * 50; R(12, y, 236, 44, i % 2 ? '#fff' : '#f3f4f7'); o.push(`<rect x="20" y="${y + 15}" width="12" height="12" rx="2" fill="none" stroke="#9aa3b2"/>`); L(40, y + 12, 100); L(40, y + 26, 60, '#e1e4ea'); R(176, y + 12, 30, 20, '#b9d7c3', 10); R(210, y + 12, 30, 20, '#e8c3c3', 10); T(191, y + 26, '过', 9, '#365', 'middle'); T(225, y + 26, '驳', 9, '#733', 'middle'); }
    R(12, H - 50, 236, 36, '#7b8bb5', 18); T(W / 2, H - 27, '批量操作', 12, '#fff', 'middle', 700);
  } else {
    R(12, y0, 236, 120, '#d9dde4'); o.push(`<path d="M12 ${y0 + 120} l70 -60 l40 30 l40 -40 l74 70z" fill="#c3c9d3"/>`);
    L(12, y0 + 134, 180, '#b8bfca'); L(12, y0 + 152, 120, '#e1e4ea'); R(12, y0 + 172, 236, 76, '#fff'); o.push(`<rect x="12" y="${y0 + 172}" width="236" height="76" rx="6" fill="none" stroke="#e1e4ea"/>`);
    ['已创建', '进行中', '已完成'].forEach((s, i) => { o.push(`<circle cx="${50 + i * 80}" cy="${y0 + 200}" r="8" fill="${i < 2 ? '#7b8bb5' : '#cfd4dc'}"/>`); T(50 + i * 80, y0 + 228, s, 9, '#666', 'middle'); }); o.push(`<line x1="58" y1="${y0 + 200}" x2="122" y2="${y0 + 200}" stroke="#7b8bb5" stroke-width="2"/><line x1="138" y1="${y0 + 200}" x2="202" y2="${y0 + 200}" stroke="#cfd4dc" stroke-width="2"/>`);
    L(12, y0 + 262, 236, '#e1e4ea'); L(12, y0 + 276, 200, '#e1e4ea'); R(0, H - 56, W, 56, '#eef0f4', 0); R(12, H - 46, 110, 34, '#fff', 17); T(67, H - 25, '联系 / 次操作', 10, '#555', 'middle'); R(130, H - 46, 118, 34, '#7b8bb5', 17); T(189, H - 25, page.name.slice(0, 6), 11, '#fff', 'middle', 700);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif">${o.join('')}</svg>`;
}
