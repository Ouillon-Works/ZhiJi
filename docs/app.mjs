import {
  firstPage,
  completeIntro,
  forgetDraft,
  backToWriting,
  hasDraft,
  mission,
  welcome,
  walkthrough,
  sample,
  sourceList,
} from './intro.mjs';
import { preview } from './preview.mjs';
import { beginAI, cancelAI, clearAI, aiAction, aiText } from './ai.mjs';
import { risk, finish, needsPause, flows, startFor, angles } from './guide.mjs';
import {
  journal,
  lock,
  askSave,
  vaultAction,
  selectedExcerpts,
  hasVault,
  accountPanel,
  accountDialog,
  selectAccount,
  forgetAccount,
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
 <div class="between write-actions"><div class="actions">${action('start', '自主梳理', 'plain')}${action('ai-start', `按规则拆解 ${icon('arrow')}`, 'primary')}</div></div></div>
 </div></div></section>
 <section class="frame ways"><div class="section-title"><h2>换个方式开始</h2><button data-do="flow:listen" class="plain">只想说说，不做分析 ${icon('arrow')}</button></div><div class="cards">${cards}</div>
 <section class="inspiration"><div class="label">${icon('sun')}今日一问</div><p id="prompt">${prompts[promptIndex]}</p><div class="actions">${action('refresh', '换一题', 'plain', 'refresh')}${action('prompt', '写一写', 'plain')}</div></section></section>`,
    'home',
  );
}
function explore() {
  paint(
    `<div class="frame interior"><div class="intro"><h1>自我探索</h1><p>选个话题，随时可以跳过。</p></div><div class="topic-grid">${categories.map(([key, p]) => `<button class="topic" data-do="flow:${key}">${image(p)}<div><h2>${flows[key].name}</h2><p>${flows[key].intro}</p></div>${icon('arrow')}</button>`).join('')}</div><div class="inspiration"><p>不想从过去聊起？也可以从今天开始。</p>${action('flow:review', '复盘一件事', 'secondary', 'edit')}</div></div>`,
    'explore',
  );
}
function about() {
  paint(
    `<article class="wrap narrow story"><h1>好好生活，是一种值得学习的能力。</h1><div class="landscape"></div><p>假如有一天，AI 帮你把一天的工作提前两小时做完了，你想怎么过这两个小时？</p><p>也许你想接孩子放学，和他慢慢走回家。也许你终于有空做那个惦记了好几年的小项目。也许你只想睡一觉。</p><p>还有一种可能：工作做得更快了，你却一点也没能早下班。</p><p>知己关心这几种答案。我们愿意听你说遇到了什么，也想知道，什么样的日子你愿意再过一次。</p><p class="mission">${esc(mission)}</p><h2>你不欠知己一份作业</h2><p>这里没有连续打卡和幸福分数。你可以跳过任何问题，随时离开。等你不再需要打开这里，也很好。</p><h2>知己怎样陪你想一件事？</h2><p>我们把工作分给五个环节：研究资料、倾听经历、综合分析、回到生活、保护隐私和安全。默认使用本机模型，也可以选择自定义接口，没有五位老师在背后读你的文字。</p><p>「按规则拆解」先按原话匹配预写的思路，点开不同答案，可以比较下一步。选择模型后，AI 会结合你的原话和所选视角的读书笔记生成回答。科学研究不能直接解释一个人。魏晋玄学、佛教和道教作为可选的理解方式，不做预测。模型可能误解你，也可能说错。任何时候，你都可以更正或离开。</p>
 <details class="angles"><summary>查看知识库与原始出处</summary><p class="muted">这里是我们对原文的理解，不是临床结论，也不代表整个学派。模型只拿到选中视角的资料卡，不用你的记录训练。我们每月检索公开研究书目，待人工核对后才会更新资料卡。点击出处会打开外部网站。</p>${sourceList()}</details>
 <h2>使用前，请知道这些</h2><p>「自主梳理」和「自我探索」使用预写问题。你可以把小结带到 AI 页面，核对后再决定是否分析。知己是供成年人使用的自助预览版，尚未经过临床评估。没有真人咨询师，不提供诊断、治疗或专业咨询。</p><p>遇到紧急危险请立即联系当地紧急服务。这里无人值守，也不能代你呼救。</p><div class="actions">${offline ? '<span class="meta">正在使用本地版</span>' : `<a class="plain" rel="noreferrer" target="_blank" href="https://github.com/Ouillon-Works/ZhiJi/releases/latest">下载本地版 ${icon('arrow')}</a>`}</div><p class="meta">知己 · Ouillon Works · 0.3.1</p></article>`,
    'about',
  );
}
function privacy() {
  paint(
    `<section class="wrap narrow story"><h1>隐私设置</h1><p>是否留下文字，由你决定。</p>${accountPanel()}<p>账号只区分当前设备上的手记库，不会跨设备同步。共用设备请退出账号并关闭其他标签页。</p><div class="paper"><div class="label">${icon('lock')}本机手记 · ${isOpen() ? '已解锁' : hasVault() ? '已锁定' : '尚未创建'}</div><p>只有你选择并确认保存的文字才写入浏览器。请使用独立的长口令加密，忘记后无法找回。解锁后闲置 5 分钟自动锁定，离开手记页或切到后台也会锁定。</p><div class="actions"><button class="secondary" data-go="journal">我的手记</button>${hasVault() ? action('wipe', '清空本机手记', 'plain danger') : ''}</div></div>
 <h2>临时内容</h2><p>规则和本机模型不上传正文。选择自定义接口后，只有逐次确认的文字才会发给该服务。${offline ? '当前为本地文件版，AI 模型需单独下载。' : '访问网页版时会向托管方 GitHub Pages 请求网页资源，托管方可能记录 IP 等访问数据。'}刷新或离开页面会丢弃未保存的输入；练习时请注意周围环境。</p>
 <h2>AI 和使用引导</h2><p>自定义接口直接接收密钥、模型名、分析模板和你核对的当前文字，可能留存请求或计费。测试连接只发送密钥、模型名与固定问候。知己不将密钥写入本机存储，退出本次梳理后清除。初步拆解在本机按规则匹配。使用本机模型时，你点击「开始 AI 深入分析」后，本页才加载推理程序。所选模型在设备上运行，只接收你在这次 AI 梳理中写下的文字和相应的资料卡。只有你从手记中勾选并带到分析页的片段才会参与分析。外部服务的数据处理以其政策为准。退出会释放本次分析内容，不删除你下载的模型文件。主动访问魔搭下载模型或打开原文时，外部网站会接收相应的访问请求。</p><p>浏览器另记一个“已进入首页”的标记，方便下次跳过引导。它不含输入内容，清空手记不会删掉这个标记。</p>
 <h2>本机加密的边界</h2><p>加密不能保护已经解锁的屏幕、受损的设备或不可信的浏览器扩展。输入法、浏览器同步和系统功能也可能处理文字。${offline ? '移动、重命名文件或换用浏览器后，手记可能无法读取，请提前导出备份。' : '本站与该组织其他 Pages 网站共享浏览器来源，建议使用独立浏览器配置或下载本地版。'}不要写入姓名、地址等身份信息。</p>
 <h2>备份与删除</h2><p>在“我的手记”中解锁后可导出加密备份。清除浏览器数据、隐私浏览结束或设备丢失均可能导致手记丢失。可在未创建手记的浏览器导入备份。删除仅影响本机网站数据，已下载的文件需自行删除。</p></section>`,
    'privacy',
  );
}
function reset() {
  forgetDraft();
  clearAI();
  session = null;
  nextPage = '';
  clearPending();
}
function go(where) {
  if (modal.open) close();
  if (where !== 'journal' && isOpen()) lock(false);
  reset();
  current = where;
  if (where === 'account') {
    current = 'journal';
    journal();
    return accountDialog();
  }
  if (where === 'settings-ai') {
    current = 'home';
    return handle('ai-settings');
  }
  ({ home, welcome, explore, about, privacy, journal, walkthrough })[where]();
}
function navigate(where) {
  if (where === 'home') completeIntro();
  if (
    !hasDraft() &&
    !aiText() &&
    !editing() &&
    !session?.answers.some((x) => x?.trim()) &&
    !$('#opening')?.value.trim()
  )
    return go(where);
  cancelAI();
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
  return `<div class="between heading">${action('exit', s.from === 'explore' ? '返回探索' : '退出', 'plain', 'back')}<span>${esc(s.name)}</span></div>`;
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
 ${!['listen', 'moment'].includes(s.kind) ? preview(rows.map(([, v]) => v).join('\n'), true) : ''}
 ${ideas}
 <div class="to-ai"><p class="muted">想让 AI 结合你的原话再分析？先把回答合成一段，核对后再选择模型。这里只带走你的文字，不带走提示。</p>${action('ai-start', '带到 AI 梳理', 'plain', 'sprout')}</div>
 <div class="actions controls">${action('end', '结束，不保存', 'plain')}${action('resume', '继续梳理')}${action('keep', '存入手记', 'primary', 'book')}</div></div></section>`);
}
function handle(a, b) {
  const opening = $('#opening')?.value.trim() || '';
  if (a === 'settings') {
    show('设置', `<div class="setting-list">
      ${[['tour','使用引导'], ['ai','AI 设置'], ['privacy','隐私设置'], ['help','帮助'], ['account','账号'], ['about','关于知己']]
        .map(([key, name]) => action('setting:' + key, name + icon('arrow'), 'setting-item')).join('')}
    </div>`, 'settings-dialog');
    modal.querySelector('.setting-item').focus();
    return;
  }
  if (a === 'setting') {
    close();
    if (b === 'help') return handle('help');
    if (b === 'ai' && $('#ai-page')) return aiAction('ai-settings');
    if (b === 'ai' && $('#opening')) return handle('ai-settings');
    if (b === 'tour' && $('#opening')) return walkthrough();
    if (b === 'tour' && $('.tutorial')) return;
    return navigate(({ ai: 'settings-ai', tour: 'walkthrough', account: 'account', privacy: 'privacy', about: 'about' })[b]);
  }
  if (a === 'ai-start' || a === 'ai-settings') {
    const text = session
      ? notes()
          .map(([, v]) => v)
          .join('\n')
      : opening;
    if (text.length > 4000) return toast('内容较长，请先挑一段经历，或把小结存入手记。');
    const started = beginAI(text, {
      pause,
      end: () => {
        go('home');
        toast('本次内容未保存。');
      },
      manual: (text) => {
        clearAI();
        launch(startFor(text), text);
      },
      save: (notes) =>
        askSave(
          'review',
          notes,
          () => {
            reset();
            current = 'journal';
          },
          { ownTake: true },
        ),
    });
    if (started) session = null;
    if (started && a === 'ai-settings') aiAction(a);
    return;
  }
  if (a.startsWith('ai-')) return aiAction(a);
  switch (a) {
    case 'select-account':
      return selectAccount();
    case 'sign-out':
      forgetAccount();
      go('home');
      toast('已退出，此标签页中的临时文字已清除');
      return;
    case 'bring-excerpts': {
      const text = selectedExcerpts();
      if (!text) return;
      go('home');
      $('#opening').value = text;
      $('#opening').focus();
      toast('手记已锁定。核对好这段原话，再点「按规则拆解」。');
      return;
    }
    case 'sample':
      return sample(b);
    case 'principles':
      return welcome();
    case 'enter': {
      const text = backToWriting();
      completeIntro();
      go('home');
      if (text !== null) $('#opening').value = text;
      return;
    }
    case 'close':
      close();
      clearPending();
      return;
    case 'discard':
      return go('home');
    case 'help':
      cancelAI();
      return help();
    case 'leave':
      return go(nextPage || 'home');
    case 'listen-instead': {
      const earlier =
        session?.steps.flatMap((s, i) =>
          i !== session.i && session.answers[i].trim() ? [[s.label, session.answers[i].trim()]] : [],
        ) || [];
      const value = session ? session.answers[session.i] : aiText() || opening;
      clearAI();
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
  if (e.target.closest('.provider')) return;
  if (e.target.type === 'password') {
    e.preventDefault();
    (modal.open ? modal : main).querySelector('.primary')?.click();
  }
  if (e.target.tagName === 'TEXTAREA' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    (modal.open ? modal : main).querySelector('.primary')?.click();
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
    go(firstPage());
  }
});
window.addEventListener('pagehide', () => {
  forgetAccount();
  go(firstPage());
});
go(firstPage());


// A hardware keyboard leaves the usable viewport intact. Keep navigation visible then.
const viewport = window.visualViewport;
if (viewport) {
  let fullHeight = viewport.height;
  function updateKeyboard() {
    const typing = document.activeElement?.matches('textarea, input:not([type=checkbox]):not([type=file])');
    if (!typing) fullHeight = viewport.height;
    const covered = typing && fullHeight - viewport.height > 120;
    document.documentElement.classList.toggle('keyboard-visible', !!covered);
    if (covered && !modal.open) {
      const field = document.activeElement;
      const rect = field.getBoundingClientRect();
      if (rect.bottom > viewport.offsetTop + viewport.height || rect.top < viewport.offsetTop)
        field.scrollIntoView({block:'center', behavior:'instant'});
    }
  }
  viewport.addEventListener('resize', updateKeyboard);
  document.addEventListener('focusin', updateKeyboard);
  document.addEventListener('focusout', () => requestAnimationFrame(updateKeyboard));
}
