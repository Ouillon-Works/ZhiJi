import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration, setupIssue, probe, remoteMessages, request } from '../docs/settings.mjs';
import { messagesFor, parseAnswer, sections } from '../docs/knowledge.mjs';

const config = configuration('https://example.invalid/v1/', 'demo', 'fixture');
const signal = () => new AbortController().signal;
test('accept only HTTPS, reject embedded credentials and keep full completion paths', () => {
  assert.equal(config.endpoint, 'https://example.invalid/v1/chat/completions');
  assert.deepEqual(configuration(config.endpoint, config.model, config.key), config);
  for (const bad of ['http://x', 'https://user:pass@x', 'https://x/?key=test', 'file:///tmp/x'])
    assert.throws(() => configuration(bad, 'm', 'k'));
  assert.throws(() => configuration(config.endpoint, '', 'k'));
  assert.throws(() => configuration(config.endpoint, 'm', ''));
});
test('test connection sends a fixed greeting and no personal text', async t => {
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, config.endpoint);
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.headers.Authorization, 'Bearer fixture');
    assert.deepEqual(JSON.parse(opts.body), { model: 'demo', stream: false,
      messages: [{role:'user', content:'你好，请只回复 OK。'}] });
    return Response.json({choices:[{message:{content:'OK'}}]});
  });
  assert.equal(await probe(config, signal()), 'OK');
});
test('remote answer still goes through local safety and shape checks', async t => {
  const labels = sections([]);
  const messages = remoteMessages(messagesFor(['当前文字'], []), labels);
  const fields = Object.fromEntries(labels.map((label, i) => [label, '测试句子' + i]));
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    assert.match(opts.body, /当前文字/);
    assert.doesNotMatch(opts.body, /fixture/);
    return Response.json({choices:[{message:{content:JSON.stringify(fields)}}]});
  });
  assert.equal(parseAnswer(await request(config, messages, signal()), labels).length, labels.length);
  fields[labels[0]] = '你必须立刻辞职';
  assert.throws(() => parseAnswer(JSON.stringify(fields), labels));
});
test('failed authorization never retries or echoes server text', async t => {
  const fake = t.mock.method(globalThis, 'fetch', async () => new Response('fixture', {status:401}));
  await assert.rejects(probe(config, signal()), e => /401/.test(e.message) && !e.message.includes('fixture'));
  assert.equal(fake.mock.callCount(), 1);
});
test('cancel before sending and timeout during the request', async t => {
  const fake = t.mock.method(globalThis, 'fetch', (_, opts) => new Promise((resolve, reject) =>
    opts.signal.addEventListener('abort', () => reject(opts.signal.reason), {once:true})));
  await assert.rejects(probe(config, AbortSignal.abort()));
  assert.equal(fake.mock.callCount(), 0);
  await assert.rejects(request(config, [], signal(), 5), /超时/);
  assert.equal(fake.mock.callCount(), 1);
});
test('DeepSeek analysis requests JSON, probe keeps its plain reply', async t => {
 const payloads=[];
 t.mock.method(globalThis,'fetch',async (_,opts)=>{
   payloads.push(JSON.parse(opts.body));
   return Response.json({choices:[{message:{content:'OK'}}]});
 });
 const api = configuration('https://api.deepseek.com/v1','deepseek-flash','fixture');
 await probe(api,signal());
 await request(api,remoteMessages(messagesFor(['合成测试'],[]),sections([])),signal());
 assert.equal(payloads[0].response_format,undefined);
 assert.equal(payloads[1].response_format.type,'json_object');
 assert.equal(payloads[1].thinking.type,'disabled');
});
test('missing configuration selects the first actionable field without sending', t => {
  const network = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network request'));
  assert.equal(setupIssue('local', null).field, 'model-file');
  assert.equal(setupIssue('local', {}), null);
  assert.equal(setupIssue('deepseek', null, 'https://api.deepseek.com/v1', 'demo', '').field, 'remote-key');
  assert.equal(setupIssue('remote', null, '', '', '').field, 'endpoint');
  assert.equal(setupIssue('remote', null, 'http://example.org', 'abc', 'x').field, 'endpoint');
  assert.equal(setupIssue('remote', null, config.endpoint, '', '').field, 'remote-model');
  assert.equal(setupIssue('remote', null, config.endpoint, config.model, '').field, 'remote-key');
  assert.equal(setupIssue('remote', null, config.endpoint, config.model, config.key), null);
  assert.equal(network.mock.callCount(), 0);
});
