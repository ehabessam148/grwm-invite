'use strict';
// The invitation a guest opens from a link such as https://.../#<id> or #<id>.en
// The id stays after the # so it is never sent to the web host.
const API = 'https://elasbrevhovplljesgcr.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_F5KlqFlXgbS8gfhSoFQzGg_zaq5Mo8u'; // public by design; the database decides what it may do

const $ = (id) => document.getElementById(id);
const [link, asked] = location.hash.slice(1).split('.');
const demo = link === 'demo' || link === 'demo-group';
let lang = asked === 'en' ? 'en' : 'ar';
let data = null, mine = null, state = 'loading', opened = false;
let form = { coming: null, people: 1, name: '', busy: false, error: '', done: false };
const t = (en, ar) => (lang === 'en' ? en : ar);

/** Builds an element. Text is always set as text, never as HTML, because guests and couples write it. */
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== ''));
  return e;
}

const saved = {
  get: () => { try { return localStorage.getItem('reply-' + link); } catch { return null; } },
  set: (id) => { try { localStorage.setItem('reply-' + link, id); } catch { /* private mode: they can still answer */ } },
};

async function call(name, body) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(API + name, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || 'failed');
    return j;
  } finally {
    clearTimeout(timer);
  }
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function load() {
  state = 'loading';
  draw();
  try {
    if (demo) data = sample();
    else if (!uuid.test(link)) data = null;
    else {
      mine = link;
      const before = saved.get(); // answered before through a general link
      data = before ? await call('invite_open', { link: before }) : null;
      if (data) mine = before;
      else data = await call('invite_open', { link });
    }
    state = data ? 'ready' : 'none';
    if (data && data.guest) {
      const g = data.guest;
      form = { ...form, coming: g.reply === 0 ? null : g.reply === 1, people: Math.min(g.coming, g.max), done: g.reply !== 0 };
    }
  } catch {
    state = 'offline';
  }
  draw();
}

function sample() {
  const day = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  return {
    bride: 'منى', groom: 'كريم', date: day, minute: 1140, place: 'villa', city: 'Cairo', venue: 'فيلا الياسمين، التجمع الخامس',
    notes: ['smoke', 'age'], min_age: 20, own_note: '', gift_mode: 'none', gifts: [], open: true,
    guest: link === 'demo' ? { name: 'عيلة خالة سعاد', max: 4, reply: 0, coming: 4 } : null,
  };
}

const placeName = (p) => ({ hall: t('Hall', 'قاعة'), villa: t('Villa', 'فيلا'), roof: t('Roof', 'روف'), house: t('House', 'بيت') })[p] || t('Garden', 'جنينة');
const cityName = (c) => ({ Cairo: t('Cairo', 'القاهرة'), Giza: t('Giza', 'الجيزة') })[c] || t('Alexandria', 'إسكندرية');
const noteText = (k) => ({
  smoke: t('Please do not smoke indoors', 'من فضلكم، التدخين ممنوع في الأماكن المقفولة'),
  ontime: t('Please arrive on time', 'يا ريت تيجوا في الميعاد'),
  reply: t('Please tell us if you are coming', 'يا ريت تأكدوا لنا هتقدروا تيجوا ولا لأ'),
  age: t(`Please, no guests under ${data.min_age}`, `من فضلكم مفيش دخول لأقل من ${data.min_age} سنة`),
  photos: t('Please ask before posting photos', 'يا ريت تستأذنوا قبل ما تنشروا صور'),
})[k];

/** Each name keeps its own direction, so an Arabic name in an English line stays in order. */
const couple = () => t(`\u2068${data.bride}\u2069 and \u2068${data.groom}\u2069`, `\u2068${data.bride}\u2069 و\u2068${data.groom}\u2069`);

function timeText(m) {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? t('am', 'ص') : t('pm', 'م')}`;
}
const dateText = (d) => new Intl.DateTimeFormat(t('en-GB', 'ar-EG-u-nu-latn'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));

/** A map link the couple pasted, or a map search for the address they wrote. */
function mapLink(venue) {
  const m = venue.match(/https?:\/\/\S+/i);
  if (m) try { return { href: new URL(m[0]).href, text: venue.replace(m[0], '').trim() }; } catch { /* not a real link */ }
  return { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${venue}, ${cityName(data.city)}`), text: venue };
}

function draw() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.toggle('closed', !opened);
  $('cover').classList.toggle('open', opened);
  $('inside').hidden = state !== 'ready';
  $('inside').inert = !opened;
  drawFront();
  if (state !== 'ready') return;
  document.title = t(`${couple()}: wedding invitation`, `فرح ${couple()}`);
  $('lang').textContent = t('عربي', 'EN');
  $('lang').lang = t('ar', 'en');
  drawCard();
  drawReply();
}

