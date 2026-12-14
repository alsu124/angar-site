// Экран пульта. Ссылка с ключом после «#» — настоящий сайт клиента, без ключа — пример прямо в браузере.
import {FIELDS, propose, apply, undo, view} from '/angar-site/js/pult-agent.mjs';
import {STYLES} from '/angar-site/js/site-agent.mjs';
const key = location.hash.slice(1), $ = id => document.getElementById(id);
const demo = {pult:{history:[], rev:1, draft:null, asks:[]}, site:{name:'Салон «Мята»', offer:'Стрижки и уход рядом с домом', services:'Стрижка женская — 1 800 ₽\nСтрижка мужская — 1 200 ₽\nОкрашивание — от 4 000 ₽\nМаникюр — 1 500 ₽', about:'Это пример. Салон придуман.', steps:'', hours:'Пн–Сб 10:00–20:00', phone:'+7 900 000-00-00', telegram:'', address:'', style:'Светлый'}};
async function api(act, body){
  if (!key){
    const at = new Date().toISOString(); let r = {ok:true};
    if (act === 'plan') return propose(demo, body, at);
    if (act === 'apply') r = apply(demo, body.id, at);
    if (act === 'undo') r = undo(demo, body.rev);
    if (act === 'ask') demo.pult.asks.unshift({at, text:body.text, done:false});
    if (r.ask) throw new Error(r.ask); return view(demo);
  }
  let res; try { res = await fetch('/api/pult' + (act ? '/' + act : ''), {method:act ? 'POST' : 'GET', headers:{'Content-Type':'application/json', 'X-Pult':key}, body:act ? JSON.stringify(body) : undefined}); } catch { throw new Error('Нет связи. Проверь интернет и попробуй ещё раз.'); }
  const j = await res.json(); if (!res.ok) throw new Error(j.error); return j;
}
function el(tag, o = {}, ...kids){ const e = document.createElement(tag); for (const k in o) k in e ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
const changes = L => L.map(c => el('div', {className:'ch'}, el('span', {className:'dim', textContent:c.label}), c.was ? el('span', {className:'was', textContent:c.was}) : null, el('span', {className:'now', textContent:c.now || (c.was ? 'уберём' : '')})));
let S, busy = false;
const frame = el('iframe', {title:'Как выглядит сайт', sandbox:''}), cap = el('p', {className:'dim', role:'status'}), answer = el('div', {className:'col'}), side = el('div', {className:'col'});
const ask = el('textarea', {id:'ask', maxLength:1000, placeholder:'Например: мужская стрижка теперь 1500'}), go = el('button', {className:'main', textContent:'Показать, что изменится', onclick:() => send({text:ask.value})});
function show(html, text){ frame.srcdoc = html; cap.textContent = text; }
async function guard(f){ if (busy) return; busy = true; go.disabled = true; try { await f(); } catch (e){ answer.replaceChildren(el('div', {className:'card', role:'alert'}, el('p', {className:'note', textContent:e.message}))); } finally { busy = false; go.disabled = false; } }
const focus = () => { const h = answer.querySelector('h2'); if (h){ h.tabIndex = -1; h.focus({preventScroll:true}); h.scrollIntoView({block:'nearest'}); } };
function reset(text){ draw(); answer.replaceChildren(...(text ? [el('div', {className:'card'}, el('h2', {textContent:text}))] : [])); show(S.html, 'Сейчас на сайте'); if (text) focus(); }

const send = req => guard(async () => {
  const r = await api('plan', req);
  if (r.changes){
    answer.replaceChildren(el('div', {className:'card hot'}, el('h2', {textContent:'Вот что изменится'}), el('div', {}, changes(r.changes)),
      el('div', {className:'acts'}, el('button', {className:'main', textContent:key ? 'Да, опубликовать' : 'Да, поменять', onclick:() => guard(async () => { S = await api('apply', {id:r.id}); ask.value = ''; reset(key ? 'Готово, сайт обновлён' : 'Готово, пример обновлён'); })}), el('button', {textContent:'Не надо', onclick:() => reset()})),
      el('p', {className:'dim', textContent:'Пока не нажмёшь «Да», сайт не меняется.'})));
    show(r.html, 'Так будет после правки'); return focus();
  }
  show(S.html, 'Сейчас на сайте');
  if (r.unknown){
    answer.replaceChildren(el('div', {className:'card'}, el('h2', {textContent:'Это лучше сделает человек'}), el('p', {className:'dim', textContent:'Сам такую правку не сделаю. Могу передать просьбу специалисту Ангара.'}),
      el('div', {className:'acts'}, el('button', {className:'main', textContent:'Передать специалисту', onclick:() => guard(async () => { S = await api('ask', {text:req.text}); ask.value = ''; reset(key ? 'Передали. Напишем тебе с ответом' : 'В примере никуда не отправляем, но на твоём сайте просьба дойдёт до нас'); })}), el('button', {textContent:'Написать иначе', onclick(){ answer.replaceChildren(); ask.focus(); }}))));
    return focus();
  }
  if (r.field) return knob(r.field, r.ask);
  answer.replaceChildren(el('div', {className:'card'}, el('h2', {textContent:r.ask}), r.options ? el('div', {className:'chips'}, r.options.map(o => el('button', {textContent:o.label, onclick:() => send({text:req.text, pick:o.pick})}))) : null)); focus();
});
function knob(f, text){
  const v = S.site[f] || '', big = ['services','about','steps'].includes(f);
  const inp = f === 'style' ? el('select', {}, Object.keys(STYLES).map(x => el('option', {textContent:x, selected:x === v}))) : el(big ? 'textarea' : 'input', {value:v, ...(big ? {rows:7} : {})});
  answer.replaceChildren(el('div', {className:'card'}, el('h2', {textContent:FIELDS[f]}), text ? el('p', {className:'note', textContent:text}) : null,
    el('label', {}, f === 'services' ? 'По одной в строке: название — цена' : f === 'steps' ? 'По шагу в строке' : 'Как должно быть', inp),
    el('div', {className:'acts'}, el('button', {className:'main', textContent:'Показать, что изменится', onclick:() => send({field:f, value:inp.value})}), el('button', {textContent:'Отмена', onclick:() => reset()}))));
  answer.scrollIntoView({block:'nearest'}); inp.focus();
}
function draw(){
  $('who').textContent = S.site.name; if (key){ $('open').href = S.url; $('open').hidden = false; }
  const last = S.history[0], date = at => new Date(at).toLocaleString('ru-RU', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'});
  side.replaceChildren(
    el('div', {className:'card'}, el('h2', {textContent:'Поменять вручную'}), el('div', {}, Object.keys(FIELDS).map(f => el('button', {className:'knob', onclick:() => knob(f)}, FIELDS[f], el('span', {textContent:(S.site[f] || 'пусто').replace(/\n/g, ', ')}), el('i', {textContent:'изменить'}))))),
    last ? el('div', {className:'card'}, el('h2', {textContent:'Последняя правка'}), el('p', {className:'dim', textContent:date(last.at) + (last.by ? ' · ' + last.by : '')}), el('div', {}, changes(last.changes)),
      el('div', {className:'acts'}, el('button', {textContent:'Вернуть как было', onclick:() => guard(async () => { S = await api('undo', {rev:S.rev}); reset('Вернули как было'); })})),
      S.history.length > 1 ? el('details', {}, el('summary', {textContent:`Раньше: ${S.history.length - 1}`}), S.history.slice(1).map(h => el('div', {}, el('p', {className:'dim', textContent:date(h.at) + (h.by ? ' · ' + h.by : '')}), changes(h.changes)))) : null) : null,
    S.asks.length ? el('div', {className:'card'}, el('h2', {textContent:'Просьбы специалисту'}), el('div', {}, S.asks.slice(0, 10).map(a => el('div', {className:'ch'}, a.text, el('span', {className:'dim', textContent:a.done ? 'сделано' : 'ждёт ответа'}))))) : null);
}
ask.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go.click(); });
addEventListener('hashchange', () => location.reload());
try {
  S = key ? await api('') : view(demo); draw(); show(S.html, 'Сейчас на сайте');
  const hints = ['Подними все цены на 10%', 'Добавь услугу Укладка 1500', 'Сделай сайт тёмным', 'Поменяй часы работы'];
  $('main').replaceChildren(el('div', {className:'col'}, !key ? el('p', {className:'note', textContent:'Это пример: салон придуман, ничего не сохраняется. Попробуй что-нибудь поменять.'}) : null,
    el('h1', {textContent:'Что поменять на сайте?'}), el('div', {className:'card'}, el('label', {htmlFor:'ask'}, 'Напиши своими словами', ask), el('div', {className:'acts'}, go), el('div', {className:'chips', role:'group', ariaLabel:'Примеры просьб'}, hints.map(x => el('button', {textContent:x, onclick(){ ask.value = x; send({text:x}); }})))), answer, side),
    el('div', {className:'col view'}, cap, frame));
} catch (e){ $('main').replaceChildren(el('div', {className:'card', role:'alert'}, el('h2', {textContent:'Пульт не открылся'}), el('p', {className:'dim', textContent:e.message}))); }
