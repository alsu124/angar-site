/* разговор клиента с агентом-интервьюером. Ключ лежит после # и на сервер в адресе не попадает */
const ROOT = new URL('..', import.meta.url).pathname;      // сайт может лежать не в корне адреса
let key = location.hash.slice(1); const main = document.getElementById('main'), count = document.getElementById('count');
function el(tag, o = {}, ...kids){ const e = document.createElement(tag); for (const k in o) k in e ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...kids.filter(x => x != null)); return e; }
async function call(body){
  const r = await fetch('/api/razgovor', {method:body ? 'POST' : 'GET', headers:{'Content-Type':'application/json', 'X-Talk':key}, body:body && JSON.stringify(body)});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Не получилось. Попробуйте ещё раз.'); return j; }
const expert = text => el('a', {href:ROOT + '#zayavka', textContent:text});
function stop(text){ count.textContent = ''; main.replaceChildren(el('h1', {textContent:'Разговор не открылся'}), el('p', {className:'dim', textContent:text}), el('p', {}, el('a', {href:ROOT + 'razbor/', textContent:'Начать разбор заново'}), ' или ', expert('связаться с экспертом'))); }
/* с сайта ключ выдаёт сервер, он остаётся в адресе этой вкладки: страницу можно обновить */
async function begin(){ if (key) return call({act:'start', consent:true}); let source = ''; try { source = sessionStorage.getItem('from') || ''; } catch {}
  const r = await call({act:'new', consent:true, source}); key = r.key; history.replaceState(null, '', '#' + key); return call(); }
/* телефон целиком или имя в Telegram: +7 917 123-45-67, 8 917…, @ivan, t.me/ivan */
function goodContact(v){
  const tg = /(?:@|t\.me\/)[a-z]\w{3,31}(?!\w)/i, had = tg.test(v), rest = v.replace(/https?:\/\//i, '').replace(tg, '').replace(/^[\s,;\/]+|[\s,;\/]+$/g, '');
  if (!rest) return had;
  if (!/^\+?[\d\s().-]+$/.test(rest)) return false;
  let d = rest.replace(/\D/g, ''); if (/^(\d)\1+$/.test(d.slice(-10))) return false;
  if (rest[0] === '+' && d[0] !== '7') return d[0] !== '0' && d.length >= 10 && d.length <= 15;
  if (d.length === 11 && /^[78]/.test(d)) d = d.slice(1);
  return d.length === 10 && /^[3489]/.test(d);
}
/* после разбора: заявка уходит в группу команды вместе с разбором, дальше команда пишет сама. Формы нет, пока группа не привязана */
function contact(s){
  const acts = el('div', {className:'acts'}, el('button', {type:'button', className:'ghost', textContent:'Сохранить или распечатать', onclick(){ print(); }}), el('a', {href:ROOT + 'razbor/', textContent:'Вернуться на сайт'}));
  if (!s.contacts) return acts;
  if (s.sent) return el('div', {}, el('section', {className:'contact', role:'status'}, el('h2', {textContent:'Заявка отправлена'}), el('p', {textContent:'Эксперт Ангара посмотрит разбор и сам напишет или позвонит вам.'})), acts);
  const name = el('input', {id:'nm', maxLength:80, autocomplete:'name'}), tel = el('input', {id:'tel', maxLength:80, required:true, placeholder:'+7 … или @имя'}), err = el('p', {className:'err', role:'alert'}), go = el('button', {type:'submit', className:'main', textContent:'Отправить заявку'});
  return el('div', {}, el('form', {className:'contact', noValidate:true, async onsubmit(e){ e.preventDefault(); if (!goodContact(tel.value.trim())){ err.textContent = 'Проверьте контакт: нужен телефон целиком, например +7 917 123-45-67, или имя в Telegram, например @ivan.'; tel.focus(); return; } go.disabled = true; err.textContent = ''; try { chat(await call({act:'contact', name:name.value, contact:tel.value}), '', true); } catch (x){ err.textContent = x.message; go.disabled = false; } }},
    el('h2', {textContent:'Связаться с экспертом'}), el('p', {textContent:'Оставьте контакт, и эксперт Ангара сам свяжется с вами: уточнит детали и предложит, с чего начать. Это бесплатно, разбор отправим вместе с заявкой.'}),
    el('label', {htmlFor:'nm', textContent:'Как вас зовут'}), name, el('label', {htmlFor:'tel', textContent:'Телефон или Telegram'}), tel, err, go), acts);
}

function hello(s){
  const ok = el('input', {type:'checkbox', id:'ok'}), err = el('p', {className:'err', role:'alert'});
  const go = el('button', {type:'button', textContent:'Начать разговор', async onclick(){ if (!ok.checked){ err.textContent = 'Поставьте отметку о согласии.'; return; } go.disabled = true; try { chat(await begin()); } catch (e){ err.textContent = e.message; go.disabled = false; } }});
  main.replaceChildren(el('h1', {textContent:'Расскажите, как устроена ваша работа'}), el('p', {textContent:s.hello}),
    el('p', {className:'dim', textContent:'Ответы увидит команда Ангара. Не пишите пароли, номера документов и карт, имена и телефоны ваших клиентов.'}),
    el('label', {className:'check'}, ok, el('span', {}, 'Согласен на ', el('a', {href:ROOT + 'soglasie/', target:'_blank', textContent:'обработку персональных данных'}), s.where ? ' и передачу ответов нейросети' : '')), err, el('div', {className:'acts'}, go), s.contacts ? el('p', {className:'dim'}, 'Удобнее поговорить с человеком? ', expert('Связаться с экспертом')) : '');
}
function chat(s, draft = '', stay = false){
  const asked = s.msgs.filter(m => m.who === 'agent' && !m.end).length; count.textContent = s.done ? 'Готово' : `Вопрос ${asked}, всего до ${s.max}`;
  const log = el('ol', {className:'log', 'aria-live':'polite'}, ...s.msgs.map(m => el('li', {className:m.who, textContent:m.text})));
  if (s.done && s.preview){ const p = s.preview, line = (b, t) => t ? el('p', {}, el('b', {textContent:b + ' '}), t) : null;
    main.replaceChildren(el('h1', {textContent:'Предварительный анализ'}), el('p', {className:'dim', textContent:(s.where ? 'Его составил ИИ' : 'Он составлен') + ' по вашим ответам. ' + 'ИИ может ошибаться, проверьте выводы на своём деле. Разбор хранится 7 дней.'}), ...[p.now && el('p', {textContent:p.now})].filter(Boolean),
      el('h2', {textContent:'Что можно автоматизировать'}), el('ol', {className:'ideas'}, ...p.ideas.map(x => el('li', {}, el('h3', {textContent:x.what}), el('p', {textContent:x.how}), line('Останется человеку:', x.human)))),
      ...(p.first ? [el('h2', {textContent:'С чего начать'}), el('p', {textContent:p.first})] : []), contact(s), el('details', {}, el('summary', {textContent:'Показать разговор'}), log)); if (stay) document.querySelector('.contact').scrollIntoView({block:'center'}); else scrollTo(0, 0); return; }
  if (s.done){ main.replaceChildren(log, contact(s)); return; }
  const text = el('textarea', {value:draft, maxLength:1500, ariaLabel:'Ваш ответ', placeholder:'Свой ответ'}), err = el('p', {className:'err', role:'alert'});
  const send = async v => { if (!v.trim()) return; [ok, end].forEach(b => b.disabled = true); err.textContent = '';
    const mine = el('li', {className:'client', textContent:v}), wait = el('li', {className:'wait', textContent:s.msgs.length > 12 || v === 'Закончить' ? 'Изучаю ответы, это может занять до минуты…' : 'Думаю…'}); log.append(mine, wait); wait.scrollIntoView({block:'end'});
    try { chat(await call({act:'say', text:v, n:s.msgs.length})); } catch (e){ mine.remove(); wait.remove(); err.textContent = e.message; [ok, end].forEach(b => b.disabled = false); } };
  const ok = el('button', {type:'button', textContent:'Ответить', onclick:() => send(text.value)}), end = el('button', {type:'button', className:'ghost', textContent:'Закончить', onclick(){ if (confirm('Закончить разговор? Ответы, которые вы уже дали, сохранятся.')) send('Закончить'); }});
  const quick = el('div', {className:'quick', role:'group', ariaLabel:'Быстрые ответы'}, ...[...(s.msgs.at(-1).options || []), 'Не знаю'].map(o => el('button', {type:'button', className:'ghost', textContent:o, onclick(){ if (!ok.disabled) send(o); }})));
  text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !ok.disabled && matchMedia('(pointer:fine)').matches){ e.preventDefault(); send(text.value); } };
  main.replaceChildren(log, el('div', {className:'say'}, quick, text, err, el('div', {className:'acts'}, ok, end))); text.focus({preventScroll:true}); log.lastElementChild.scrollIntoView({block:'center'});
}
call().then(s => s.off ? stop('Разбор с ИИ на сайте пока не подключён.') : s.msgs.length ? chat(s) : hello(s)).catch(e => stop(e.message));
