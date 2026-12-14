// Агент «Веб»: из ответов клиента собирает одностраничный сайт. Только факты клиента, ничего не придумывает.
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const lines = v => str(v, 3000).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30);
export const STYLES = {
  'Светлый':   {bg:'#FBFAF7', ink:'#1D2A26', soft:'#5A6762', card:'#FFFFFF', line:'#DFE3DD', main:'#1F6B52', on:'#FFFFFF', font:'"Segoe UI",system-ui,sans-serif', r:'14px'},
  'Тёмный':    {bg:'#14171C', ink:'#EEF1F5', soft:'#A5AEBB', card:'#1D222A', line:'#313946', main:'#F2B84B', on:'#1A1509', font:'system-ui,"Segoe UI",sans-serif', r:'6px'},
  'Спокойный': {bg:'#F3F0F5', ink:'#2C2233', soft:'#695E71', card:'#FFFFFF', line:'#DDD5E2', main:'#6A3F7C', on:'#FFFFFF', font:'Georgia,"Times New Roman",serif', r:'2px'}
};
export function cleanBrief(b){
  const r = {name:str(b.name, 80), offer:str(b.offer, 160), about:str(b.about, 1200), services:str(b.services, 3000), steps:str(b.steps, 1500),
    phone:str(b.phone, 40), telegram:str(b.telegram, 60).replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, ''), address:str(b.address, 160), hours:str(b.hours, 120),
    style:Object.hasOwn(STYLES, b.style) ? b.style : 'Светлый'};
  const miss = [!r.name && 'название', !r.offer && 'главную фразу', !r.services && 'услуги', !r.phone && !r.telegram && 'телефон или телеграм'].filter(Boolean);
  if (miss.length) return {error:'Не хватает: ' + miss.join(', ')};
  if (r.telegram && !/^[A-Za-z]\w{4,31}$/.test(r.telegram)) return {error:'Телеграм укажи как @имя'};
  if (r.phone && r.phone.replace(/\D/g, '').length < 6) return {error:'Проверь телефон'};
  return {brief:r};
}
export function buildSite(b){
  const c = STYLES[b.style], tel = b.phone.replace(/[^\d+]/g, '');
  const links = [b.phone && `<a class="btn" href="tel:${esc(tel)}">Позвонить</a>`, b.telegram && `<a class="btn${b.phone ? ' alt' : ''}" href="https://t.me/${esc(b.telegram)}">Написать в Telegram</a>`].filter(Boolean).join('');
  const services = lines(b.services).map(s => { const [n, ...p] = s.split(/\s+[—–-]\s+/); return `<li><span>${esc(n)}</span>${p.length ? `<b>${esc(p.join(' — '))}</b>` : ''}</li>`; }).join('');
  const steps = lines(b.steps).map(s => `<li>${esc(s)}</li>`).join('');
  const info = [b.address && ['Адрес', b.address], b.hours && ['Когда работаем', b.hours], b.phone && ['Телефон', b.phone]].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(b.name)}</title><meta name="description" content="${esc(b.offer)}"><meta property="og:title" content="${esc(b.name)}"><meta property="og:description" content="${esc(b.offer)}">
<style>*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:${c.bg};color:${c.ink};font:18px/1.6 ${c.font}}.w{max-width:960px;margin:0 auto;padding:0 22px}
header{padding:26px 0;font-weight:700;font-size:20px}h1{font-size:clamp(34px,6.5vw,64px);line-height:1.08;margin:0 0 28px;max-width:17ch;text-wrap:balance;overflow-wrap:anywhere}h2{font-size:clamp(26px,4vw,36px);line-height:1.15;margin:0 0 22px}
.hero{padding:7vh 0 10vh}.links{display:flex;flex-wrap:wrap;gap:12px}.btn{display:inline-block;background:${c.main};color:${c.on};padding:15px 26px;border:2px solid ${c.main};border-radius:${c.r};text-decoration:none;font-weight:600}.alt{background:none;color:${c.ink}}
a:focus-visible{outline:3px solid ${c.main};outline-offset:3px}section{padding:56px 0;border-top:1px solid ${c.line}}.price{list-style:none;margin:0;padding:0;background:${c.card};border:1px solid ${c.line};border-radius:${c.r}}
.price li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 24px;padding:17px 22px;border-top:1px solid ${c.line}}.price li:first-child{border:0}.price b{white-space:nowrap}p{max-width:62ch;white-space:pre-line;margin:0}
ol{margin:0;padding-left:24px;display:grid;gap:12px}ol li::marker{color:${c.main};font-weight:700}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:22px;margin:0 0 30px}dt{color:${c.soft};font-size:15px}dd{margin:0}footer{padding:26px 0 40px;color:${c.soft};font-size:15px}</style></head>
<body><div class="w"><header>${esc(b.name)}</header><main><div class="hero"><h1>${esc(b.offer)}</h1><div class="links">${links}</div></div>
<section><h2>Услуги${/\s[—–-]\s/.test(b.services) ? ' и цены' : ''}</h2><ul class="price">${services}</ul></section>
${b.about ? `<section><h2>О нас</h2><p>${esc(b.about)}</p></section>\n` : ''}${steps ? `<section><h2>Как всё проходит</h2><ol>${steps}</ol></section>\n` : ''}<section><h2>Связаться</h2>${info ? `<dl>${info}</dl>` : ''}<div class="links">${links}</div></section></main>
<footer>${esc(b.name)}</footer></div></body></html>
`;
}
