// YTCutter — site. Links de download e troca de idioma (PT/EN).

// ---------- ajuste aqui ao publicar ----------
const REPO = 'EnricoHidalgo/ytcutter';        // usuário/repositório no GitHub
const SETUP = 'YTCutter-Setup.exe';           // nome do instalador anexado em cada Release
// -----------------------------------------------

const RELEASE_URL = `https://github.com/${REPO}/releases/latest/download/${SETUP}`;
const REPO_URL = `https://github.com/${REPO}`;

document.querySelectorAll('.download-link').forEach(a => {
  a.href = RELEASE_URL;
  a.setAttribute('download', '');
});
document.querySelectorAll('.github-link').forEach(a => { a.href = REPO_URL; });

const EN = {
  'nav.label': 'Sections',
  'nav.tools': 'Tools',
  'nav.how': 'How it works',
  'nav.safe': 'Safety',
  'nav.download': 'Download',
  'nav.menu': 'Open menu',
  'hero.pill': 'Free and open source, for Windows',
  'hero.alt.animate': 'YTCutter screen: a clip marked on the timeline and a square crop over the video',
  'hero.alt.download': 'YTCutter in the Download section, with a YouTube video loaded',
  'hero.alt.images': 'YTCutter converting images to JPEG XL',
  'tabs.label': 'App screens',
  'tabs.animate': 'GIF and JPEG XL',
  'tabs.download': 'Download',
  'tabs.images': 'Images',
  'hero.f1': 'MP4, MP3, GIF and JPEG XL',
  'hero.f2': 'No account, no ads',
  'zoom.open': 'Enlarge image',
  'zoom.close': 'Close',
  'cmp.title': 'Drag and compare.',
  'cmp.lead': 'The same frame, turned into a GIF two ways. On the left, the fixed 256-colour palette many converters use. On the right, YTCutter, which picks the colours for every frame.',
  'cmp.common': 'Fixed palette',
  'cmp.ours': 'YTCutter',
  'cmp.range': 'Move the divider between the two versions',
  'cmp.alt.ours': 'Frame from the GIF made by YTCutter, with faithful colours',
  'cmp.alt.common': 'The same frame in a fixed-palette GIF, yellowish and grainy',
  'sav.title': 'The three files from the screenshot, before and after:',
  'hero.title': 'The exact clip, in the right format.',
  'hero.lead': 'Download from YouTube, make GIFs and JPEG XL, and shrink images without anything leaving your computer.',
  'cta.windows': 'Download for Windows',
  'cta.source': 'See the code',
  'cta.fine': 'Free. For PCs running Windows 10 or 11 (64-bit).',
  'tools.title': 'Three tools, one window.',
  'tools.dl.name': 'Download',
  'tools.dl.title': 'Video or just the audio, cut where you marked it.',
  'tools.dl.1': 'MP4 up to 4K or MP3 up to 320 kbps.',
  'tools.dl.2': 'Pick a clip on the timeline or grab the whole thing.',
  'tools.dl.3': 'Cuts follow the original video’s timing, never early or late.',
  'tools.dl.alt': 'YTCutter’s Download section with a video loaded and the choice between video and audio',
  'tools.gif.name': 'GIF and JPEG XL',
  'tools.gif.title': 'GIFs with real colour.',
  'tools.gif.1': 'A colour palette for every frame and up to 50 frames per second.',
  'tools.gif.2': 'Crop to what matters and adjust colour, sharpness and speed.',
  'tools.gif.3': 'Or make an animated JPEG XL: more colour, smaller file.',
  'tools.gif.4': 'You see the result first and only save what you like.',
  'tools.gif.alt': 'Animated GIF of a giant rabbit watching a butterfly, made in YTCutter',
  'tools.gif.caption': 'Made in YTCutter from Big Buck Bunny: 3.4 seconds, 420 pixels, 20 frames per second.',
  'tools.img.name': 'Images to JPEG XL',
  'tools.img.title': 'The same image, taking up less space.',
  'tools.img.1': 'Drop several photos, screenshots or GIFs at once.',
  'tools.img.2': 'Choose lossless, visually identical or smaller.',
  'tools.img.3': 'Every file shows how much it shrank.',
  'tools.img.alt': 'YTCutter’s images section showing three converted files and how much each one shrank',
  'how.title': 'How it works',
  'how.1.title': 'Install',
  'how.1.text': 'Download the installer, open it and you’re done. A shortcut appears on your desktop.',
  'how.2.title': 'Choose',
  'how.2.text': 'Paste a YouTube link or drag in a file. Mark the clip and, if you want, the area of the frame.',
  'how.3.title': 'Save',
  'how.3.text': 'Generate, check the preview and save to the folder you choose.',
  'safe.title': 'Why it’s safe',
  'safe.lead': 'YTCutter works inside your computer. It has no cloud server, asks for no account and doesn’t know who you are.',
  'safe.1.title': 'Your files stay here',
  'safe.1.text': 'Everything is processed on your PC. The internet is only used to fetch the YouTube video you asked for.',
  'safe.2.title': 'Open source',
  'safe.2.text': 'Every line is on GitHub. Anyone can read it, check it and build it themselves.',
  'safe.3.title': 'Well-known tools',
  'safe.3.text': 'Underneath are FFmpeg, yt-dlp and libjxl, open projects used all over the world.',
  'safe.4.title': 'No account, ads or tracking',
  'safe.4.text': 'No sign-up, no advertising and no usage data collected.',
  'safe.smartscreen': 'The first time, Windows may warn that the app comes from an unknown publisher. That happens to programs without a paid signature. Click “More info” and then “Run anyway”.',
  'get.title': 'For now, PC only.',
  'get.lead': 'YTCutter runs on 64-bit Windows 10 and 11. There’s no Mac, Linux or phone version yet.',
  'get.req1': 'Windows 10 or 11, 64-bit',
  'get.req2': 'Internet only to download from YouTube',
  'get.req3': 'Free and open source',
  'get.version': 'Version 2.0.0',
  'foot.rights': 'Only download what you have the right to download. YTCutter is not affiliated with YouTube or Google.',
  'foot.credits': 'Sample images: <a href="https://peach.blender.org/">Big Buck Bunny</a>, © Blender Foundation, CC BY 3.0 licence. Uses <a href="https://ffmpeg.org/">FFmpeg</a>, <a href="https://github.com/yt-dlp/yt-dlp">yt-dlp</a> and <a href="https://github.com/libjxl/libjxl">libjxl</a>.',
  'foot.github': 'Code on GitHub',
};

