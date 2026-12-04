import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportHtml, buildMeetingPackHtml } from '../../src/report.js';

const proj = (name) => ({ name, requirement: 'r', outputs: {}, tasks: [], testRuns: {} });

test('报告 HTML 的 <title> 转义项目名，不可注入标签', () => {
  const html = buildReportHtml(proj('x</title><script>alert(1)</script>'));
  const head = html.slice(0, html.indexOf('<style>'));
  assert.ok(!head.includes('<script>'), head);
  assert.match(head, /<title>x&lt;\/title&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt; · 项目全流程报告<\/title>/);
});

test('上会包 HTML 的 <title> 同样转义', () => {
  const html = buildMeetingPackHtml(proj('a"b<i>'));
  const head = html.slice(0, html.indexOf('<style>'));
  assert.ok(!head.includes('<i>'), head);
  assert.match(head, /<title>a&quot;b&lt;i&gt; · 上会包<\/title>/);
});

test('普通项目名保持原样', () => {
  const html = buildReportHtml(proj('校园二手'));
  assert.match(html, /<title>校园二手 · 项目全流程报告<\/title>/);
});
