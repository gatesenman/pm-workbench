import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDomain } from '../../src/domain.js';

test('英文关键词大小写不敏感：小写 sku 仍识别为电商', () => {
  assert.equal(detectDomain('管理 sku 与 仓配').id, 'ecom');
});
test('竞品名大小写不敏感：keep', () => {
  assert.equal(detectDomain('做一个像 keep 一样的训练应用').id, 'health');
});
test('中文关键词行为不变', () => {
  assert.equal(detectDomain('学生作业批改与家长沟通').id, 'edu');
  assert.equal(detectDomain('每月记账与预算').id, 'fin');
});
test('空输入回退通用领域', () => {
  assert.ok(detectDomain('').id);
  assert.ok(detectDomain(undefined).id);
});