// o português está no próprio HTML; guarda-o para poder voltar
const PT = {};
document.querySelectorAll('[data-i18n]').forEach(el => { PT[el.dataset.i18n] = el.textContent; });
document.querySelectorAll('[data-i18n-html]').forEach(el => { PT[el.dataset.i18nHtml] = el.innerHTML; });
document.querySelectorAll('[data-i18n-attr]').forEach(el => {
  const [attr, key] = el.dataset.i18nAttr.split(':');
  PT[key] = el.getAttribute(attr);
});
const TITLES = {
  pt: document.title,
  en: 'YTCutter: cut videos, make GIFs and JPEG XL on your PC',
};

function setLang(lang) {
  const dict = lang === 'en' ? EN : PT;
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  document.title = TITLES[lang];
  document.querySelectorAll('[data-i18n]').forEach(el => { const v = dict[el.dataset.i18n]; if (v) el.textContent = v; });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { const v = dict[el.dataset.i18nHtml]; if (v) el.innerHTML = v; });
  document.querySelectorAll('[data-i18n-attr]').forEach(el => {
    const [attr, key] = el.dataset.i18nAttr.split(':');
    if (dict[key]) el.setAttribute(attr, dict[key]);
  });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  try { localStorage.setItem('ytc.site.lang', lang); } catch (_) {}
}

document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

let saved = null;
try { saved = localStorage.getItem('ytc.site.lang'); } catch (_) {}
const initial = saved || (/^pt\b/i.test(navigator.language || '') ? 'pt' : 'en');
if (initial === 'en') setLang('en');


// ---------- cabeçalho: fica mais sólido ao rolar; menu no celular ----------
const nav = document.getElementById('nav');
const menuBtn = nav.querySelector('.menu-btn');
const menu = document.getElementById('menu');
const onScrollNav = () => nav.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScrollNav, { passive: true });
onScrollNav();
const setMenu = open => { menuBtn.setAttribute('aria-expanded', open); menu.hidden = !open; };
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- monitor 3D: inclina com o mouse e se endireita ao rolar ----------
const stage = document.getElementById('stage');
const monitor = document.getElementById('monitor');
const hero = document.getElementById('hero');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
let mouse = { x: 0, y: 0 }, cur = { rx: 0, ry: 0, s: 1, ty: 0 };

