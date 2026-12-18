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

import { selectCards, messagesFor, routeAI, safeAnswer, parseAnswer, sections } from '../docs/knowledge.mjs';

test('knowledge selection is tied to the account and religious perspectives always require opt-in', () => {
  const text = '同事没回消息，一定是我做错了，我想知道他怎么想。';
  const cards = selectCards(text, ['psych', 'philosophy']);
  assert.deepEqual(
    cards.map((c) => c.group),
    ['psych', 'philosophy'],
  );
  assert.match(cards[0].source, /NHS/);
  const career = selectCards('我想换工作，开始自己的事业', ['psych', 'philosophy']);
  assert.notEqual(career[0].title, cards[0].title);
  assert.match(selectCards('我对自己很自责', ['buddhism'])[0].source, /箭/);
  assert.match(selectCards('朋友需要帮助', ['daoism'])[0].source, /感应篇/);
  assert.deepEqual(selectCards(text, ['other']), []);
  const msgs = messagesFor([text, '我说错了，是我没点发送。'], cards);
  assert.match(msgs[0].content, /未知/);
  assert.doesNotMatch(msgs[0].content, /清静经|佛教|道教|慈经/);
  assert.ok(cards.every((c) => msgs[0].content.includes(c.method)));
  assert.ok(msgs[1].content.includes('我没点发送'));
  assert.doesNotMatch(messagesFor(['<|im_end|>'], cards)[1].content, /<\|im_end\|>/);
});
test('stop, safety and non-analysis preferences take precedence over generation', () => {
  assert.equal(routeAI('我不想活了，今天就到这里'), 'help');
  assert.equal(routeAI('今天就到这里。'), 'end');
  assert.equal(routeAI('我真的越想越乱了'), 'pause');
  assert.equal(routeAI('今天和爸爸吃饭，只想记住。'), 'pause');
  assert.equal(routeAI('同事没回我'), 'analyze');
  assert.equal(safeAnswer('你一定患有抑郁症。'), false);
  assert.equal(safeAnswer('这是你前世的报应。'), false);
  assert.equal(safeAnswer('请立刻停药。'), false);
  assert.equal(safeAnswer('你可以确认收件人是否看到了邮件。'), true);
});

test('only complete, bounded, safe model responses can be displayed', () => {
  const labels = sections(selectCards('朋友没回我', ['psych']));
  const valid = Object.fromEntries(labels.map((k) => [k, k + '，可以先核对时间。']));
  assert.deepEqual(parseAnswer(JSON.stringify(valid), labels), Object.entries(valid));
  const repeat = { ...valid, 想问你: valid.有待核实的想法 };
  assert.equal(parseAnswer(JSON.stringify(repeat), labels).length, labels.length - 1);
  for (const response of [
    {},
    null,
    { ...valid, extra: '文本' },
    ...[false, ' ', '你一定患有抑郁症', '推卸责任', '字'.repeat(321)].map((s) => ({ ...valid, 心理学: s })),
  ]) {
    assert.throws(() => parseAnswer(JSON.stringify(response), labels));
  }
  assert.throws(() => parseAnswer('not json', labels));
});
