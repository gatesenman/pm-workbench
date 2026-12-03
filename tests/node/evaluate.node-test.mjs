import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../../src/agents.js';

const proj = (stories, cases, runs = {}, tasks = []) => ({ outputs: { story: { data: { stories } }, test: { data: { cases } } }, testRuns: runs, tasks });
const story = (id, n) => ({ id, want: 'w' + id, ac: Array.from({ length: n }, () => ({})) });

test('有验收标准但没有任何用例 → 不通过（原先为通过）', () => {
  const [r] = evaluate(proj([story('S1', 2)], []));
  assert.equal(r.verdict, 'fail');
  assert.match(r.reason, /未被用例覆盖/);
});
test('故事没有验收标准 → 不通过，不抛错，ac=0', () => {
  const [r] = evaluate(proj([{ id: 'S2', want: 'x' }], []));
  assert.equal(r.verdict, 'fail');
  assert.equal(r.ac, 0);
  assert.match(r.reason, /缺少验收标准/);
});
test('全覆盖且全部通过且任务完成 → 通过', () => {
  const p = proj([story('S1', 1)], [{ id: 'C1', story: 'S1', ac: 1 }], { C1: { result: 'pass' } }, [{ story: 'S1', status: 'done' }]);
  assert.equal(evaluate(p)[0].verdict, 'pass');
});
test('覆盖但未执行 → 待定；有失败 → 不通过', () => {
  const cases = [{ id: 'C1', story: 'S1', ac: 1 }];
  assert.equal(evaluate(proj([story('S1', 1)], cases))[0].verdict, 'pending');
  assert.equal(evaluate(proj([story('S1', 1)], cases, { C1: { result: 'fail' } }))[0].verdict, 'fail');
});
