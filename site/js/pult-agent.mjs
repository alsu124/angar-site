// Агент «Пульт»: понимает просьбу клиента и готовит правку его сайта. Правила, не нейросеть.
// Сам ничего не публикует: plan() → клиент видит «было и станет» → apply(). Не понял — спрашивает, а не угадывает.
import {cleanBrief, buildSite, STYLES} from './site-agent.mjs';
export const FIELDS = {services:'Услуги и цены', offer:'Главная фраза', about:'О деле', steps:'Как всё проходит', hours:'Когда работаем', phone:'Телефон', telegram:'Телеграм', address:'Адрес', name:'Название', style:'Вид сайта'};
const DASH = /\s+[—–-]\s+/;
const read = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const [n, ...p] = x.split(DASH); return {name:n, price:p.join(' — ')}; });
const write = L => L.map(x => x.price ? `${x.name} — ${x.price}` : x.name).join('\n');
const low = s => s.toLowerCase().replace(/ё/g, 'е');
const words = s => low(s).match(/[a-zа-я]+|\d+/g) || [];
const money = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
// число, за которым не стоит «мин», «час», «см» и т. п.
const NUM = () => /(\d[\d  ]*(?:[.,]\d+)?)(\s*(?:тыс[а-я]*|т\.?\s?р|к(?![а-я])))?(?!\d)(?!\s*(?:мин|час|ч(?![а-я])|шт|см|мм|кг|мл|дн|ден|раз|лет|год|%|процент))/gi;
const value = (n, k) => { const v = parseFloat(n.replace(/[  ]/g, '').replace(',', '.')); return k ? v * 1000 : v; };
const numbers = s => [...s.matchAll(NUM())].map(m => ({v:value(m[1], m[2]), at:m.index, len:m[0].trimEnd().length})).filter(x => x.v > 0);

// одно слово в разных падежах: «стрижку» и «стрижка»
function same(a, b){
  if (a === b) return true;
  if (/\d/.test(a + b) || Math.min(a.length, b.length) < 4) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return i >= 3 && i >= Math.min(a.length, b.length) - 2 && i >= Math.max(a.length, b.length) - 3;
}
const SKIP = new Set(['для','под','без','или','над','при','про','цена','цену']);
function find(list, text){
  const T = words(text);
  const R = list.map((s, i) => { const W = words(s.name).filter(w => (w.length > 2 || /\d/.test(w)) && !SKIP.has(w)), hit = W.filter(w => T.some(t => same(w, t))).length; return {i, hit, all:W.length}; }).filter(x => x.hit);
  if (!R.length) return [];
  const top = Math.max(...R.map(x => x.hit)), best = R.filter(x => x.hit === top), full = best.filter(x => x.hit === x.all);
  return (full.length === 1 ? full : best).map(x => x.i);
}
function putPrice(old, f){
  const N = numbers(old);
  if (N.length !== 1) return N.length && f.keep ? N.reduceRight((s, x) => s.slice(0, x.at) + money(f(x.v)) + s.slice(x.at + x.len), old) : f.keep ? old : money(f(0)) + ' ₽';
  if (f(N[0].v) === N[0].v) return old;
  return old.slice(0, N[0].at) + money(f(N[0].v)) + old.slice(N[0].at + N[0].len);
}
const after = (t, re) => { const m = re.exec(t); return m ? t.slice(m.index + m[0].length).replace(/^[\s:—–,-]+/, '').replace(/^(?:теперь|на|это)(?=[\s:])[\s:]*/i, '').replace(/^[«"]|[»".]+$/g, '').trim() : ''; };
const up = s => s && s[0].toUpperCase() + s.slice(1);
const ask = (text, extra) => ({ask:text, ...extra});
const open = (field, text) => ask(text || `Открой «${FIELDS[field]}» и впиши, как должно быть.`, {field});