if (!reduced) {
  if (finePointer) {
    hero.addEventListener('pointermove', e => {
      const r = monitor.getBoundingClientRect();
      mouse.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      mouse.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      const screen = monitor.querySelector('.screen').getBoundingClientRect();
      monitor.style.setProperty('--gx', ((e.clientX - screen.left) / screen.width) * 100 + '%');
      monitor.style.setProperty('--gy', ((e.clientY - screen.top) / screen.height) * 100 + '%');
      stage.classList.add('is-hover');
    });
    hero.addEventListener('pointerleave', () => { mouse.x = 0; mouse.y = 0; stage.classList.remove('is-hover'); });
  }

  const wide = matchMedia('(min-width: 1101px)');
  const tick = () => {
    const r = stage.getBoundingClientRect();
    let target;
    if (wide.matches) {
      // ao lado do texto: começa virado para ele e se endireita conforme o topo sai da tela
      const p = Math.max(0, Math.min(1, scrollY / (innerHeight * 0.7)));
      target = { rx: 6 * (1 - p) - mouse.y * 6, ry: -16 * (1 - p) + mouse.x * 10, s: 1 - 0.06 * p, ty: -40 * p };
    } else {
      // empilhado: deitado para trás até chegar perto do centro da tela
      const p = Math.max(0, Math.min(1, 1 - (r.top - innerHeight * 0.18) / (innerHeight * 0.6)));
      target = { rx: 22 * (1 - p) - mouse.y * 6, ry: mouse.x * 9, s: 0.92 + 0.08 * p, ty: 24 * (1 - p) };
    }
    for (const k in cur) cur[k] += (target[k] - cur[k]) * 0.09;
    monitor.style.setProperty('--rx', cur.rx.toFixed(3) + 'deg');
    monitor.style.setProperty('--ry', cur.ry.toFixed(3) + 'deg');
    monitor.style.setProperty('--s', cur.s.toFixed(4));
    monitor.style.setProperty('--ty', cur.ty.toFixed(2) + 'px');
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- abas da tela do monitor (trocam sozinhas até alguém clicar) ----------
const tabs = [...document.querySelectorAll('.screens [role=tab]')];
const shots = [...monitor.querySelectorAll('.shot')];
const glow = stage.querySelector('.glow');
const TONES = { coral: 'var(--coral)', lilac: 'var(--lilac)', teal: 'var(--teal)' };
let auto = null;
function showScreen(tab) {
  tabs.forEach(t => t.setAttribute('aria-selected', t === tab));
  shots.forEach(s => s.classList.toggle('is-active', s.dataset.shot === tab.dataset.target));
  glow.style.setProperty('--glow', TONES[tab.dataset.tone]);
}
const stopAuto = () => { clearInterval(auto); stage.classList.remove('is-auto'); };
tabs.forEach(t => t.addEventListener('click', () => { stopAuto(); showScreen(t); }));
if (!reduced) {
  stage.classList.add('is-auto');
  auto = setInterval(() => {
    const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    const next = tabs[(i + 1) % tabs.length];
    showScreen(next);
    // reinicia a animação da barrinha
    const bar = next.querySelector('.bar'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
  }, 5000);
  monitor.addEventListener('pointerenter', stopAuto, { once: true });
}

// ---------- seções aparecem ao entrar na tela ----------
const revealEls = [...document.querySelectorAll('[data-reveal]')];
if ('IntersectionObserver' in window && !reduced) {
  // atraso escalonado para itens irmãos (passos, cartões)
  revealEls.forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    if (sibs.length > 1) el.style.setProperty('--d', sibs.indexOf(el) * 0.09 + 's');
  });
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  revealEls.forEach(el => io.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('is-in'));
}

// ---------- imagens que inclinam com o mouse ----------
if (finePointer && !reduced) {
  document.querySelectorAll('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.classList.add('is-tilting');
      el.style.transform = `perspective(1200px) rotateX(${((0.5 - y) * 8).toFixed(2)}deg) rotateY(${((x - 0.5) * 10).toFixed(2)}deg) translateY(-4px)`;
      el.style.setProperty('--gx', x * 100 + '%');
      el.style.setProperty('--gy', y * 100 + '%');
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('is-tilting'); el.style.transform = ''; });
  });
}

// ---------- ampliar prints ----------
const lightbox = document.getElementById('lightbox');
const lbImg = lightbox.querySelector('img');
document.querySelectorAll('.zoom').forEach(btn => btn.addEventListener('click', () => {
  const img = btn.querySelector('img');
  lbImg.src = img.currentSrc || img.src;
  lbImg.alt = img.alt;
  lightbox.showModal();
}));
lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.close(); });

// ---------- comparador ----------
const compare = document.getElementById('compare');
const range = compare.querySelector('.compare-range');
const setPos = v => compare.style.setProperty('--pos', v + '%');
range.addEventListener('input', () => setPos(range.value));
range.addEventListener('pointerdown', () => compare.classList.add('is-dragging'));
addEventListener('pointerup', () => compare.classList.remove('is-dragging'));
// no mouse, a divisão acompanha o cursor mesmo sem arrastar
if (finePointer) compare.addEventListener('pointermove', e => {
  if (e.buttons) return;
  const r = compare.getBoundingClientRect();
  const v = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
  range.value = v; setPos(v);
});

// ---------- números que contam quando a caixa de economia aparece ----------
const savings = document.querySelector('.savings');
if (savings && 'IntersectionObserver' in window) {
  new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    obs.disconnect();
    savings.classList.add('is-in');
    if (reduced) return;
    savings.querySelectorAll('[data-count]').forEach(b => {
      const end = +b.dataset.count, t0 = performance.now() + 300;
      const step = now => {
        const k = Math.max(0, Math.min(1, (now - t0) / 1600));
        b.textContent = '−' + Math.round(end * (1 - Math.pow(1 - k, 3))) + '%';
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.4 }).observe(savings);
}

// ---------- luz que segue o cursor nos cartões ----------
document.querySelectorAll('[data-spot]').forEach(el => el.addEventListener('pointermove', e => {
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', e.clientX - r.left + 'px');
  el.style.setProperty('--my', e.clientY - r.top + 'px');
}));
