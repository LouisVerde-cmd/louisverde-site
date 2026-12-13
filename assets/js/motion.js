/* LOUIS VERDE 官网 V3 · 动效（GSAP + ScrollTrigger，电脑上加 Lenis 平滑滚动）
   规矩：时长、缓动和 tokens.css 一致；只做遮罩揭示、圆角展开、轻视差、交叉淡入，不做方框缩放。
   动效库没加载或用户开了“减少动态效果”：什么都不藏，内容照常显示。 */
(function () {
  'use strict';
  var h = document.documentElement, gsap = window.gsap, ST = window.ScrollTrigger;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pending = h.classList.contains('motion-pending');   // 还在等动效（没被 2.6 秒兜底放行）
  var intro = document.querySelector('.intro');
  function release() { h.classList.remove('motion-pending'); }

  if (!gsap || !ST || reduced) { release(); h.classList.add('no-intro'); if (intro) intro.remove(); return; }
  gsap.registerPlugin(ST);
  var EASE = 'expo.out', D_REVEAL = 1.1, D_MASK = 1.6, STAGGER = 0.08;

  // ---------- 电脑上平滑滚动 ----------
  if (window.Lenis && matchMedia('(pointer: fine)').matches) {
    var lenis = new window.Lenis({ lerp: 0.1 });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]'); if (!a) return;
      var el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return;
      e.preventDefault(); lenis.scrollTo(el, { offset: -40, duration: 1.4 });
    });
  }

  // ---------- 先把要动的元素设成起始状态（行内样式），再撤掉 CSS 的隐藏 ----------
  var lines = gsap.utils.toArray('.hero__title .ln > span');
  var heroRest = gsap.utils.toArray('.hero__sub, .hero__lead, .hero__cta');
  var piece = document.querySelector('.hero__piece img');   // 只动图片本身：外框的居中位移交给 CSS
  var masks = gsap.utils.toArray('[data-reveal="mask"]');
  var arches = gsap.utils.toArray('[data-reveal="arch"]');
  if (pending) {
    gsap.set(lines, { y: 0, yPercent: 105 });   // y:0 清掉 CSS 起始位移被读成像素值的部分
    gsap.set(heroRest, { opacity: 0, y: 18 });
    if (piece) gsap.set(piece, { y: 28 });   // 只做位移，不做淡入：保持可见，首屏 LCP 才不会被动画拖慢
    gsap.set(masks, { clipPath: 'inset(100% 0% 0% 0%)' });
    arches.forEach(function (a) { gsap.set(a.querySelector('.arch__frame'), { clipPath: 'inset(38% 30% 30% 30% round 999px)' }); });
  }
  release();

  // ---------- 首屏进场：标题逐行上升，平安扣缓缓落位 ----------
  function heroIn() {
    if (!pending || !document.querySelector('.hero')) return;
    var tl = gsap.timeline();
    tl.to(lines, { yPercent: 0, duration: D_REVEAL, ease: EASE, stagger: STAGGER }, 0);
    if (piece) tl.to(piece, { y: 0, duration: D_MASK, ease: EASE }, 0.15);
    tl.to(heroRest, { opacity: 1, y: 0, duration: D_REVEAL, ease: EASE, stagger: STAGGER }, 0.35);
  }
  if (document.querySelector('.hero')) {
    if (piece) gsap.to(piece, { yPercent: -14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__copy', { y: -50, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: '35% top', end: 'bottom top', scrub: true } });
  }

  // ---------- 开场：LV 逐笔画出 → 金线 → 字标 → 幕布拉开（每次浏览只播一次） ----------
  if (intro && !h.classList.contains('no-intro') && pending) {
    try { sessionStorage.setItem('lv-intro', '1'); } catch (e) { }
    var paths = intro.querySelectorAll('svg path');
    paths.forEach(function (p) { var L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
    var itl = gsap.timeline({ onComplete: function () { intro.remove(); } });
    itl.to(paths, { strokeDashoffset: 0, duration: 1.5, stagger: 0.25, ease: 'power2.inOut' })
      .to(paths, { fillOpacity: 1, duration: 0.6, ease: 'power1.out' }, '-=0.3')
      .to(intro.querySelector('.intro__line'), { width: 160, duration: 0.8, ease: 'power3.inOut' }, '-=0.4')
      .to(intro.querySelector('.intro__word'), { clipPath: 'inset(0 0% 0 0%)', duration: 0.9, ease: 'power2.out' }, '-=0.5')
      .to(intro.querySelector('.intro__mark'), { opacity: 0, y: -16, duration: 0.5, ease: 'power2.in' }, '+=0.35')
      .to(intro.querySelector('.intro__curtain--t'), { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '-=0.1')
      .to(intro.querySelector('.intro__curtain--b'), { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, '<')
      .add(heroIn, '-=0.75');
    var skip = intro.querySelector('.intro__skip');
    if (skip) skip.addEventListener('click', function () { itl.progress(1); });
  } else {
    if (intro) intro.remove();
    heroIn();
  }

  // ---------- 图片：遮罩从下往上揭开（每张只揭一次） ----------
  var waiting = [];
  masks.forEach(function (el) {
    waiting.push({ el: el, kind: 'mask' });
  });

  // ---------- 月洞拱：从中间的小圆角展开成整个拱形，同一屏里的几个依次 ----------
  arches.forEach(function (a) { waiting.push({ el: a, kind: 'arch' }); });

  // 不只靠滚动触发器：每次滚动（含跳转、浏览器恢复位置）都检查一遍，进入视野或已经滚过去的一律揭开
  function sweep() {
    var vh = window.innerHeight, nowArch = [];
    waiting = waiting.filter(function (w) {
      var r = w.el.getBoundingClientRect();
      if (r.top > vh * 0.9 && r.bottom > 0) return true;      // 还在下面，先等
      if (w.kind === 'mask') gsap.to(w.el, { clipPath: 'inset(0% 0% 0% 0%)', duration: r.bottom <= 0 ? 0 : D_MASK, ease: EASE, clearProps: 'clipPath' });
      else nowArch.push(w.el);
      return false;
    });
    if (nowArch.length) {
      gsap.to(nowArch.map(function (a) { return a.querySelector('.arch__frame'); }), { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: D_MASK, ease: EASE, stagger: 0.12, clearProps: 'clipPath' });
      gsap.from(nowArch.map(function (a) { return a.querySelector('.arch__frame img'); }), { opacity: 0, duration: D_MASK, ease: EASE, stagger: 0.12, delay: 0.25, clearProps: 'opacity' });
    }
  }
  var sweepQueued = false;
  window.addEventListener('scroll', function () { if (!sweepQueued) { sweepQueued = true; requestAnimationFrame(function () { sweepQueued = false; sweep(); }); } }, { passive: true });
  window.addEventListener('resize', sweep);
  requestAnimationFrame(sweep);

  // ---------- 首批四款全景：一屏丝绒整景，往下滚依次推近每一款，最后退回整景（总负责 12-12） ----------
  // 只动两层：整景（四件一起，transform）和丝绒底（轻微放大）；位置都按元素自身的布局算，改窗口大小会重算
  var pano = document.querySelector('.pano');
  if (pano) {
    var pin = pano.querySelector('.pano__pin'), scene = pano.querySelector('.pano__scene'), bg = pano.querySelector('.pano__bg');
    var fades = gsap.utils.toArray(pano.querySelectorAll('.pano__head, .pano__note, .pano__label'));
    var items = gsap.utils.toArray(pano.querySelectorAll('.pano__item'));
    var caps = gsap.utils.toArray(pano.querySelectorAll('.pano__cap'));
    pano.classList.add('is-scroll');
    var offsetIn = function (el, root) { var x = 0, y = 0; while (el && el !== root) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return { x: x, y: y }; };
    var focus = function (i) {   // 第 i 件推到目标位置：电脑放在左边三分之一（右边放说明），手机放在上半屏正中（说明在下面）
      var W = pin.clientWidth, H = pin.clientHeight, slot = items[i].querySelector('.pano__slot');
      var sw = slot.offsetWidth, sh = slot.offsetHeight, o = offsetIn(slot, scene), m = window.innerWidth <= 640;
      var S = m ? Math.min(H * 0.5 / sh, W * 0.8 / sw) : Math.min(H * 0.8 / sh, W * 0.42 / sw);
      S = Math.max(1.2, Math.min(S, 2.8));
      var tx = m ? W * 0.5 : W * 0.33, ty = m ? H * 0.41 : H * 0.54;
      return { x: tx - (o.x + sw / 2) * S, y: ty - (o.y + sh / 2) * S, scale: S };
    };
    gsap.set(caps, { autoAlpha: 0, y: 18 });
    var ptl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: pano, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true } });
    ptl.to({}, { duration: 0.35 });
    items.forEach(function (it, i) {
      ptl.to(scene, { x: function () { return focus(i).x; }, y: function () { return focus(i).y; }, scale: function () { return focus(i).scale; }, duration: 1 });
      ptl.to(items.filter(function (o) { return o !== it; }), { autoAlpha: 0, duration: 0.5 }, '<').to(it, { autoAlpha: 1, duration: 0.5 }, '<');   // 只留推近的这一件，别的淡出，不和说明文字叠在一起
      if (i === 0) ptl.to(bg, { scale: 1.1, duration: 1 }, '<').to(fades, { autoAlpha: 0, duration: 0.45 }, '<');
      else ptl.to(caps[i - 1], { autoAlpha: 0, y: -14, duration: 0.35 }, '<');
      ptl.to(caps[i], { autoAlpha: 1, y: 0, duration: 0.45 }, '<0.55').to({}, { duration: 0.7 });
    });
    ptl.to(caps[caps.length - 1], { autoAlpha: 0, y: -14, duration: 0.35 })
      .to(scene, { x: 0, y: 0, scale: 1, duration: 1 }, '<')
      .to(bg, { scale: 1, duration: 1 }, '<')
      .to(items, { autoAlpha: 1, duration: 0.6 }, '<0.3')
      .to(fades, { autoAlpha: 1, duration: 0.5 }, '<0.5')
      .to({}, { duration: 0.3 });
  }

  // ---------- 轻视差：图片在框里慢慢移动 ----------
  gsap.utils.toArray('.frame .par').forEach(function (par) {
    gsap.fromTo(par, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: par.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  window.addEventListener('load', function () { ST.refresh(); sweep(); });
})();
