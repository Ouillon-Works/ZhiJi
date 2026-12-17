import { risk, finish, needsPause, flows, startFor, angles } from './guide.mjs';
import {
  journal,
  lock,
  askSave,
  vaultAction,
  hasVault,
  isOpen,
  busy,
  editing,
  clearPending,
} from './journal.mjs';
import { $, main, modal, esc, icon, paint, show, close, toast, help, action } from './ui.mjs';

const offline = location.protocol === 'file:';
const art = { review: 'book', explore: 'compass', choice: 'boat', moment: 'flowers' };
const categories = [
  ['self', 'book'],
  ['care', 'flowers'],
  ['bond', 'boat'],
  ['values', 'flowers'],
  ['career', 'compass'],
  ['practice', 'book'],
];
const prompts = [
  '过去一年，有没有哪一天很普通，却是你愿意再过一次的？',
  '在哪个人身边，你最不需要费力地表现自己？',
  '有什么事，即使做得不够好，你也很喜欢？',
  '这段时间，有哪件事你想少做一点？',
  '最近哪一件小事，让你对自己有了新的认识？',
  '如果明天多出一个小时，你最想把它留给谁，或者用来做什么？',
];
let promptIndex = Math.floor(Date.now() / 86400000) % prompts.length;
let session = null,
  nextPage = '',
  current = 'home';
for (const target of document.querySelectorAll('[data-icon]')) target.innerHTML = icon(target.dataset.icon);
const image = (key) => `<img class="art" src="./art/${key}.svg" alt="">`;
const cards = Object.entries(art)
  .map(([k, p]) => {
    const f = k === 'explore' ? { name: '探索自己', intro: '回看经历与长处' } : flows[k];
    return `<button class="card ${k}" ${k === 'explore' ? 'data-go="explore"' : `data-do="flow:${k}"`}><b>${f.name}</b><span>${f.intro}</span><i>${icon('arrow')}</i>${image(p)}</button>`;
  })
  .join('');
