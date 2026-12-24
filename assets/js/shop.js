/* Shop pages: header menu, the cart (same localStorage key as the film page), checkout and contact demo screens.
   Nothing is sent anywhere: no fetch, no XHR, no beacons. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var PRODUCTS = {
    set: { name: 'Discovery Set', sub: '3 × 2 ml vials', price: 24, swatch: 'conic-gradient(#2a9a34 0 33%,#c71f55 0 66%,#1f7fc4 0)', thumb: 'set' },
    'green-salt': { name: 'Green Salt', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#2a9a34', thumb: 'green-salt' },
    'rose-static': { name: 'Rose Static', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#c71f55', thumb: 'rose-static' },
    'cold-iris': { name: 'Cold Iris', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#1f7fc4', thumb: 'cold-iris' }
  };
  var KEY = 'vael-cart', FREE_FROM = 75, SHIP = 6;
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var money = function (n) { return '$' + n; };

  /* the page colour follows the scent chosen on the film page */
  if (document.body.hasAttribute('data-follow-scent')) {
    try {
      var kept = sessionStorage.getItem('vael-scent');
      if (kept && has(PRODUCTS, kept) && kept !== 'set') {
        document.body.dataset.scent = kept;
        var tc = $('meta[name=theme-color]');
        if (tc) tc.content = { 'green-salt': '#cde0c6', 'rose-static': '#f1cdd7', 'cold-iris': '#c8dce9' }[kept];
      }
    } catch (e) {}
  }

  /* ---- cart ---- */
  var items = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}'), r = {};
      if (o && typeof o === 'object') for (var k in o) { if (!has(o, k) || !has(PRODUCTS, k)) continue; var q = Math.min(99, Math.floor(+o[k])); if (q >= 1) r[k] = q; }
      return r;
    } catch (e) { return {}; }
  })();
  var count = function () { var n = 0; for (var k in items) n += items[k]; return n; };
  var gross = function () { var s = 0; for (var k in items) s += PRODUCTS[k].price * items[k]; return s; };
  var credit = function () { var b = 0; for (var k in items) if (k !== 'set') b += items[k]; return 24 * Math.min(items.set || 0, b); };
  var subtotal = function () { return gross() - credit(); };
  var thumb = function (p) { return 'background-color:' + p.swatch + ';background-image:url(assets/img/pages/thumb-' + p.thumb + '.webp)'; };
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} };
  var renderHooks = [];

  function render() {
    var ul = $('#lines'); ul.innerHTML = '';
    Object.keys(items).forEach(function (id) {
      var p = PRODUCTS[id], q = items[id], li = document.createElement('li');
      li.innerHTML = '<span class="sw-dot" style="' + thumb(p) + '"></span><div><b>' + p.name + '</b><small>' + p.sub + '</small></div><span class="price">' + money(p.price * q) + '</span>' +
        '<div class="qty"><button type="button" data-q="-1" data-id="' + id + '" aria-label="One less ' + p.name + '">−</button><output>' + q + '</output><button type="button" data-q="1" data-id="' + id + '" aria-label="One more ' + p.name + '">+</button><button type="button" class="rm" data-q="rm" data-id="' + id + '">Remove</button></div>';
      ul.appendChild(li);
    });
    var n = count(), sub = subtotal();
    $('#cartCount').textContent = n;
    $('#empty').hidden = n > 0;
    $('#subtotal').textContent = money(sub);
    var cn = $('#creditNote'); if (cn) { cn.hidden = !credit(); cn.textContent = credit() ? 'Includes the ' + money(credit()) + ' Discovery Set credit.' : ''; }
    $('#shipNote').textContent = sub === 0 ? 'Free shipping on orders of $75 or more.' : sub >= FREE_FROM ? 'Free shipping applied.' : 'Add ' + money(FREE_FROM - sub) + ' for free shipping.';
    var co = $('#checkout'); co.disabled = n === 0; co.style.opacity = n === 0 ? 0.45 : 1;
    renderHooks.forEach(function (f) { f(); });
  }
  function add(id) {
    items[id] = Math.min(99, (items[id] || 0) + 1); save(); render();
    var c = $('#cartCount'); if (c.animate) c.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function open() {
    $('#veil').hidden = false; var d = $('#drawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden'; $('#demoNote').textContent = ''; $('#cartClose').focus();
  }
  function close() {
    $('#veil').hidden = true; var d = $('#drawer'); d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = ''; $('#cartBtn').focus({ preventScroll: true });
  }
  $('#cartBtn').addEventListener('click', open);
  $('#cartClose').addEventListener('click', close);
  $('#veil').addEventListener('click', close);
  $('#checkout').addEventListener('click', function () { location.href = 'checkout.html'; });
  addEventListener('keydown', function (e) {
    var d = $('#drawer'); if (!d.classList.contains('open')) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') {
      var f = $$('button:not([disabled]),a[href],input,select', d).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (!d.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $('#lines').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-q]'); if (!b) return;
    var id = b.dataset.id, q = b.dataset.q, rows = $$('li', $('#lines')), idx = rows.indexOf(b.closest('li'));
    if (q === 'rm') delete items[id]; else { items[id] = Math.min(99, (items[id] || 0) + (+q)); if (items[id] < 1) delete items[id]; }
    save(); render();
    var nr = $$('li', $('#lines'));
    var again = $('#lines').querySelector('button[data-id="' + id + '"][data-q="' + q + '"]') || (nr.length ? nr[Math.min(Math.max(idx, 0), nr.length - 1)].querySelector('.rm') : null) || $('#cartClose');
    again.focus({ preventScroll: true });
  });
  $$('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      add(b.dataset.add);
      if (!b.dataset.t) b.dataset.t = b.textContent;
      b.textContent = 'Added ✓'; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = b.dataset.t; }, 1300);
    });
  });
  /* the cart changes in another tab */
  addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    try { var o = JSON.parse(e.newValue || '{}'); Object.keys(items).forEach(function (k) { delete items[k]; }); for (var k in o) if (has(PRODUCTS, k) && o[k] >= 1) items[k] = Math.min(99, Math.floor(+o[k])); } catch (x) {}
    render();
  });

  /* ---- header menu ---- */
  (function () {
    var btn = $('#menuBtn'), nav = $('#mainNav'); if (!btn || !nav) return;
    var set = function (o) { document.body.classList.toggle('menu-open', o); btn.setAttribute('aria-expanded', String(o)); };
    btn.addEventListener('click', function () { set(!document.body.classList.contains('menu-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    addEventListener('resize', function () { if (innerWidth > 900) set(false); });
  })();

  /* ---- forms (demo) ---- */
  function field(id, msg) {
    var el = $('#' + id), er = $('#' + id + '-e');
    if (!el || !er) return true;
    var v = (el.value || '').trim(), bad = false, text = '';
    if (!v) { bad = true; text = msg; }
    else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { bad = true; text = 'Enter an e-mail address like name@example.com.'; }
    el.setAttribute('aria-invalid', bad ? 'true' : 'false');
    if (bad) el.setAttribute('aria-describedby', id + '-e'); else el.removeAttribute('aria-describedby');
    er.hidden = !bad; er.textContent = text;
    return !bad;
  }
  function wireForm(form, rules, onOk) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      rules.forEach(function (r) { if (!field(r[0], r[1]) && !firstBad) firstBad = $('#' + r[0]); });
      if (firstBad) { firstBad.focus(); return; }
      onOk();
    });
    rules.forEach(function (r) { var el = $('#' + r[0]); el.addEventListener('blur', function () { if (el.value) field(r[0], r[1]); }); el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') field(r[0], r[1]); }); });
  }

  var contact = $('#contactForm');
  if (contact) wireForm(contact, [['cname', 'Enter your name.'], ['cemail', 'Enter your e-mail address.'], ['cmsg', 'Write a short message.']], function () {
    var d = $('#contactDone'); d.hidden = false; contact.reset(); d.focus && d.setAttribute('tabindex', '-1'); d.focus();
  });

  var co = $('#coForm');
  if (co) {
    var lines = $('#coLines');
    var coRender = function () {
      lines.innerHTML = '';
      Object.keys(items).forEach(function (id) {
        var p = PRODUCTS[id], li = document.createElement('li');
        li.innerHTML = '<span class="sw-dot" style="' + thumb(p) + '"></span><div><b>' + p.name + '</b><small>' + p.sub + ' × ' + items[id] + '</small></div><span class="price">' + money(p.price * items[id]) + '</span>';
        lines.appendChild(li);
      });
      var sub = subtotal(), ship = sub === 0 || sub >= FREE_FROM ? 0 : SHIP;
      var cr = credit();
      $('#coSub').textContent = money(gross());
      $('#coCreditRow').hidden = !cr; $('#coCredit').textContent = '\u2212' + money(cr);
      $('#coShip').textContent = sub === 0 ? '—' : ship === 0 ? 'Free' : money(ship);
      $('#coTotal').textContent = money(sub + ship);
      $('#coShipNote').textContent = sub === 0 ? 'Free shipping on orders of $75 or more. Otherwise $6.' : sub >= FREE_FROM ? 'Free shipping applied.' : 'Add ' + money(FREE_FROM - sub) + ' for free shipping.';
      var empty = count() === 0;
      $('#placeBtn').disabled = empty; $('#placeBtn').style.opacity = empty ? 0.45 : 1;
      $('#coEmptySum').hidden = !empty; $('#coTotals').hidden = empty; $('#coShipNote').hidden = empty;
    };
    renderHooks.push(coRender);
    wireForm(co, [['email', 'Enter your e-mail address.'], ['name', 'Enter your full name.'], ['addr', 'Enter your street address.'], ['city', 'Enter your city.'], ['zip', 'Enter your postal code.'], ['country', 'Choose a country.']], function () {
      if (count() === 0) return;
      $('#coGrid').hidden = true; $('h1', $('#checkoutRoot')).hidden = true; $('.demo-banner').hidden = true;
      var d = $('#coDone'); d.hidden = false; d.focus(); scrollTo(0, 0);
    });
    $('#coClear').addEventListener('click', function () {
      Object.keys(items).forEach(function (k) { delete items[k]; }); save(); render();
      location.href = 'index.html';
    });
  }

  render();
})();
