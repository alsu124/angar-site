/* ==================== React ==================== */
(function(){
  const root = document.getElementById('root');
  function fail(msg){
    root.innerHTML = '<div style="padding:120px 26px;max-width:640px;margin:0 auto">' +
      '<h2 style="font-family:var(--display);font-size:34px;font-weight:300;margin-bottom:14px">Страница не загрузилась</h2>' +
      '<p style="color:var(--sand-dim)">' + msg + '</p></div>';
  }
  window.addEventListener('error', function(e){
    if (!root.firstChild) fail('Ошибка: ' + (e.message || 'неизвестно'));
  });
  if (!window.React || !window.ReactDOM){ fail('Не загрузилась библиотека React.'); return; }

  const {useState, useEffect, useLayoutEffect, useMemo, useRef, createElement: h, Fragment} = React;

  /* ---- кино-скролл: 4 кадра, плавный движок на rAF ---- */
  // четыре согласованных кадра, один вечер: фасад → коридор → студия → кабинет
  // первый блок — видео, дальше кадры
  // ролик как последовательность кадров — одинаково работает на компьютере и телефоне
  const SEQ = [];
  const MUSIC = '/img/music.mp3';
  const IS_MOBILE = (window.innerWidth < 900 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  const HERO_SRC = IS_MOBILE ? '/img/hero_mobile.mp4' : '/img/hero_desktop.mp4';
  const IMG = ['/img/top.jpg','/img/corridor.jpg','/img/lounge.jpg','/img/studio.jpg','/img/lab.jpg'];
  const VID_RANGE = [0.00, IS_MOBILE ? 1.06 : 0.40];
  const RANGE = [[0.38,0.56],[0.53,0.70],[0.67,0.82],[0.79,0.93],[0.90,1.02]];
  const PANELS = [[0,0.08],[0.12,0.20],[0.26,0.34],[0.42,0.50],[0.58,0.65],[0.72,0.79],[0.86,0.93],[0.96,1.01]];

  /* ссылка внутри сайта: обычный адрес, но без перезагрузки */
  const BASE = '';   // подставляет build.mjs, если сайт лежит не в корне адреса
  const here = function(){ return location.pathname.indexOf(BASE) === 0 ? location.pathname.slice(BASE.length) || '/' : location.pathname; };
  function Link(props){
    const p = Object.assign({}, props, {onClick:function(e){
      if (props.onClick) props.onClick(e);
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); props.go(props.href, props.topic);
    }});
    delete p.go; delete p.topic; p.href = BASE + props.href;
    return h('a', p);
  }
  function findPage(path){
    const clean = path.replace(/index\.html$/, '').replace(/\/?$/, '/');
    return PAGES.find(function(p){ return p.path === clean; }) || null;
  }
  const roomPath = function(i){ return PAGES[i].path; };

  function smooth(x){ x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); }

  function Stage(props){
    const [act, setAct] = useState(0);
    const layerRefs = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];
    const canvasRef = useRef(null);
    const imgsRef = useRef([]);
    const hintRef = useRef(null);

    useEffect(function(){
      const stage = document.getElementById('stage');
      let hintSeen = false;
      let target = 0, cur = 0, raf = 0, lastAct = -1, lastFrame = -1;

      // предзагрузка кадров
      const cv = canvasRef.current;
      if (cv){
        if (cv.tagName === 'CANVAS'){ cv.width = 1600; cv.height = 900; }
        imgsRef.current = SEQ.map(function(src, i){
          const im = new Image();
          im.onload = function(){
            if (i === 0){
              const ctx = cv.getContext('2d');
              const s = Math.max(cv.width / im.width, cv.height / im.height);
              ctx.drawImage(im, (cv.width - im.width*s)/2, (cv.height - im.height*s)/2, im.width*s, im.height*s);
            }
          };
          im.src = src;
          return im;
        });
      }

      const vEl = canvasRef.current;
      if (vEl){
        vEl.muted = true;                              // видео всегда без звука, звук — только у музыки
        const pr = vEl.play(); if (pr && pr.catch) pr.catch(function(){});
      }

      function read(){
        const rect = stage.getBoundingClientRect();
        const total = stage.offsetHeight - window.innerHeight;
        target = Math.min(1, Math.max(0, -rect.top / total));
      }
      function tick(){
        cur += (target - cur) * 0.09;                 // инерция — движение тянется за скроллом
        const p = cur;

        // кадр ролика по прогрессу скролла
        const cv = canvasRef.current;
        if (cv && imgsRef.current.length){
          const vp = Math.min(1, Math.max(0, p / VID_RANGE[1]));
          const idx = Math.min(imgsRef.current.length - 1, Math.round(vp * (imgsRef.current.length - 1)));
          if (idx !== lastFrame){
            lastFrame = idx;
            const img = imgsRef.current[idx];
            if (img && img.complete){
              const ctx = cv.getContext('2d');
              const cw = cv.width, ch = cv.height;
              const s = Math.max(cw / img.width, ch / img.height);
              const w = img.width * s, hh = img.height * s;
              ctx.drawImage(img, (cw - w) / 2, (ch - hh) / 2, w, hh);
            }
          }
          const vo = p < VID_RANGE[1] - 0.03 ? 1
                   : Math.max(0, 1 - (p - (VID_RANGE[1] - 0.03)) / 0.03);
          cv.style.opacity = vo.toFixed(3);
        }
        for (let i = 0; i < RANGE.length; i++){
          const el = layerRefs[i].current; if (!el) continue;
          const from = RANGE[i][0], to = RANGE[i][1];
          const FADE = 0.10;                          // длинный мягкий кроссфейд
          let op;
          if (p < from - FADE) op = 0;
          else if (p < from) op = smooth((p - (from - FADE)) / FADE);
          else if (p < to - FADE) op = 1;
          else op = 1 - smooth((p - (to - FADE)) / FADE);
          const local = Math.min(1, Math.max(0, (p - from) / (to - from)));
          el.style.opacity = op.toFixed(3);
          el.style.transform = 'scale(' + (1.02 + local * 0.24).toFixed(4) + ')';
        }
        if (hintRef.current){ if (p > 0.02) hintSeen = true; hintRef.current.style.opacity = hintSeen ? 0 : 1; }


        let a = -1;
        for (let i = 0; i < PANELS.length; i++)
          if (p >= PANELS[i][0] && p < PANELS[i][1]) a = i;
        if (a !== lastAct){ lastAct = a; setAct(a); }

        raf = requestAnimationFrame(tick);
      }
      window.addEventListener('scroll', read, {passive:true});
      window.addEventListener('resize', read);
      read(); cur = target; tick();
      return function(){
        cancelAnimationFrame(raf);
        window.removeEventListener('scroll', read);
        window.removeEventListener('resize', read);
      };
    }, []);

    return h('section', {className:'stage', id:'stage'},
      h('div', {className:'sticky', 'data-mode': props.mode},
        h('video', {ref:canvasRef, className:'shot vid', src:HERO_SRC, poster:'/img/hero_poster.jpg', autoPlay:true, muted:true, loop:true, 'aria-hidden':true, playsInline:true, preload:'auto', style:{opacity:1, zIndex:0, objectFit:'cover', width:'100%', height:'100%'}}),
        RANGE.map(function(r, i){
          return h('div', {key:i, ref:layerRefs[i], className:'shot', style:{
            backgroundImage:'url(' + IMG[i] + ')', opacity:0, zIndex: i + 1}});
        }),
        h('div', {className:'shade'}),
        h('div', {className:'grain'}),
        h('div', {className:'panels'},
          h('div', {className:'panel p-hero' + (act === 0 ? ' on' : '')},
            h('div', {className:'inner'},
              h('h1', {className:'title'}, 'ANGAR'),
              h('p', {className:'lede'}, 'Ангар посреди долины, где из искусственного интеллекта делают продукты и деньги. Казань.'),
              h('div', {className:'hero-cta'},
                h(Link, {className:'btn', href:'/#zadachi', go:props.go, tabIndex:act === 0 ? 0 : -1}, 'Выбрать задачу'),
                h(Link, {className:'btn ghost', href:'/razbor/', go:props.go, tabIndex:act === 0 ? 0 : -1}, 'Разобрать мой бизнес')),
              h('div', {className:'hero-meta'},
                h('div', null, h('b', null, '12'), ' кабинетов под одной крышей'),
                h('div', null, h('b', null, '60'), ' профессий, которым мы делаем ИИ'),
                h('div', null, h('b', null, '3'), ' прямых эфира в неделю')
              )
            )
          ),
          h('div', {className:'panel p-mid' + (act === 1 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Место'),
              h('h2', {className:'mid-h'}, 'Это не онлайн-школа из ниоткуда'),
              h('p', {className:'mid-p'}, 'Настоящее здание, куда можно приехать и посмотреть глазами.')
            )
          ),
          h('div', {className:'panel p-mid' + (act === 2 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Крыша снята'),
              h('h2', {className:'mid-h'}, 'Двенадцать кабинетов под одной крышей'),
              h('p', {className:'mid-p'}, 'Лаборатория, студия, класс, веб, медиа, школа. В каждом горит свет и кто-то работает.')
            )
          ),
          h('div', {className:'panel p-mid' + (act === 3 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Внутри'),
              h('h2', {className:'mid-h'}, 'Через стекло видно, кто чем занят'),
              h('p', {className:'mid-p'}, 'Заглядывай в любой кабинет. Через стену от тебя сидит тот, кого ты искал месяц.')
            )
          ),
          h('div', {className:'panel p-mid' + (act === 4 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Вечер'),
              h('h2', {className:'mid-h'}, 'Работа заканчивается, разговоры — нет'),
              h('p', {className:'mid-p'}, 'Бар в конце зала. Здесь чаще всего и собираются команды.')
            )
          ),
          h('div', {className:'panel p-mid' + (act === 5 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Студия'),
              h('h2', {className:'mid-h'}, 'Три эфира в неделю, прямо отсюда'),
              h('p', {className:'mid-p'}, 'Камеры стоят в зале. Не нужно верить на слово — включаешь и смотришь.')
            )
          ),
          h('div', {className:'panel p-mid' + (act === 6 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Кабинет'),
              h('h2', {className:'mid-h'}, 'Один длинный стол и те, кто за ним'),
              h('p', {className:'mid-p'}, 'Здесь собирают решения под конкретный бизнес.')
            )
          ),
          h('div', {className:'panel p-cta' + (act === 7 ? ' on' : '')},
            h('div', {className:'inner'},
              h('p', {className:'label'}, 'Дверь открыта'),
              h('h2', {className:'mid-h', style:{marginBottom:'22px'}}, 'Заходи внутрь'),
              h(Link, {className:'btn', href:'/#zayavka', go:props.go}, 'Оставить заявку')
            )
          )
        ),
      )
    );
  }

  function Band(props){
    return h('div', {className:'band', style:{backgroundImage:'url(' + (props.src || IMG[2]) + ')'}},
      h('div', {className:'veil'}),
      h('div', {className:'cap'},
        h('p', {className:'label', style:{marginBottom:'10px'}}, props.label || 'Вечер в ангаре'),
        h('h2', {style:{fontSize:'clamp(24px,3vw,40px)', fontWeight:300, maxWidth:'20ch'}},
          props.title || 'Работа заканчивается, разговоры — нет')
      )
    );
  }

  function Nav(props){
    const [open, setOpen] = useState(false);
    const items = [['/#zadachi','Задачи'],['/#try','С чего начать'],['/#put','Как работаем'],['/keysy/','Клиенты · кейсы · люди'],['/#rooms','Кабинеты'],['/#prof','Кому это нужно'],['/#efir','Эфиры'],['/#soobshchestvo','Сообщество'],['/razbor/','Разбор бизнеса'],['/vstupit/','Вступить · как войти']];
    function shut(){ setOpen(false); }
    const go = props.go;
    return h('nav', {className:'nav'},
      h(Link, {className:'brand', href:'/', go:go, onClick:shut}, 'ANGAR'),
      h('div', {className:'nav-links'},
        items.map(function(it){ return h(Link, {key:it[0], href:it[0], go:go, onClick:shut}, it[1]); }),
        h(Link, {className:'btn', href:'/#zayavka', go:go, onClick:shut, topic:'Бесплатная экспресс-диагностика'}, 'Бесплатная диагностика')
      ),
      h('button', {className:'burger' + (open ? ' x' : ''), 'aria-label':'Меню', 'aria-expanded':open,
        onClick:function(){ setOpen(!open); }}, h('i'), h('i'), h('i')),
      h('div', {className:'menu' + (open ? ' on' : '')},
        items.map(function(it){ return h(Link, {key:it[0], href:it[0], go:go, onClick:shut}, it[1]); }),
        h(Link, {className:'mbtn', href:'/#zayavka', go:go, onClick:shut, topic:'Бесплатная экспресс-диагностика'}, 'Бесплатная диагностика')
      )
    );
  }

  function SectionHead(label, title, text){
    return h('div', {className:'head'},
      h('p', {className:'label'}, label), h('h2', null, title), h('p', null, text));
  }

  function lessonInfo(){ return LESSON.time + ' · ' + (LESSON.price || 'цена уточняется'); }
  function LessonButtons(props){
    return h('div', {className:'pair'}, LESSON.formats.map(function(f){
      return h(Link, {className:'btn ghost', key:f, href:'/#zayavka', go:props.go,
        topic:'Научиться: ' + props.about + '. Занятие ' + LESSON.time + ', ' + f.charAt(0).toLowerCase() + f.slice(1)}, f);
    }));
  }

  function Tasks(props){
    const [dir, setDir] = useState(TASKS[0].name), [q, setQ] = useState('');
    // слова без окончаний: «переводы» находит «перевести»
    const low = function(x){ return x.toLowerCase().replace(/ё/g, 'е'); };
    const W = low(q).split(/[^a-zа-я0-9]+/).filter(function(w){ return w.length > 1; }).map(function(w){ return w.length > 5 ? w.slice(0, Math.max(4, w.length - 3)) : w.length > 4 ? w.slice(0, -1) : w; });
    const found = W.length ? TASKS.map(function(d){ return {name:d.name, list:d.list.filter(function(x){ const t = ' ' + low(x.t + ' ' + x.skills.join(' ')).replace(/[^a-zа-я0-9]+/g, ' '); return W.every(function(w){ return t.indexOf(' ' + w) >= 0; }); })}; }).filter(function(d){ return d.list.length; })
      : TASKS.filter(function(d){ return d.name === dir; });
    const n = found.reduce(function(a, d){ return a + d.list.length; }, 0);
    return h('section', {className:'section', id:'zadachi'}, h('div', {className:'wrap'},
      SectionHead('Круг задач', 'Что можно поручить Ангару', 'Одному человеку или целой команде. Нажми на похожую задачу, и она попадёт в заявку.'),
      h('div', {className:'field tsearch'}, h('label', {htmlFor:'tq'}, 'Что нужно сделать'),
        h('input', {id:'tq', type:'search', value:q, maxLength:80, placeholder:'Например, ролик, меню, отчёт', onChange:function(e){ setQ(e.target.value); }})),
      W.length ? null : h('div', {className:'opts tdirs', role:'group', 'aria-label':'Направление'}, TASKS.map(function(d){
        return h('button', {type:'button', className:'opt', key:d.name, 'aria-pressed':dir === d.name, onClick:function(){ setDir(d.name); }}, d.name); })),
      h('p', {className:'dim tnote', role:'status'}, W.length ? (n ? 'Нашлось: ' + plural(n, 'задача', 'задачи', 'задач') : 'Такой задачи в списке нет, но это не значит, что её нельзя сделать.')
        : dir === TASKS[0].name ? 'Несколько людей работают на один результат, а ты общаешься с одним ответственным.' : ''),
      found.map(function(d){ return h('div', {className:'tgroup', key:d.name}, W.length ? h('h3', null, d.name) : null, h('div', {className:'tlist'}, d.list.map(function(x){
        return h(Link, {key:x.t, href:'/#zayavka', go:props.go, topic:'Моя задача: ' + x.t}, x.t); }))); }),
      W.length && !n ? h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Моя задача: ' + q.trim()}, 'Отправить свою задачу') : null,
      h('p', {className:'draft', style:{marginTop:'26px'}}, 'Людей подбираем под задачу. Если подходящего пока нет, скажем сразу.'),
      h('div', {className:'formats doors'},
        h('div', {className:'fmt hot'}, h('h3', null, 'Собрать команду'), h('p', {className:'dim'}, 'Есть проект, для которого мало одного человека. Выбери, кто нужен, а ответственный будет один.'),
          h(Link, {className:'btn', href:'/komanda/', go:props.go}, 'Кто мне нужен')),
        h('div', {className:'fmt'}, h('h3', null, 'Попасть в команду'), h('p', {className:'dim'}, 'Умеешь снимать, рисовать, писать или собирать ботов? Отметь навыки и посмотри, в каких проектах ты пригодишься.'),
          h(Link, {className:'btn ghost', href:'/komanda/#specialist', go:props.go}, 'Где я пригожусь'))),
      h('div', {className:'step2'}, h('div', null, h('h3', null, 'Не знаешь, с чего начать?'), h('p', {className:'dim'}, 'Ответь на шесть вопросов о деле. Покажем, что стоит отдать первым, сколько это стоит и кто нужен.')),
        h(Link, {className:'btn', href:'/razbor/', go:props.go}, 'Разобрать мой бизнес'))));
  }

  function Try(props){
    return h('section', {className:'section', id:'try'},
      h('div', {className:'wrap'},
        SectionHead('Бесплатные уроки', 'Реши одну задачу прямо сейчас',
          'Без регистрации, заявки и знаний про ИИ. Выбери то, что болит сейчас.'),
        h('div', {className:'step2 hook'},
          h('div', null, h('p', {className:'label'}, '1 минута · бесплатно'), h('h3', null, 'Сколько денег съедает рутина'),
            h('p', {className:'dim'}, 'Выбери дело и укажи часы. Увидишь сумму в месяц и честный ответ, стоит ли отдавать это машине.')),
          h(Link, {className:'btn', href:'/rutina/', go:props.go}, 'Посчитать')),
        h('div', {className:'formats'},
          PAGES.filter(function(p){ return p.type === 'try'; }).map(function(p){
            const t = TRY[p.i];
            return h(Link, {className:'fmt try', key:p.path, href:p.path, go:props.go},
              h('p', {className:'label'}, t.time), h('h3', null, t.name), h('p', {className:'dim'}, t.text),
              h('span', {className:'more'}, 'Попробовать →'));
          })
        ),
        h('div', {className:'step2'},
          h('div', null,
            h('p', {className:'label'}, lessonInfo()),
            h('h3', null, 'Хочешь научиться делать такое сам?'),
            h('p', {className:'dim'}, LESSON.name + ': берём твою задачу и решаем её с ИИ вместе. Выбери, как удобнее.')),
          h(LessonButtons, {go:props.go, about:'практическое занятие'})
        )
      )
    );
  }

  function TryPage(props){
    const t = props.item, box = useRef(null);
    const [st, setSt] = useState('');
    function copy(){
      const manual = function(){
        const r = document.createRange(); r.selectNodeContents(box.current);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        setSt('Текст выделен — скопируй его вручную.');
      };
      if (!navigator.clipboard){ manual(); return; }
      navigator.clipboard.writeText(t.prompt).then(function(){ setSt('Скопировано. Теперь вставь в нейросеть.'); }, manual);
    }
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h(Link, {className:'back', href:'/#try', go:props.go}, '← все бесплатные задачи'),
      h('p', {className:'label', style:{marginBottom:'14px'}}, 'Бесплатно · ' + t.time),
      h('h1', null, t.name),
      h('p', {className:'sub'}, t.text + ' Понадобится: ' + t.need.charAt(0).toLowerCase() + t.need.slice(1) + '.'),
      h('div', {className:'cols'},
        h('div', {className:'blk'}, h('h3', null, 'Что делать'),
          h('ol', {className:'steps'}, t.steps.map(function(s){ return h('li', {key:s}, s); }))),
        h('div', {className:'blk'}, h('h3', null, 'Готовый запрос'),
          h('div', {className:'prompt', ref:box, tabIndex:0}, t.prompt),
          h('button', {className:'btn', type:'button', onClick:copy}, 'Скопировать запрос'),
          h('p', {className:'note ok', role:'status', style:{textAlign:'left', marginTop:'10px', minHeight:'18px'}}, st))),
      h('h2', {className:'next'}, 'Получилось? Что дальше'),
      h('div', {className:'formats'},
        h('div', {className:'fmt hot'}, h('h3', null, 'Пусть работает само'), h('p', {className:'dim'}, t.make),
          h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Сделайте мне: ' + t.short}, 'Сделайте мне')),
        h('div', {className:'fmt'}, h('p', {className:'label'}, lessonInfo()), h('h3', null, 'Хочу научиться'),
          h('p', {className:'dim'}, t.learn + ' ' + LESSON.name + ' на твоей задаче.'),
          h(LessonButtons, {go:props.go, about:t.short})))
    ));
  }

  function Start(props){
    return h('section', {className:'section', id:'start'},
      h('div', {className:'wrap'},
        SectionHead('Шаг 1 · быстрый старт', 'Начни с одной простой вещи',
          'Выбери, что нужно, и как тебе удобнее: сделать самому по уроку, вместе с тьютором или отдать нам.'),
        h('div', {className:'formats'},
          QUICK.map(function(q){
            return h('div', {className:'fmt', key:q.name},
              h('h3', null, q.name), h('p', {className:'dim'}, q.text), h('p', {className:'dim'}, q.need),
              h('div', {className:'ways'}, q.free && h(Link, {className:'way free', href:q.free[0], go:props.go}, h('span', null, h('b', null, 'Попробовать самому'), h('small', null, q.free[1])), h('em', null, 'Бесплатно')), waysOf(q).map(function(w){
                return h(Link, {className:'way', key:w.name, href:'/#zayavka', go:props.go, topic:w.topic},
                  h('span', null, h('b', null, w.name), h('small', null, w.sub)), h('em', null, rub(w.price)));
              })));
          })
        ),
        h('div', {className:'step2'},
          h('div', null, h('p', {className:'label'}, 'Большой пакет'), h('h3', null, SITE_AGENT.name),
            h('ul', {className:'plain'}, SITE_AGENT.list.map(function(x){ return h('li', {key:x}, x); })),
            h('p', {className:'dim'}, 'Если нужна просто страница по шаблону, хватит варианта «Сайт-страница» выше.')),
          h('div', {className:'buy'}, h('div', {className:'price'}, rub(SITE_AGENT.price), h('small', null, SITE_AGENT.days)),
            h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Сделайте мне: ' + SITE_AGENT.name}, 'Обсудить'),
            h('a', {className:'btn ghost', href:'/pult/'}, 'Попробовать пульт'))),
        h('div', {className:'step2'},
          h('div', null,
            h('p', {className:'label'}, 'Шаг 2 · разбор бизнеса'),
            h('h3', null, 'Не знаешь, что автоматизировать?'),
            h('p', {className:'dim'}, 'Ответь на шесть вопросов о том, как всё устроено сейчас. Сразу увидишь варианты решений, примерную цену и сроки.')),
          h(Link, {className:'btn', href:'/razbor/', go:props.go}, 'Разобрать мой бизнес')
        ),
        h('p', {className:'draft'}, 'Цены и сроки черновые — уточним после разговора.')
      )
    );
  }

  /* два пути: разобрать здесь с ИИ или сразу к человеку. Прежние шесть вопросов с ценой остаются третьей ссылкой */
  function RazborPage(props){
    const [quiz, setQuiz] = useState(false), [bot, setBot] = useState(LEADS);
    /* диалог с ИИ показываем только там, где отвечает его сервер */
    useEffect(function(){ serverStatus().then(function(s){ if (s.msgs && !s.off) setBot(true); }); }, []);
    if (quiz) return h(Razbor, {go:props.go, back:function(){ setQuiz(false); }});
    const start = function(){ setQuiz(true); };
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h(Link, {className:'back', href:'/', go:props.go}, '← на главную'),
      h('h1', null, 'Разобрать мой бизнес'),
      h('p', {className:'sub'}, 'Выбери, как удобнее. Оба варианта бесплатные.'),
      h('div', {className:'formats'},
        h('div', {className:'fmt hot'}, h('p', {className:'label'}, 'Прямо сейчас'), h('h3', null, 'Разбор здесь, с ИИ'),
          h('p', {className:'dim'}, bot ? 'ИИ-помощник задаст до 14 коротких вопросов о работе и сразу покажет, что можно автоматизировать.' : 'Шесть вопросов о деле. В конце увидишь варианты решений, примерную цену и сроки.'),
          bot ? h('a', {className:'btn', href:BASE + '/razgovor/'}, 'Начать разбор') : h('button', {type:'button', className:'btn', onClick:start}, 'Начать разбор')),
        h('div', {className:'fmt'}, h('p', {className:'label'}, 'С человеком'), h('h3', null, 'Связаться с экспертом'),
          h('p', {className:'dim'}, 'Оставь контакт. Эксперт Ангара созвонится, расспросит о деле и предложит, с чего начать.'),
          h(Link, {className:'btn ghost', href:'/#zayavka', go:props.go, topic:'Разбор бизнеса с экспертом. Моё дело: '}, 'Связаться с экспертом'))),
      bot ? h('p', {className:'dim', style:{marginTop:'24px'}}, 'Нужна только примерная цена? ', h('button', {type:'button', className:'btn ghost', style:{display:'block', marginTop:'12px'}, onClick:start}, 'Ответить на шесть вопросов')) : null));
  }
  function Razbor(props){
    const [n, setN] = useState(0);
    const [a, setA] = useState({});
    const [residents, setResidents] = useState([]), [mode, setMode] = useState('');
    const top = useRef(null);
    const q = QUESTIONS[n];
    useEffect(function(){ fetch('/api/residents').then(function(r){ return r.ok ? r.json() : []; }).then(setResidents, function(){}); }, []);
    useEffect(function(){ if (top.current) top.current.focus({preventScroll:true}); window.scrollTo({top:0, behavior:'instant'}); }, [n]);

    function put(v){ const x = Object.assign({}, a); x[q.id] = v; setA(x); }
    function pick(o){
      if (q.type === 'one'){ put(o); return; }
      const cur = a[q.id] || [];
      if (cur.indexOf(o) >= 0) put(cur.filter(function(x){ return x !== o; }));
      else if (!q.max || cur.length < q.max) put(cur.concat(o));
    }
    const back = h('button', {className:'back', type:'button', onClick:function(){ setN(n - 1); }}, '← назад');

    if (!q){
      const plan = estimate(a);
      const skills = plan.reduce(function(s, p){ return s.concat(p.easy.skills, p.full.skills); }, [])
        .filter(function(s, i, all){ return all.indexOf(s) === i; });
      const found = pickTeam(skills, residents), people = found.team;
      const sum = ['Дело: ' + a.biz, 'команда: ' + a.team, 'клиенты: ' + a.channels.join(', '), 'учёт: ' + a.tools.join(', '),
        'часов в неделю: ' + a.hours, 'задачи: ' + plan.map(function(p){
          return p.pain + ' (просто ' + rub(p.easy.price) + ', полностью ' + rub(p.full.price) + ')'; }).join('; ')].join('. ');
      const card = function(label, v, hot){
        return h('div', {className:'fmt' + (hot ? ' hot' : '')},
          h('p', {className:'label'}, label), h('h3', null, v.name), h('p', {className:'dim'}, 'Делает: ' + (v.by || 'специалист').toLowerCase()),
          h('div', {className:'price', style:{marginTop:'auto'}}, rub(v.price), h('small', null, v.days)),
          v.systems && v.systems.length ? h('p', {className:'dim'}, 'В цене связь с тем, что уже есть: ' + v.systems.join(', ')) : null,
          h('p', {className:'dim'}, 'Кто нужен: ' + v.skills.join(', ')),
          v.quick === undefined ? null : h(Link, {className:'more2', href:'/#start', go:props.go}, 'Дешевле: научиться самому, от ' + rub([QUICK[v.quick].ways[0]])));
      };
      return h('div', {className:'page'}, h('div', {className:'wrap'}, back,
        h('h1', {ref:top, tabIndex:-1}, 'Вот что можно сделать'),
        h('p', {className:'sub'}, 'Начни с первого простого варианта: он быстрее и дешевле. Полный понадобится, если простой приживётся.'),
        plan.map(function(p, i){
          return h('section', {className:'plan', key:p.pain},
            h('h2', null, (i + 1) + '. ' + p.pain),
            p.self ? h('p', {className:'selfdo'}, 'Можно начать самому, бесплатно: ', h(Link, {href:selfHref(p.self), go:props.go}, p.self)) : null,
            h('div', {className:'formats'}, card(i === 0 ? 'Просто · начни с этого' : 'Просто', p.easy, i === 0), card('Полностью', p.full)));
        }),
        h('section', {className:'plan'}, h('h2', null, 'Кто сделает'),
          people.length ? h('div', {className:'formats'}, people.map(function(m){
            return h(m.who.url ? 'a' : 'div', Object.assign({className:'fmt', key:m.who.name}, m.who.url ? {href:m.who.url, target:'_blank', rel:'noopener'} : {}),
              h('h3', null, m.who.name), h('p', {className:'dim'}, 'Возьмёт на себя: ' + m.takes.join(', ')),
              h('p', {className:'dim'}, [m.proven.length ? 'Уже делал похожее' : '', m.who.price].filter(Boolean).join(' · ')));
          }), found.missing.length ? h('p', {className:'dim'}, 'Ещё подберём человека на: ' + found.missing.join(', ') + '.') : null) : h('p', {className:'dim'}, 'Куратор подберёт резидента Ангара по навыкам и похожим проектам: ' + skills.join(', ') + '.')),
        h('p', {className:'draft', style:{marginBottom:'22px'}}, 'Это примерный расчёт по твоим ответам, а не предложение цены. Точная сумма — после разговора.'),
        h('p', {className:'label', id:'m-l'}, 'Как удобнее работать'),
        h('div', {className:'opts', role:'group', 'aria-labelledby':'m-l', style:{margin:'12px 0 24px'}}, MODES.filter(function(m){ return m.id !== 'Стать исполнителем'; }).map(function(m){
          return h('button', {type:'button', className:'opt', key:m.id, 'aria-pressed':mode === m.id, onClick:function(){ setMode(mode === m.id ? '' : m.id); }}, m.id); })),
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:sum + (mode ? '\nФормат: ' + mode + '.' : '')}, 'Отправить этот разбор')
      ));
    }

    const v = a[q.id], ready = q.type === 'text' ? !!(v && v.trim()) : !!(v && v.length);
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      n ? back : h('button', {className:'back', type:'button', onClick:props.back}, '← назад'),
      h('p', {className:'label', style:{marginBottom:'14px'}}, 'Вопрос ' + (n + 1) + ' из ' + QUESTIONS.length),
      h('h1', {ref:top, tabIndex:-1, id:'q'}, q.q),
      h('form', {className:'quiz', onSubmit:function(e){ e.preventDefault(); if (ready) setN(n + 1); }},
        q.type === 'text'
          ? h('input', {key:q.id, value:v || '', maxLength:120, 'aria-labelledby':'q', placeholder:q.hint, onChange:function(e){ put(e.target.value); }})
          : h(Fragment, null, q.hint ? h('p', {className:'dim'}, q.hint) : null,
              h('div', {className:'opts', role:'group', 'aria-labelledby':'q'}, q.options.map(function(o){
                const on = q.type === 'one' ? v === o : (v || []).indexOf(o) >= 0;
                return h('button', {type:'button', key:o, className:'opt', 'aria-pressed':on,
                  disabled:!on && !!q.max && (v || []).length >= q.max, onClick:function(){ pick(o); }}, o);
              }))),
        h('button', {className:'btn', type:'submit', disabled:!ready}, n === QUESTIONS.length - 1 ? 'Показать варианты' : 'Дальше')
      )
    ));
  }

  function Rooms(props){
    return h('section', {className:'section', id:'rooms'},
      h('div', {className:'wrap'},
        SectionHead('Кабинеты', 'Что происходит за стенами',
          'Двенадцать кабинетов под одной крышей. Ты не покупаешь курс — ты покупаешь доступ к людям, которые каждый день что-то делают руками.'),
        h('div', {className:'rooms'},
          ROOMS.map(function(r, i){
            return h(Link, {className:'room', key:r[0], href:roomPath(i), go:props.go},
              h('em', null, r[0]), h('h3', null, r[1]), h('p', null, r[2]),
              h('span', {className:'more'}, 'Зайти →'));
          })
        )
      )
    );
  }

  function Professions(props){
    const cats = ['Все'].concat(Object.keys(DATA));
    const [active, setActive] = useState('Все');
    const items = active === 'Все'
      ? Object.keys(DATA).reduce(function(a,k){
          return a.concat(DATA[k].map(function(it){ return [it[0], it[1], k]; })); }, [])
      : DATA[active].map(function(it){ return [it[0], it[1], active]; });

    return h('section', {className:'section', id:'prof'},
      h('div', {className:'wrap'},
        SectionHead('Кому это нужно', 'Найди свою профессию в списке',
          'Искусственный интеллект давно не про айтишников. Нажми на своё дело — покажем, что именно можем сделать для тебя и твоего бизнеса: как он возьмёт на себя рутину, автоматизирует процессы и освободит тебе вечера.'),
        h('div', {className:'tabs', role:'tablist'},
          cats.map(function(c){
            return h('button', {key:c, className:'tab', role:'tab', 'aria-selected': active === c,
              onClick:function(){ setActive(c); }}, c);
          })
        ),
        h('div', {className:'grid-prof'},
          items.map(function(it){
            return h(Link, {className:'prof', key:it[0], href:'/professii/' + slug(it[0]) + '/', go:props.go},
              h('b', null, it[0]), h('span', null, it[1]));
          })
        ),
        h('p', {className:'count'}, items.length + ' направлений — список открытый, своё дело можно вписать в заявке')
      )
    );
  }

  function Formats(props){
    return h('section', {className:'section', id:'formats'},
      h('div', {className:'wrap'},
        SectionHead('Как войти', 'Четыре двери в ангар',
          'Приехать и работать внутри среди своих. Смотреть онлайн из любого города. Отучиться и собрать портфолио. Или прийти со своей задачей и уйти с готовым решением.'),
        h('div', {className:'formats'},
          FORMATS.map(function(f){
            return h('div', {className:'fmt' + (f[4] ? ' hot' : ''), key:f[0]},
              h('h3', null, f[0]),
              h('div', {className:'price'}, f[1], h('small', null, f[2])),
              h('ul', null, f[3].map(function(li){ return h('li', {key:li}, li); })));
          })
        ),
        h('div', {className:'pair', style:{marginTop:'26px'}}, h(Link, {className:'btn', href:'/vstupit/', go:props.go}, 'Выбрать дверь и вступить')),
        h('p', {className:'draft'}, 'Цифры черновые — поставим финальные, когда посчитаем аренду и загрузку зала.')
      )
    );
  }

  function Efir(){
    return h('section', {className:'section', id:'efir'},
      h('div', {className:'wrap'},
        SectionHead('Эфиры', 'Всё видно вживую',
          'Эфиры идут по понедельникам, средам и пятницам. Приходят люди самых разных профессий и показывают, какие задачи решают здесь и сейчас. Не нужно верить на слово — включаешь и смотришь. А ещё из ангара каждую неделю выходят новые мини-продукты, и это тоже видно в эфире.'),
        h('div', {className:'efir'},
          h('div', null,
            STEPS.map(function(s){
              return h('div', {className:'step', key:s[0]},
                h('em', null, s[0]), h('div', null, h('b', null, s[1]), h('span', null, s[2])));
            })
          ),
          h('div', null,
            h('p', {className:'label', style:{marginBottom:'14px'}}, 'Кто приходит в гости'),
            h('p', {style:{color:'var(--sand-dim)', marginBottom:'24px', fontWeight:300}},
              'Стоматолог, автосалон, флорист, юрист, владелец кофейни. Рассказывают, что у них поменялось после внедрения, и во сколько это обошлось. Без продаж со сцены.'),
            h('p', {className:'label', style:{marginBottom:'14px'}}, 'Как попасть в эфир'),
            h('p', {style:{color:'var(--sand-dim)', fontWeight:300}},
              'Оставь заявку и напиши, чем занимаешься. Разберём твою задачу прямо на камеру — бесплатно, а решение останется тебе.')
          )
        )
      )
    );
  }

  const LEADS = SITE.leadsOn || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  /* формы включаются сами там, где сервер бота отвечает и группа команды привязана */
  let status = null;
  function serverStatus(){ return status || (status = fetch('/api/razgovor').then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; })); }
  function useLeads(){
    const [on, setOn] = useState(LEADS);
    useEffect(function(){ if (!LEADS) serverStatus().then(function(s){ if (s.contacts) setOn(true); }); }, []);
    return on;
  }
  /* откуда пришёл: ссылка вида /?from=rolik-1 или utm_source */
  function source(){ try { return sessionStorage.getItem('from') || ''; } catch(e){ return ''; } }
  (function(){
    const q = new URLSearchParams(location.search), v = q.get('from') || [q.get('utm_source'), q.get('utm_content')].filter(Boolean).join('/');
    if (v) try { sessionStorage.setItem('from', v.slice(0, 60)); } catch(e){}
  })();

  /* список с сервера: null — грузится, false — ошибка */
  function useList(url){
    const [list, setList] = useState(null);
    useEffect(function(){ fetch(url).then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(setList).catch(function(){ setList(false); }); }, []);
    return list;
  }
  function ListPage(props){
    const l = props.list, emb = props.embedded;
    return h('div', {className:emb ? 'hub-part' : 'page'}, h('div', {className:emb ? '' : 'wrap'},
      h(emb ? 'h2' : 'h1', null, props.title), h('p', {className:'sub'}, props.text), props.top || null,
      l === null ? h('p', {className:'dim', role:'status'}, 'Загружаем…')
        : l === false ? h('p', {className:'dim', role:'status'}, 'Не получилось загрузить. Обнови страницу.')
        : l.length ? props.children : h('div', {className:'step2'}, h('div', null, h('h3', null, props.empty), h('p', {className:'dim'}, props.emptyText)),
            h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:props.topic}, props.btn))));
  }
  function plural(n, a, b, c){ const d = n % 10, e = n % 100; return n + ' ' + (d === 1 && e !== 11 ? a : d > 1 && d < 5 && (e < 12 || e > 14) ? b : c); }

  function PeoplePage(props){
    const all = useList('/api/residents'), [dir, setDir] = useState('');
    const d = DIRECTIONS.find(function(x){ return x.name === dir; });
    const list = all && d ? all.filter(function(r){ return r.skills.some(function(s){ return d.skills.indexOf(s) >= 0; }); }) : all;
    return h(ListPage, {embedded:props.embedded, list:list, go:props.go, title:'Люди Ангара', text:'Снимают видео, пишут музыку, рисуют, проектируют дома, собирают сайты и ботов. Здесь только те, чью работу мы видели сами.',
      top:h('div', {className:'opts', role:'group', 'aria-label':'Направление', style:{marginBottom:'34px'}}, [''].concat(DIRECTIONS.map(function(x){ return x.name; })).map(function(n){
        return h('button', {type:'button', className:'opt', key:n, 'aria-pressed':dir === n, onClick:function(){ setDir(n); }}, n || 'Все'); })),
      empty:d ? 'Здесь пока никого' : 'Собираем первую команду',
      emptyText:d ? 'Расскажи, кто нужен, и мы поищем среди тех, кого знаем.' : 'Скоро здесь появятся люди, за которых мы готовы поручиться. Хочешь быть среди первых?',
      topic:d ? 'Ищу человека: ' + dir : 'Хочу стать резидентом', btn:d ? 'Найти человека' : 'Хочу в резиденты'},
      list && h('div', {className:'formats'}, list.map(function(r){
        return h('article', {className:'fmt person', key:r.name + r.photo},
          r.photo ? h('img', {src:r.photo, alt:r.name, loading:'lazy'}) : h('div', {className:'noface', 'aria-hidden':true}, r.name.charAt(0)),
          h('h3', null, r.name), r.about ? h('p', {className:'dim'}, r.about) : null,
          r.skills.length ? h('p', {className:'dim'}, 'Умеет: ' + r.skills.join(', ')) : null,
          r.works.length ? h('div', {className:'works'}, r.works.map(function(w, k){ return h('a', {key:w, href:w, target:'_blank', rel:'noopener', 'aria-label':'Открыть работу ' + (k + 1)}, h('img', {src:w, alt:'', loading:'lazy'})); })) : null,
          r.projects.length ? h('ul', null, r.projects.slice(0, 3).map(function(p, k){ return h('li', {key:k}, p.url ? h('a', {className:'more2', href:p.url, target:'_blank', rel:'noopener'}, p.name) : p.name); })) : null,
          h('p', {className:'label'}, [r.done ? plural(r.done, 'заказ сдан', 'заказа сдано', 'заказов сдано') : '', r.free ? 'берёт заказы' : 'сейчас без мест', r.price].filter(Boolean).join(' · ')),
          r.url ? h('a', {className:'more2', href:r.url, target:'_blank', rel:'noopener'}, 'Посмотреть все работы') : null,
          h(Link, {className:'btn ghost', href:'/#zayavka', go:props.go, topic:'Хочу поработать с человеком: ' + r.name}, 'Обсудить задачу'));
      })));
  }
  /* Клиенты, кейсы и люди — одна страница с вкладками */
  const HUB = [['klienty','Наши клиенты'],['keysy','Истории клиентов'],['lyudi','Люди Ангара']];
  function HubPage(props){
    const first = (location.hash || '').slice(1), [tab, setTab] = useState(HUB.some(function(x){ return x[0] === first; }) ? first : props.start || 'klienty');
    const pick = function(t){ setTab(t); history.replaceState(null, '', '#' + t); };
    return h('div', {className:'page hub'}, h('div', {className:'wrap'},
      h('h1', null, 'Клиенты, кейсы и люди'),
      h('p', {className:'sub'}, 'Что уже работает у наших клиентов, их истории и люди, которые это делают.'),
      h('div', {className:'opts', role:'tablist', 'aria-label':'Раздел', style:{marginBottom:'30px'}}, HUB.map(function(x){
        return h('button', {type:'button', role:'tab', className:'opt', key:x[0], 'aria-selected':tab === x[0], 'aria-pressed':tab === x[0], onClick:function(){ pick(x[0]); }}, x[1]); }))),
      tab === 'klienty' ? h(Examples, {go:props.go, embedded:true})
        : h('div', {className:'wrap'}, tab === 'keysy' ? h(CasesPage, {go:props.go, embedded:true}) : h(PeoplePage, {go:props.go, embedded:true})));
  }
  function CasesPage(props){
    const list = useList('/api/cases');
    return h(ListPage, {embedded:props.embedded, list:list, go:props.go, title:'Что было и что стало', text:'Задачи настоящих людей. Показываем только с их согласия.',
      empty:'Снимаем первые истории', emptyText:'Скоро покажем задачи первых клиентов: что было, что сделали и что изменилось. Твоя может стать одной из них.', topic:'Хочу стать кейсом Ангара', btn:'Рассказать о задаче'},
      list && list.map(function(c, i){
        return h('article', {className:'case', key:i},
          c.photo ? h('img', {src:c.photo, alt:c.who || c.title, loading:'lazy'}) : null,
          h('div', null, c.who ? h('p', {className:'label'}, c.who) : null, h('h2', null, c.title),
            h('div', {className:'ba'}, h('div', null, h('b', null, 'Было'), h('p', null, c.before)), h('div', null, h('b', null, 'Стало'), h('p', null, c.after))),
            c.quote ? h('blockquote', null, '«' + c.quote + '»') : null,
            c.url ? h('a', {className:'more2', href:c.url, target:'_blank', rel:'noopener'}, 'Смотреть интервью') : null));
      }));
  }

  /* Команда: собрать под проект или войти специалистом */
  function TeamPage(props){
    const [join, setJoin] = useState(location.hash === '#specialist'), projects = TASKS[0].list;
    const [task, setTask] = useState(projects[0].t), [own, setOwn] = useState(''), [need, setNeed] = useState(projects[0].skills), [can, setCan] = useState([]);
    const all = useList('/api/residents') || [], flip = function(list, s){ return list.indexOf(s) >= 0 ? list.filter(function(x){ return x !== s; }) : list.concat(s); };
    const role = function(s){ return ROLES[s] || s; };
    const skills = function(val, set){ return h('div', {className:'sgroups'}, DIRECTIONS.map(function(d){
      return h('div', {key:d.name, role:'group', 'aria-label':d.name}, h('p', {className:'dim'}, d.name), h('div', {className:'opts'}, d.skills.map(function(s){
        return h('button', {type:'button', className:'opt', key:s, 'aria-pressed':val.indexOf(s) >= 0, onClick:function(){ set(flip(val, s)); }}, s); }))); })); };
    const order = ALL_SKILLS.filter(function(s){ return need.indexOf(s) >= 0; }), mine = ALL_SKILLS.filter(function(s){ return can.indexOf(s) >= 0; });
    const team = pickTeam(order, all).team, who = function(s){ const m = team.find(function(x){ return x.takes.indexOf(s) >= 0; }); return m ? m.who.name : ''; };
    const name = task || own.trim(), fits = [];
    TASKS.forEach(function(d){ d.list.forEach(function(x){ if (x.skills.length > 1 && x.skills.some(function(s){ return mine.indexOf(s) >= 0; })) fits.push(x); }); });
    fits.sort(function(a, b){ const n = function(x){ return x.skills.filter(function(s){ return mine.indexOf(s) >= 0; }).length; }; return (b.skills.length > 2) - (a.skills.length > 2) || n(b) - n(a); });
    const door = function(v, t){ return h('button', {type:'button', className:'opt', 'aria-pressed':join === v, onClick:function(){ setJoin(v); }}, t); };
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h('h1', null, join ? 'Попади в команду' : 'Собери команду'),
      h('p', {className:'sub'}, join ? 'Отметь, что умеешь, и увидишь, где ты пригодишься и кто будет рядом.' : 'Выбери проект и людей. Разговариваешь с одним ответственным, он ведёт остальных.'),
      h('div', {className:'opts', role:'group', 'aria-label':'Что хочешь сделать', style:{marginBottom:'34px'}}, door(false, 'Собрать команду'), door(true, 'Попасть в команду')),
      h('div', {className:'maker'}, join ? h(Fragment, null,
        h('div', {className:'mform'}, h('p', {className:'label'}, 'Что ты умеешь'), skills(can, setCan)),
        h('div', {className:'fmt hot sum'}, !mine.length ? h('p', {className:'dim', role:'status'}, 'Отметь хотя бы один навык, и здесь появятся проекты.') : h(Fragment, null,
          h('p', {className:'label', role:'status'}, fits.length ? 'Ты пригодишься здесь' : 'Можно брать задачи в одиночку'),
          fits.slice(0, 5).map(function(x){ const me = x.skills.filter(function(s){ return mine.indexOf(s) >= 0; }), rest = x.skills.filter(function(s){ return mine.indexOf(s) < 0; });
            return h('div', {className:'fit1', key:x.t}, h('b', null, x.t), h('span', null, 'Твоя часть: ' + me.join(', ')), rest.length ? h('span', {className:'dim'}, 'Рядом: ' + rest.map(role).join(', ').toLowerCase().replace('crm', 'CRM').replace('3d', '3D').replace('ии-', 'ИИ-')) : null); }),
          h('p', {className:'dim'}, 'Это примеры проектов, а не открытые заказы. Настоящие предложим, когда куратор посмотрит твои работы.'),
          h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу в команду как специалист\nУмею: ' + mine.join(', ') + '\nМои работы (ссылки): '}, 'Хочу в команду'),
          h(Link, {className:'more2', href:'/#format', go:props.go}, 'Пока не умею, но хочу научиться')))) : h(Fragment, null,
        h('div', {className:'mform'}, h('p', {className:'label'}, 'Что делаем'),
          h('div', {className:'opts'}, projects.map(function(x){ return h('button', {type:'button', className:'opt', key:x.t, 'aria-pressed':task === x.t, onClick:function(){ setTask(x.t); setNeed(x.skills); }}, x.t.split(':')[0]); }),
            h('button', {type:'button', className:'opt', 'aria-pressed':!task, onClick:function(){ setTask(''); setNeed(guessSkills(own)); }}, 'Свой проект')),
          task ? null : h('div', {className:'field'}, h('label', {htmlFor:'t-own'}, 'Опиши своими словами'), h('textarea', {id:'t-own', rows:3, maxLength:400, value:own, placeholder:'Например, ролик с музыкой и страница для нового товара',
            onChange:function(e){ const v = e.target.value, was = guessSkills(own); setOwn(v); setNeed(guessSkills(v).concat(need.filter(function(s){ return was.indexOf(s) < 0; })).filter(function(s, i, L){ return L.indexOf(s) === i; })); }})),
          h('details', {open:!task}, h('summary', null, 'Добавить или убрать людей'), skills(need, setNeed))),
        h('div', {className:'fmt hot sum'}, h('p', {className:'label', role:'status'}, order.length ? 'Твоя команда: ' + plural(order.length, 'роль', 'роли', 'ролей') : 'Твоя команда'),
          order.length ? h('ul', {className:'roster'}, order.map(function(s){ return h('li', {key:s}, h('b', null, role(s)), h('span', {className:'dim'}, who(s) || 'подберём')); })) : h('p', {className:'dim'}, 'Опиши проект или выбери навыки, и здесь появятся люди.'),
          h('p', {className:'dim'}, 'Один человек может закрыть несколько ролей. Состав и цену назовём после разговора.'),
          order.length ? h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Моя задача: ' + (name || 'собрать команду') + '\nНужна команда: ' + order.join(', ')}, 'Собрать такую команду') : null))),
      h('h2', {className:'next'}, 'Как работает команда'),
      h('div', {className:'formats'}, [['Один ответственный','Договаривается с клиентом, следит за сроками и собирает части в одно целое.'],['Понятная часть у каждого','До начала записываем, кто что делает, к какому дню и сколько получает.'],['Куратор проверяет','Смотрит работу до того, как её увидит клиент.']].map(function(x){
        return h('div', {className:'fmt', key:x[0]}, h('h3', null, x[0]), h('p', {className:'dim'}, x[1])); }))));
  }

  /* Калькулятор рутины: только числа человека, ничего не отправляет */
  const ROUTINES = SOLUTIONS.filter(function(s){ return ['Нужно принимать оплату онлайн','Мало новых клиентов','Клиенты не возвращаются','Заявки теряются'].indexOf(s.pain) < 0; });
  const PARTS = [[.25,'Четверть'],[.5,'Половину'],[.75,'Почти всё']];
  function selfHref(x){ return x === 'Свой сайт за 2 минуты' ? '/sait/' : '/poprobuy/' + slug(x) + '/'; }
  function RoutinePage(props){
    const [pain, setPain] = useState(ROUTINES[0].pain), [hours, setHours] = useState('5'), [pay, setPay] = useState('60000'), [part, setPart] = useState(.5);
    const s = ROUTINES.find(function(x){ return x.pain === pain; });
    const n = function(v, max){ const x = parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); return x > 0 && x <= max ? x : 0; };
    const H = n(hours, 80), P = n(pay, 3000000), ok = H && P, r = ok ? routine(H, P, part, s.easy.price) : null;
    const round = function(x){ return rub([x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 100) * 100]); };
    const num = function(x){ return (x < 10 ? Math.round(x * 10) / 10 : Math.round(x)).toLocaleString('ru-RU'); };
    const weak = r && r.months[0] > 12, fast = r && r.months[1] < 1;
    const pick = function(list, val, set){ return list.map(function(o){ return h('button', {type:'button', className:'opt', key:o[0], 'aria-pressed':val === o[0], onClick:function(){ set(o[0]); }}, o[1]); }); };
    const topic = ok ? 'Сделайте мне: ' + pain + '. Посчитали: ' + num(H) + ' ч в неделю, это около ' + round(r.cost) + ' в месяц.' : 'Сделайте мне: ' + pain;
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h('h1', null, 'Сколько денег съедает рутина'),
      h('p', {className:'sub'}, 'Минута, без регистрации. Считаем только по твоим числам, они остаются у тебя в браузере.'),
      h('div', {className:'maker'},
        h('div', {className:'mform'},
          h('p', {className:'label', id:'r-pain'}, 'Какое дело'),
          h('div', {className:'opts', role:'group', 'aria-labelledby':'r-pain'}, pick(ROUTINES.map(function(x){ return [x.pain, x.pain]; }), pain, setPain)),
          h('div', {className:'field'}, h('label', {htmlFor:'r-h'}, 'Часов в неделю на это'), h('input', {id:'r-h', inputMode:'decimal', value:hours, maxLength:5, onChange:function(e){ setHours(e.target.value); }})),
          h('div', {className:'field'}, h('label', {htmlFor:'r-p'}, 'Сколько в месяц получает тот, кто это делает, ₽'), h('input', {id:'r-p', inputMode:'numeric', value:pay, maxLength:9, onChange:function(e){ setPay(e.target.value); }}),
            h('p', {className:'dim'}, 'Делаешь сам? Впиши, сколько хочешь зарабатывать.')),
          h('p', {className:'label', id:'r-part'}, 'Сколько можно отдать машине, на твой взгляд'),
          h('div', {className:'opts', role:'group', 'aria-labelledby':'r-part'}, pick(PARTS, part, setPart))),
        h('div', {className:'fmt hot sum', role:'status'}, !ok ? h('p', {className:'dim'}, 'Впиши часы от 0 до 80 и оплату, и здесь появится расчёт.') : h(Fragment, null,
          h('p', {className:'label'}, 'Рутина стоит'), h('div', {className:'big'}, round(r.cost), h('small', null, 'в месяц')),
          h('p', null, 'Это ' + num(r.hours) + ' ч в месяц, а за год примерно ' + plural(Math.max(1, Math.round(r.hours * 12 / 8)), 'рабочий день', 'рабочих дня', 'рабочих дней') + '.'),
          h('p', null, 'Если отдать машине ' + PARTS.find(function(x){ return x[0] === part; })[1].toLowerCase() + ', освободится времени примерно на ' + round(r.saved) + ' в месяц.'),
          h('hr'), h('h3', null, s.easy.name), h('p', {className:'dim'}, rub(s.easy.price) + ' · ' + s.easy.days),
          h('p', null, weak ? 'Честно: за деньги это отдавать невыгодно, окупаться будет больше года. Начни с бесплатного способа.'
            : fast ? 'По твоим числам окупится меньше чем за месяц.' : 'По твоим числам окупится примерно за ' + (num(r.months[0]) === num(r.months[1]) ? num(r.months[0]) : num(r.months[0]) + '–' + num(r.months[1])) + ' мес.'),
          s.self ? h(Link, {className:'btn' + (weak ? '' : ' ghost'), href:selfHref(s.self), go:props.go}, 'Сделать самому бесплатно') : weak ? h(Link, {className:'btn', href:'/#try', go:props.go}, 'Бесплатные уроки') : null,
          h(Link, {className:'btn' + (weak ? ' ghost' : ''), href:'/#zayavka', go:props.go, topic:topic}, 'Отдать это машине')))),
      h('p', {className:'draft', style:{marginTop:'28px'}}, 'Расчёт на ' + WORK_HOURS + ' рабочих часа в месяц, без налогов и платы за сервисы.'),
      h('div', {className:'step2'}, h('div', null, h('h3', null, 'Таких дел несколько?'), h('p', {className:'dim'}, 'Ответь на шесть вопросов и получи варианты сразу для всего бизнеса.')),
        h(Link, {className:'btn ghost', href:'/razbor/', go:props.go}, 'Разобрать мой бизнес'))));
  }

  /* Свой сайт за 2 минуты: агент «Веб» работает прямо в браузере, ничего не отправляя */
  let DRAFT = null;                                  // собранный сайт: переживает переход к заявке, уходит только вместе с ней
  const SAMPLES = {
    'Красота':['Маникюр и педикюр в Казани','Маникюр\nПедикюр\nСнятие и укрепление'],
    'Ремонт':['Ремонт квартир под ключ в Казани','Ванная комната\nКухня\nКвартира целиком'],
    'Уроки':['Английский для взрослых и детей','Пробный урок\nЗанятие один на один\nМини-группа'],
    'Съёмка':['Фотосъёмка семьи, свадеб и бизнеса','Семейная съёмка\nСвадьба\nСъёмка для бизнеса'],
    'Авто':['Ремонт и обслуживание автомобилей','Диагностика\nЗамена масла\nРемонт подвески']
  };
  const EXAMPLE = {name:'Твоё название', offer:'Что ты делаешь и для кого', services:'Первая услуга — 1 000 ₽\nВторая услуга — 2 000 ₽', phone:'+7 900 000-00-00'};
  function SitePage(props){
    const [f, setF] = useState(DRAFT || {name:'', offer:'', services:'', phone:'', telegram:'', style:'Светлый'});
    const [web, setWeb] = useState(null), [msg, setMsg] = useState(''), [done, setDone] = useState(false);
    useEffect(function(){ import('/js/site-agent.mjs').then(setWeb, function(){ setWeb(false); }); }, []);
    function put(k, v){ setF(function(o){ const x = Object.assign({}, o); x[k] = v; return x; }); setMsg(''); }
    const inp = function(k, label, ph, more){
      return h('div', {className:'field'}, h('label', {htmlFor:'s-' + k}, label),
        h(k === 'services' ? 'textarea' : 'input', Object.assign({id:'s-' + k, value:f[k], placeholder:ph, onChange:function(e){ put(k, e.target.value); }}, more)));
    };
    const shown = Object.assign({}, EXAMPLE, {phone:f.telegram ? '' : EXAMPLE.phone});
    Object.keys(f).forEach(function(k){ if (f[k].trim()) shown[k] = f[k]; });
    const view = web && web.cleanBrief(shown), empty = !f.name && !f.offer && !f.services;
    const html = useMemo(function(){ return web ? web.buildSite(view.brief || Object.assign({about:'', steps:'', address:'', hours:'', telegram:''}, shown, {telegram:''})) : ''; }, [web, JSON.stringify(shown)]);
    const frame = useRef(null);
    useEffect(function(){                            // обновляем на месте, без перезагрузки рамки; скрипты в ней запрещены
      const d = html && frame.current && frame.current.contentDocument; if (!d) return;
      const y = d.scrollingElement ? d.scrollingElement.scrollTop : 0;
      d.open(); d.write(html); d.close();
      d.addEventListener('click', function(e){ e.preventDefault(); });
      if (d.scrollingElement) d.scrollingElement.scrollTop = y;
    }, [html]);
    function check(){
      const r = web ? web.cleanBrief(f) : {error:'Страница ещё загружается, подожди секунду.'};
      setMsg(r.error || ''); if (r.brief) DRAFT = f; else document.getElementById('s-msg').scrollIntoView({block:'center', behavior:'smooth'}); return !!r.brief;
    }
    function take(){
      if (!check()) return;
      const a = document.createElement('a'), u = URL.createObjectURL(new Blob([web.buildSite(web.cleanBrief(f).brief)], {type:'text/html'}));
      a.href = u; a.download = 'moy-sait.html'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 10000);
      setDone(true); setMsg('Файл moy-sait.html сохранён. Открой его двойным щелчком.');
    }
    function share(){
      const u = location.origin + BASE + '/sait/?from=drug';
      if (navigator.share) navigator.share({title:'Собери свой сайт за 2 минуты', url:u}).catch(function(){});
      else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function(){ setMsg('Ссылка скопирована.'); }, function(){ setMsg('Ссылка для друга: ' + u); });
      else setMsg('Ссылка для друга: ' + u);
    }
    const publish = 'Сделайте мне: Опубликовать мой сайт «' + f.name.trim() + '». Собранный сайт приложен к заявке.';
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h('h1', null, 'Твой сайт за 2 минуты'),
      h('p', {className:'sub'}, 'Пиши, и страница соберётся на глазах. Бесплатно и без регистрации. Пока ты не отправишь заявку, данные остаются у тебя в браузере.'),
      h('div', {className:'maker'},
        h('div', {className:'mform'},
          h('div', {className:'opts', role:'group', 'aria-label':'Заготовка по делу'}, Object.keys(SAMPLES).map(function(k){
            return h('button', {type:'button', className:'opt', key:k, onClick:function(){ setF(function(o){ return Object.assign({}, o, {offer:SAMPLES[k][0], services:SAMPLES[k][1]}); }); }}, k); })),
          inp('name', 'Название или твоё имя', 'Мастерская Анны', {maxLength:80}),
          inp('offer', 'Что делаешь и для кого', 'Ремонт стиральных машин в Казани', {maxLength:160}),
          inp('services', 'Услуги, каждая с новой строки', 'Диагностика — 500 ₽', {rows:4, maxLength:3000}),
          inp('phone', 'Телефон', '+7 …', {type:'tel', maxLength:40}), inp('telegram', 'Или телеграм', '@имя', {maxLength:60}),
          h('div', {className:'opts', role:'group', 'aria-label':'Стиль'}, ['Светлый','Тёмный','Спокойный'].map(function(s){
            return h('button', {type:'button', className:'opt', key:s, 'aria-pressed':f.style === s, onClick:function(){ put('style', s); }}, s); })),
          h('button', {type:'button', className:'btn', onClick:take}, 'Забрать сайт бесплатно'),
          h('p', {className:'mmsg', id:'s-msg', role:'status'}, msg)),
        h('div', {className:'mview'}, h('p', {className:'label'}, empty ? 'Пример: впиши своё' : 'Так увидят клиенты'),
          web === false ? h('p', {className:'dim'}, 'Не получилось загрузить. Обнови страницу.') : h('iframe', {title:'Твой сайт', sandbox:'allow-same-origin', ref:frame}))),
      h('h2', {className:'next'}, done ? 'Сайт готов. Пусть его увидят клиенты' : 'Когда сайт понравится'),
      h('div', {className:'formats'},
        h('div', {className:'fmt hot'}, h('h3', null, 'Выложить в интернет'), h('p', {className:'dim'}, 'Опубликуем то, что ты собрал, и пришлём ссылку. Свой адрес оплачивается отдельно.'),
          h('div', {className:'price', style:{marginTop:'auto'}}, rub([PUBLISH_PRICE])), h(Link, {className:'btn', href:'/#zayavka', go:function(a, b){ if (check()) props.go(a, b); }, topic:publish}, 'Опубликовать')),
        h('div', {className:'fmt'}, h('h3', null, 'Сделать лучше'), h('p', {className:'dim'}, 'Фото, тексты и свой стиль: с тьютором, под ключ или большой пакет «Сайт с агентом».'),
          h('div', {className:'price', style:{marginTop:'auto'}}, 'от ' + rub([QUICK[0].ways[1]])), h(Link, {className:'btn ghost', href:'/#start', go:props.go}, 'Выбрать способ')),
        h('div', {className:'fmt'}, h('h3', null, 'Показать другу'), h('p', {className:'dim'}, 'У кого ещё нет сайта? Отправь ссылку, пусть соберёт свой.'),
          h('button', {type:'button', className:'btn ghost', onClick:share}, 'Отправить ссылку'))),
      h('p', {className:'draft'}, 'Цены черновые, уточним до начала работы.')
    ));
  }

  function Work(props){
    return h('section', {className:'section', id:'format'}, h('div', {className:'wrap'},
      SectionHead('Как будем работать', 'Отдать, сделать вместе или научиться', 'Есть своё дело или только хочешь войти в профессию: выбери, что ближе. Формат можно поменять по дороге.'),
      h('div', {className:'formats'}, WORK.map(function(w){
        return h('div', {className:'fmt', key:w.name}, h('h3', null, w.name), h('p', {className:'dim'}, w.text),
          h('ul', null, w.list.map(function(x){ return h('li', {key:x}, x); })),
          h('div', {className:'price', style:{marginTop:'auto'}}, w.price, h('small', null, w.small)),
          h('div', {className:'modes'}, w.go.map(function(g, i){
            return h(Link, {key:g[0], className:'btn' + (i ? ' ghost' : ''), href:'/#zayavka', go:props.go, topic:(LEARN[g[0]] ? LEARN[g[0]] + '. ' : 'Моя задача: \n') + 'Формат: ' + g[0] + '.'}, g[1]); })));
      })),
      h('p', {className:'draft'}, 'Цены черновые. Проект, домен и данные в любом случае остаются твоими.')));
  }

  function Levels(props){
    return h('section', {className:'section', id:'who-does'}, h('div', {className:'wrap'},
      SectionHead('Кто что делает', 'Не плати за то, что можешь сам', 'Что-то сделаешь сам с ИИ, типовое соберёт агент, а сложное возьмёт специалист.'),
      h('div', {className:'formats'}, LEVELS.map(function(l){
        return h('div', {className:'fmt', key:l.who}, h('p', {className:'label'}, l.price), h('h3', null, l.who), h('p', {className:'dim'}, l.text),
          h('ul', null, l.list.map(function(x){ return h('li', {key:x}, x); })), h(Link, {className:'btn ghost', href:l.href, go:props.go}, l.btn));
      }))));
  }

  function People(props){
    const steps = [['1','Научись','Приходи на занятие со своей задачей.'],['2','Попробуй','Сделай учебный заказ рядом с резидентом.'],['3','Бери заказы','Куратор принял работу — становишься резидентом Ангара.']];
    return h('section', {className:'section', id:'people'}, h('div', {className:'wrap'},
      SectionHead('Люди и заказы', 'Здесь учатся на настоящих задачах', 'Клиент приносит задачу, резидент её решает, куратор проверяет. Новые резиденты вырастают из учеников.'),
      h('div', null, steps.map(function(s){ return h('div', {className:'step', key:s[0]}, h('em', null, s[0]), h('div', null, h('b', null, s[1]), h('span', null, s[2]))); })),
      h('p', {style:{marginTop:'24px'}}, h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу стать резидентом'}, 'Хочу в резиденты'), ' ', h(Link, {className:'btn ghost', href:'/lyudi/', go:props.go}, 'Кто уже здесь'))));
  }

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
  const BAD_CONTACT = 'Проверьте контакт: нужен телефон целиком, например +7 917 123-45-67, или имя в Telegram, например @ivan.';
  function Lead(props){
    const [st, setSt] = useState('idle');            // idle | busy | ok | off | err
    const [task, setTask] = useState(props.topic || '');
    const people = useList('/api/residents') || [], live = useLeads();
    const fit = /^(Научиться|Хочу стать|Хочу в команду)/.test(task) ? [] : pickTeam(guessSkills(task), people, wantedName(task)).team;
    function submit(e){
      e.preventDefault();
      if (st === 'busy') return;
      if (!live){ setSt('off'); return; }
      const f = e.target, body = {};
      if (!goodContact(f.elements.contact.value.trim())){ setSt('badtel'); f.elements.contact.focus(); return; }
      ['name','contact','who','task','company'].forEach(function(k){ body[k] = f.elements[k].value.trim(); });
      body.consent = f.elements.consent.checked; body.source = source();
      if (DRAFT && task.indexOf('Опубликовать мой сайт') >= 0) body.site = DRAFT;
      setSt('busy');
      fetch('/api/lead', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
        .then(function(r){ if (!r.ok) throw new Error(r.status); setSt('ok'); f.reset(); setTask(''); })
        .catch(function(){ setSt('err'); });
    }
    const NOTE = {
      idle: live ? '' : 'Черновик сайта: приём заявок ещё не подключён.',
      busy: 'Отправляем…',
      ok: 'Заявка отправлена. Скоро свяжемся.',
      badtel: BAD_CONTACT,
      off: 'Заявка не отправлена: приём заявок ещё не подключён.',
      err: 'Не получилось отправить заявку. Попробуй ещё раз чуть позже.'
    };
    return h('section', {className:'section', id:'zayavka'},
      h('div', {className:'wrap'},
        h('div', {className:'cta'},
          h('p', {className:'label'}, 'Одна кнопка'),
          h('h2', null, 'Приезжай посмотреть или созвонимся'),
          h('p', null, 'Оставь заявку — перезвоним, зададим три вопроса про твоё дело и скажем честно, есть тут для тебя польза или нет.'),
          h('form', {onSubmit:submit},
            h('div', {className:'field'}, h('label', {htmlFor:'nm'}, 'Как тебя зовут'),
              h('input', {id:'nm', name:'name', required:true, maxLength:80, autoComplete:'name', placeholder:'Имя'})),
            h('div', {className:'field'}, h('label', {htmlFor:'tel'}, 'Телефон или телеграм'),
              h('input', {id:'tel', name:'contact', required:true, minLength:4, maxLength:80, placeholder:'+7 … или @имя'})),
            h('div', {className:'field'}, h('label', {htmlFor:'who'}, 'Что интересно'),
              h('select', {id:'who', name:'who', defaultValue:/^(Научиться|Хочу стать|Хочу в команду)/.test(task) ? 'Хочу учиться и работать в ИИ' : undefined},
                h('option', null, 'Свой бизнес — хочу внедрить ИИ'),
                h('option', null, 'Хочу учиться и работать в ИИ'),
                h('option', null, 'Ищу рабочее место и комьюнити'),
                h('option', null, 'Партнёрство и трафик'))),
            h('div', {className:'field'}, h('label', {htmlFor:'task'}, 'Твоё дело или задача'),
              h('textarea', {id:'task', name:'task', maxLength:1500, rows:task.length > 60 ? 7 : 2, value:task,
                onChange:function(e){ setTask(e.target.value); }, placeholder:'Например, автосервис: запись клиентов. Или: нужен ролик с музыкой'}),
              h('p', {className:'dim fit', role:'status'}, fit.length ? 'Похоже, подойдут: ' + fit.map(function(m){ return m.who.name + ' (' + m.takes.join(', ') + ')'; }).join('; ') + '. Точно решит куратор.' : '')),
            h('input', {className:'trap', name:'company', tabIndex:-1, autoComplete:'off', 'aria-hidden':true}),
            h('label', {className:'agree'},
              h('input', {type:'checkbox', name:'consent', required:true}),
              h('span', null, 'Даю ', h('a', {href:'/soglasie/', target:'_blank'}, 'согласие на обработку персональных данных'))),
            h('button', {className:'btn', type:'submit', disabled:st === 'busy', style:{marginTop:'6px'}}, 'Отправить заявку'),
            h('p', {className:'note say ' + st, role:'status'}, NOTE[st])
          )
        )
      )
    );
  }

  function RoomPage(props){
    const r = ROOMS[props.i];
    return h('div', {className:'page'},
      h('div', {className:'wrap'},
        h(Link, {className:'back', href:'/#rooms', go:props.go}, '← все кабинеты'),
        h('p', {className:'label', style:{marginBottom:'14px'}}, 'Кабинет ' + r[0]),
        h('h1', null, r[1]),
        h('p', {className:'sub'}, r[2]),
        h('div', {className:'cols'},
          h('div', null,
            h('div', {className:'blk'}, h('h3', null, 'Что здесь происходит'),
              h('p', {style:{color:'var(--sand-dim)', fontWeight:300}}, r[3])),
            h('div', {className:'blk'}, h('h3', null, 'Как работаем'),
              h('ul', null, r[4].map(function(li){ return h('li', {key:li}, li); })))
          ),
          h('div', {className:'side'},
            h('div', {className:'row'}, h('span', null, r[5][0]), h('span', null, r[5][1])),
            h('div', {className:'row'}, h('span', null, r[6][0]), h('span', null, r[6][1])),
            h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:props.topic}, 'Записаться в этот кабинет')
          )
        )
      )
    );
  }

  function ProfPage(props){
    return h('div', {className:'page'},
      h('div', {className:'wrap'},
        h(Link, {className:'back', href:'/professii/', go:props.go}, '← все профессии'),
        h('p', {className:'label', style:{marginBottom:'14px'}}, props.item.cat),
        h('h1', null, props.item.name + ' и искусственный интеллект'),
        h('p', {className:'sub'}, props.item.desc + '. Ниже — что мы обычно делаем для этой сферы. На встрече уточним под твой случай.'),
        h('div', {className:'cols'},
          h('div', null,
            KITS[props.item.name] ? h('div', {className:'blk'}, h('h3', null, 'Что можно сделать с ИИ'),
              h('ul', {className:'kit'}, KITS[props.item.name].map(function(x){ return h('li', {key:x}, x); })),
              h('p', {className:'dim'}, 'Отметьте для себя, что у вас уже есть, а чего не хватает, — на встрече начнём с этого.')) : null,
            h('div', {className:'blk'}, h('h3', null, 'С чего начинаем'),
              h('ul', null,
                h('li', null, 'Разбираем твой обычный день и считаем, сколько часов уходит на переписку, запись и отчёты'),
                h('li', null, 'Смотрим, откуда приходят клиенты и где они теряются'),
                h('li', null, 'Выбираем одну задачу, которая быстрее всего вернёт деньги'))),
            h('div', {className:'blk'}, h('h3', null, 'Что обычно собираем'),
              h('ul', null,
                h('li', null, 'Помощник, который отвечает клиентам и записывает, пока ты работаешь'),
                h('li', null, 'Возврат тех, кто был у тебя однажды и пропал'),
                h('li', null, 'Тексты, карточки и контент — без копирайтера на зарплате'),
                h('li', null, 'Сайт или страницу, если их нет или за них стыдно')))
          ),
          h('div', {className:'side'},
            h('div', {className:'row'}, h('span', null, 'Первый разговор'), h('span', null, 'бесплатно, 1 час')),
            h('div', {className:'row'}, h('span', null, 'Первое решение'), h('span', null, 'от ' + rub([490]))),
            h('div', {className:'row'}, h('span', null, 'Срок'), h('span', null, 'от 1 дня')),
            h('div', {className:'row'}, h('span', null, 'Обучение сотрудника'), h('span', null, 'входит')),
            h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:props.item.topic}, 'Обсудить мой случай'),
            h('p', {style:{fontSize:'11.5px', color:'var(--sand-dim)'}}, 'Цифры черновые — уточним после разговора.')
          )
        )
      )
    );
  }

  /* музыка: молчит, пока человек сам не нажмёт */
  function Music(){
    const ref = useRef(null);
    const [on, setOn] = useState(false);
    function toggle(){
      const au = ref.current; if (!au) return;
      if (on){ au.pause(); setOn(false); return; }
      au.volume = 0.22;
      au.play().then(function(){ setOn(true); }).catch(function(){ setOn(false); });
    }
    return h(Fragment, null,
      h('audio', {ref:ref, src:MUSIC, loop:true, preload:'none'}),
      h('button', {className:'sound' + (on ? ' on' : ''), onClick:toggle, 'aria-pressed':on,
        'aria-label':'Музыка', title: on ? 'Выключить музыку' : 'Включить музыку'}, '♪')
    );
  }

  function jumpTo(y){ window.scrollTo({top:y, behavior:'instant'}); }
  function toHash(hash, smoothly){
    const el = hash && document.getElementById(hash.slice(1));
    // далёкие блоки — сразу, без плавной прокрутки: через длинный первый экран с видео она обрывается
    if (el) el.scrollIntoView({behavior: smoothly && Math.abs(el.getBoundingClientRect().top) < 2500 ? 'smooth' : 'instant'});
    return !!el;
  }
  function saveY(){ history.replaceState(Object.assign({}, history.state, {y:window.scrollY}), ''); }


  /* ---- главный продукт: разбор → аудит → внедрение → сопровождение ---- */
  function Hero(props){
    return h('header', {className:'hero2'}, h('div', {className:'wrap'},
      h('p', {className:'label'}, 'Казань · внедрение ИИ в бизнес'),
      h('h2', {className:'h1like'}, 'Находим, где бизнес теряет время и деньги, и ставим туда ИИ'),
      h('p', {className:'lede2'}, 'Разбираем процессы компании, внедряем агентов и автоматизацию и остаёмся рядом после запуска. Или учим вашу команду делать это самой — на ваших же задачах.'),
      h('div', {className:'pair'},
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Бесплатная экспресс-диагностика'}, 'Бесплатная диагностика'),
        h(Link, {className:'btn ghost', href:'/#primery', go:props.go}, 'Наши клиенты')),
      h('div', {className:'hero2-meta'},
        h('div', null, h('b', null, '25+'), ' проектов внедрено'),
        h('div', null, h('b', null, '0 ₽'), ' первая диагностика'),
        h('div', null, h('b', null, '1С, CRM, Telegram'), ' связываем с тем, что уже есть'))));
  }

  function Ladder(props){
    return h('section', {className:'section', id:'put'}, h('div', {className:'wrap'},
      SectionHead('Как мы работаем', 'Пять шагов от разговора до результата', 'Начинаем бесплатно. Платите, только когда видно, что именно получите и сколько это сэкономит.'),
      h('div', {className:'formats ladder'}, LADDER.map(function(x){
        return h('div', {className:'fmt' + (x.hot ? ' hot' : ''), key:x.n},
          h('p', {className:'label'}, 'Шаг ' + x.n),
          h('h3', null, x.name),
          h('div', {className:'price'}, x.price, h('small', null, x.note)),
          h('ul', null, x.list.map(function(li){ return h('li', {key:li}, li); })),
          h(Link, {className:'btn' + (x.hot ? '' : ' ghost'), href:'/#zayavka', go:props.go, topic:x.name}, x.cta));
      })),
      h('p', {className:'draft'}, 'Цены — ориентиры. Точную стоимость называем после диагностики. Условия работы — в ', h('a', {href:'/oferta/', target:'_blank'}, 'оферте'), '.'),
      h('p', {style:{marginTop:'14px'}}, 'Хотите сначала разобраться сами? Пройдите чек-лист автоматизации — 5 минут, и видно, с чего начать.'),
      h('p', null, h(Link, {className:'btn ghost', href:'/chek-list/', go:props.go}, 'Пройти чек-лист')),
      h('details', {className:'method'},
        h('summary', null, 'Как проходит внедрение'),
        h('ol', null, METHOD.map(function(m){ return h('li', {key:m[0]}, h('b', null, m[0]), h('span', {className:'dim'}, m[1])); })))));
  }

  function Community(props){
    const cards = [['Решения участников','Делимся связками и агентами, которые уже работают у других бизнесов. Берёте похожее и делаете своё.'],
      ['Разборы задач','Приносите свою задачу — участники и команда Ангара подскажут, с чего начать.'],
      ['Встречи','Завтраки в Казани и онлайн-созвоны для тех, кто в других городах.'],
      ['Исполнители рядом','Не хотите делать сами — здесь же найдёте исполнителя, которого мы проверили.']];
    return h('section', {className:'section', id:'soobshchestvo'}, h('div', {className:'wrap'},
      SectionHead('Сообщество', 'Развивайте свой бизнес с ИИ вместе с другими', 'Сообщество собственников и специалистов, которые внедряют искусственный интеллект в своё дело. Учимся на реальных задачах друг друга.'),
      h('div', {className:'formats'}, cards.map(function(c){ return h('div', {className:'fmt', key:c[0]}, h('h3', null, c[0]), h('p', {className:'dim'}, c[1])); })),
      h('div', {className:'pair', style:{marginTop:'26px'}},
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу в сообщество Ангара'}, 'Вступить в сообщество')),
      h('p', {className:'draft'}, 'Ссылку на чат сообщества пришлём после заявки.')));
  }

  function Breakfast(props){
    const cards = [['Формат','Час-полтора утром в кафе в Казани, 5–15 человек. Приходите со своей задачей.'],
      ['Что будет','Разбираем 2–3 задачи участников и показываем решение прямо за столом.'],
      ['Кому','Собственникам, специалистам и тем, кто хочет работать с ИИ.']];
    return h('section', {className:'section', id:'zavtrak'}, h('div', {className:'wrap'},
      SectionHead('Завтраки в Ангаре', 'Приходите поговорить вживую', 'Каждую неделю собираемся за завтраком и разбираем задачи участников. Бесплатно, нужно только записаться.'),
      h('div', {className:'formats'}, cards.map(function(c){ return h('div', {className:'fmt', key:c[0]}, h('h3', null, c[0]), h('p', {className:'dim'}, c[1])); })),
      h('div', {className:'pair', style:{marginTop:'26px'}},
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Завтрак в Ангаре'}, 'Записаться на завтрак')),
      h('p', {className:'draft'}, 'Дату и место ближайшего завтрака пришлём после записи. Встречи снимаем только с согласия участников.')));
  }

  /* ---- чек-лист автоматизации: что есть сейчас и что отдать ИИ первым ---- */
  function CheckPage(props){
    const [biz, setBiz] = useState(''), [size, setSize] = useState(CHECK_SIZES[1]);
    const [tools, setTools] = useState([]);
    const [st, setSt] = useState({}), [tm, setTm] = useState({});
    const [done, setDone] = useState(false);
    const res = useRef(null);
    const flip = function(x){ setTools(tools.indexOf(x) >= 0 ? tools.filter(function(y){ return y !== x; }) : tools.concat(x)); };
    const set = function(obj, fn, id, v){ const o = Object.assign({}, obj); o[id] = v; fn(o); };
    const needTime = function(id){ const s = CHECK_STATES.find(function(x){ return x.name === st[id]; }); return s && s.gap > 0; };
    const answered = CHECK_AREAS.filter(function(a){ return st[a.id] && (!needTime(a.id) || tm[a.id]); }).length;

    const rows = CHECK_AREAS.map(function(a){
      const s = CHECK_STATES.find(function(x){ return x.name === st[a.id]; });
      const t = CHECK_TIME.find(function(x){ return x.name === tm[a.id]; });
      return {a:a, gap:s ? s.gap : -1, score:s && s.gap > 0 && t ? s.gap * t.w : 0, hours:s && s.gap > 0 && t ? t.hours : 0, state:st[a.id] || ''};
    });
    const used = rows.filter(function(r){ return r.gap >= 0; });
    const level = used.length ? Math.round(used.reduce(function(n, r){ return n + (3 - r.gap); }, 0) / (3 * used.length) * 100) : 0;
    const hours = rows.reduce(function(n, r){ return n + r.hours; }, 0);
    const first = rows.filter(function(r){ return r.score >= 6; }).sort(function(x, y){ return y.score - x.score; });
    const next = rows.filter(function(r){ return r.score >= 2 && r.score < 6; }).sort(function(x, y){ return y.score - x.score; });
    const fine = rows.filter(function(r){ return r.gap >= 0 && r.score < 2; });
    const top = first.length ? first : next.slice(0, 3);

    function show(){ setDone(true); setTimeout(function(){ if (res.current) res.current.scrollIntoView({behavior:'smooth'}); }, 50); }
    const sum = ['Чек-лист автоматизации', 'Бизнес: ' + (biz || 'не указан') + ', ' + size, 'Уже есть: ' + (tools.join(', ') || 'ничего не отмечено'),
      'Уровень автоматизации: ' + level + '%, вручную около ' + Math.round(hours) + ' ч в неделю',
      'В первую очередь: ' + (top.map(function(r){ return r.a.name; }).join(', ') || '—'),
      'Потом: ' + (next.filter(function(r){ return top.indexOf(r) < 0; }).map(function(r){ return r.a.name; }).join(', ') || '—')].join('\n');

    const chips = function(list, val, on, label){
      return h('div', {className:'opts', role:'group', 'aria-label':label}, list.map(function(x){
        return h('button', {type:'button', className:'opt', key:x.name, 'aria-pressed':val === x.name, onClick:function(){ on(x.name); setDone(false); }}, x.name); }));
    };
    const block = function(title, list, note){
      return list.length ? h('section', {className:'plan'}, h('h2', null, title), note ? h('p', {className:'dim'}, note) : null,
        h('div', {className:'formats'}, list.map(function(r){
          return h('div', {className:'fmt', key:r.a.id}, h('h3', null, r.a.name), h('p', {className:'dim'}, 'Сейчас: ' + r.state.toLowerCase() + (r.hours ? ', около ' + r.hours + ' ч в неделю' : '')),
            r.gap > 0 ? h('p', null, r.a.fix) : null); }))) : null;
    };

    return h('div', {className:'page check'}, h('div', {className:'wrap'},
      h('h1', null, 'Чек-лист автоматизации бизнеса'),
      h('p', {className:'sub'}, 'Отметьте, как сейчас устроены участки вашего дела. За 5 минут получите карту: что отдать ИИ в первую очередь, что потом и что уже работает хорошо.'),
      h('section', {className:'plan'}, h('h2', null, '1. О бизнесе'),
        h('div', {className:'jgrid'},
          h('div', {className:'field'}, h('label', {htmlFor:'c-biz'}, 'Чем занимаетесь'), h('input', {id:'c-biz', value:biz, maxLength:120, placeholder:'Например, салон красоты или производство мебели', onChange:function(e){ setBiz(e.target.value); }})),
          h('div', {className:'field'}, h('label', {htmlFor:'c-size'}, 'Сколько человек в команде'),
            h('select', {id:'c-size', value:size, onChange:function(e){ setSize(e.target.value); }}, CHECK_SIZES.map(function(x){ return h('option', {key:x}, x); }))))),
      h('section', {className:'plan'}, h('h2', null, '2. Что уже есть'),
        h('div', {className:'opts', role:'group', 'aria-label':'Что уже есть'}, CHECK_TOOLS.map(function(x){
          return h('button', {type:'button', className:'opt', key:x, 'aria-pressed':tools.indexOf(x) >= 0, onClick:function(){ flip(x); }}, x); }))),
      h('section', {className:'plan'}, h('h2', null, '3. Как устроены участки'),
        h('p', {className:'dim'}, 'Для каждого участка: как это делается сейчас и сколько времени уходит.'),
        CHECK_AREAS.map(function(a, i){
          return h('div', {className:'carea', key:a.id},
            h('div', {className:'carea-h'}, h('b', null, (i + 1) + '. ' + a.name), h('span', {className:'dim'}, a.q)),
            chips(CHECK_STATES, st[a.id], function(v){ set(st, setSt, a.id, v); }, a.name + ': как сейчас'),
            needTime(a.id) ? chips(CHECK_TIME, tm[a.id], function(v){ set(tm, setTm, a.id, v); }, a.name + ': сколько времени') : null);
        })),
      h('div', {className:'pair noprint', style:{margin:'10px 0 30px', alignItems:'center'}},
        h('button', {type:'button', className:'btn', disabled:!answered, onClick:show}, 'Показать результат'),
        h('span', {className:'dim'}, 'Отмечено участков: ' + answered + ' из ' + CHECK_AREAS.length)),
      done ? h('div', {ref:res, className:'check-res'},
        h('h2', null, 'Ваша карта автоматизации'),
        h('div', {className:'hero2-meta'},
          h('div', null, h('b', null, level + '%'), ' уровень автоматизации'),
          h('div', null, h('b', null, '≈' + Math.round(hours) + ' ч'), ' в неделю уходит на ручную работу'),
          h('div', null, h('b', null, String(top.length)), ' ' + (top.length % 10 === 1 && top.length % 100 !== 11 ? 'участок' : [2,3,4].indexOf(top.length % 10) >= 0 && [12,13,14].indexOf(top.length % 100) < 0 ? 'участка' : 'участков') + ' — начать с них')),
        block('В первую очередь', top, 'Здесь больше всего ручной работы: автоматизация быстрее всего вернёт время и деньги.'),
        block('Можно позже', next.filter(function(r){ return top.indexOf(r) < 0; })),
        block('Уже работает хорошо', fine),
        h('div', {className:'pair noprint', style:{marginTop:'28px'}},
          h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:sum}, 'Отправить и получить бесплатную диагностику'),
          h('button', {type:'button', className:'btn ghost', onClick:function(){ window.print(); }}, 'Сохранить в PDF'))) : null));
  }

  function ProfsPage(props){
    const [open, setOpen] = useState([]), FEW = 2;
    const kits = Object.keys(KITS);
    const cats = Object.keys(DATA);
    const card = function(name, text){ return h(Link, {className:'prof', key:name, href:'/professii/' + slug(name) + '/', go:props.go}, h('b', null, name), h('span', null, text)); };
    const find = function(name){ for (const k of cats) for (const p of DATA[k]) if (p[0] === name) return p[1]; return ''; };
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h('h1', null, 'ИИ для вашей профессии'),
      h('p', {className:'sub'}, 'Выберите своё дело и посмотрите, какие задачи можно отдать искусственному интеллекту. Нет вашей профессии — напишите в заявке, разберём ваш случай.'),
      h('p', {style:{marginBottom:'34px'}}, h(Link, {className:'btn ghost', href:'/#zayavka', go:props.go, topic:'Моей профессии нет в списке. Моё дело: '}, 'Моей профессии нет в списке')),
      h('p', {className:'label'}, 'Готовые чек-листы'),
      h('div', {className:'grid-prof', style:{marginBottom:'40px'}}, kits.map(function(n){ return card(n, find(n)); })),
      cats.map(function(k){
        const list = DATA[k].filter(function(p){ return !KITS[p[0]]; }), all = open.indexOf(k) >= 0 || list.length <= FEW + 1;
        return h('div', {key:k, style:{marginBottom:'28px'}}, h('p', {className:'label'}, k),
          h('div', {className:'grid-prof'}, (all ? list : list.slice(0, FEW)).map(function(p){ return card(p[0], p[1]); })),
          all ? null : h('button', {type:'button', className:'btn ghost', style:{marginTop:'14px'}, onClick:function(){ setOpen(open.concat(k)); }}, 'Показать все: ' + list.length));
      })));
  }

  /* шаги схемы: начинаются, когда схема видна, проигрываются один раз. Если человек отключил анимацию, сразу показан конец */
  function usePlay(box, last){
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver;
    const [n, setN] = useState(calm ? last : 0), [auto, setAuto] = useState(!calm);
    useEffect(function(){
      if (calm) return;
      const io = new IntersectionObserver(function(e){ if (e[0].isIntersecting){ io.disconnect(); setN(function(x){ return x || 1; }); } }, {threshold:.35});
      io.observe(box.current);
      return function(){ io.disconnect(); };
    }, []);
    useEffect(function(){
      if (!auto || !n || n >= last) return;
      const t = setTimeout(function(){ setN(n + 1); }, n === 3 ? 2600 : 2000);
      return function(){ clearTimeout(t); };
    }, [n, auto]);
    return {n:n, setN:setN, setAuto:setAuto, calm:calm};
  }

  /* продолжение примера: заявка на глазах проходит путь от 1С до таблицы цен. Проигрывается один раз, шаги можно нажимать */
  function NextCase(props){
    const c = NEXT_CASE, box = useRef(null), last = c.steps.length;
    const play = usePlay(box, last), n = play.n, setN = play.setN, setAuto = play.setAuto, calm = play.calm;
    const at = function(k){ return n >= k ? ' in' : ''; }, live = function(){ return [].slice.call(arguments).indexOf(n) >= 0 ? ' live' : ''; };
    return h('article', {className:'next2', id:props.embedded ? undefined : 'zakupki'},
      h('div', {className:'next2-top'},
        h('div', null, h('h3', null, c.title), h('p', {className:'next2-lead'}, c.text)),
        h('dl', {className:'next2-facts'}, c.facts.map(function(f){ return h('div', {key:f[1]}, h('dt', null, f[1]), h('dd', null, f[0])); }))),
      h('div', {className:'next2-ba'},
        h('p', {className:'dim'}, h('b', null, 'Сейчас. '), c.was),
        h('p', null, h('b', null, 'Станет. '), c.will)),
      h('ol', {className:'next2-steps', style:{'--done':n ? (n - 1) / (last - 1) : 0}}, c.steps.map(function(s, i){
        return h('li', {key:s, className:at(i + 1) + live(i + 1)},
          h('button', {type:'button', 'aria-current':n === i + 1 ? 'step' : undefined, onClick:function(){ setAuto(false); setN(i + 1); }}, h('i', {'aria-hidden':true}, i + 1), s)); })),
      h('div', {className:'flow', ref:box},
        h('section', {className:'pane' + live(1), 'aria-label':c.steps[0]},
          h('p', {className:'pane-h'}, h('b', null, '1С'), 'Новая заявка'),
          h('dl', {className:'order rise' + at(1)}, c.order.map(function(o){ return h('div', {key:o[0]}, h('dt', null, o[0]), h('dd', null, o[1])); }))),
        h('section', {className:'pane chat' + live(2, 3), 'aria-label':'Переписка с поставщиками'},
          h('p', {className:'pane-h'}, h('b', null, 'WeChat'), 'Переписка с поставщиками'),
          h('p', {className:'msg mine rise' + at(2), lang:'en'}, h('small', {lang:'ru'}, 'ИИ-агент'), c.ask),
          c.offers.map(function(o, i){ return h('p', {key:o[0], className:'msg rise' + at(3), lang:'en', style:{'--i':i}}, h('small', {lang:'ru'}, 'Поставщик ' + o[0]), o[1]); })),
        h('section', {className:'pane' + live(4), 'aria-label':c.steps[3]},
          h('p', {className:'pane-h'}, h('b', null, 'Таблица'), 'Сравнение цен'),
          h('table', {className:'offers'},
            h('thead', null, h('tr', null, ['Поставщик', 'Цена', 'Партия от', 'Срок'].map(function(t){ return h('th', {key:t, scope:'col'}, t); }))),
            h('tbody', null, c.offers.map(function(o, i){
              return h('tr', {key:o[0], className:'rise' + at(4), style:{'--i':i}}, h('td', null, o[0]), h('td', null, o[2]), h('td', null, o[3]), h('td', null, o[4])); }))),
          h('p', {className:'pick rise' + at(4), style:{'--i':3}}, 'Выбирает закупщик'))),
      h('div', {className:'next2-foot'},
        h('p', {className:'dim'}, 'Заявка, поставщики и цены на схеме вымышленные.'),
        h('div', {className:'pair'},
          calm ? null : h('button', {type:'button', className:'more', onClick:function(){ setAuto(true); setN(1); }}, 'Показать ещё раз'),
          h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу так же: ' + c.repeat}, 'Хочу такого агента'))));
  }

  /* главный пример: задача руководителя расходится от агентов к сайту, SEO, CRM, рекламе и заявкам */
  function TopCase(props){
    const c = TOP_CASE, box = useRef(null), calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver;
    const [k, setK] = useState(0), [auto, setAuto] = useState(false), x = c.asks[k];
    useEffect(function(){
      if (calm) return;
      const io = new IntersectionObserver(function(e){ if (e[0].isIntersecting){ io.disconnect(); setAuto(true); } }, {threshold:.5});
      io.observe(box.current);
      return function(){ io.disconnect(); };
    }, []);
    useEffect(function(){
      if (!auto || k >= c.asks.length - 1) return;
      const t = setTimeout(function(){ setK(k + 1); }, 3200);
      return function(){ clearTimeout(t); };
    }, [k, auto]);
    const lit = function(i){ return x.on.indexOf(i) >= 0 ? ' lit' : ''; }, step = 100 / c.nodes.length;
    return h('article', {className:'next2 top2'},
      h('div', {className:'next2-top'},
        h('div', null, h('p', {className:'label'}, c.label), h('h3', null, c.title), h('p', {className:'next2-lead'}, c.text)),
        h('div', {className:'without'}, h('p', {className:'dim'}, 'Отдельно больше не нужны'), h('ul', null, c.without.map(function(w){ return h('li', {key:w}, w); })))),
      h('div', {className:'next2-ba three'},
        h('p', {className:'dim'}, h('b', null, 'Было. '), c.was), h('p', {className:'dim'}, h('b', null, 'Сделали. '), c.did), h('p', null, h('b', null, 'Стало. '), c.now)),
      h('div', {className:'hub2', ref:box},
        h('p', {className:'dim hub2-h', id:'hub2-h'}, 'Руководитель пишет обычными словами. Нажмите на задачу:'),
        h('div', {className:'hub2-asks', role:'group', 'aria-labelledby':'hub2-h'}, c.asks.map(function(q, i){
          return h('button', {type:'button', key:q.q, 'aria-pressed':i === k, onClick:function(){ setAuto(false); setK(i); }}, q.q); })),
        h('div', {className:'hub2-core'}, h('b', null, 'ИИ-агенты'), h('p', {key:k, role:auto ? undefined : 'status'}, x.a)),
        h('svg', {className:'hub2-lines', viewBox:'0 0 100 40', preserveAspectRatio:'none', 'aria-hidden':true}, c.nodes.map(function(n, i){
          const to = step * (i + .5);
          return h('path', {key:n[0], className:lit(i).trim(), d:'M50 0 C50 24 ' + to + ' 14 ' + to + ' 40', vectorEffect:'non-scaling-stroke'}); })),
        h('ul', {className:'hub2-nodes'}, c.nodes.map(function(n, i){ return h('li', {key:n[0], className:lit(i).trim()}, h('b', null, n[0]), h('span', null, n[1])); }))),
      h('div', {className:'next2-foot'},
        h('p', {className:'dim'}, 'Задачи на схеме — примеры.'),
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу так же: ' + c.repeat}, 'Хочу так же')));
  }

  /* обычный пример: шаги и один экран, на котором появляются строки из scene */
  const WAVE = [5,9,14,8,18,24,13,20,28,16,22,10,17,25,19,12,23,15,8,20,26,14,9,16,11,6];
  function sceneLine(l, i, n){
    const k = l[1], cls = ' rise' + (n >= l[0] ? ' in' : '');
    if (k === 'me' || k === 'bot') return h('p', {key:i, className:'msg' + (k === 'me' ? ' mine' : '') + cls}, h('small', null, l[2]), l[3]);
    if (k === 'row') return h('p', {key:i, className:'srow' + cls}, h('span', null, l[2]), h('b', null, l[3]));
    if (k === 'ok' || k === 'todo') return h('p', {key:i, className:'smark ' + k + cls}, l[2]);
    if (k === 'bar') return h('div', {key:i, className:'sbar' + cls, 'aria-hidden':true}, h('i', {style:{width:l[2] + '%'}}));
    if (k === 'voice') return h('div', {key:i, className:'msg voice' + (l[2] ? ' mine' : '') + cls}, h('span', {className:'wave', 'aria-hidden':true}, WAVE.map(function(v, w){ return h('i', {key:w, style:{height:v}}); })), l[3]);
    return h('p', {key:i, className:'sdoc' + (n >= 2 ? ' safe' : '') + cls}, l[2].map(function(t, w){ return typeof t === 'string' ? t : h('mark', {key:w}, t[0]); }));
  }
  function MiniCase(props){
    const x = props.x, box = useRef(null), last = x.steps.length, play = usePlay(box, last), n = play.n;
    return h('article', {className:'next2 mini'},
      h('div', null, h('p', {className:'label'}, x.area), h('h3', null, x.title)),
      h('div', {className:'mini-ba'},
        h('p', {className:'dim'}, h('b', null, 'Было. '), x.was), h('p', {className:'dim'}, h('b', null, 'Сделали. '), x.did), h('p', null, h('b', null, 'Стало. '), x.now)),
      h('ol', {className:'next2-steps', style:{'--done':n ? (n - 1) / (last - 1) : 0}}, x.steps.map(function(s, i){
        return h('li', {key:s, className:(n > i ? 'in' : '') + (n === i + 1 ? ' live' : '')},
          h('button', {type:'button', 'aria-current':n === i + 1 ? 'step' : undefined, onClick:function(){ play.setAuto(false); play.setN(i + 1); }}, h('i', {'aria-hidden':true}, i + 1), s)); })),
      h('div', {className:'pane chat live', ref:box}, h('p', {className:'pane-h'}, h('b', null, x.app[0]), x.app[1]), x.scene.map(function(l, i){ return sceneLine(l, i, n); })),
      h('div', {className:'next2-foot'}, h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу так же: ' + x.repeat}, 'Хочу так же')));
  }

  /* поисковик: выбираешь нишу и что важнее, варианты меняются местами */
  function FindCase(props){
    const c = FIND_CASE, box = useRef(null), list = useRef(null), was = useRef({}), last = c.steps.length, play = usePlay(box, last), n = play.n;
    const [kind, setKind] = useState(0), [want, setWant] = useState(0), k = c.kinds[kind], w = k.want[want];
    const at = function(i){ return ' rise' + (n >= i ? ' in' : ''); }, show = function(){ play.setAuto(false); play.setN(last); };
    /* запоминаем, где стояла карточка, и плавно ведём её на новое место */
    useLayoutEffect(function(){
      const now = {};
      [].forEach.call(list.current.children, function(e){
        const id = e.getAttribute('data-id'), y = now[id] = e.offsetTop, from = was.current[id];
        if (from !== undefined && from !== y && !play.calm && e.animate) e.animate([{transform:'translateY(' + (from - y) + 'px)'}, {transform:'none'}], {duration:450, easing:'cubic-bezier(.2,.7,.2,1)'});
      });
      was.current = now;
    }, [kind, want]);
    return h('article', {className:'next2 find2', id:props.embedded ? undefined : 'poiskovik'},
      h('div', {className:'next2-top'},
        h('div', null, h('p', {className:'label'}, c.label), h('h3', null, c.title), h('p', {className:'next2-lead'}, c.text)),
        h('div', {className:'find2-kinds', role:'group', 'aria-label':'Ниша'}, c.kinds.map(function(x, i){
          return h('button', {type:'button', key:x.name, 'aria-pressed':i === kind, onClick:function(){ was.current = {}; setKind(i); setWant(0); show(); }}, h('b', null, x.name), h('span', null, x.who)); }))),
      h('div', {className:'next2-ba'}, h('p', {className:'dim'}, h('b', null, 'Сейчас. '), k.was), h('p', null, h('b', null, 'Станет. '), k.will)),
      h('ol', {className:'next2-steps', style:{'--done':n ? (n - 1) / (last - 1) : 0}}, c.steps.map(function(s, i){
        return h('li', {key:s, className:(n > i ? 'in' : '') + (n === i + 1 ? ' live' : '')},
          h('button', {type:'button', 'aria-current':n === i + 1 ? 'step' : undefined, onClick:function(){ play.setAuto(false); play.setN(i + 1); }}, h('i', {'aria-hidden':true}, i + 1), s)); })),
      h('div', {className:'flow two', ref:box},
        h('div', {className:'pane' + (n < 4 ? ' live' : '')}, h('p', {className:'pane-h'}, h('b', null, 'Поиск'), 'по всем источникам сразу'),
          h('p', {className:'msg mine' + at(1)}, h('small', null, 'Запрос'), k.ask),
          k.from.map(function(f, i){ return h('p', {key:f[0], className:'srow' + at(2), style:{'--i':i}}, h('span', null, f[0]), h('b', null, f[1])); }),
          h('p', {className:'smark ok' + at(3)}, k.total)),
        h('div', {className:'pane' + (n >= 4 ? ' live' : '')}, h('p', {className:'pane-h'}, h('b', null, 'Подбор'), 'что для вас важнее?'),
          h('div', {className:'find2-want', role:'group', 'aria-label':'Что важнее'}, k.want.map(function(x, i){
            return h('button', {type:'button', key:x[0], 'aria-pressed':i === want, onClick:function(){ setWant(i); show(); }}, x[0]); })),
          h('ol', {className:'find2-list' + at(4), ref:list}, w[1].split('').map(function(id, i){ const x = k.items[id];
            return h('li', {key:kind + id, 'data-id':id, className:i ? '' : 'best'},
              h('div', null, h('b', null, x[0]), h('b', {className:'cost'}, x[1])),
              h('p', null, x.slice(2).map(function(t){ return h('span', {key:t}, t); }))); })),
          h('p', {className:'find2-why' + at(4), role:play.n >= last ? 'status' : undefined}, h('b', null, 'Почему первый: '), w[2]))),
      h('div', {className:'next2-foot'},
        h('p', {className:'dim'}, 'Лоты, детали и цены на схеме вымышленные.'),
        h(Link, {className:'btn', href:'/#zayavka', go:props.go, topic:'Хочу поисковик для своей ниши. Пример: ' + k.name.toLowerCase()}, 'Хочу такой поисковик')));
  }

  function Examples(props){
    return h('section', {className:'section', id:props.embedded ? 'klienty-spisok' : 'primery', style:props.embedded ? {paddingTop:0} : null}, h('div', {className:'wrap'},
      SectionHead('Наши клиенты', 'Что уже работает у наших клиентов', 'Услуги, торговля, обучение, работа команд. Каждое решение можно повторить и адаптировать под ваш бизнес.'),
      h('div', {className:'cases2 dense'}, h(TopCase, {go:props.go}), EXAMPLES.map(function(x){
        const card = h(MiniCase, {key:x.title, x:x, go:props.go});
        return x.next ? h(Fragment, {key:x.title}, card, h(NextCase, {go:props.go, embedded:props.embedded})) : card;
      }), h(FindCase, {go:props.go, embedded:props.embedded})),
      h('p', {className:'draft'}, 'Сообщения, названия и цифры на схемах вымышленные.'),
      REVIEWS.length ? h('div', {className:'reviews'},
        h('h3', null, 'Отзывы клиентов'),
        h('div', {className:'cases2'}, REVIEWS.map(function(r, i){
          return h('figure', {className:'case2 review', key:i},
            h('blockquote', null, '«' + r.text + '»'),
            h('figcaption', {className:'dim'}, r.who + (r.area ? ', ' + r.area.toLowerCase() : '')));
        }))) : null));
  }

  function Grow(props){
    const items = [['/chek-list/','Чек-лист автоматизации','Отметьте, как устроены заявки, документы, учёт и отчёты, и узнайте, что отдать ИИ первым.'],
      ['/razbor/','Разбор бизнеса онлайн','Шесть вопросов о деле: что автоматизировать первым и сколько это стоит.'],
      ['/rutina/','Калькулятор рутины','Сколько денег в месяц съедает ручная работа.'],
      ['/professii/','ИИ для вашей профессии','Фотограф, стилист, тренер, автосервис: что можно отдать ИИ в вашем деле.'],
      ['/vstupit/#ispolnitel','Стать исполнителем','Умеете делать ботов, сайты, видео или тексты — работайте над задачами наших клиентов.'],
      ['/vstupit/','Вступить в Ангар','Анкета для компаний: бесплатная диагностика и место в сообществе собственников.'],
      ['/komanda/','Собрать команду','Проект, для которого нужно несколько человек.']];
    return h('section', {className:'section', id:'esche'}, h('div', {className:'wrap'},
      SectionHead('Ещё в Ангаре', 'Можно начать самому', 'Бесплатные инструменты и сообщество людей, которые внедряют ИИ.'),
      h('div', {className:'formats'}, items.map(function(x){
        return h(Link, {className:'fmt grow2', key:x[0], href:x[0], go:props.go}, h('h3', null, x[1]), h('p', {className:'dim'}, x[2]), h('span', {className:'label'}, 'Открыть →'));
      }))));
  }


  /* ---- вступление в Ангар: компания или исполнитель ---- */
  const JOIN = {
    client:{
      sizes:['Самозанятый или ИП', 'До 10 человек', '10–50 человек', '50–200 человек', 'Больше 200'],
      pains:['Заявки теряются', 'Много ручной работы с документами', 'Отчёты и данные в 1С', 'Переписка с клиентами', 'Совещания без итогов', 'Продвижение и контент', 'Боимся утечки данных'],
      wants:['Сделайте за нас под ключ', 'Научите нашу команду', 'Пока хочу разобраться'],
      perks:[['Бесплатная диагностика','Первый разговор и экспресс-разбор ничего не стоят.'],['Один ответственный','Ведёт проект от начала до конца, остальные работают за ним.'],['Договор и гарантия','Отвечаем за результат. Если исполнитель заболел или ушёл, заменим его.'],['Сообщество','Собственники делятся решениями, которые уже работают у них.']]
    },
    pro:{
      levels:['Учусь, хочу первые проекты', 'Есть 1–5 проектов', 'Работаю профессионально'],
      hours:['До 10 часов в неделю', '10–20 часов', '20–40 часов', 'Полная занятость'],
      perks:[['Заказы без поиска клиентов','Продажи и переговоры берёт на себя Ангар.'],['Оплата в срок','Деньги приходят от Ангара после приёмки, даже если клиент задерживает оплату.'],['Доля с повторов','Если ваше решение внедряют у других клиентов, вы получаете долю с каждого внедрения.'],['Рост','Рейтинг, уровни, обучение новым инструментам, путь до тьютора и партнёра.']],
      quality:['Каждую работу перед сдачей проверяет агент-ревьюер: код, тексты, безопасность данных.', 'Затем её принимает ответственный за проект — только после этого она уходит клиенту.', 'Общение с клиентом, файлы и доступы — внутри Ангара. Так ничего не теряется, а спорные вопросы решаются быстро.', 'Оценки клиентов и результаты проверок влияют на ваш рейтинг и уровень.'],
      rules:['Клиенты, которые пришли через Ангар, работают через Ангар: договор, оплата и гарантия идут через нас.', 'Доступы, код и агенты клиента хранятся в контуре Ангара или клиента, а не в личных аккаунтах.', 'Захотите работать с клиентом напрямую или перейти к нему в штат — это можно сделать официально, по договорённости с Ангаром.']
    }
  };

  function JoinPage(props){
    const [side, setSide] = useState(location.hash === '#ispolnitel' ? 'pro' : 'client'), live = useLeads();
    const [st, setSt] = useState('idle');
    const [pains, setPains] = useState([]), [can, setCan] = useState([]), [rules, setRules] = useState(false);
    const [entry, setEntry] = useState('');
    const DOOR_SIDE = {'Отучиться':'pro'};
    const flip = function(list, set, x){ set(list.indexOf(x) >= 0 ? list.filter(function(y){ return y !== x; }) : list.concat(x)); };
    const C = JOIN.client, P = JOIN.pro, pro = side === 'pro';
    function pick(name, list, label){
      return h('div', {className:'field'}, h('label', {htmlFor:'j-' + name}, label),
        h('select', {id:'j-' + name, name:name}, list.map(function(x){ return h('option', {key:x}, x); })));
    }
    function submit(e){
      e.preventDefault();
      if (st === 'busy') return;
      if (!live){ setSt('off'); return; }
      const f = e.target.elements, v = function(k){ return f[k] ? f[k].value.trim() : ''; };
      if (!goodContact(v('contact'))){ setSt('badtel'); f.contact.focus(); return; }
      if (pro && !can.length){ setSt('noskill'); return; }
      if (pro && !rules){ setSt('norules'); return; }
      const lines = (entry ? ['Как хочу войти: ' + entry] : []).concat(pro ? ['Хочу в команду как исполнитель', 'Умею: ' + can.join(', '), 'Уровень: ' + v('level'), 'Время: ' + v('hours'), 'Город: ' + (v('city') || 'не указан'), 'Работы: ' + (v('works') || 'не указаны'), 'О себе: ' + (v('about') || '—'), 'С правилами работы с клиентами согласен']
        : ['Вступление в Ангар: компания', 'Компания и сфера: ' + v('biz'), 'Размер: ' + v('size'), 'Что болит: ' + (pains.join(', ') || 'не отмечено'), 'Чего хотим: ' + v('want'), 'Подробнее: ' + (v('more') || '—')]);
      const body = {name:v('name'), contact:v('contact'), who:pro ? 'Хочу учиться и работать в ИИ' : 'Свой бизнес — хочу внедрить ИИ',
        task:lines.join('\n'), company:v('company'), consent:f.consent.checked, source:source(), join:side, skills:can};
      setSt('busy');
      fetch('/api/lead', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
        .then(function(r){ if (!r.ok) throw new Error(r.status); setSt('ok'); e.target.reset(); setPains([]); setCan([]); setRules(false); })
        .catch(function(){ setSt('err'); });
    }
    const NOTE = {idle:live ? '' : 'Черновик сайта: приём анкет ещё не подключён.',
      busy:'Отправляем…', ok:pro ? 'Анкета отправлена. Куратор посмотрит работы и напишет вам.' : 'Анкета отправлена. Свяжемся и договоримся о бесплатной диагностике.',
      off:'Анкета не отправлена: приём ещё не подключён.', err:'Не получилось отправить. Попробуйте чуть позже.',
      badtel:BAD_CONTACT, noskill:'Отметьте хотя бы один навык.', norules:'Подтвердите, что согласны с правилами работы с клиентами.'};
    const door = function(v, t){ return h('button', {type:'button', className:'opt', 'aria-pressed':side === v, onClick:function(){ setSide(v); setSt('idle'); history.replaceState(null, '', v === 'pro' ? '#ispolnitel' : '#kompaniya'); }}, t); };
    const perks = pro ? P.perks : C.perks;
    return h('div', {className:'page'}, h('div', {className:'wrap'},
      h('h1', null, 'Вступить в Ангар'),
      h('p', {className:'label'}, 'Как войти: четыре двери'),
      h('div', {className:'formats', style:{margin:'14px 0 40px'}}, FORMATS.map(function(f){
        const on = entry === f[0];
        return h('div', {className:'fmt' + (on || (!entry && f[4]) ? ' hot' : ''), key:f[0]},
          h('h3', null, f[0]), h('div', {className:'price'}, f[1], h('small', null, f[2])),
          h('ul', null, f[3].map(function(li){ return h('li', {key:li}, li); })),
          h('button', {type:'button', className:'btn' + (on ? '' : ' ghost'), 'aria-pressed':on, onClick:function(){
            setEntry(f[0]); const sd = DOOR_SIDE[f[0]] || 'client'; setSide(sd); setSt('idle');
            history.replaceState(null, '', sd === 'pro' ? '#ispolnitel' : '#kompaniya');
            const el = document.getElementById('anketa'); if (el) el.scrollIntoView({behavior:'smooth'}); }}, on ? 'Выбрано' : 'Выбрать'));
      })),
      h('p', {className:'draft', style:{margin:'-26px 0 40px'}}, 'Цифры черновые — поставим финальные, когда посчитаем аренду и загрузку зала.'),
      h('div', {id:'anketa'}),
      h('p', {className:'sub'}, pro ? 'Работайте над задачами клиентов Ангара. Мы приводим заказы, вы делаете то, что умеете лучше всего.' : 'Расскажите о компании. Начнём с бесплатной диагностики: найдём, где теряются время и деньги.'),
      h('div', {className:'opts', role:'group', 'aria-label':'Кто вы', style:{marginBottom:'34px'}}, door('client', 'Я компания или предприниматель'), door('pro', 'Я исполнитель')),
      h('div', {className:'formats', style:{marginBottom:'40px'}}, perks.map(function(x){
        return h('div', {className:'fmt', key:x[0]}, h('h3', null, x[0]), h('p', {className:'dim'}, x[1])); })),
      pro ? h('div', {className:'rules', style:{marginBottom:'40px'}}, h('p', {className:'label'}, 'Как мы проверяем качество'),
        h('ul', null, P.quality.map(function(r){ return h('li', {key:r}, r); }))) : null,
      h('form', {className:'joinform', onSubmit:submit, key:side},
        h('div', {className:'jgrid'},
          h('div', {className:'field'}, h('label', {htmlFor:'j-name'}, 'Как вас зовут'), h('input', {id:'j-name', name:'name', required:true, maxLength:80, autoComplete:'name'})),
          h('div', {className:'field'}, h('label', {htmlFor:'j-contact'}, 'Телефон или телеграм'), h('input', {id:'j-contact', name:'contact', required:true, minLength:4, maxLength:80, placeholder:'+7 … или @имя'}))),
        pro ? h(Fragment, null,
          h('p', {className:'label'}, 'Что вы умеете'),
          h('div', {className:'sgroups'}, DIRECTIONS.map(function(d){
            return h('div', {key:d.name, role:'group', 'aria-label':d.name}, h('p', {className:'dim'}, d.name), h('div', {className:'opts'}, d.skills.map(function(s){
              return h('button', {type:'button', className:'opt', key:s, 'aria-pressed':can.indexOf(s) >= 0, onClick:function(){ flip(can, setCan, s); }}, s); }))); })),
          h('div', {className:'jgrid'}, pick('level', P.levels, 'Опыт'), pick('hours', P.hours, 'Сколько времени готовы уделять')),
          h('div', {className:'jgrid'},
            h('div', {className:'field'}, h('label', {htmlFor:'j-city'}, 'Город'), h('input', {id:'j-city', name:'city', maxLength:60, placeholder:'Казань'})),
            h('div', {className:'field'}, h('label', {htmlFor:'j-works'}, 'Ссылки на работы'), h('input', {id:'j-works', name:'works', maxLength:300, placeholder:'Портфолио, GitHub, Behance'}))),
          h('div', {className:'field'}, h('label', {htmlFor:'j-about'}, 'Коротко о себе'), h('textarea', {id:'j-about', name:'about', rows:3, maxLength:400})),
          h('div', {className:'rules'}, h('p', {className:'label'}, 'Правила работы с клиентами'),
            h('ul', null, P.rules.map(function(r){ return h('li', {key:r}, r); })),
            h('label', {className:'agree'}, h('input', {type:'checkbox', checked:rules, onChange:function(e){ setRules(e.target.checked); }}), h('span', null, 'Согласен с этими правилами'))))
        : h(Fragment, null,
          h('div', {className:'jgrid'},
            h('div', {className:'field'}, h('label', {htmlFor:'j-biz'}, 'Компания и сфера'), h('input', {id:'j-biz', name:'biz', required:true, maxLength:120, placeholder:'Например, автосервис или производство мебели'})),
            pick('size', C.sizes, 'Сколько человек в компании')),
          h('p', {className:'label'}, 'Что хочется улучшить'),
          h('div', {className:'opts', role:'group', 'aria-label':'Что хочется улучшить', style:{marginBottom:'18px'}}, C.pains.map(function(x){
            return h('button', {type:'button', className:'opt', key:x, 'aria-pressed':pains.indexOf(x) >= 0, onClick:function(){ flip(pains, setPains, x); }}, x); })),
          pick('want', C.wants, 'Как удобнее работать'),
          h('div', {className:'field'}, h('label', {htmlFor:'j-more'}, 'Что ещё важно знать'), h('textarea', {id:'j-more', name:'more', rows:3, maxLength:600, placeholder:'Какие программы уже есть: 1С, CRM, таблицы'}))),
        h('input', {className:'trap', name:'company', tabIndex:-1, autoComplete:'off', 'aria-hidden':true}),
        h('label', {className:'agree'}, h('input', {type:'checkbox', name:'consent', required:true}),
          h('span', null, 'Даю ', h('a', {href:'/soglasie/', target:'_blank'}, 'согласие на обработку персональных данных'))),
        h('button', {className:'btn', type:'submit', disabled:st === 'busy'}, pro ? 'Отправить анкету исполнителя' : 'Вступить и получить диагностику'),
        h('p', {className:'note say ' + st, role:'status'}, NOTE[st]))));
  }

  function App(){
    const [loc, setLoc] = useState({path:here(), hash:location.hash, y:history.state && history.state.y});
    const [topic, setTopic] = useState('');
    const view = findPage(loc.path);

    function go(href, about){
      const u = new URL(href, location.origin);
      const same = !view && u.pathname === '/';
      saveY();
      if (u.pathname + u.hash !== here() + location.hash) history.pushState({}, '', BASE + u.pathname + u.hash);
      if (about) setTopic(about);
      if (same){ if (!toHash(u.hash, true)) window.scrollTo({top:0, behavior:'smooth'}); return; }
      setLoc({path:u.pathname, hash:u.hash});
    }
    useEffect(function(){
      history.scrollRestoration = 'manual';
      function pop(e){ setLoc({path:here(), hash:location.hash, y:e.state && e.state.y}); }
      window.addEventListener('popstate', pop);
      window.addEventListener('pagehide', saveY);
      return function(){ window.removeEventListener('popstate', pop); window.removeEventListener('pagehide', saveY); };
    }, []);
    useLayoutEffect(function(){
      document.title = view ? view.title : HOME_TITLE;
      if (typeof loc.y === 'number') jumpTo(loc.y);
      else if (!toHash(loc.hash)) jumpTo(0);
    }, [loc]);

    let body;
    if (view && view.type === 'room') body = h(RoomPage, {i:view.i, topic:view.topic, go:go});
    else if (view && view.type === 'try') body = h(TryPage, {key:view.path, item:TRY[view.i], go:go});
    else if (view && view.type === 'people') body = h(HubPage, {go:go, start:'lyudi'});
    else if (view && view.type === 'cases') body = h(HubPage, {go:go, start:'klienty'});
    else if (view && view.type === 'team') body = h(TeamPage, {go:go});
    else if (view && view.type === 'rutina') body = h(RoutinePage, {go:go});
    else if (view && view.type === 'site') body = h(SitePage, {go:go});
    else if (view && view.type === 'join') body = h(JoinPage, {go:go});
    else if (view && view.type === 'profs') body = h(ProfsPage, {go:go});
    else if (view && view.type === 'check') body = h(CheckPage, {go:go});
    else if (view && view.type === 'razbor') body = h(RazborPage, {go:go});
    else if (view) body = h(ProfPage, {item:view, go:go});
    else body = h(Fragment, null,
      h(Stage, {go:go}), h(Hero, {go:go}), h(Ladder, {go:go}), h(Examples, {go:go}),
      h(Tasks, {go:go}), h(Try, {go:go}), h(Levels, {go:go}), h(Start, {go:go}), h(Work, {go:go}), h(People, {go:go}), h(Rooms, {go:go}), h(Band),
      h(Professions, {go:go}), h(Formats, {go:go}), h(Efir), h(Community, {go:go}), h(Breakfast, {go:go}), h(Grow, {go:go}),
      h(Band, {src:'/img/front.jpg', label:'Приезжай', title:'Дверь открыта каждый будний день'}),
      h(Lead, {topic:topic, key:topic}));

    return h(Fragment, null,
      h(Nav, {go:go}),
      h(Music),
      body,
      h('footer', null,
        h('div', {className:'wrap foot'},
          h('div', null, 'ANGAR · Казань · черновик сайта'),
          h('div', null, 'Адрес: ' + (SITE.address || 'уточняется')),
          h('div', null, 'Телефон: ' + (SITE.phone || 'уточняется')),
          h('div', null, 'Владелец сайта: ' + (SITE.owner || 'уточняется')),
          h('a', {href:'/politika/'}, 'Политика обработки данных'), ' · ',
          h('a', {href:'/oferta/'}, 'Оферта')
        )
      )
    );
  }

  try {
    if (ReactDOM.createRoot) ReactDOM.createRoot(root).render(h(App));
    else ReactDOM.render(h(App), root);
  } catch (err) {
    fail('Не удалось собрать страницу: ' + (err && err.message ? err.message : err));
  }
})();

