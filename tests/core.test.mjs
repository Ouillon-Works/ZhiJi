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

import { disciplines, library } from '../docs/knowledge.mjs';

test('seven lenses with provenance, including strictly opt-in interpretations', () => {
  const options = Object.keys(disciplines);
  assert.equal(options.length, 7);
  for (const id of options) {
    const cards = library.filter((c) => c.group === id);
    assert.ok(cards.length >= 2, id);
    for (const c of cards) {
      assert.equal(new URL(c.url).protocol, 'https:');
      assert.ok(c.source && c.method && c.title);
    }
  }
  const cards = selectCards('我觉得不好意思拒绝，不敢说不，又答应帮忙。', ['psych']);
  assert.match(cards[0].title, /拒绝/);
  assert.match(selectCards('最近上夜班，时差很累', ['biology'])[0].title, /节律/);
  assert.match(selectCards('一直被打断，任务来回切换', ['neuro'])[0].title, /切换/);
  assert.match(selectCards('觉得自己没用，妈妈住院我连续照顾了五晚，没人换班', ['psych'])[0].title, /分担/);
  assert.match(selectCards('我想转行，之前做过产品，担心收入', ['psych'])[0].title, /在意/);
  const msg = messagesFor(['同事没回消息'], selectCards('同事没回消息', ['psych']))[0].content;
  assert.doesNotMatch(msg, /王弼|玄学|佛教|道教/);
  assert.match(msg, /另一种解释/);
  assert.match(msg, /分辨/);
  assert.doesNotMatch(msg, /40字以内/);
  for (const s of [
    '你多巴胺不足',
    '你的杏仁核失控',
    '你命里注定贫穷',
    '你是讨好型人格',
    '他一定是故意的',
    '你应该马上辞职',
  ])
    assert.equal(safeAnswer(s), false, s);
});

test('immediate reading quotes the account and changes course with evidence', async () => {
  const cases = [
    ['昨天下午我给同事发了方案，到今天还没收到回复。我有些不安，觉得肯定是我做错了。', 'reply'],
    ['同事没回，我说错了，我检查后发现我没点发送。', 'unsent'],
    ['我不敢拒绝朋友，每次都答应，后来又很委屈', 'boundary'],
    ['家里妈妈住院，我照顾了五晚，但姐姐还没来换班。', 'care'],
    ['我以前办过读书会，想转行做课程，但不能断收入。', 'direction'],
    ['我总是拖延，报告迟迟没开始，怕做不好。', 'delay'],
    ['我昨晚只睡了四个小时，今天开会走神，我觉得自己什么都做不好', 'sleep'],
    ['我原以为自己不会演讲，结果这次讲得很好。', 'contrast'],
    ['今天的天很蓝', 'open'],
  ];
  for (const [text, key] of cases) {
    const r = readAccount(text);
    assert.equal(r.id, key, text);
    assert.ok(r.quotes.length && r.quotes.every((v) => text.includes(v)));
    assert.ok(r.options.length >= 2 && new Set(r.options.map((o) => o[1])).size === r.options.length);
  }
  const reply = readAccount(cases[0][0]);
  assert.ok(reply.quotes.some((q) => q.includes('做错')));
  assert.ok(reply.quotes.some((q) => q.includes('回复')));
  const job = readAccount(cases[4][0]);
  assert.ok(job.quotes.some((q) => q.includes('收入')));
  assert.ok(job.quotes.some((q) => q.includes('读书会')));
  for (const s of [
    '',
    '  ',
    '不想再分析了',
    '今天就到这里',
    '只想说说',
    '我不想活了',
    '他威胁要打我',
    '他不让我出门，还没收了我的手机',
    '我被男友打了',
    '我只想记下来',
  ])
    assert.equal(readAccount(s), null, s);
});

import { activeAccounts } from '../docs/knowledge.mjs';
import { readAccount, clueLabel } from '../docs/reading.mjs';

test('replace a mistaken premise, not an ordinary supplement or new event', () => {
  const past = '消息已发，他故意没回。';
  const fix = '更正：我没点发送，同事没有收到。';
  const later = '刚才补发了。';
  const cards = selectCards(fix, ['psych']);
  assert.deepEqual(activeAccounts([past, fix, later]), [fix, later]);
  assert.deepEqual(activeAccounts([past, '我说错了话，很后悔。']), [past, '我说错了话，很后悔。']);
  assert.deepEqual(activeAccounts([past, '我说错了。还在草稿箱。']), ['我说错了。还在草稿箱。']);
  const reading = readAccount(fix);
  const msgs = messagesFor([past, fix], cards, reading);
  assert.ok(!JSON.stringify(msgs).includes(past));
  assert.ok(!msgs[0].content.includes(fix));
  for (const s of [fix + later, '我担心没点发送', '我忘了发吗？', '我没按发送，后来发了。'])
    assert.notEqual(readAccount(s).id, 'unsent', s);
  const labels = sections(cards, false, reading);
  assert.ok(!labels.includes('另一种解释'));
  const fields = Object.fromEntries(labels.map((k) => [k, k + '，先看看期限。']));
  assert.throws(
    () => parseAnswer(JSON.stringify({ ...fields, 可以试试: '问同事是否收到。' }), labels, reading),
    /contradiction/,
  );
  assert.throws(
    () => parseAnswer(JSON.stringify({ ...fields, 可以试试: 'Check it.' }), labels, reading),
    /invalid-answer/,
  );
});

test('show contextual clues without claiming to establish facts', () => {
  assert.equal(readAccount('朋友一直没回消息，我觉得是我说错话了。').id, 'reply');
  assert.equal(readAccount('父母希望我早点结婚，但我还没想好。').id, 'expectations');
  assert.equal(readAccount('我终于学会游泳了，朋友帮了我。').id, 'strength');
  assert.match(clueLabel('肯定是我做错了'), /核对/);
  assert.match(clueLabel('我很不安'), /感受/);
  assert.match(clueLabel('我暂时离不开这份收入'), /条件/);
});
