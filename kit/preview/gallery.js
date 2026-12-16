// Template gallery: cards with a live mini preview, and a viewer (page tabs, desktop/phone, light/dark, copy code).
// Data: window.VIBE_CATALOG (catalog.js). No framework; works on file://.
(function () {
  'use strict';
  var templates = (window.VIBE_CATALOG && window.VIBE_CATALOG.templates) || [];
  var $ = function (id) { return document.getElementById(id); };
  var systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function withTheme(file, mode) { return file + '?theme=' + mode; }

  // ---------- copy ----------
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext !== false) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }
  function wireCopy(btn, getCode) {
    var label = btn.querySelector('.btn-label');
    var timer;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      copyText(getCode()).then(function () {
        label.textContent = 'Đã sao chép';
        btn.classList.add('done');
      }, function () {
        label.textContent = 'Chọn và sao chép thủ công';
      }).then(function () {
        clearTimeout(timer);
        timer = setTimeout(function () { label.textContent = 'Sao chép mã'; btn.classList.remove('done'); }, 1900);
      });
    });
  }

  // ---------- cards ----------
  var cards = $('cards');
  var thumbs = [];
  templates.forEach(function (t, i) {
    var cover = t.pages.filter(function (p) { return p.cover; })[0] || t.pages[0];
    var card = el('article', 'card');
    card.style.setProperty('--i', i);
    var thumb = el('button', 'thumb');
    thumb.type = 'button';
    thumb.setAttribute('aria-label', 'Xem thử mẫu ' + t.titleVi);
    thumb.appendChild(el('div', 'skeleton'));
    var frame = document.createElement('iframe');
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.title = '';
    frame.dataset.src = withTheme(cover.file, systemDark ? 'dark' : 'light');
    frame.addEventListener('load', function () { if (frame.getAttribute('src')) frame.classList.add('ready'); });
    thumb.appendChild(frame);
    thumbs.push({ box: thumb, frame: frame });

    var text = el('div', 'card-text');
    text.appendChild(el('h2', null, t.titleVi));
    text.appendChild(el('p', null, t.descVi));
    var chips = el('div', 'chips');
    (t.chipsVi || []).slice(0, 4).forEach(function (c) { chips.appendChild(el('span', 'chip', c)); });
    var foot = el('div', 'card-foot');
    var copy = el('button', 'btn');
    copy.type = 'button';
    copy.appendChild(el('span', 'btn-label', 'Sao chép mã'));
    wireCopy(copy, function () { return t.code; });
    foot.appendChild(copy);

    card.appendChild(thumb); card.appendChild(text); card.appendChild(chips); card.appendChild(foot);
    card.addEventListener('click', function (e) { if (!e.target.closest('.card-foot')) openViewer(t, card, thumb); });
    cards.appendChild(card);
  });

  function fitThumb(box, frame) {
    var w = box.clientWidth;
    if (w) frame.style.setProperty('--k', (w / 1280).toFixed(4));
  }
  function loadThumb(item) {
    if (item.frame.getAttribute('src')) return;
    item.frame.src = item.frame.dataset.src;
  }
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(function (entries) {
      entries.forEach(function (en) {
        var item = thumbs.filter(function (x) { return x.box === en.target; })[0];
        if (item) fitThumb(item.box, item.frame);
      });
    });
    thumbs.forEach(function (x) { ro.observe(x.box); });
  }
  thumbs.forEach(function (x) { fitThumb(x.box, x.frame); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var item = thumbs.filter(function (x) { return x.box === en.target; })[0];
        if (item) loadThumb(item);
      });
    }, { rootMargin: '200px' });
    thumbs.forEach(function (x) { io.observe(x.box); });
  } else {
    thumbs.forEach(loadThumb);
  }

  // ---------- viewer ----------
  var viewer = $('viewer'), frameBox = $('frame'), screen = $('screen'), iframe = $('v-frame'), stage = $('stage');
  var tabsBox = $('v-tabs'), closeBtn = $('v-close');
  var state = { t: null, page: null, device: 'desktop', pref: 'desktop', mode: systemDark ? 'dark' : 'light', opener: null };
  var loadTimer;

  wireCopy($('v-copy'), function () { return state.t ? state.t.code : ''; });

  function placeThumb(seg, animate) {
    var thumb = seg.querySelector('.seg-thumb');
    var on = seg.querySelector('[aria-pressed="true"]');
    if (!on || !seg.offsetWidth) return;
    if (!animate) thumb.style.transition = 'none';
    thumb.style.width = on.offsetWidth + 'px';
    thumb.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    if (!animate) { void thumb.offsetWidth; thumb.style.transition = ''; }
  }
  function setSeg(seg, value) {
    [].forEach.call(seg.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === value)); });
    placeThumb(seg, true);
  }

  function applyScale() {
    // Desktop view needs a page at least 1024px wide; on a narrower window the page is scaled down instead of switching to the phone layout.
    var k = 1;
    if (state.device === 'desktop') {
      var w = stage.clientWidth - (parseFloat(getComputedStyle(stage).paddingLeft) || 0) * 2;
      k = Math.min(1, Math.max(0.3, w / 1024));
    }
    iframe.style.setProperty('--k', k.toFixed(4));
  }
  function setDevice(device) {
    state.device = device;
    viewer.dataset.device = device;
    setSeg($('seg-device'), device);
    applyScale();
  }
  function setMode(mode) {
    state.mode = mode;
    viewer.dataset.mode = mode;
    setSeg($('seg-mode'), mode);
    try { iframe.contentWindow.postMessage({ type: 'vibe-theme', mode: mode }, '*'); } catch (e) { /* page not ready: it reads ?theme= on load */ }
    try { if (iframe.contentDocument && iframe.contentDocument.documentElement) iframe.contentDocument.documentElement.dataset.mode = mode; } catch (e) {}
  }

  function showPage(page, first) {
    state.page = page;
    [].forEach.call(tabsBox.children, function (b) { b.setAttribute('aria-selected', String(b.dataset.id === page.id)); b.tabIndex = b.dataset.id === page.id ? 0 : -1; if (b.dataset.id === page.id && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: first || reduce ? 'auto' : 'smooth' }); });
    // A phone-only page switches to the phone view and goes back afterwards.
    setDevice(page.mobileOnly ? 'phone' : state.pref);
    clearTimeout(loadTimer);
    iframe.classList.remove('ready');
    var go = function () {
      iframe.onload = function () {
        iframe.classList.add('ready');
        try { if (iframe.contentDocument && iframe.contentDocument.documentElement) iframe.contentDocument.documentElement.dataset.mode = state.mode; } catch (e) {}
      };
      iframe.src = withTheme(page.file, state.mode);
    };
    if (first || reduce) go(); else loadTimer = setTimeout(go, 160);
  }

  function buildTabs(t) {
    tabsBox.textContent = '';
    tabsBox.hidden = t.pages.length < 2;
    t.pages.forEach(function (p) {
      var b = el('button', 'tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.id = p.id;
      b.appendChild(el('span', null, p.titleVi));
      if (p.mobileOnly) {
        b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>');
      }
      b.addEventListener('click', function () { if (state.page !== p) showPage(p, false); });
      tabsBox.appendChild(b);
    });
  }

  function openViewer(t, card, thumb) {
    state.t = t;
    state.opener = document.activeElement;
    $('v-title').textContent = t.titleVi;
    $('v-code').textContent = t.code;
    buildTabs(t);
    var r = (card || thumb).getBoundingClientRect();
    viewer.style.setProperty('--ox', (r.left + r.width / 2) + 'px');
    viewer.style.setProperty('--oy', (r.top + r.height / 2) + 'px');
    state.pref = 'desktop';
    var first = t.pages.filter(function (p) { return !p.mobileOnly; })[0] || t.pages[0];
    var cover = t.pages.filter(function (p) { return p.cover; })[0] || first;
    setMode(state.mode);
    document.body.classList.add('locked');
    $('app').setAttribute('inert', '');
    viewer.classList.add('open');
    viewer.removeAttribute('inert');
    requestAnimationFrame(function () {
      setDevice('desktop');
      placeThumb($('seg-mode'), false);
      placeThumb($('seg-device'), false);
      showPage(cover, true);
    });
    closeBtn.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (!viewer.classList.contains('open')) return;
    viewer.classList.remove('open');
    viewer.setAttribute('inert', '');
    $('app').removeAttribute('inert');
    document.body.classList.remove('locked');
    clearTimeout(loadTimer);
    setTimeout(function () { if (!viewer.classList.contains('open')) { iframe.onload = null; iframe.removeAttribute('src'); iframe.classList.remove('ready'); } }, reduce ? 0 : 450);
    var o = state.opener;
    if (o && o.focus) o.focus({ preventScroll: true });
  }
  viewer.setAttribute('inert', '');

  closeBtn.addEventListener('click', closeViewer);
  $('seg-device').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    state.pref = b.dataset.v;
    if (state.page && state.page.mobileOnly && b.dataset.v === 'desktop') {
      var normal = state.t.pages.filter(function (p) { return !p.mobileOnly; })[0];
      if (normal) { showPage(normal, false); return; }
    }
    setDevice(b.dataset.v);
  });
  $('seg-mode').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) setMode(b.dataset.v);
  });
  tabsBox.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var tabs = [].slice.call(tabsBox.children);
    var i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); n.click(); e.preventDefault();
  });
  document.addEventListener('keydown', function (e) {
    if (!viewer.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeViewer(); return; }
    if (e.key === 'Tab') {
      var f = [].filter.call(viewer.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])'), function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', function () {
    applyScale();
    placeThumb($('seg-mode'), false);
    placeThumb($('seg-device'), false);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeThumb($('seg-mode'), false); placeThumb($('seg-device'), false); });
})();
