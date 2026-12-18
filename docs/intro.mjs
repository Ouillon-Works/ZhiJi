import { $, action, esc, icon, paint } from './ui.mjs';
import { disciplines, library, sourceKind } from './knowledge.mjs';
const marker = 'zhiji:onboarding:v1';
export const mission =
  '我们最终希望培养的，不是一个越来越擅长分析自己的人，而是一个越来越了解自己、能够爱自己和他人、有能力追求自己的事业，也能自在享受生活的人。';
let finished = false;
let draft = null;
export function firstPage() {
  try {
    finished ||= localStorage.getItem(marker) === '1';
  } catch {
    /* Storage may be disabled. */
  }
  return finished ? 'home' : 'welcome';
}
export function completeIntro() {
  if (finished) return;
  finished = true;
  try {
    localStorage.setItem(marker, '1');
  } catch {
    /* This tab still works without storage. */
  }
}
export function forgetDraft() {
  draft = null;
}
export function backToWriting() {
  const text = draft;
  forgetDraft();
  return text;
}
export function hasDraft() {
  return !!draft?.trim();
}
export function welcome() {
  paint(`<section class="welcome"><div class="frame"><div class="letter">
 <div class="signature">${icon('sprout')} 知己 · 我们的理念</div>
 <h1>好好生活，<br>是一种值得学习的能力。</h1>
 <p>假如 AI 帮你把一天的工作提前两小时做完了，<br class="wide-only">你想怎么过这两个小时？</p>
 <p>也许你想陪家人散散步，做那个惦记了很久的小项目，<br class="wide-only">也许你只想好好睡一觉。</p>
 <div class="actions">${action('tour', `查看使用引导 ${icon('arrow')}`, 'primary')}${action('enter', '直接开始', 'plain')}</div>
 </div></div></section>
 <section class="frame purpose"><img src="./art/boat.svg" alt=""><div><h2>我们为什么做知己</h2>
 <p class="mission">${esc(mission)}</p>
 <p>我们盼着有一天，遇到相似的事，你自己就能拿定主意。那时，少打开几次知己，也很好。</p></div></section>`);
}
const examples = {
  psych: '昨天发出了消息，今天还没收到回复，这是能确认的事。“我做错了”是个猜测。还有什么证据支持它？',
  biology:
    '这几句话没有说你最近睡得怎样，不能把担心归到睡眠上。如果你觉得休息有关系，可以对照一下睡得好的时候。',
  neuro: '等回复时，你有没有频繁地在消息和手头的工作之间切换？如果没有，就不必拿注意力解释这件事。',
  xuan: '借王弼谈“言”和“意”的思路问一句：“我错了”在这里指的是方案有一处疏漏，还是你觉得自己不值得被认可？',
  philosophy: '你能决定要不要再问一句，不能决定对方什么时候回复。这份方案，有没有一个你需要提前说明的期限？',
  buddhism: '等消息已经让人不安了。“都是我的错”又添了一层自责。先承认等得难受，不急着责怪自己。',
  daoism: '是什么在催你马上得到答复？如果离交稿还有几天，也许可以先做手头的事，约个合适的时间再问。',
};
export function sample(k) {
  for (const b of document.querySelectorAll('.example [data-do]'))
    b.setAttribute('aria-pressed', String(b.dataset.do === `sample:${k}`));
  $('#sample').textContent = examples[k];
}
export function walkthrough() {
  draft ??= $('#opening')?.value ?? null;
  paint(`<article class="wrap tutorial"><div class="between heading">${action('principles', '我们的理念', 'plain', 'back')}<span>使用引导</span>${action('enter', '跳过引导', 'plain')}</div>
 <section class="paper"><h1>一件事，可以从几个角度看。</h1><p class="hint">先看一个虚构示例。点下面的视角，看看同一件事还能怎么想。</p>
 <div class="example"><h2>“昨天给同事发了方案，今天还没回。<br class="wide-only">肯定是我做错了。”</h2>
 <div class="actions">${Object.entries(disciplines)
   .map(([k, label]) => action(`sample:${k}`, label, 'plain'))
   .join(
     '',
   )}</div><p aria-live="polite" id="sample"></p><small>示例为预写内容，不会存入你的手记。</small></div>
 <ol class="instructions">
 <li><b>写一小段经历</b><p>在首页写下你想弄明白的事。也可以点「自我探索」，回看人生转折、关系或事业，写完从小结页带到 AI 梳理。</p></li>
 <li><b>决定要不要用 AI</b><p>点「分析这段经历」先看初步拆解。它按规则匹配预写的思路，不用下载模型。想听 AI 的分析，再选视角和本机模型，点「开始 AI 深入分析」。可以补充事实，也可以随时停止。</p></li>
 <li><b>留下有用的，或就到这里</b><p>文字默认不保存。想保留自己的话，再选「存入手记」并确认加密。以后可以从单篇手记点「选片段再分析」。请记好口令，忘记后无法找回。</p></li></ol>
 <div class="actions">${action('enter', `${draft !== null ? '返回首页' : '进入首页'} ${icon('arrow')}`, 'primary')}</div></section></article>`);
  sample('psych');
}
export function sourceList(cards = library) {
  return cards
    .map(
      (c) =>
        `<div class="source"><b>${disciplines[c.group]} · ${esc(c.title)}</b> <small class="meta">${sourceKind[c.group]}</small><p>${esc(c.method)}</p><a href="${esc(c.url)}" target="_blank" rel="noreferrer noopener">${esc(c.source)} ${icon('arrow')}</a></div>`,
    )
    .join('');
}