function drawFront() {
  const front = $('front');
  if (opened) return;
  const again = el('button', { type: 'button', textContent: t('Try again', 'المحاولة تاني'), onclick: load });
  if (state === 'loading') front.replaceChildren(el('b', { textContent: t('One moment', 'ثانية واحدة') }));
  if (state === 'offline') front.replaceChildren(t('We could not open the invitation. Check your internet.', 'الدعوة ما فتحتش. اتأكدوا من النت.'), el('br'), again);
  if (state === 'none') front.replaceChildren(el('b', { textContent: t('This link does not work', 'اللينك ده مش شغال') }), t('Ask the couple to send it again.', 'اطلبوا من العرسان يبعتوه تاني.'));
  if (state === 'ready') {
    const who = data.guest ? data.guest.name : couple();
    front.replaceChildren(
      t('A wedding invitation', 'دعوة فرح'),
      el('b', { dir: data.guest ? 'auto' : '', className: who.length > 26 ? 'long' : '', textContent: who }),
      el('button', { type: 'button', textContent: t('Open the invitation', 'فتح الدعوة') }),
    );
  }
}

function open() {
  opened = true;
  draw();
  setTimeout(() => { $('cover').hidden = true; }, calm() ? 0 : 1900);
  scrollTo(0, 0);
}

function drawCard() {
  const p = (text) => el('p', { dir: 'auto', textContent: text });
  const map = data.venue ? mapLink(data.venue) : null;
  const notes = [...['smoke', 'ontime', 'reply', 'age', 'photos'].filter((k) => data.notes.includes(k) && k !== 'reply').map(noteText), data.own_note].filter(Boolean);
  const kids = [
    p(t('With love, we invite you to the wedding of', 'بكل الحب بندعوكم لفرح')),
    el('h1', {}, el('span', { dir: 'auto', textContent: data.bride }), el('small', { textContent: t('and', 'و') }), el('span', { dir: 'auto', textContent: data.groom })),
    el('hr'),
    el('strong', { textContent: dateText(data.date) }),
    p(timeText(data.minute)),
    p(placeName(data.place) + t(', ', '، ') + cityName(data.city)),
    map && map.text ? p(map.text) : null,
    map ? el('a', { href: map.href, target: '_blank', rel: 'noopener noreferrer', textContent: t('Open the map', 'فتح الخريطة') }) : null,
  ];
  if (notes.length) kids.push(el('hr'), ...notes.map(p));
  if (data.gift_mode === 'none') kids.push(el('hr'), el('strong', { textContent: t('Your presence is the best gift.', 'وجودكم معانا أحلى هدية.') }));
  if (data.gifts.length) kids.push(el('hr'), el('strong', { textContent: t('If you would like to bring a gift, we would love one of these:', 'لو حابين تجيبوا هدية، دي حاجات هتفرحنا:') }), ...data.gifts.map(p), p(t('Tell us which one you choose, so nobody brings the same gift.', 'قولوا لنا اخترتوا إيه، عشان محدش يجيب نفس الهدية.')));
  $('card').replaceChildren(...kids.filter(Boolean));
}

