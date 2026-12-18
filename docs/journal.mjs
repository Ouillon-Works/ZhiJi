import { STORE, accountKey, seal, unseal } from './vault.mjs';
import { flows, risk } from './guide.mjs';
import { $, main, modal, icon, esc, action, show, close, error, paint, toast, help } from './ui.mjs';
const passField = (label = '手记口令', id = 'pass') =>
  `<label class="field">${label}<input type="password" id="${id}" maxlength="256" autocomplete="off" placeholder="至少 10 个字符" spellcheck="false"></label>`;
const dateOf = (n) =>
  new Date(n).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
const invalid = '账号或口令不正确，或加密数据已损坏。请核对后重试。';
let password = '',
  entries = [],
  original = null,
  selected = null,
  pending = null,
  generation = 0,
  timer,
  writing = false;
let afterSave = () => {};
let active = STORE;
let account = '';
export function accountPanel() {
  return `<p class="muted">${icon('lock')} ${account ? '账号：' + esc(account) : '默认手记（未选账号）'}</p>`;
}
export function forgetAccount() {
  lock(false);
  active = STORE;
  account = '';
}
export function accountDialog() {
  show(
    '账号',
    `<p>账号仅在此设备的当前浏览器使用，不会同步。共用设备时，每人用不同的代号和长口令。这里只选择手记库，读取内容还要验证口令。切换后会锁定旧手记。</p>
  <label class="field">账号<input id="account-name" autocomplete="off" spellcheck="false" maxlength="48" placeholder="输入代号，不要用真名"></label>
  <p class="muted">首次保存时设置口令。恢复备份也需要原代号和口令，不支持找回。留空可回到默认手记。</p>
  <div class="actions">${action('select-account', '进入手记库', 'primary')}${account ? action('sign-out', '退出账号', 'plain') : ''}</div>`,
  );
}
export async function selectAccount() {
  const input = $('#account-name');
  if (!input || writing) return;
  const name = input.value.trim().normalize('NFC');
  const rev = generation;
  writing = true;
  try {
    const next = await accountKey(name);
    if (generation !== rev || !modal.open || input !== $('#account-name')) return;
    forgetAccount();
    active = next;
    account = name;
    close();
    journal();
  } catch {
    error('当前环境无法切换账号，未更改任何手记。');
  } finally {
    writing = false;
  }
}
export function hasVault() {
  try {
    return localStorage.getItem(active) !== null;
  } catch {
    return false;
  }
}
export function isOpen() {
  return !!password;
}
export function busy() {
  return writing;
}
export function clearPending() {
  pending = null;
  generation++;
}
export function editing() {
  return !!$('#edit-entry') || [...main.querySelectorAll('#compare textarea')].some((t) => t.value.trim());
}
function raw() {
  return localStorage.getItem(active);
}
function write(before, after) {
  if (raw() !== before) throw Error('changed');
  if (after === null) localStorage.removeItem(active);
  else localStorage.setItem(active, after);
}
function showError(e, read = false) {
  if (e.message === 'changed') return error('其他页面改动过手记。请先锁定，再重新打开。');
  if (e.name === 'SecurityError') return error('浏览器未允许本机存储，请检查隐私设置。');
  if (e.name === 'QuotaExceededError' || e.message === 'capacity')
    return error('存储空间不足。原记录未改变，请先备份、整理手记。');
  error(read ? invalid : '未能完成操作，原记录未改变。请检查字数、浏览器存储或备份。');
}
export function lock(refresh = true) {
  clearTimeout(timer);
  generation++;
  entries = [];
  selected = null;
  password = '';
  original = null;
  pending = null;
  afterSave = () => {};
  if (refresh) {
    if (modal.open) close();
    if ($('#journal')) journal();
  }
}
export function touch() {
  if (!password) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    lock();
    toast('本机手记已自动锁定');
  }, 300000);
}
function setData(pass, rows, blob) {
  password = pass;
  entries = rows;
  original = blob;
  touch();
}
const tools = () =>
  `<div class="actions">${action('export', '导出加密备份', 'secondary', 'up')}${action('lock', '立即锁定', 'secondary', 'lock')}</div>`;
