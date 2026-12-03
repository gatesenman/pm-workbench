import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJson } from '../../src/pipeline.js';

test('JSON 之后的说明文字含花括号不影响解析', () => {
  assert.deepEqual(extractJson('{"a":1}\n补充说明：格式为 {key}'), { a: 1 });
  assert.deepEqual(extractJson('好的：{"a":1} 注意 {仅供参考}'), { a: 1 });
});
test('JSON 之前的说明里有花括号占位时取后面真正的对象', () => {
  assert.deepEqual(extractJson('前言{x}后面 {"a":2}'), { a: 2 });
});
test('字符串内的围栏标记与花括号被保留', () => {
  assert.deepEqual(extractJson('{"a":"含```围栏```和 } 括号"}'), { a: '含```围栏```和 } 括号' });
});
test('围栏包裹与 BOM 仍可解析', () => {
  assert.deepEqual(extractJson('\uFEFF```json\n{"q":[1,2]}\n```'), { q: [1, 2] });
});
test('损坏输出走 jsonrepair 兜底（尾逗号/单引号）', () => {
  assert.deepEqual(extractJson("{'a': 1, 'b': [1,2,],}"), { a: 1, b: [1, 2] });
});
test('截断输出可修复；无对象则抛错', () => {
  assert.equal(extractJson('{"a":1,"b":"xx').a, 1);
  assert.throws(() => extractJson('没有 JSON'), /未找到 JSON/);
});
