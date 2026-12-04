import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMd } from '../../src/md.js';
import { buildReportMd, buildReportHtml } from '../../src/report.js';

const rowCells = (html) => [...html.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1].replace(/<svg.*?<\/svg>/g, ''));

test('renderMd 表格单元格支持 \\| 转义', () => {
  const html = renderMd('| a | b |\n|---|---|\n| x \\| y | z |');
  assert.deepEqual(rowCells(html), ['x | y', 'z']);
});

test('renderMd 分隔行带尾随空白仍被识别', () => {
  const html = renderMd('| a | b |\n|---|---|  \n| 1 | 2 |');
  assert.deepEqual(rowCells(html), ['1', '2']);
  assert.ok(!html.includes('---'));
});

test('报告：用例标题/备注含管道符与换行时表格列数不变', () => {
  const p = {
    name: 'P', requirement: 'r', tasks: [{ id: 'T1', title: 'a|b', status: 'weird' }],
    outputs: { test: { data: { cases: [{ id: 'C1', title: '登录 | 注册', story: 'S1', ac: 1 }] }, md: '# 测试用例' } },
    testRuns: { C1: { result: 'fail', note: '第一行\n第二行 | 含管道' } },
  };
  const md = buildReportMd(p);
  const line = md.split('\n').find((l) => l.startsWith('| C1'));
  assert.ok(line, md);
  assert.equal(line.split(/(?<!\\)\|/).length, 7); // 5 列 => 前后空段 + 5
  assert.match(line, /第一行 第二行 \\\| 含管道/);
  const html = buildReportHtml(p);
  assert.ok(html.includes('<td>登录 | 注册</td>'));
  assert.ok(html.includes('<td>a|b</td>'));
  assert.ok(html.includes('<td>weird</td>'));
  assert.ok(!html.includes('undefined'));
});