function entryButton(row, command) {
  return `<button class="entry" data-do="${command}:${row.id}"><span class="meta">${dateOf(row.date)} · ${flows[row.kind].name}</span><b>${esc(row.title)}</b><span class="excerpt">${esc(row.notes[0][1])}</span>${icon('arrow')}</button>`;
}
export function journal() {
  selected = null;
  const exists = hasVault();
  const empty = `<div class="empty"><img src="art/book.svg" alt=""><h2>这里还没有手记</h2><p>从今天的一件小事写起。</p>${action('flow:moment', '写一篇手记', 'primary', 'edit')}</div>`;
  const list = entries.map((row) => entryButton(row, 'open')).join('');
  paint(
    `<section id="journal" class="wrap"><div class="headline"><h1>我的手记</h1>${password ? tools() : ''}</div>${accountPanel()}${password ? `<p class="muted">${icon('lock')} 已在本机解锁。切到后台或闲置 5 分钟会锁定，未保存的编辑会丢失。</p>${list || empty}` : exists ? `<div class="paper login"><div class="round">${icon('lock')}</div><h2>解锁本机手记</h2><p>手记保存在这个浏览器里，没有云端口令找回功能。</p>${passField()}<p class="error" role="alert"></p>${action('unlock', '解锁手记', 'primary')} <button class="plain" data-go="privacy">隐私设置</button></div>` : `${empty}<div class="center"><label class="plain file">${icon('up')}从加密备份恢复<input type="file" accept=".zhiji,.json,application/json" id="restore-file"></label><p class="error" role="alert"></p></div>`}</section>`,
    'journal',
  );
}
function view(id) {
  const e = entries.find((x) => x.id === id);
  if (!e) return journal();
  selected = e;
  paint(
    `<section id="journal" class="wrap narrow"><div class="between">${action('journal', '返回手记', 'plain', 'back')}${action('lock', '立即锁定', 'plain', 'lock')}</div><article class="paper"><span class="meta">${dateOf(e.date)} · ${flows[e.kind].name}</span><h1>${esc(e.title)}</h1>${e.notes.map(([k, v]) => `<div class="note"><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}<div class="actions">${e.notes.some(([k]) => k !== '我的判断') ? action('excerpt', '选片段再分析', 'secondary', 'sprout') : ''}${entries.length > 1 ? action('compare', '对照另一篇', 'secondary', 'book') : ''}${action('edit', '编辑', 'secondary', 'edit')}${e.notes.length < 50 ? action('append', '补记后续') : ''}${action('remove', '删除', 'plain danger')}</div></article></section>`,
    'journal',
  );
}
function edit(append = false) {
  paint(
    `<section id="journal" class="wrap narrow"><div class="paper" id="edit-entry"><h1>${append ? '补记后续' : '编辑手记'}</h1><label class="field">标题<input autocomplete="off" spellcheck="false" maxlength="80" id="title" value="${esc(selected.title)}"></label>${[...selected.notes, ...(append ? [[dateOf(Date.now()) + ' · 后续', '']] : [])].map(([k, v]) => `<label class="field">${esc(k)}<textarea autocomplete="off" rows="3" maxlength="4000" spellcheck="false" data-label="${esc(k)}" placeholder="后来发生了什么？">${esc(v)}</textarea></label>`).join('')}<p class="error" role="alert"></p><div class="actions">${action('update', '保存修改', 'primary')}${action('cancel-edit', '取消', 'plain')}</div></div></section>`,
    'journal',
  );
  if (append) [...main.querySelectorAll('textarea')].at(-1)?.focus();
}
function compare(id) {
  const other = entries.find((e) => e.id === id);
  if (!other || !selected) return;
  close();
  const pages = [selected, other]
    .sort((a, b) => a.date - b.date)
    .map(
      (e) =>
        `<article class="paper" tabindex="0"><span class="meta">${dateOf(e.date)}</span><h2>${esc(e.title)}</h2>${e.notes.map(([k, v]) => `<div class="note"><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}</article>`,
    )
    .join('');
  const prompts = flows.compare.steps
    .map(
      ({ q, hint }) =>
        `<label class="field">${q}<textarea autocomplete="off" rows="2" maxlength="4000" spellcheck="false" placeholder="${hint}"></textarea></label>`,
    )
    .join('');
  paint(
    `<section id="journal" class="wrap"><div class="between heading"><button class="plain" data-go="journal">${icon('back')} 返回手记</button>${action('lock', '立即锁定', 'plain', 'lock')}</div>
 <div class="intro"><h1>回看两段经历</h1><p>把当时的处境也放进来。两篇手记，只能讲这两次的故事。</p></div>
 <div class="pair">${pages}</div><section id="compare" class="paper"><h2>你看到了什么？</h2><p class="muted">问题都可以跳过。保存时只收下你新写的文字，不复制上面的原文。闲置 5 分钟会锁定并丢弃草稿。</p>${prompts}<div class="actions"><button data-go="journal" class="plain">结束，不保存</button>${action('save-pair', '存入手记', 'primary', 'book')}</div></section></section>`,
    'journal',
  );
}
export function askSave(kind, notes, done, { ownTake = false } = {}) {
  if (!notes.length) {
    toast('请先写一点想留下的话');
    return;
  }
  if (!globalThis.crypto?.subtle) {
    toast('此环境不支持安全加密，未保存');
    return;
  }
  pending = { kind, notes };
  afterSave = done;
  const first = !hasVault();
  show(
    '选择存入手记的内容',
    `<p>保存到${account ? '账号「' + esc(account) + '」' : '默认手记'}。仅在此浏览器加密保存。共用设备请先在「设置」中选择自己的账号，再开始写。</p>
 <label class="field">手记标题<input id="title" autocomplete="off" maxlength="80" value="${esc(flows[kind].name)}"></label>
 <div class="checks">${notes.map(([k, v], i) => `<label><input type="checkbox" value="${i}" checked><span><b>${esc(k)}</b>${esc(v)}</span></label>`).join('')}</div>
 ${ownTake ? '<label class="field">我的判断（选填，不交给 AI）<textarea id="own-take" maxlength="4000" autocomplete="off" spellcheck="false" rows="2" placeholder="这件事里，我更愿意相信的是…"></textarea></label>' : ''}
 ${password ? '' : passField(first ? '设置手记口令' : '输入已有的手记口令')}${first ? passField('再次输入口令', 'again') + '<p class="muted">请使用独立长口令。忘记后无法找回，建议稍后导出加密备份。</p>' : ''}
 <div class="actions">${action('save', '加密保存', 'primary', 'lock')}${action('close', '取消', 'plain')}</div>`,
  );
}
async function persist(rows, pass, prev, rev) {
  const blob = await seal(rows, pass, active);
  if (rev !== generation) return false;
  write(prev, blob);
  setData(pass, rows, blob);
  return true;
}
function download() {
  const href = URL.createObjectURL(new Blob([original], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = `zhiji-${new Date().toISOString().slice(0, 10)}.zhiji`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'restore-file') return;
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  const rev = generation;
  if (file.size > 5000000) return error('文件过大，请使用知己导出的备份。');
  try {
    const text = await file.text();
    if (rev !== generation || !$('#restore-file')) return;
    pending = { raw: text };
    show(
      '恢复加密手记',
      `<p>仅恢复到此浏览器。不会覆盖现有手记。</p>${passField('备份口令')}${action('restore', '恢复备份', 'primary')}`,
    );
  } catch {
    toast('无法打开该文件');
  }
});
export function selectedExcerpts() {
  if (!selected || !password || !modal.open) return;
  const text = selected.notes
    .filter(([k], i) => k !== '我的判断' && $(`#excerpt-${i}`)?.checked)
    .map(([, v]) => v)
    .join('\n');
  if (!text.trim()) return error('请先勾选你想分析的片段。');
  if (text.length > 4000) return error('超过 4000 字，请少选一些片段。');
  return text;
}
export async function vaultAction(act, id) {
  if (writing) return;
  switch (act) {
    case 'excerpt':
      show(
        '只带走你选的片段',
        `<p>只把勾选的文字放进首页输入框，随后锁定手记。你可以先删改，再决定是否分析。“我的判断”不会带入，原手记不变。</p>
      <div class="checks">${selected.notes.map(([k, v], i) => (k === '我的判断' ? '' : `<label><input type="checkbox" id="excerpt-${i}"><span><b>${esc(k)}</b>${esc(v)}</span></label>`)).join('')}</div>
      <div class="actions">${action('bring-excerpts', '带到首页核对', 'primary')}${action('close', '取消', 'plain')}</div>`,
      );
      return;
    case 'compare':
      show(
        '再选一篇手记',
        `<p>选两段你想一起回看的经历。</p>${entries
          .filter((e) => e !== selected)
          .map((row) => entryButton(row, 'pair'))
          .join('')}`,
      );
      return;
    case 'pair':
      compare(id);
      return;
    case 'save-pair': {
      const notes = [...main.querySelectorAll('#compare textarea')]
        .map((t, i) => [flows.compare.steps[i].label, t.value.trim()])
        .filter(([, v]) => v);
      if (notes.some(([, v]) => risk(v))) return help();
      return askSave('compare', notes, () => {});
    }
    case 'lock':
      lock();
      toast('手记已锁定');
      return;
    case 'journal':
      journal();
      return;
    case 'open':
      view(id);
      return;
    case 'edit':
    case 'append':
      edit(act === 'append');
      return;
    case 'cancel-edit':
      view(selected.id);
      return;
    case 'export':
      download();
      return;
    case 'remove':
      show(
        '删除这篇手记？',
        `<p>本机这篇手记及其后续将一并删除，已导出的备份不受影响。</p><div class="actions">${action('remove-yes', '确认删除', 'destructive')}${action('close', '取消', 'plain')}</div>`,
      );
      return;
    case 'wipe':
      show(
        '清空当前手记库？',
        `<p>只清空${account ? '账号「' + esc(account) + '」' : '默认手记'}。无法撤销，请先备份。</p>${passField('验证当前手记口令', 'wipe-pass')}<div class="actions">${action('wipe-yes', '确认清空', 'destructive')}${action('close', '取消', 'plain')}</div>`,
      );
      return;
  }
  if (!['unlock', 'restore', 'save', 'update', 'remove-yes', 'wipe-yes'].includes(act)) return;
  const rev = generation;
  let reading = false;
  writing = true;
  try {
    if (act === 'wipe-yes') {
      const before = raw();
      reading = true;
      await unseal(before, $('#wipe-pass').value, active);
      if (rev !== generation || !modal.open) return;
      write(before, null);
      close();
      lock(false);
      journal();
      toast('已清空当前手记库');
      return;
    }
    if (act === 'remove-yes') {
      if (
        await persist(
          entries.filter((x) => x !== selected),
          password,
          original,
          rev,
        )
      ) {
        selected = null;
        close();
        journal();
        toast('手记已删除');
      }
      return;
    }
    if (act === 'update') {
      const notes = [...main.querySelectorAll('textarea')]
        .map((t) => [t.dataset.label, t.value.trim()])
        .filter((n) => n[1]);
      const title = $('#title').value.trim();
      if (!notes.length || !title) return error('请保留标题和至少一段正文。');
      if (risk(notes.map((n) => n[1]).join(' ') + title)) {
        help();
        return;
      }
      const changed = { ...selected, notes, title };
      if (
        await persist(
          entries.map((x) => (x === selected ? changed : x)),
          password,
          original,
          rev,
        )
      ) {
        view(changed.id);
        toast('修改已保存');
      }
      return;
    }
    const pass = password || $('#pass').value;
    if (pass.trim().length < 10) return error('请使用至少 10 个字符的口令。');
    if ($('#again') && $('#again').value !== pass) return error('两次输入的口令不一致。');
    const prev = raw();
    if (act === 'restore' || act === 'unlock') {
      reading = true;
      const blob = act === 'restore' ? pending.raw : prev;
      const rows = await unseal(blob, pass, active);
      reading = false;
      if (rev !== generation) return;
      if (act === 'restore') write(null, blob);
      setData(pass, rows, blob);
      close();
      pending = null;
      journal();
      return;
    }
    const title = $('#title').value.trim();
    const notes = [...modal.querySelectorAll('input:checked')].map((t) => pending.notes[+t.value]);
    const take = $('#own-take')?.value.trim();
    if (take) notes.push(['我的判断', take]);
    if (!title || !notes.length) return error('请填写标题，并至少选择一项内容。');
    if (risk(title) || (take && risk(take))) {
      help();
      return;
    }
    const item = { id: crypto.randomUUID(), kind: pending.kind, title, notes, date: Date.now() };
    reading = true;
    const rest = password ? entries : prev ? await unseal(prev, pass, active) : [];
    reading = false;
    if (await persist([item, ...rest], pass, password ? original : prev, rev)) {
      pending = null;
      close();
      afterSave();
      journal();
      toast('已加密保存到本机');
    }
  } catch (e) {
    if (rev === generation) showError(e, reading);
  } finally {
    writing = false;
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === active || e.key === null) {
    lock();
    toast('本机手记有变化，请重新打开');
  }
});
for (const type of ['pointerdown', 'keydown', 'input', 'scroll'])
  document.addEventListener(type, touch, { passive: true });

// Do not leave an unlocked journal, a pending unlock or a typed password on a hidden tab.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if ($('#journal') || $('#wipe-pass') || $('#account-name') || $('#pass')) lock();
});