// одна просьба → {set:{поле:значение}} или {ask}
function one(b, text, pick){
  const t = text.trim(), l = low(t), L = read(b.services), clean = t.replace(/^(?:пожалуйста|привет|здравствуйте)[,!.\s]+/i, '');
  const choose = (idx, what) => ask(what, {options:idx.map(i => ({pick:i, label:write([L[i]])}))});
  const which = () => Number.isInteger(pick) && L[pick] ? [pick] : find(L, t);

  let m = /^(?:добавь(?:те)?|добавить|новая)\s+(?:(?:новую|еще|ещё|одну)\s+)*(?:услуг[ауи]\s*)?[:—-]?\s*/i.exec(clean);
  if (m && !/^(?:добавь(?:те)?|добавить)\s+(?:адрес|телефон|номер|телеграм|график|час|режим)/i.test(clean)){
    const rest = clean.slice(m[0].length).trim();
    if (!rest) return ask('Напиши название и цену, например: добавь услугу Укладка 1500');
    if (/фото|картин|видео|отзыв|кнопк|форм[ауы]|карт[ау]|оплат|скидк|акци/i.test(rest) && !numbers(rest).length) return {unknown:true};
    const N = numbers(rest), n = N[N.length - 1];
    let name = n ? rest.slice(0, n.at) : rest, from = /(?:^|\s)от\s*$/i.test(name) ? 'от ' : '';
    name = up(name.replace(/(?:\s+(?:за|от|по|цена|стоит|стоимость)|\s*[—–:,-])+\s*$/i, '').trim());
    if (!name) return ask('Напиши название и цену, например: добавь услугу Укладка 1500');
    if (L.some(x => low(x.name) === low(name))) return ask(`Услуга «${name}» уже есть. Чтобы поменять цену, напиши: ${name.toLowerCase()} теперь 1500`);
    return {set:{services:write([...L, {name, price:n ? `${from}${money(n.v)} ₽` : ''}])}};
  }
  if (/главн[а-я]* фраз|заголов|слоган/.test(l)){ const v = after(t, /(?:главн[а-яё]* фраз[а-яё]*|заголов[а-яё]*|слоган[а-яё]*)/i); return v ? {set:{offer:up(v)}} : open('offer'); }
  if (/(?:^|\s)названи/.test(l) && !/услуг/.test(l)){ const v = after(t, /названи[а-яё]*(?:\s+сайта)?/i); return v ? {set:{name:up(v)}} : open('name'); }
  const st = Object.keys(STYLES).find(s => new RegExp('(?:^|\\s)' + low(s).slice(0, -2)).test(l));
  if (st && /вид|стил|оформ|цвет|фон|тем[ау]|сайт|сдела/.test(l)) return {set:{style:st}};
  if (/(?:^|\s)(?:вид сайта|стиль|оформлени|цвет)/.test(l)) return open('style', 'Есть три вида: светлый, тёмный и спокойный. Выбери здесь.');
  if (/телеграм|телегу|(?:^|\s)тг(?:\s|$)|telegram/.test(l)){ const h = /(?:@|t\.me\/)([a-z]\w{4,31})/i.exec(t) || /\s([a-z]\w{4,31})\s*$/i.exec(t); if (/убери|удали/.test(l)) return {set:{telegram:''}}; return h ? {set:{telegram:h[1]}} : open('telegram'); }
  const tel = /\+?\d[\d\s()-]{8,}\d/.exec(t);
  if (/телефон|номер/.test(l) && !find(L, t).length || tel && /^(?:8|\+?7)/.test(tel[0]) && tel[0].replace(/\D/g, '').length === 11){
    if (/убери|удали/.test(l)) return {set:{phone:''}};
    return tel ? {set:{phone:tel[0].trim()}} : open('phone'); }
  if (/(?:^|\s)адрес|переехал|переезжа/.test(l)){ if (/убери|удали/.test(l)) return {set:{address:''}}; const v = after(t, /адрес[а-яё]*|переехал[а-яё]*|переезжа[а-яё]*/i).replace(/^на\s+/i, ''); return v ? {set:{address:up(v)}} : open('address'); }
  if (/работае[мт]|работаю|режим|график|часы|выходн|закрыт/.test(l) && !numbers(t).some(x => x.v >= 100)){
    const v = after(t, /часы работы|график(?:\s+работы)?|режим(?:\s+работы)?|работаем|работаю|работает/i);
    return /не работа|выходн|закрыт|отпуск/.test(l) || !/\d/.test(v) ? open('hours', 'Часы работы лучше вписать целиком, чтобы не потерять остальные дни.') : {set:{hours:up(v)}}; }
  if (/о нас|о себе|о деле|описани/.test(l)) return open('about');

  if (/^(?:убери|удали|убрать|удалить|уберите|удалите|больше не делаем)/.test(low(clean))){
    const F = which(); if (!F.length) return {unknown:true};
    if (F.length > 1) return choose(F, 'Какую услугу убрать?');
    return {set:{services:write(L.filter((_, i) => i !== F[0]))}};
  }
  const pc = /(\d+(?:[.,]\d+)?)\s*(?:%|процент)/.exec(l), raise = /подними|поднять|повыс|увелич|дороже|прибав/.test(l), cut = /сниз|уменьш|опусти|дешевле|сбав|понизь/.test(l);
  const every = /(?:^|\s)вс[ех]+(?:м|х)?(?=\s)|(?:^|\s)цены(?=\s)/.test(l) && !find(L, t).length, F = every ? L.map((_, i) => i) : which();
  if (pc){
    if (!raise && !cut) return /скидк|акци/.test(l) ? {unknown:true} : ask('Цены поднять или снизить? Напиши, например: подними все цены на 10%');
    if (!F.length) return ask('На какую услугу? Напиши название или «все цены».');
    if (!every && F.length > 1) return choose(F, 'Какую услугу?');
    const k = 1 + (raise ? 1 : -1) * parseFloat(pc[1].replace(',', '.')) / 100;
    if (k <= 0) return ask('Так цена станет нулевой. Проверь процент.');
    const f = v => Math.round(v * k / 10) * 10 || Math.round(v * k); f.keep = true;
    return {set:{services:write(L.map((x, i) => F.includes(i) ? {...x, price:putPrice(x.price, f)} : x))}};
  }
  // числа из названия услуги («массаж 60») ценой не считаем
  const own = F.length === 1 ? words(L[F[0]].name) : [], N = numbers(t).filter(x => !own.includes(String(x.v)));
  if (F.length && N.length){
    if (every) return ask('Одна цена на все услуги? Напиши по одной услуге в строке, например: стрижка 1500');
    if (F.length > 1) return choose(F, 'Какую услугу ты имеешь в виду?');
    if (N.length > 1) return open('services', 'Вижу несколько чисел и не хочу ошибиться. Впиши цену здесь.');
    const n = N[0].v, old = numbers(L[F[0]].price), by = (raise || cut) && /(?:^|\s)на\s*$/.test(l.slice(0, N[0].at)) && old.length === 1 && n < old[0].v / 2;
    const f = v => by ? v + (raise ? n : -n) : n;
    return {set:{services:write(L.map((x, i) => i === F[0] ? {...x, price:putPrice(x.price, f)} : x))}};
  }
  if (F.length && /цен|стоит|стоимость/.test(l)) return ask('Какую цену поставить? Напиши, например: ' + L[F[0]].name.toLowerCase() + ' теперь 1500');
  if (/услуг|прайс|(?:^|\s)цен/.test(l)) return open('services');
  return {unknown:true};
}

