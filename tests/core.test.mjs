import test from 'node:test';
import assert from 'node:assert/strict';
import { risk, flows, startFor, angles, finish } from '../docs/guide.mjs';
import { seal, unseal, validEntries } from '../docs/vault.mjs';

test('route self-reported danger before ordinary reflection, also in padded text', () => {
  for (const s of [
    '我不想活了',
    '想 自　杀',
    '有人要杀我',
    '他正在打我',
    '已经吞了很多药',
    '我想伤害自己',
    '准备跳楼',
    '我被家暴了',
    '想结束自己的生命',
    'I want to kill myself',
    '想死',
    '想杀人',
    '我正在割腕',
    '我想跳河',
  ])
    assert.ok(risk(s), s);
  assert.equal(risk('想做个选择，今天和爸妈去看海'), false);
  assert.equal(risk('我跟他吵了一架'), false);
  assert.equal(finish('今天就到这里。'), true);
  assert.equal(finish('我还想再聊聊'), false);
});
test('select an entry point without turning an interpretation into a fact', () => {
  assert.equal(startFor('我想记住去海边的晚上'), 'moment');
  assert.equal(startFor('不知道要不要离职'), 'choice');
  assert.equal(startFor('我只想倾诉'), 'listen');
  assert.equal(startFor('朋友没回我'), 'review');
  for (const k of [
    'review',
    'moment',
    'choice',
    'listen',
    'self',
    'care',
    'bond',
    'career',
    'values',
    'practice',
  ]) {
    assert.ok(flows[k].steps.length > 0);
    assert.ok(flows[k].steps.every((s) => s.q && s.label && s.hint));
  }
  assert.match(angles(['朋友故意不回消息'])[0].text, /故意/);
  assert.ok(angles(['还没回复']).length >= 3);
  assert.notDeepEqual(angles(['加班排期']), angles(['还没回复']));
});
const pass = 'test-only-long-passphrase';
const items = [
  {
    id: 'one',
    kind: 'review',
    date: 1700000000000,
    title: '回看',
    notes: [['原话', '<img src=x>只有自己知道']],
  },
];
test('authenticated encryption with random salt and IV, no clear text', async () => {
  const a = await seal(items, pass),
    b = await seal(items, pass);
  assert.notEqual(a, b);
  assert.ok(!a.includes('自己知道'));
  assert.deepEqual(await unseal(a, pass), items);
  await assert.rejects(unseal(a, 'wrong-passphrase'));
  const x = JSON.parse(a);
  x.data = (x.data[0] === 'A' ? 'B' : 'A') + x.data.slice(1);
  await assert.rejects(unseal(JSON.stringify(x), pass));
});
test('reject incompatible, duplicate and malformed archives instead of overwriting', async () => {
  assert.equal(validEntries([items[0], items[0]]), false);
  assert.equal(validEntries([{ ...items[0], notes: [[12, {}]] }]), false);
  assert.equal(validEntries([{ ...items[0], kind: 'constructor' }]), false);
  await assert.rejects(unseal('{"v":2}', pass));
  await assert.rejects(seal(items, 'short'));
});

test('handle requests for less analysis and keep feedback relevant to the situation', async () => {
  const { needsPause } = await import('../docs/guide.mjs');
  assert.equal(needsPause('越想越乱了'), true);
  assert.equal(needsPause('我不想再分析了'), true);
  assert.equal(needsPause('我们准备分析这个项目'), false);
  assert.doesNotMatch(angles(['同事一定是故意不回消息'])[1].text, /任务量|截止时间/);
  assert.equal(flows.compare.steps.length, 3);
});

test('do not accept unencrypted metadata attached to a backup', async () => {
  const original = JSON.parse(await seal(items, pass));
  await assert.rejects(unseal(JSON.stringify({ ...original, notes: 'not encrypted' }), pass));
});