function drawReply() {
  const box = $('reply'), max = data.guest ? data.guest.max : 10;
  if (!data.open) return box.replaceChildren(el('h2', { textContent: t('Thank you for being with us', 'شكرًا إنكم كنتم معانا') }));
  if (form.done) {
    return box.replaceChildren(
      el('h2', { textContent: form.coming ? t('See you at the wedding!', 'مستنيينكم في الفرح!') : t('We will miss you', 'هتوحشونا') }),
      el('p', { textContent: form.coming ? (form.people === 1 ? t('We told the couple: 1 person is coming.', 'بلّغنا العرسان إن فرد واحد جاي.') : t(`We told the couple: ${form.people} people are coming.`, `بلّغنا العرسان بعددكم: ${form.people}.`)) : t('We told the couple. Thank you for letting them know.', 'بلّغنا العرسان. شكرًا إنكم عرّفتوهم.') }),
      el('button', { type: 'button', className: 'plain', textContent: t('Change my reply', 'تغيير الرد'), onclick: () => { form.done = false; drawReply(); } }),
    );
  }
  const pick = (yes, text) => {
    const b = el('button', { type: 'button', textContent: text, onclick: () => { form.coming = yes; form.error = ''; drawReply(); } });
    b.setAttribute('aria-pressed', String(form.coming === yes));
    return b;
  };
  const step = (by, name, sign) => {
    const b = el('button', { type: 'button', textContent: sign, disabled: form.people + by < 1 || form.people + by > max, onclick: () => { form.people += by; drawReply(); } });
    b.setAttribute('aria-label', name);
    return b;
  };
  const name = el('input', { value: form.name, maxLength: 80, autocomplete: 'name', dir: 'auto', oninput: (e) => { form.name = e.target.value; } });
  box.replaceChildren(...[
    el('h2', { textContent: t('Are you coming?', 'هتيجوا؟') }),
    el('p', { textContent: t('Your reply goes straight to the couple.', 'ردكم بيوصل للعرسان على طول.') }),
    data.guest ? null : el('label', {}, t('Your name or family name', 'اسمكم أو اسم العيلة'), name),
    el('div', { className: 'pick' }, pick(true, t('Yes, coming', 'أيوه، جايين')), pick(false, t('Sorry, cannot', 'للأسف مش هنقدر'))),
    form.coming && max > 1
      ? el('div', { className: 'count' }, t('How many of you?', 'هتيجوا كام واحد؟'), el('div', {}, step(-1, t('One less', 'أقل واحد'), '−'), el('output', { textContent: form.people }), step(1, t('One more', 'أكتر واحد'), '+')))
      : null,
    el('button', { type: 'button', className: 'main', disabled: form.coming === null || form.busy, textContent: form.busy ? t('Sending', 'بيتبعت') : t('Send reply', 'إرسال الرد'), onclick: send }),
    form.error ? el('p', { className: 'bad', textContent: form.error }) : null,
  ].filter(Boolean));
}

function problem(message) {
  if (/bad name/.test(message)) return t('Write your name first.', 'اكتبوا اسمكم الأول.');
  if (/bad people/.test(message)) return t('The couple changed the number of people. Open the link again.', 'العرسان عدّلوا العدد. افتحوا اللينك من جديد.');
  if (/bad link/.test(message)) return t('This link no longer works. Ask the couple for a new one.', 'اللينك ده وقف. اطلبوا لينك جديد من العرسان.');
  if (/too many/.test(message)) return t('The list is full. Please tell the couple yourself.', 'القائمة كملت. بلّغوا العرسان بنفسكم.');
  if (/wedding passed/.test(message)) return t('The wedding day has passed.', 'يوم الفرح عدّى.');
  return t('Your reply was not sent. Check your internet and try again.', 'الرد ما اتبعتش. اتأكدوا من النت وجربوا تاني.');
}

async function send() {
  if (form.busy) return;
  if (!data.guest && form.name.trim().length < 2) {
    form.error = problem('bad name');
    drawReply();
    $('reply').querySelector('input').focus();
    return;
  }
  form.busy = true;
  form.error = '';
  drawReply();
  try {
    const id = demo ? link : await call('invite_reply', { link: mine, is_coming: form.coming, people: form.people, guest_name: data.guest ? null : form.name.trim() });
    if (!demo && id !== link) saved.set(id);
    mine = id;
    data.guest ??= { name: form.name.trim(), max: 10 };
    form.done = true;
    if (form.coming) petals();
  } catch (e) {
    form.error = problem(e.message || '');
  }
  form.busy = false;
  drawReply();
  if (form.done) $('reply').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); // the thank-you stays in sight
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Petals fall once, like in the app. */
function petals() {
  if (calm()) return;
  const c = $('petals'), g = c.getContext('2d'), k = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  c.width = w * k;
  c.height = h * k;
  const shape = new Path2D('M0 11C-12 4-10-10 0-8C10-10 12 4 0 11');
  const all = Array.from({ length: 46 }, (_, i) => ({ at: Math.random() * 0.35, x: Math.random() * w, spin: 2 + Math.random() * 5, near: 0.8 + Math.random(), turn: Math.random() * 6, color: ['#f3e6df', '#e3b7ae', '#b5636a', '#7d2a33'][i % 4] }));
  const start = performance.now();
  (function frame(now) {
    const x = (now - start) / 3400;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    if (x >= 1) return;
    for (const p of all) {
      const d = (x - p.at) / 0.65;
      if (d <= 0 || d >= 1) continue;
      g.save();
      g.translate(p.x + Math.sin(p.turn + d * 5) * 26, -20 + d * (h + 40));
      g.rotate(p.turn + d * p.spin);
      g.scale(p.near, p.near * Math.cos(p.turn + d * p.spin * 2));
      g.fillStyle = p.color;
      g.fill(shape);
      g.restore();
    }
    requestAnimationFrame(frame);
  })(start);
}

$('cover').onclick = () => { if (state === 'ready' && !opened) open(); }; // anywhere on the doors, the button included
$('lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; draw(); };
addEventListener('hashchange', () => location.reload());
load();