// несколько просьб: каждая с новой строки, через «;» или «стрижка 1500, укладка 900»
function parts(b, text){
  const L = read(b.services);
  return text.split(/\n|;/).flatMap(s => { const P = s.split(/,\s+(?:а\s+)?|\s+и\s+/); return P.length > 1 && P.every(x => numbers(x).length && find(L, x).length) ? P : [s]; }).map(x => x.trim()).filter(Boolean);
}
export function diff(a, b){
  const out = [];
  for (const k in FIELDS){
    if ((a[k] || '') === (b[k] || '')) continue;
    if (k !== 'services'){ out.push({label:FIELDS[k], was:a[k] || '', now:b[k] || ''}); continue; }
    const A = read(a.services), B = read(b.services), gone = A.filter(x => !B.some(y => y.name === x.name)), fresh = B.filter(y => !A.some(x => x.name === y.name));
    B.forEach(y => { const x = A.find(x => x.name === y.name); if (x && x.price !== y.price) out.push({label:y.name, was:x.price || 'без цены', now:y.price || 'без цены'}); });
    gone.forEach(x => out.push({label:'Услуга', was:write([x]), now:''})); fresh.forEach(x => out.push({label:'Новая услуга', was:'', now:write([x])}));
    if (!gone.length && !fresh.length && !out.some(o => B.some(y => y.name === o.label))) out.push({label:FIELDS.services, was:a.services, now:b.services});
  }
  return out;
}
/* req: {text, pick} или {field, value} → {changes, next, html} | {ask, options?, field?} | {unknown} */
export function plan(brief, req){
  let next = {...brief};
  if (req.field){
    if (!Object.hasOwn(FIELDS, req.field)) return ask('Такого поля нет.');
    next[req.field] = String(req.value ?? '');
  } else {
    const P = parts(brief, String(req.text || '').slice(0, 1000));
    if (!P.length) return ask('Напиши, что поменять.');
    if (P.length > 10) return ask('Слишком много сразу. Пришли не больше десяти просьб.');
    for (const p of P){
      const r = one(next, p, P.length === 1 ? req.pick : undefined);
      if (!r.set){ if (P.length > 1){ return ask(`Не разобрал строку «${p}». ${r.ask || ''} Ничего не менял.`.replace(/\s+/g, ' '), r.field ? {field:r.field} : {}); } return r; }
      Object.assign(next, r.set);
    }
  }
  const c = cleanBrief(next); if (c.error) return ask(c.error + '. Без этого сайт не соберётся, поэтому ничего не менял.');
  // слишком длинное не обрезаем молча
  const long = Object.keys(FIELDS).find(k => !['telegram','style'].includes(k) && String(next[k] || '').trim().length > (c.brief[k] || '').length);
  if (long) return ask(`Слишком длинно: «${FIELDS[long]}». Сократи, пожалуйста.`);
  const changes = diff(brief, c.brief);
  return changes.length ? {changes, next:c.brief, html:buildSite(c.brief)} : ask('На сайте уже так и есть.');
}

