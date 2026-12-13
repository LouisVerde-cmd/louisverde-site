/* LOUIS VERDE 官网 V3 · 页面逻辑（不依赖动效库；动效在 motion.js）
   数据上报与 V1、V2 完全相同：Google 表格，字段不变（vote / signup / visit + visitor、page、src）。 */
(function () {
  'use strict';
  var CONFIG = window.LV_CONFIG || {};
  var d = document, h = d.documentElement;
  var page = d.body.getAttribute('data-page');
  var WISH_KEY = 'lv-wishlist';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 中英切换 ----------
  function setLang(l) {
    h.classList.remove('lang-zh', 'lang-en'); h.classList.add('lang-' + l);
    h.lang = l === 'en' ? 'en' : 'zh-Hans';
    try { localStorage.setItem('lv-lang', l); } catch (e) { }
  }
  d.addEventListener('click', function (e) {
    if (e.target.closest('[data-lang-toggle]')) setLang(h.classList.contains('lang-en') ? 'zh' : 'en');
  });

  // ---------- 页头：首屏上透明，往下滚变实底 ----------
  var hdr = d.querySelector('[data-hdr]');
  var over = hdr && hdr.hasAttribute('data-over');
  var ticking = false;
  function onScroll() {
    ticking = false;
    if (over) hdr.classList.toggle('hdr--solid', window.scrollY > window.innerHeight * 0.55);
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  // ---------- 手机菜单 ----------
  var mb = d.querySelector('.menubtn');
  function closeMenu() { h.classList.remove('menu-open'); d.body.style.overflow = ''; if (mb) mb.setAttribute('aria-expanded', 'false'); }
  if (mb) mb.addEventListener('click', function () {
    var open = !h.classList.contains('menu-open');
    h.classList.toggle('menu-open', open); mb.setAttribute('aria-expanded', String(open)); d.body.style.overflow = open ? 'hidden' : '';
  });
  d.querySelectorAll('.menu a').forEach(function (a) { a.addEventListener('click', closeMenu); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  // ---------- 数据发送（与 V1、V2 相同） ----------
  function visitorId() {
    try { var v = localStorage.getItem('lv-visitor'); if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('lv-visitor', v); } return v; } catch (e) { return 'anon'; }
  }
  function source() {
    try {
      var s = localStorage.getItem('lv-src');
      var m = /[?&](?:src|utm_source)=([A-Za-z0-9_-]{1,20})/.exec(location.search);
      if (m && !s) { s = m[1].toLowerCase(); localStorage.setItem('lv-src', s); }
      return s || '';
    } catch (e) { return ''; }
  }
  function refHost() { try { var r = d.referrer ? new URL(d.referrer).hostname : ''; return r === location.hostname ? '' : r; } catch (e) { return ''; } }
  function send(data) {
    if (!CONFIG.formEndpoint) return Promise.resolve(null);
    data.visitor = visitorId(); data.page = location.pathname; data.src = source();
    try {
      return fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), keepalive: true })
        .catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  // ---------- 想要（投票） ----------
  function getWish() { try { return JSON.parse(localStorage.getItem(WISH_KEY)) || []; } catch (e) { return []; } }
  function setWish(list) {
    try { localStorage.setItem(WISH_KEY, JSON.stringify(list)); } catch (e) { }
    d.querySelectorAll('.wish-count').forEach(function (el) { el.textContent = list.length ? String(list.length) : ''; });
  }
  function paintWish(btn, on) {
    var big = btn.classList.contains('wish--big');
    btn.setAttribute('aria-pressed', String(on));
    var zh = btn.querySelector('.zh'), en = btn.querySelector('.en');
    if (zh) zh.textContent = on ? (big ? '已加入想要' : '已想要') : (big ? '我想要这一款' : '想要');
    if (en) en.textContent = on ? (big ? 'On my list' : 'Wanted') : (big ? 'I want this' : 'Want');
  }
  var wish = getWish();
  setWish(wish);
  d.querySelectorAll('[data-wish]').forEach(function (b) { paintWish(b, wish.indexOf(b.getAttribute('data-wish')) >= 0); });
  d.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-wish]');
    if (!btn) return;
    e.preventDefault();
    var id = btn.getAttribute('data-wish'), list = getWish(), i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    setWish(list);
    send({ type: 'vote', id: id, on: i < 0 });
    d.querySelectorAll('[data-wish="' + id + '"]').forEach(function (b) { paintWish(b, i < 0); });
    if (filter === 'wish') applyFilter();
  });

  // ---------- 系列页：全部 / 我想要的 ----------
  var filter = 'all';
  var cardsBox = d.querySelector('[data-cards]');
  function applyFilter() {
    if (!cardsBox) return;
    var list = getWish(), shown = 0;
    cardsBox.querySelectorAll('.card').forEach(function (c) {
      var ok = filter === 'all' || list.indexOf(c.getAttribute('data-id')) >= 0;
      c.hidden = !ok; if (ok) shown++;
    });
    var empty = cardsBox.querySelector('.cards__empty'); if (empty) empty.hidden = shown > 0;
  }
  d.querySelectorAll('[data-filter]').forEach(function (b) {
    b.addEventListener('click', function () {
      filter = b.getAttribute('data-filter');
      d.querySelectorAll('[data-filter]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      applyFilter();
    });
  });
  if (/[?&]show=wish/.test(location.search)) { var wb = d.querySelector('[data-filter="wish"]'); if (wb) wb.click(); }

  // ---------- 三档对照：切换款式（交叉淡入） ----------
  d.querySelectorAll('.tones .tabs').forEach(function (tabs) {
    var btns = Array.prototype.slice.call(tabs.querySelectorAll('[role=tab]'));
    function select(b) {
      btns.forEach(function (x) {
        var on = x === b, panel = d.getElementById(x.getAttribute('aria-controls'));
        x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
        if (!panel) return;
        if (on && panel.hidden) {
          panel.hidden = false;
          if (!reduced && panel.animate) panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
        } else if (!on) panel.hidden = true;
      });
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { select(b); });
      b.addEventListener('keydown', function (e) {
        var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (k) { e.preventDefault(); var n = btns[(i + k + btns.length) % btns.length]; n.focus(); select(n); }
      });
    });
  });

  // ---------- 候补名单 ----------
  var form = d.getElementById('notify-form');
  if (form) {
    var msg = d.getElementById('form-msg');
    var say = function (cls, zh, en) { msg.className = 'form-msg ' + cls; msg.innerHTML = '<span class="zh">' + zh + '</span><span class="en" lang="en">' + en + '</span>'; };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('err', '请填写有效的邮箱地址，例如 name@example.com。', 'Enter a valid email address, like name@example.com.'); form.email.focus(); return; }
      var interests = Array.prototype.map.call(form.querySelectorAll('input[name=interest]:checked'), function (i) { return i.value; });
      var data = { type: 'signup', email: email, interests: interests.join('、'), wishlist: getWish().join(',') };
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true; say('', '正在提交…', 'Sending…');
      if (!CONFIG.formEndpoint) { setTimeout(function () { btn.disabled = false; form.reset(); say('ok', '已收到。（演示模式：资料没有真的发送。）', 'Received. (Demo mode: nothing was sent.)'); }, 500); return; }
      send(data).then(function (r) { if (!r || !r.ok) throw new Error(); return r.json(); }).then(function (res) {
        if (!res || !res.ok) throw new Error();
        form.reset(); say('ok', '已加入候补名单。开售前我们会先发邮件给你。', 'You are on the waitlist. We will email you before we open.');
      }).catch(function () { say('err', '没有提交成功。请检查网络后再点一次。', 'That did not go through. Check your connection and try again.'); })
        .then(function () { btn.disabled = false; });
    });
  }

  // ---------- 访问记录（每次浏览每页记一条） ----------
  source();
  try {
    var pvKey = 'lv-pv:' + location.pathname + location.search;
    if (!sessionStorage.getItem(pvKey)) {
      sessionStorage.setItem(pvKey, '1');
      var slug = (location.pathname.split('/').pop() || '').replace('.html', '');
      var item = d.querySelector('[data-wish].wish--big');
      send({ type: 'visit', item: page === 'piece' && item ? item.getAttribute('data-wish') : '', ref: refHost() });
    }
  } catch (e) { }

  // ---------- 页脚社媒（只放 config.js 里填了的） ----------
  var soc = CONFIG.social || {};
  d.querySelectorAll('[data-social]').forEach(function (box) {
    var html = '';
    Object.keys(soc).forEach(function (k) {
      var u = soc[k]; if (!u) return;
      var sep = u.indexOf('?') >= 0 ? '&' : '?';
      html += '<a href="' + u + '" target="_blank" rel="noopener">' + k + '</a>';
    });
    box.outerHTML = html || '<span>—</span>';
  });

  // ---------- 首屏视频：页面加载完再开始，不和首屏图片抢网速 ----------
  var video = d.querySelector('.hero__media video');
  function startVideo() {
    if (!video || reduced) return;
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return;
    var portrait = window.matchMedia && matchMedia('(max-aspect-ratio: 4/5)').matches;
    video.src = video.getAttribute(portrait ? 'data-mobile' : 'data-desktop');
    video.addEventListener('playing', function () { video.classList.add('is-on'); }, { once: true });
    var p = video.play(); if (p && p.catch) p.catch(function () { });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { var q = video.play(); if (q && q.catch) q.catch(function () { }); } else video.pause(); }); }).observe(video);
    }
  }
  if (video) {
    if (d.readyState === 'complete') setTimeout(startVideo, 400);
    else window.addEventListener('load', function () { setTimeout(startVideo, 400); });
  }
})();
