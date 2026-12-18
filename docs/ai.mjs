import { $, action, esc, icon, paint, help } from './ui.mjs';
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
  if (state.accounts.length) return action('ai-run', '结合补充再分析', 'primary', 'sprout');
  return (
    (state.file ? action('ai-run', '开始 AI 深入分析', 'primary', 'sprout') : '') +
    action('ai-manual', '改用自主梳理', 'plain')
  );
}
function render(text = '') {
  const { accounts, fields, cards, selected, file, verified } = state;
  const follow = accounts.length > 0;
  const reading = follow && readAccount(activeAccounts(accounts).join('\n'));
  const result = follow
    ? `<div class="paper result"><div class="label">${icon('sprout')} 本机 AI · 供你核对</div><h1>这次，AI 是这样理解的</h1><p class="hint">${activeAccounts(accounts).length < accounts.length ? '本次从最近一次明确更正开始分析，更早的原话未交给模型。' : ''}AI 可能误读你的意思。和事实不符的地方，以你的经历为准。</p>
 <details class="last"><summary>你写下的经历</summary><p>${esc(accounts.join('\n'))}</p></details>
 ${fields[0]?.[0] === '已经确认的事' ? '<div class="notice"><b>本机规则提醒 · 未发出</b><p>如果消息还没有发出去，就不能从没收到回复推断对方的态度。这次只看交接，不逐个视角分析。</p></div>' : ''}
 ${fields.map(([title, value]) => `<div class="note"><b>${esc(title)}</b><p>${esc(value)}</p></div>`).join('')}
 ${reading && reading.id !== 'open' ? `<div class="reading"><p class="meta">下一步怎么做 · 本机规则匹配，非 AI 生成</p>${branches(reading)}</div>` : ''}
 <details class="angles"><summary>这次给模型的参考资料</summary><p class="muted">模型参考了这些资料卡和相关的初步拆解思路。资料不能证明它对你的判断。点出处会打开外部网站。</p>${sourceList(cards)}</details>
 <div class="notice"><b>把判断留给自己</b><p>哪些话符合你的经历，哪些不符合？下次遇到相似的事，你会先看什么？可以停在这里，也可以在存入手记时写下自己的判断。AI 的回答不会存入手记。</p></div>
 <div class="actions controls">${action('end', '结束，不保存', 'plain')}${action('ai-edit', '修改经历')}${action('ai-save', '存入手记', 'secondary', 'book')}</div></div>`
    : '';
  paint(`<section class="wrap narrow" id="ai-page"><div class="between heading">${action('end', '退出', 'plain', 'back')}<span>梳理一段经历</span>${action('help', '寻求帮助', 'plain', 'help')}</div>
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
 <div class="model"><div class="label">${icon('lock')}<b>${verified ? '本机模型已校验' : '准备本机模型'}</b></div>
 ${
   verified
     ? '<p>Qwen3-1.7B · 仅本次使用，退出后需重新选择。</p>'
     : `<p>在电脑上下载一次 Qwen3-1.7B（约 1.83 GB），再选择下载好的 .gguf 文件。模型在浏览器里运行，不上传文字。建议用桌面 Chrome 或 Edge，手机可能内存不足。</p>
 <div class="actions"><a class="plain" rel="noopener noreferrer" target="_blank" href="${download}">从魔搭下载模型 ${icon('arrow')}</a>
 <label class="secondary file">选择模型文件<input type="file" accept=".gguf" id="model-file" aria-label="选择模型文件"></label></div>
 <p id="model-name">${file ? '已选择 Qwen3-1.7B，开始时校验文件。' : '已下载过？直接选择文件就好。'}</p>`
 }</div>
 <p class="muted">本机 AI 实验版，可能出错，不提供诊断或治疗。只使用本页提供的经历，不调取其他手记。${follow ? '' : '首次校验和分析可能需要几分钟。'}</p>
 <p role="status" id="ai-status"></p><div id="ai-actions" class="actions">${runButtons()}</div>
 </section></section>`);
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
  report(state.file ? '' : '文件不匹配。请使用上方链接中的原版模型。', !state.file);
});
function waiting(active) {
  $('#ai-text').readOnly = active;
  $('#lenses').disabled = active;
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
  if (!text)
    return report(session.accounts.length ? '有新信息时再继续就好。' : '先写下你想梳理的经历。', true);
  const inputs = [...session.accounts, text];
  if (inputs.join('\n').length > 1400 || inputs.length > 6)
    return report('本次内容超过 1400 字或 6 段。请精简经历，挑一个想弄清楚的片段。', true);
  const chosen = [...document.querySelectorAll('#lenses :checked')].map((el) => el.value);
  if (!chosen.length) return report('请至少选一个想看的角度。', true);
  if (!session.file) return report('请先选择模型文件，也可以用自主梳理。', true);
  const context = activeAccounts(inputs);
  const cards = selectCards([...context].reverse(), chosen);
  const reading = readAccount(context.join('\n'));
  const labels = sections(cards, context.length > 1, reading);
  const task = new AbortController();
  session.task = task;
  const active = () => state === session && session.task === task && !task.signal.aborted;
  const progress = (msg) => {
    if (active()) report(msg);
  };
  waiting(true);
  progress('正在打开本机推理程序…');
  try {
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
    const raw = await local.infer(
      session.file,
      messagesFor(context, cards, reading),
      labels,
      task.signal,
      progress,
    );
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
    Object.assign(session, { accounts: inputs, fields, cards, selected: chosen, task: null });
    render();
  } catch (e) {
    if (!active()) return;
    report(
      e.message === 'digest'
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
  report('分析已停止。刚才写下的内容还在。');
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'ai-text' || !$('#preview')) return;
  $('#preview').replaceChildren();
  $('#preview-status').textContent = '';
  $('[data-do=ai-preview]').textContent = '看初步拆解';
});
function focusOn(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start' });
}
export function aiAction(a) {
  if (!state) return;
  if (a === 'ai-cancel') return cancelAI();
  if (state.task) return;
  if (a === 'ai-revise') return focusOn($('#ai-text'));
  if (a === 'ai-deeper') return focusOn($('.deeper'));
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
