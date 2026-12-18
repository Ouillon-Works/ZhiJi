import { configuration, setupIssue, remoteSettings, remoteMessages, probe, request } from './settings.mjs';
import { $, action, esc, icon, paint, help, show, close, modal } from './ui.mjs';
import { readAccount } from './reading.mjs';
import {
  activeAccounts,
  disciplines,
  selectCards,
  messagesFor,
  sections,
  routeAI,
  parseAnswer,
} from './knowledge.mjs';
import { preview, branches } from './preview.mjs';
import { sourceList } from './intro.mjs';

const download = 'https://modelscope.cn/models/Qwen/Qwen3-1.7B-GGUF/resolve/master/Qwen3-1.7B-Q8_0.gguf';
const modelBytes = 1834426016;
let state = null;
let script;
function engine() {
  if (!script)
    script = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = './engine.js';
      tag.onload = () => resolve(globalThis.ZhiJiEngine);
      tag.onerror = () => {
        script = null;
        tag.remove();
        reject(Error('script'));
      };
      document.head.append(tag);
    });
  return script;
}
export function clearAI() {
  state?.probe?.abort();
  state?.task?.abort();
  state = null;
}
export function aiText() {
  return [...(state?.accounts ?? []), $('#ai-text')?.value.trim()].filter(Boolean).join('\n');
}
export function beginAI(text, callbacks) {
  state = {
    accounts: [],
    cards: [],
    fields: [],
    selected: ['psych', 'philosophy'],
    callbacks,
    file: null,
    verified: false,
    task: null,
  };
  if (!check(text)) return false;
  render(text);
  return true;
}
function check(text) {
  switch (routeAI(text)) {
    case 'help':
      help(true);
      clearIfNotStarted();
      return false;
    case 'end':
      state.callbacks.end();
      return false;
    case 'pause':
      state.callbacks.pause();
      clearIfNotStarted();
      return false;
  }
  return true;
}
function clearIfNotStarted() {
  if (!$('#ai-page')) clearAI();
}
function runButtons() {
  if (state.remote) return action('ai-run', '核对并发送', 'primary') + action('ai-manual', '改用自主梳理', 'plain');
  if (state.accounts.length && state.file) return action('ai-run', '结合补充再分析', 'primary', 'sprout');
  return (
    action('ai-run', '开始 AI 深入分析', 'primary', 'sprout') +
    action('ai-manual', '改用自主梳理', 'plain')
  );
}
function render(text = '') {
  const { accounts, fields, cards, selected, file, verified } = state;
  state.probe?.abort();
  const follow = accounts.length > 0;
  const reading = follow && readAccount(state.source ? accounts.at(-1) : activeAccounts(accounts).join('\n'));
  const result = follow
    ? `<div class="paper result"><div class="label">${icon('sprout')} ${state.source ? '外部接口 · ' + esc(state.source) : '本机 AI'} · 供你核对</div><h1>这次，AI 是这样理解的</h1><p class="hint">${activeAccounts(accounts).length < accounts.length ? '本次从最近一次明确更正开始分析，更早的原话未交给模型。' : ''}AI 可能误读你的意思。和事实不符的地方，以你的经历为准。</p>
 <details class="last"><summary>你写下的经历</summary><p>${esc(accounts.join('\n'))}</p></details>
 ${fields[0]?.[0] === '已经确认的事' ? '<div class="notice"><b>本机规则提醒 · 未发出</b><p>如果消息还没有发出去，就不能从没收到回复推断对方的态度。这次只看交接，不逐个视角分析。</p></div>' : ''}
 ${fields.map(([title, value]) => `<div class="note"><b>${esc(title)}</b><p>${esc(value)}</p></div>`).join('')}
 ${reading && reading.id !== 'open' ? `<div class="reading"><p class="meta">下一步怎么做 · 本机规则匹配，非 AI 生成</p>${branches(reading)}</div>` : ''}
 <details class="angles"><summary>这次给模型的参考资料</summary><p class="muted">模型参考了这些资料卡和相关的初步拆解思路。资料不能证明它对你的判断。点出处会打开外部网站。</p>${sourceList(cards)}</details>
 <div class="notice"><b>把判断留给自己</b><p>哪些话符合你的经历，哪些不符合？下次遇到相似的事，你会先看什么？可以停在这里，也可以在存入手记时写下自己的判断。AI 的回答不会存入手记。</p></div>
 <div class="actions controls">${action('end', '结束，不保存', 'plain')}${action('ai-edit', '修改经历')}${action('ai-save', '存入手记', 'secondary', 'book')}</div></div>`
    : '';
  paint(`<section class="wrap narrow" id="ai-page"><div class="between heading">${action('end', '退出', 'plain', 'back')}<span>梳理一段经历</span></div>
 ${follow ? result : `<div id="preview" tabindex="-1">${preview(text)}</div>`}<section class="paper ai-write">${follow ? '<h2>想补充或纠正什么？</h2>' : '<h2>你写下的经历</h2>'}
 <p class="hint">${follow ? '补充会和前文一起分析。想替换前文，请用“更正：”或“我说错了”开头，写全新情况。也可以直接修改经历。AI 不会读上一次的回答。' : '写下当时发生了什么、你怎么想、后来做了什么。省略真实姓名和联系方式。'}</p>
 <textarea id="ai-text" rows="3" aria-label="${follow ? '补充或纠正' : '我的经历'}" maxlength="${follow ? 3999 - accounts.join('\n').length : 4000}" spellcheck="false" autocomplete="off" placeholder="${follow ? '我想补充的是…' : '最近有件事，我想不明白…'}">${esc(text)}</textarea>
 ${
   follow
     ? ''
     : `<div class="between revise">${action('ai-preview', text ? '更新初步拆解' : '看初步拆解', file ? 'secondary' : 'primary')}<span class="meta">无需模型，不会保存</span></div><p id="preview-status" role="status"></p>
 <div class="deeper" tabindex="-1"><h2>本机 AI 深入分析</h2><p>让 AI 比较两种解释，说明什么证据会改变判断，再提出一个可以试的小行动。</p></div>`
 }
 <p class="meta ai-limit">AI 每次对话最多 6 段，连同补充共 1400 字。</p>
 <fieldset id="lenses"><legend>想从哪些角度看？<small>可多选</small></legend>
 ${Object.entries(disciplines)
   .map(
     ([id, label]) =>
       `<label><input type="checkbox" value="${id}" ${selected.includes(id) ? 'checked' : ''}>${label}</label>`,
   )
   .join(
     '',
   )}</fieldset><p class="muted lens-hint">生物学和神经科学只作背景参考，不推断个人脑状态。魏晋玄学读的是王弼的哲学著作，不算命。经典和信仰视角由你自选。</p>
 <p class="muted">AI 可能出错，不提供诊断或治疗。不会自动调取手记。${follow ? '' : '首次校验和分析可能需要几分钟。'}</p>
 <p role="status" id="ai-status"></p><div id="ai-actions" class="actions">${runButtons()}</div>
 <details id="ai-setup">
 <summary>AI 设置</summary>
 <p id="setup-hint" role="status" hidden></p>
 ${remoteSettings()}
 <div class="model"><div class="label">${icon('lock')}<b>${verified ? '本机模型已校验' : '准备本机模型'}</b></div>
 ${
   verified
     ? '<p>Qwen3-1.7B · 仅本次使用，退出后需重新选择。</p>'
     : `<p>在电脑上下载一次 Qwen3-1.7B（约 1.83 GB），再选择下载好的 .gguf 文件。模型在浏览器里运行，不上传文字。建议用桌面 Chrome 或 Edge，手机可能内存不足。</p>
 <div class="actions"><a class="plain" rel="noopener noreferrer" target="_blank" href="${download}">从魔搭下载模型 ${icon('arrow')}</a>
 <label class="secondary file">选择模型文件<input type="file" accept=".gguf" id="model-file" aria-label="选择模型文件"></label></div>
 <p id="model-name">${file ? '已选择 Qwen3-1.7B，开始时校验文件。' : '已下载过？直接选择文件就好。'}</p>`
 }</div>
 </details>
 </section></section>`);
  setupProvider();
}
function report(message, isError = false) {
  const p = $('#ai-status');
  if (p) {
    p.textContent = message;
    p.classList.toggle('error', isError);
  }
}
document.addEventListener('change', (e) => {
  if (e.target.id !== 'model-file' || !state || state.task) return;
  const file = e.target.files[0];
  if (!file) return;
  state.verified = false;
  state.file = file.size === modelBytes ? file : null;
  if (!state.file) e.target.value = '';
  $('#model-name').textContent = state.file
    ? '已选择 Qwen3-1.7B，开始时校验文件。'
    : '请选择完整的 Qwen3-1.7B-Q8_0.gguf。';
  $('#ai-actions').innerHTML = runButtons();
  if ($('[data-do=ai-preview]')) $('[data-do=ai-preview]').className = state.file ? 'secondary' : 'primary';
  if (state.file) clearSetupHint();
  report(state.file ? '' : '文件不匹配。请使用上方链接中的原版模型。', !state.file);
});
function waiting(active) {
  $('#ai-text').readOnly = active;
  $('#lenses').disabled = active;
  for (const el of document.querySelectorAll('.provider input, .provider select, #probe')) el.disabled = active;
  if ($('#model-file')) $('#model-file').disabled = active;
  for (const b of document.querySelectorAll('.result button, [data-do=ai-preview], .reading button'))
    b.disabled = active;
  $('#ai-actions').innerHTML = active ? action('ai-cancel', '停止分析', 'secondary') : runButtons();
}
async function analyze() {
  const session = state;
  if (session.task) return;
  const text = $('#ai-text').value.trim();
  if (!check(text)) return;
  if (guideIfMissing()) return;
  if (!text)
    return report(session.accounts.length ? '有新信息时再继续就好。' : '先写下你想梳理的经历。', true);
  const inputs = [...session.accounts, text];
  if (inputs.join('\n').length > 1400 || inputs.length > 6)
    return report('本次内容超过 1400 字或 6 段。请精简经历，挑一个想弄清楚的片段。', true);
  const chosen = [...document.querySelectorAll('#lenses :checked')].map((el) => el.value);
  if (!chosen.length) return report('请至少选一个想看的角度。', true);
  const context = session.remote ? [text] : activeAccounts(inputs);
  const cards = selectCards([...context].reverse(), chosen);
  const reading = readAccount(context.join('\n'));
  const labels = sections(cards, context.length > 1, reading);
  let config;
  if (session.remote) {
    try { config = readConfig(); } catch (e) { return report(e.message, true); }
    session.probe?.abort();
    if (!(await confirmSend(config, text)) || state !== session || session.task) return;
    session.remote = { ...config, preset: $('#provider').value };
  }
  const task = new AbortController();
  session.task = task;
  const active = () => state === session && session.task === task && !task.signal.aborted;
  const progress = (msg) => {
    if (active()) report(msg);
  };
  waiting(true);
  try {
    let raw;
    if (config) {
      progress('正在等待外部接口回答…');
      raw = await request(config, remoteMessages(messagesFor(context, cards, reading), labels), task.signal);
    } else {
      progress('正在打开本机推理程序…');
      const local = await engine();
      task.signal.throwIfAborted();
      if (!session.verified) {
        let last = -1;
        await local.verify(session.file, task.signal, (n) => {
          if (n !== last) progress(`正在核对模型文件… ${n}%`);
          last = n;
        });
        task.signal.throwIfAborted();
        session.verified = true;
      }
      progress('正在把模型载入本机内存…');
      raw = await local.infer(
        session.file,
        messagesFor(context, cards, reading),
        labels,
        task.signal,
        progress,
      );
    }
    if (!active()) return;
    let fields;
    try {
      fields = parseAnswer(raw, labels, reading);
    } catch (error) {
      if (error.message === 'contradiction')
        return report('AI 的回答可能和你说的没发出去相矛盾，已丢弃。可以先核对这件事是否仍需要处理。', true);
      report('这次的回答未通过格式或安全检查，已丢弃。原话还在，可以先停在这里。', true);
      return;
    }
    Object.assign(session, { accounts: inputs, fields, cards, selected: chosen, task: null, source: config && new URL(config.endpoint).host });
    render();
  } catch (e) {
    if (!active()) return;
    report(
      config ? e.message + ' 原文仍在，未改用其他服务。' : e.message === 'digest'
        ? '模型校验不通过。请重新下载指定的原版文件。'
        : e.message === 'script'
          ? '无法打开推理程序。请检查网络或完整解压本地版。'
          : '本机模型未能完成分析。请关闭占用内存的标签页，改用桌面 Chrome 或 Edge，或先自主梳理。',
      true,
    );
  } finally {
    if (active()) {
      session.task = null;
      waiting(false);
    }
  }
}
export function cancelAI() {
  if (!state?.task) return;
  state.task.abort();
  state.task = null;
  waiting(false);
  report(state.remote ? '已停止等待，已发出的请求无法撤回。' : '分析已停止。刚才写下的内容还在。');
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'ai-text' || !$('#preview')) return;
  $('#preview').replaceChildren();
  $('#preview-status').textContent = '';
  $('[data-do=ai-preview]').textContent = '看初步拆解';
});
function focusOn(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
export function aiAction(a) {
  if (!state) return;
  if (a === 'ai-cancel') return cancelAI();
  if (state.task) return;
  if (a === 'ai-revise') return focusOn($('#ai-text'));
  if (a === 'ai-settings') {
    clearSetupHint();
    $('#ai-setup').open = true;
    return focusOn($('#provider'));
  }
  if (a === 'ai-deeper') {
    if (!guideIfMissing()) focusOn($('.deeper'));
    return;
  }
  if (a === 'ai-preview') {
    const text = aiText();
    if (!check(text)) return;
    const view = preview(text);
    if (!view) {
      $('#preview-status').textContent = '先写一句你想梳理的事。';
      return;
    }
    $('#preview').innerHTML = view;
    $('[data-do=ai-preview]').textContent = '更新初步拆解';
    updateProviderLabels();
    return focusOn($('#preview'));
  }
  if (a === 'ai-run') return analyze();
  if (a === 'ai-manual' && check(aiText())) return state.callbacks.manual(aiText());
  if (a === 'ai-edit') {
    const text = [...activeAccounts(state.accounts), $('#ai-text').value.trim()].filter(Boolean).join('\n');
    state.accounts = [];
    state.fields = [];
    state.cards = [];
    render(text);
    $('#ai-text').focus();
  }
  if (a === 'ai-save') {
    const extra = $('#ai-text').value.trim();
    if (extra && !check(extra)) return;
    const notes = [...state.accounts, extra].filter(Boolean).map((v, i) => [i ? '我的补充' : '我的经历', v]);
    state.callbacks.save(notes);
  }
}

function clearSetupHint() {
  const hint = $('#setup-hint');
  hint.hidden = true;
  hint.textContent = '';
  $('#ai-setup [aria-describedby="setup-hint"]')?.removeAttribute('aria-describedby');
}

function guideIfMissing() {
  const issue = setupIssue($('#provider').value, state.file, $('#endpoint').value,
    $('#remote-model').value, $('#remote-key').value);
  clearSetupHint();
  if (!issue) return false;
  const panel = $('#ai-setup');
  const hint = $('#setup-hint');
  const field = $('#' + issue.field);
  report('');
  panel.open = true;
  hint.hidden = false;
  hint.textContent = '尚未配置 AI。' + issue.message;
  field.setAttribute('aria-describedby', hint.id);
  field.focus({preventScroll:true});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = field.getBoundingClientRect().bottom - panel.getBoundingClientRect().top <
    (window.visualViewport?.height ?? innerHeight) - 88 ? panel : field;
  target.scrollIntoView({block:target === panel ? 'start' : 'center',behavior:reduced ? 'instant' : 'smooth'});
  return true;
}

function readConfig() {
  return configuration($('#endpoint').value, $('#remote-model').value, $('#remote-key').value);
}

function updateProviderLabels() {
  const remote = state.remote;
  const deeper = $('[data-do=ai-deeper]');
  if (deeper) deeper.innerHTML = (remote ? '用自定义接口深入分析 ' : '用本机 AI 深入分析 ') + icon('down');
  if ($('.deeper h2')) $('.deeper h2').textContent = remote ? '外部 AI 深入分析' : '本机 AI 深入分析';
  if (state.accounts.length) {
    const hint = $('#ai-text').previousElementSibling;
    hint.dataset.localHint ||= hint.textContent;
    hint.textContent = remote ? '外部接口只接收本次输入框内的文字。请写清本次要分析的完整情况。' : hint.dataset.localHint;
  }
  $('#remote-fields').hidden = !remote;
  $('#endpoint').readOnly = $('#provider').value === 'deepseek';
  $('#ai-page .model').hidden = remote;
  $('#ai-actions').innerHTML = runButtons();
}

function setupProvider() {
  const session = state;
  const picker = $('#provider');
  if (session.remote) {
    picker.value = session.remote.preset || 'remote';
    $('#endpoint').value = session.remote.endpoint;
    $('#remote-model').value = session.remote.model;
    $('#remote-key').value = session.remote.key;
  }
  updateProviderLabels();
  const result = $('#probe-result');
  const button = $('#probe');
  const resetProbe = () => {
    clearSetupHint();
    session.probe?.abort();
    session.probe = null;
    button.disabled = false;
    result.textContent = '';
  };
  picker.onchange = () => {
    resetProbe();
    report('');
    const deep = picker.value === 'deepseek';
    $('#remote-key').value = '';
    $('#endpoint').value = deep ? 'https://api.deepseek.com/v1' : '';
    $('#remote-model').value = deep ? 'deepseek-flash' : '';
    $('#endpoint').readOnly = deep;
    session.remote = picker.value !== 'local'
      ? { endpoint: $('#endpoint').value, model: $('#remote-model').value, key: '' }
      : null;
    if (!session.remote) $('#remote-key').value = '';
    updateProviderLabels();
  };
  $('#remote-fields').oninput = (event) => {
    resetProbe();
    if (event.target.id === 'endpoint') $('#remote-key').value = '';
    session.remote = { preset: picker.value, endpoint: $('#endpoint').value, key: $('#remote-key').value, model: $('#remote-model').value };
  };
  button.onclick = async () => {
    if (session.task || session.probe || guideIfMissing()) return;
    const task = new AbortController();
    session.probe = task;
    button.disabled = true;
    result.textContent = '正在测试连接…';
    try {
      await probe(readConfig(), task.signal);
      if (!task.signal.aborted) result.textContent = '已收到模型回复，未发送正文。';
    } catch (e) {
      if (!task.signal.aborted) result.textContent = e.message;
    } finally {
      if (session.probe === task) {
        session.probe = null;
        button.disabled = !!session.task;
      }
    }
  };
}

function confirmSend(config, text) {
  show('发送给外部服务？', `<p class="remote-destination">${esc(config.endpoint)}<br>模型：${esc(config.model)}</p>
    <p>只发下方文字和分析模板，不附带历史或其他手记。服务会收到密钥，可能保存内容或计费。发送后无法撤回。</p>
    <div class="remote-review" tabindex="0">${esc(text)}</div>
    <div class="actions"><button class="secondary" data-do="close">取消</button>
    <button type="button" class="primary" id="send-once">仅发送这次</button></div>`);
  return new Promise(resolve => {
    const cancel = () => resolve(false);
    modal.addEventListener('close', cancel, { once: true });
    $('#send-once').onclick = () => {
      modal.removeEventListener('close', cancel);
      close();
      resolve(true);
    };
  });
}
