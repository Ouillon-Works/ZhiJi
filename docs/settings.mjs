// No persistent credentials, default endpoint, or implicit network activity.
function missing(field, message) {
  return Object.assign(Error(message), {field});
}
export function configuration(address, model, key) {
  let url;
  try {
    url = new URL(address.trim());
  } catch {
    throw missing('endpoint', '请输入完整的 HTTPS 接口地址。');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw missing('endpoint', '请用 HTTPS 地址，不要在地址中加入账号、密钥、参数或锚点。');
  url.pathname = url.pathname.replace(/\/+$/, '');
  if (url.pathname === '/') url.pathname = '/v1';
  if (!url.pathname.endsWith('/chat/completions')) url.pathname += '/chat/completions';
  if (!model.trim()) throw missing('remote-model', '请填写模型名。');
  if (!/^[!-~]+$/.test(key.trim())) throw missing('remote-key', '请填写有效的 API 密钥。');
  return { endpoint: url.href, model: model.trim(), key: key.trim() };
}

export function setupIssue(provider, file, address, model, key) {
  if (provider === 'local')
    return file ? null : missing('model-file', '请选择本机模型文件，或切换到 DeepSeek 或自定义接口。');
  try {
    configuration(address, model, key);
    return null;
  } catch (e) {
    return e;
  }
}

export function remoteSettings() {
  return `<div class="provider">
    <label>分析方式<select id="provider"><option value="local">本机模型</option><option value="deepseek">DeepSeek</option><option value="remote">自定义接口（OpenAI 兼容）</option></select></label>
    <div id="remote-fields" hidden>
      <label>HTTPS 接口地址<input type="url" id="endpoint" autocomplete="off" spellcheck="false" placeholder="https://example.org/v1"></label>
      <label>模型名<input id="remote-model" spellcheck="false" autocomplete="off"></label>
      <label>API 密钥<input id="remote-key" type="password" autocomplete="off" spellcheck="false"></label>
      <p class="muted">仅在本次梳理中保留密钥。只使用可信服务，建议使用限额密钥。测试会向该地址发送密钥和固定问候，不含正文，可能计费。</p>
      <button class="secondary" type="button" id="probe">测试连接</button>
      <p role="status" id="probe-result"></p>
    </div>
  </div>`;
}

export function remoteMessages(messages, labels) {
  return [
    { role: 'system', content: messages[0].content +
      '\n仅输出一个 JSON 对象，不加代码围栏。键名严格采用以下列表，每个值为一句中文：' + JSON.stringify(labels) },
    { role: 'user', content: messages[1].content },
  ];
}

export function probe(config, signal) {
  return request(config, [{ role: 'user', content: '你好，请只回复 OK。' }], signal, 15000);
}

export async function request(config, messages, signal, timeout = 60000) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.throwIfAborted();
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const body = {model:config.model, messages, stream:false};
    if (new URL(config.endpoint).origin === 'https://api.deepseek.com' &&
        ['deepseek-flash','deepseek-v4-pro'].includes(config.model)) {
      body.thinking = {type:'disabled'};
      if (messages.length > 1) body.response_format = {type:'json_object'};
    }
    const res = await fetch(config.endpoint, {
      method: 'POST', redirect: 'error', credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.key },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw Error('status:' + res.status);
    const text = (await res.json()).choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw Error('format');
    return text;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (controller.signal.aborted) throw Error('等待超时，服务可能已收到请求。');
    if (/^status:\d+$/.test(error.message))
      throw Error('接口返回 HTTP ' + error.message.slice(7) + '，请核对地址、模型、权限和额度。');
    if (error.message === 'format' || error instanceof SyntaxError)
      throw Error('未收到兼容的 Chat Completions 回答。');
    throw Error('连接失败，请检查网络和接口跨域设置。当前平台可能不支持外部请求。');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
