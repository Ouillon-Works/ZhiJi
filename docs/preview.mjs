import { readAccount, clueLabel } from './reading.mjs';
import { action, esc, icon } from './ui.mjs';

export function preview(text, summary = false) {
  const reading = readAccount(text);
  if (!reading) return '';
  const tag = summary ? 'h2' : 'h1';
  const snippets = reading.quotes
    .map(
      (q) =>
        `<div><small>${clueLabel(q)}</small><q>${esc(q.length > 110 ? q.slice(0, 108) + '…' : q)}</q></div>`,
    )
    .join('');
  return `<section class="${summary ? 'inline-reading' : 'paper'} reading" aria-label="初步拆解">
    <div class="between"><div class="label">${icon('sprout')} 初步拆解</div><span class="meta">本机规则匹配 · 非 AI 生成</span></div>
    <${tag}>${esc(reading.title)}</${tag}>
    <div class="snippets" aria-label="你的原话节选">${snippets}</div>
    <p class="reason">${esc(reading.why)}</p>
    ${branches(reading)}
    ${summary ? '' : `<div class="between reading-foot">${action('ai-revise', '补充或修改原话', 'plain', 'edit')}${action('ai-save', '存入手记', 'plain', 'book')}${action('ai-deeper', `用本机 AI 深入分析 ${icon('down')}`, 'secondary')}</div>`}
  </section>`;
}

export function branches(reading) {
  const choices = reading.options
    .map(
      ([label, next]) =>
        `<details><summary>${esc(label)}${icon('down')}</summary><p>${esc(next)}</p></details>`,
    )
    .join('');
  return `<div class="fork"><b>${esc(reading.ask)}</b><p class="meta">点开看看，不同答案会怎样影响下一步。选项不存档，也不交给 AI。</p>${choices}</div>`;
}