function home() {
  paint(
    `<section class="hero"><div class="frame hero-in"><div class="writing"><h1>今天，想从哪里说起？</h1><p>慢慢来，不必一次把所有事都想清楚。</p>
 <div class="compose"><textarea id="opening" autocomplete="off" rows="3" maxlength="4000" spellcheck="false" aria-label="此刻想说的话" placeholder="写下此刻的感受，或刚刚发生的事…"></textarea>
 <div class="between"><button class="privacyline" data-do="info">${icon('lock')}仅本机处理 · 默认不保存</button>${action('start', `开始梳理 ${icon('arrow')}`, 'primary')}</div></div>
 </div></div></section>
 <section class="frame ways"><div class="section-title"><h2>换个方式开始</h2><button data-do="flow:listen" class="plain">只想说说，不做分析 ${icon('arrow')}</button></div><div class="cards">${cards}</div>
 <section class="inspiration"><div class="label">${icon('sun')}今日一问</div><p id="prompt">${prompts[promptIndex]}</p><div class="actions">${action('refresh', '换一题', 'plain', 'refresh')}${action('prompt', '写一写', 'secondary', 'edit')}</div></section></section>`,
    'home',
  );
}
function explore() {
  paint(
    `<div class="frame interior"><div class="intro"><h1>自我探索</h1><p>从你感兴趣的地方开始。每次只聊一件事，每个问题都可以跳过。</p></div><div class="topic-grid">${categories.map(([key, p]) => `<button class="topic" data-do="flow:${key}">${image(p)}<div><h2>${flows[key].name}</h2><p>${flows[key].intro}</p></div>${icon('arrow')}</button>`).join('')}</div><div class="inspiration"><p>不想从过去聊起？也可以从今天开始。</p>${action('flow:review', '复盘一件事', 'secondary', 'edit')}</div></div>`,
    'explore',
  );
}
function about() {
  paint(
    `<article class="wrap narrow story"><h1>好好生活，是一种能力。</h1><div class="landscape"></div><p>假如有一天，AI 帮你把一天的工作提前两小时做完了，你想怎么过这两个小时？</p><p>也许你想接孩子放学，和他慢慢走回家。也许你终于有空做那个惦记了好几年的小项目。也许你只想睡一觉。</p><p>还有一种可能：工作做得更快了，你却一点也没能早下班。</p><p>知己关心这几种答案。我们愿意听你说遇到了什么，也想知道，什么样的日子你愿意再过一次。希望你能照顾自己、爱身边的人、走自己选的路，做值得投入的事。</p><h2>你不欠知己一份作业</h2><p>这里没有连续打卡和幸福分数。你可以跳过任何问题，随时离开。等你不再需要打开这里，也很好。</p><h2>这一版能做什么？</h2><p>知己是供成年人使用的自助工具，目前为预览版，尚未经过临床评估。网页使用本机关键词和预写问题，引导你辨别事实、想法和感受，整理自己的文字。这里没有真人咨询师，也未接入云端 AI。提示不构成诊断或专业建议。</p><p>遇到紧急危险请立即联系当地紧急服务。这里无人值守，也不能代你呼救。</p><div class="actions">${action('help', '寻求帮助')}<button class="secondary" data-go="privacy">隐私设置</button>${offline ? '<span class="meta">正在使用本地版</span>' : `<a class="plain" rel="noreferrer" target="_blank" href="https://github.com/Ouillon-Works/ZhiJi/releases/latest">下载本地版 ${icon('arrow')}</a>`}</div><p class="meta">知己 · Ouillon Works · 0.1</p></article>`,
    'about',
  );
}
function privacy() {
  paint(
    `<section class="wrap narrow story"><h1>隐私设置</h1><p>是否留下文字，由你决定。</p><div class="paper"><div class="label">${icon('lock')}本机手记 · ${isOpen() ? '已解锁' : hasVault() ? '已锁定' : '尚未创建'}</div><p>只有你选择并确认保存的文字才写入浏览器。请使用独立的长口令加密，忘记后无法找回。解锁后闲置 5 分钟自动锁定，离开手记页也会锁定。</p><div class="actions"><button class="secondary" data-go="journal">我的手记</button>${hasVault() ? action('wipe', '清空本机手记', 'plain danger') : ''}</div></div>
 <h2>临时内容</h2><p>网页不上传正文，不含广告、追踪或远程模型。${offline ? '当前为本地文件版，所需资源都在解压后的文件夹里。' : '访问网页版时会向托管方 GitHub Pages 请求网页资源，托管方可能记录 IP 等访问数据。'}刷新或离开页面会丢弃未保存的输入；练习时请注意周围环境。</p>
 <h2>本机加密的边界</h2><p>加密不能保护已经解锁的屏幕、受损的设备或不可信的浏览器扩展。输入法、浏览器同步和系统功能也可能处理文字。${offline ? '移动、重命名文件或换用浏览器后，手记可能无法读取，请提前导出备份。' : '本站与该组织其他 Pages 网站共享浏览器来源，建议使用独立浏览器配置或下载本地版。'}不要写入姓名、地址等身份信息。</p>
 <h2>备份与删除</h2><p>在“我的手记”中解锁后可导出加密备份。清除浏览器数据、隐私浏览结束或设备丢失均可能导致手记丢失。可在未创建手记的浏览器导入备份。删除仅影响本机网站数据，已下载的文件需自行删除。</p></section>`,
    'privacy',
  );
}
function reset() {
  session = null;
  nextPage = '';
  clearPending();
}
function go(where) {
  if (modal.open) close();
  if (where !== 'journal' && isOpen()) lock(false);
  reset();
  current = where;
  ({ home, explore, about, privacy, journal })[where]();
}
function navigate(where) {
  if (!editing() && !session?.answers.some((x) => x?.trim()) && !$('#opening')?.value.trim())
    return go(where);
  nextPage = where;
  show(
    '离开这次记录？',
    `<p>尚未保存的文字会丢弃，不会进入手记。</p><div class="actions">${action('leave', '确认离开', 'primary')}${action('close', '继续写', 'plain')}</div>`,
  );
}
function pause() {
  show(
    '先把分析放下吧',
    `<p>可以先休息，也可以只写几句话，不再回答问题。选择「只想说说」会保留刚才写的内容，仍然不会自动保存。</p><div class="actions">${action('listen-instead', '只想说说', 'primary')}${action('discard', '结束并清除', 'plain')}${action('close', '返回修改', 'plain')}</div>`,
  );
}
function launch(kind, text = '', prompt = '') {
  if (risk(text)) return help(true);
  if (finish(text)) {
    go('home');
    toast('已结束，本次内容未保存。');
    return;
  }
  if (kind !== 'listen' && needsPause(text)) return pause();
  const picked = flows[kind];
  let steps = picked.steps;
  if (prompt) steps = [{ label: '今日一问', q: prompt, hint: '先写下最先想起的画面。写一句也好。' }];
  const filled = !!text && steps.length > 1;
  const answers = Array(steps.length).fill('');
  answers[0] = text;
  session = {
    kind,
    answers,
    steps,
    name: prompt ? '今日一问' : picked.name,
    i: filled ? 1 : 0,
    from: current,
  };
  stepView();
}
function sessionBar() {
  const s = session;
  return `<div class="between heading">${action('exit', s.from === 'explore' ? '返回探索' : '退出', 'plain', 'back')}<span>${esc(s.name)}</span>${action('help', '寻求帮助', 'plain', 'help')}</div>`;
}
function stepView() {
  const { kind, steps, i, answers } = session,
    currentStep = steps[i],
    last = i === steps.length - 1,
    single = steps.length === 1;
  const previous =
    answers.slice(0, i).findLast((v) => v.trim()) || session.earlier?.map(([, v]) => v).join('\n');
  const ribbon = single
    ? ''
    : `<div class="progress" aria-label="第 ${i + 1} 题，共 ${steps.length} 题">${steps.map((_, n) => `<i class="${n <= i ? 'done' : ''}"></i>`).join('')}<span>${i + 1} / ${steps.length}</span></div>`;
  const reasons =
    kind === 'review' && [4, 5, 6].includes(i)
      ? `<details class="hints"><summary>想换个角度看看？</summary>${angleCards()}</details>`
      : '';
  paint(`<section class="wrap narrow">${sessionBar()}<div class="paper session">${ribbon}
 ${previous ? `<details class="last"><summary>刚才写下的内容</summary><p>${esc(previous)}</p></details>` : ''}
 <h1>${esc(currentStep.q)}</h1><p class="hint">${currentStep.hint}</p>${reasons}
 <textarea id="answer" rows="5" placeholder="在这里写下你的话…" aria-label="${esc(currentStep.label)}" maxlength="4000" autocomplete="off" spellcheck="false">${esc(answers[i])}</textarea>
 <div class="between controls"><div class="actions">${i > 0 ? action('prev', '上一步', 'plain', 'back') : ''}${!single && !last ? action('skip', '跳过', 'plain') : ''}${single ? action('end', '结束，不保存', 'plain') : ''}</div><div class="actions">${single ? action('keep', '存入手记', 'primary', 'book') : `${!last ? action('sum', '查看小结', 'secondary') : ''}${action(last ? 'sum' : 'next', last ? '查看小结' : '下一步', 'primary')}`}</div></div></div>
 <div class="fine">${icon('lock')}本机引导练习 · 非真人对话 · 默认不保存</div></section>`);
}
function angleCards() {
  return angles(session.answers)
    .map((a) => `<div class="angle"><b>${a.title}</b><p>${esc(a.text)}</p></div>`)
    .join('');
}
function notes() {
  return [
    ...(session.earlier || []),
    ...session.steps.map((s, i) => [s.label, session.answers[i].trim()]).filter(([, a]) => a),
  ];
}
function summarize() {
  const s = session;
  const rows = notes();
  if (!rows.length) {
    toast('还没有内容。可以先写一句，或直接退出。');
    return;
  }
  const ideas =
    s.kind === 'review'
      ? `<details class="angles"><summary>换个角度看看</summary><p class="muted">选一个有用的视角就好。这些是预先写好的提示，不是对你的判断。</p>${angleCards()}</details>`
      : '';
  paint(`<section class="wrap narrow">${sessionBar()}<div class="paper"><h1>这次的梳理</h1><p class="hint">这是你写下的内容。可以回去修改，也可以就到这里。</p>
 ${s.answers.map((v, i) => (v.trim() ? `<div class="note"><button data-do="pick:${i}">${esc(s.steps[i].label)} ${icon('edit')}</button><p>${esc(v.trim())}</p></div>` : '')).join('')}
 ${ideas}<div class="actions controls">${action('end', '结束，不保存', 'plain')}${action('resume', '继续梳理')}${action('keep', '存入手记', 'primary', 'book')}</div></div></section>`);
}
function handle(a, b) {
  const opening = $('#opening')?.value.trim() || '';
  switch (a) {
    case 'info':
      return show(
        '这里默认不保存',
        `<p>网页版用本机关键词和预写问题引导整理，不是真人对话，也不调用云端 AI。未主动保存的文字在刷新或退出时丢弃。</p><p>仅当你选择存入手记时才在这个浏览器加密保存。使用共用设备时请谨慎输入。</p><button data-go="privacy" class="secondary">查看隐私设置</button>`,
      );
    case 'close':
      close();
      clearPending();
      return;
    case 'discard':
      return go('home');
    case 'help':
      return help();
    case 'leave':
      return go(nextPage || 'home');
    case 'listen-instead': {
      const earlier =
        session?.steps.flatMap((s, i) =>
          i !== session.i && session.answers[i].trim() ? [[s.label, session.answers[i].trim()]] : [],
        ) || [];
      const value = session ? session.answers[session.i] : opening;
      close();
      launch('listen', value);
      if (earlier.length) {
        session.earlier = earlier;
        stepView();
      }
      return;
    }
    case 'refresh':
      promptIndex = (promptIndex + 1) % prompts.length;
      $('#prompt').textContent = prompts[promptIndex];
      return;
    case 'prompt':
      return launch('moment', opening, prompts[promptIndex]);
    case 'flow':
      return launch(b, opening);
    case 'start':
      return launch(startFor(opening), opening);
    case 'exit':
      return navigate(session.from === 'explore' ? 'explore' : 'home');
    case 'end':
      return navigate('home');
    case 'pick':
      session.i = +b;
      return stepView();
    case 'prev':
      session.i--;
      return stepView();
    case 'resume':
      return stepView();
  }
  if (['next', 'sum', 'keep', 'skip'].includes(a)) {
    const val = session.answers[session.i].trim();
    if (session.answers.some(risk)) return help(true);
    if (finish(val)) {
      go('home');
      toast('本次内容未保存。');
      return;
    }
    if (session.kind !== 'listen' && needsPause(val)) return pause();
    if (a === 'keep')
      return askSave(session.kind, notes(), () => {
        reset();
        current = 'journal';
      });
    if (a === 'sum') return summarize();
    if (a === 'next' && !val) {
      toast('写一点想说的，或选择跳过。');
      return;
    }
    if (a === 'skip' && val) {
      toast('已有文字，选择「下一步」可保留。');
      return;
    }
    session.i++;
    return stepView();
  }
  return vaultAction(a, b);
}
function run(fn) {
  if (!busy()) fn();
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-go],[data-do]');
  if (!el) return;
  run(() => (el.dataset.go ? navigate(el.dataset.go) : handle(...el.dataset.do.split(':'))));
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'answer' && session) session.answers[session.i] = e.target.value;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (e.target.type === 'password') {
    e.preventDefault();
    (modal.open ? modal : main).querySelector('.primary')?.click();
  }
  if (e.target.tagName === 'TEXTAREA' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    main.querySelector('.primary')?.click();
  }
});
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!busy()) {
    close();
    clearPending();
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    lock(false);
    go('home');
  }
});
window.addEventListener('pagehide', () => {
  lock(false);
  go('home');
});
home();