/* Пульт одного сайта: s = {site, pult:{history, rev, draft}}. Одинаково работает на сервере и в примере в браузере. */
export function propose(s, req, id){
  const r = plan(s.site, req); if (!r.changes) return r;
  s.pult.draft = {id, rev:s.pult.rev, next:r.next, changes:r.changes};
  return {id, changes:r.changes, html:r.html};
}
// публикуется ровно то, что клиент видел; если сайт успели поменять, черновик не подходит
export function apply(s, id, at){
  const d = s.pult.draft;
  if (!d || d.id !== id || d.rev !== s.pult.rev) return {ask:'Сайт успел измениться. Повтори просьбу, и я покажу заново.'};
  record(s, d.next, d.changes, at); return {ok:true};
}
export function record(s, next, changes, at, by){
  const p = s.pult; p.history = [{at, changes, before:s.site, ...(by ? {by} : {})}, ...p.history].slice(0, 30);
  s.site = next; p.rev++; p.draft = null;
}
export function undo(s, rev){
  const p = s.pult, h = p.history[0];
  if (!h || rev !== p.rev) return {ask:'Сайт успел измениться. Обнови страницу.'};
  s.site = h.before; p.history = p.history.slice(1); p.rev++; p.draft = null; return {ok:true};
}
export const view = s => ({site:s.site, rev:s.pult.rev, html:buildSite(s.site), history:s.pult.history.map(({at, changes, by}) => ({at, changes, by})), asks:(s.pult.asks || []).map(({at, text, done}) => ({at, text, done}))});
