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
function contact(s){
  /* contacts:false — сервер контакты не собирает, поэтому ничего не обещаем и даём сохранить разбор */
  if (s.contacts === false) return el('div', {}, s.tg ? el('section', {className:'contact'}, el('h2', {textContent:'Разобрать с живым экспертом'}),
      el('p', {textContent:'Эксперт Ангара посмотрит ваши ответы, уточнит детали и предложит, с чего начать. Откроется Telegram: нажмите «Старт», и разбор придёт нашей команде.'}),
      el('a', {className:'btn', href:s.tg, target:'_blank', rel:'noopener', textContent:'Разобрать с живым экспертом'})) : null, el('div', {className:'acts'}, el('button', {type:'button', textContent:'Сохранить или распечатать', onclick(){ print(); }}), el('a', {href:ROOT + 'razbor/', textContent:'Вернуться на сайт'})));
  if (!s.guest) return el('p', {textContent:s.sent ? 'Спасибо! Контакт получили, эксперт свяжется с вами.' : 'Мы свяжемся с вами, чтобы обсудить разбор.'});
  const name = el('input', {id:'nm', maxLength:80, autocomplete:'name'}), tel = el('input', {id:'tel', maxLength:80, placeholder:'+7 … или @имя'}), err = el('p', {className:'err', role:'alert'}), go = el('button', {type:'submit', textContent:'Получить полный разбор'});
  return el('form', {className:'contact', async onsubmit(e){ e.preventDefault(); go.disabled = true; err.textContent = ''; try { chat(await call({act:'contact', name:name.value, contact:tel.value})); } catch (x){ err.textContent = x.message; go.disabled = false; } }},
    el('h2', {textContent:'Обсудить с экспертом'}), el('p', {textContent:'Эксперт Ангара проверит анализ и подготовит полный разбор. Оставьте контакт, иначе ответы удалятся через 7 дней.'}),
    el('label', {htmlFor:'nm', textContent:'Как вас зовут'}), name, el('label', {htmlFor:'tel', textContent:'Телефон или Telegram'}), tel, err, go);
}

function hello(s){
  const ok = el('input', {type:'checkbox', id:'ok'}), err = el('p', {className:'err', role:'alert'});
  const go = el('button', {type:'button', textContent:'Начать разговор', async onclick(){ if (!ok.checked){ err.textContent = 'Поставьте отметку о согласии.'; return; } go.disabled = true; try { chat(await begin()); } catch (e){ err.textContent = e.message; go.disabled = false; } }});
  main.replaceChildren(el('h1', {textContent:'Расскажите, как устроена ваша работа'}), el('p', {textContent:s.hello}),
    el('p', {className:'dim', textContent:'Ответы увидит команда Ангара. Не пишите пароли, номера документов и карт, имена и телефоны ваших клиентов.'}),
    el('label', {className:'check'}, ok, el('span', {}, 'Согласен на ', el('a', {href:ROOT + 'soglasie/', target:'_blank', textContent:'обработку персональных данных'}), s.where ? ' и передачу ответов нейросети' : '')), err, el('div', {className:'acts'}, go), s.guest && s.contacts !== false ? el('p', {className:'dim'}, 'Удобнее поговорить с человеком? ', expert('Связаться с экспертом')) : '');
}
function chat(s, draft = ''){
  const asked = s.msgs.filter(m => m.who === 'agent' && !m.end).length; count.textContent = s.done ? 'Готово' : `Вопрос ${asked}, всего до ${s.max}`;
  const log = el('ol', {className:'log', 'aria-live':'polite'}, ...s.msgs.map(m => el('li', {className:m.who, textContent:m.text})));
  if (s.done && s.preview){ const p = s.preview, line = (b, t) => t ? el('p', {}, el('b', {textContent:b + ' '}), t) : null;
    main.replaceChildren(el('h1', {textContent:'Предварительный анализ'}), el('p', {className:'dim', textContent:(s.where ? 'Его составил ИИ' : 'Он составлен') + ' по вашим ответам. ' + (s.contacts === false ? 'ИИ может ошибаться, проверьте выводы на своём деле. Разбор хранится 7 дней.' : 'Команда Ангара проверит его, уточнит детали и подготовит полный разбор.')}), ...[p.now && el('p', {textContent:p.now})].filter(Boolean),
      el('h2', {textContent:'Что можно автоматизировать'}), el('ol', {className:'ideas'}, ...p.ideas.map(x => el('li', {}, el('h3', {textContent:x.what}), el('p', {textContent:x.how}), line('Останется человеку:', x.human)))),
      ...(p.first ? [el('h2', {textContent:'С чего начать'}), el('p', {textContent:p.first})] : []), contact(s), el('details', {}, el('summary', {textContent:'Показать разговор'}), log)); scrollTo(0, 0); return; }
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
