const glyphs = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  close: 'm6 6 12 12M6 18 18 6',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M12 14v3',
  shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8.5 11.5l2.4 2.4 5-5',
  help: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4 3c-.8.4-1 1-1 2m0 3h.01',
  refresh: 'M3 10a9 9 0 0 1 15-5l2 2m0-5v5h-5m6 7A9 9 0 0 1 6 19l-2-2m0 5v-5h5',
  edit: 'm15 5 4 4M4 20l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L5 15z',
  check: 'M4 12l5 5L20 6',
  book: 'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
  sprout: 'M12 22C12 13 9 10 4 9M11 15Q1 16 1 6Q12 5 11 15M12 18Q13 10 19 6M13 13C12 5 17 3 23 2Q23 14 13 13',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  down: 'M5 9l7 7 7-7',
  up: 'm8 12 4-4 4 4m-4-4v12M5 5h14',
};
export const icon = (key) =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (v) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[v],
  );
export const $ = (s) => document.querySelector(s);
export const main = $('main'),
  modal = $('dialog');
export function action(a, text, cl = 'secondary', i = '') {
  return `<button class="${cl}" data-do="${a}">${i ? icon(i) : ''}${text}</button>`;
}
export function show(title, content, cls = '') {
  modal.className = cls;
  modal.innerHTML = `<div class="dialoghead"><h2 id="modal-title">${title}</h2><button aria-label="关闭" data-do="close">${icon('close')}</button></div>${content}<p class="error" role="alert"></p>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector('input:not([type=checkbox])')?.focus();
}
export function close() {
  modal.close();
  modal.innerHTML = '';
}
export function error(text) {
  (modal.open ? modal : main).querySelector('.error').textContent = text;
}
const offsets = new Map();
let lastPage;
export function paint(html, active = '') {
  const before = main.firstElementChild;
  const top = window.scrollY;
  const key = () => main.firstElementChild?.id || main.firstElementChild?.className || '';
  const previous = lastPage;
  if (previous) offsets.set(previous, top);
  $('.toast').textContent = '';
  main.innerHTML = html;
  for (const item of document.querySelectorAll('header [data-go]')) {
    if (item.dataset.go === active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  main.focus({ preventScroll: true });
  lastPage = active + '/' + key();
  const same = lastPage === previous;
  const returnHome = previous?.endsWith('/ai-page') && main.querySelector('#opening');
  const position = same ? top : returnHome ? (offsets.get(lastPage) || 0) : 0;
  window.scrollTo({ top: position, left: 0, behavior: 'instant' });
  if (before && previous && !same && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    main.getAnimations().forEach(a => a.cancel());
    main.animate([{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
      {duration:210,easing:'cubic-bezier(.2,.72,.22,1)'});
  }
}
let toastTimer;
export function toast(text) {
  const t = $('.toast');
  t.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.textContent = ''), 3200);
}
export function help(signal = false) {
  show(
    signal ? '先确认眼前的安全' : '需要及时帮助时',
    `
 ${signal ? '<p>你写的内容可能涉及危险，也可能是关键词误判。这里先暂停普通复盘，不会通知他人。</p>' : ''}
 <div class="notice"><strong>如果你或他人可能马上受到伤害</strong><p>在安全可行时离开危险处，远离可能造成伤害的物品，尽快联系当地紧急服务或前往急诊。请可信赖的人来陪你。中国大陆可拨打 <b>110</b> 或 <b>120</b>。</p></div>
 <p>在中国大陆，需要心理支持时可拨打 <b>12356</b> 心理援助热线。其他地区请联系当地危机支持机构。紧急情况不要等待热线回复。</p>
 <p class="muted">这里无人值守，不能监测危险、报警或提供医疗救助。自动提示可能有遗漏。</p>
 <div class="actions">${action('close', '返回当前页面', 'primary')}${signal ? action('discard', '清除本次内容', 'plain') : ''}</div>`,
  );
}
