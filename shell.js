/* المحفظة — تطبيق الموبايل (الصفحة اللي فاتحة التطبيق جوّاها)
   • بتفتح لينك /exec (من config.js) بملء الشاشة
   • v23.81 الفتح السريع («المحفظة» · الموبايل مربوط): بتفتح app.html (من هنا · متخزن على الموبايل) بدل صفحة جوجل — وهو بيكلّم /exec بمفتاح الجهاز + الرمز
     الربط اتلغى/الجهاز اتقفل → الطريقة العادية (ومنها تربط تاني)
   • ✔ v24.51 الشاشة محفوظة على الموبايل: دايماً بنفتح من النسخة المحفوظة، والأحدث بييجي في الخلفية (من Apps Script نفسه — ولو مانفعش من app.html اللي هنا)
     ومابياخدش مكان السليمة غير بعد ما نتأكد إنه كامل وبتاع التطبيق ده · التحديث فشل → نكمّل بالمحفوظة ونسجّل السبب والوقت (بيبانوا في الإعدادات)
     الجديدة مافتحتش → اللي قبلها بترجع · مفيش نسخة خالص → الطريقة العادية، والموبايل بيجيب نسخة في الخلفية ويرجع للسريع لوحده
   • v23.83 الفتح السريع («بيتنا»): نفس الفكرة بملف bayt/app.html ومفتاح البيت المحفوظ هنا (من غير ربط جهاز ولا رمز) — المفتاح اتلغى أو الملف مش موجود → الطريقة العادية
   • بتحفظ عندها: مفتاح «بيتنا» · مفتاح ربط الموبايل (المحفظة) · آخر شاشة — سفاري بيمسح تخزين اللي جوّه الـ iframe، فإحنا بنرجّعهم كل مرة
     (رمز الدخول مابقاش بيتحفظ هنا من v23.79 — ولو كان محفوظ من قبل كده بيتمسح)
   • v23.92.1: الإطار لازم يبقى فيه تطبيقنا إحنا — لو اتحمّل ملف التطبيق التاني (ملف مرفوع في فولدر غلط) أو صفحة فاضية: مابنسمعش كلامه
   • الإشعارات: الإذن والاشتراك بيتعملوا هنا (الموبايل مابيسمحش بيهم من جوّه iframe) والاشتراك بيروح للتطبيق يحفظه
   • مابنكلّمش ولا بنصدّق غير صفحات Apps Script (…-script.googleusercontent.com) — واللي مفتوحة جوّه الصفحة دي بس (v23.80) */
(function () {
  'use strict';
  var APP = document.documentElement.getAttribute('data-app') === 'wife' ? 'wife' : 'owner';
  var NAME = document.documentElement.getAttribute('data-name') || (APP === 'wife' ? 'بيتنا' : 'المحفظة');
  var EXEC = String(window.WALLET_EXEC || '').trim();
  var GAS = /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/;
  var P = 'wallet.' + APP + '.';
  var appWin = null, appOrigin = '', hello = false, pendingGo = '', vapidWanted = '';
  var $ = function (id) { return document.getElementById(id); };
  function get(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null || v === undefined) localStorage.removeItem(P + k); else localStorage.setItem(P + k, String(v)); } catch (e) {} }
  function toApp(m) { if (!appWin || !appOrigin) return; m.wp = 1; try { appWin.postMessage(m, appOrigin); } catch (e) {} }
  function note(t, ms) { var n = $('msg'); if (!n) return; n.textContent = t; n.hidden = false; clearTimeout(note.t); if (ms) note.t = setTimeout(function () { n.hidden = true; }, ms); }
  var UA = navigator.userAgent || '', IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  function standalone() { try { return !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)); } catch (e) { return false; } }
  function canPush() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function perm() { return canPush() ? Notification.permission : 'unsupported'; }

  // ── الرابط: مفتاح «بيتنا» جاي بعد # (مابيروحش لسيرفر GitHub) · #go= من الإشعار ──
  var h = location.hash || '', km = /[#&]k=([A-Za-z0-9]{6,64})/.exec(h), gm = /[#&]go=([a-z]{2,10})/.exec(h);
  if (km && APP === 'wife') set('k', km[1]);
  if (gm) pendingGo = gm[1];
  if (km || gm) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (APP === 'owner') set('pin', null);   // v23.80: رمز الدخول مابيتحفظش — امسح اللي كان محفوظ من نسخة قديمة

  // ── التطبيق ──
  if (!/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[A-Za-z0-9_-]{20,}\/(exec|dev)$/.test(EXEC)) {
    $('splash').classList.add('err'); $('splash').querySelector('i').textContent = 'افتح config.js وحط لينك /exec بتاع التطبيق';
    return;
  }
  var srcOld = EXEC + (APP === 'wife' ? '?page=family' + (get('k') ? '&k=' + encodeURIComponent(get('k')) : '') : '');
  // الفتح السريع: موبايل مربوط (مفتاح محفوظ) · مش مقفول من الإعدادات (fast=0) · والسيرفر ماقالش إن الربط اتلغى (gone)
  function kvs() { try { return JSON.parse(get('kv') || '{}') || {}; } catch (x) { return {}; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(P + k); if (v === null) sessionStorage.removeItem(P + k); else sessionStorage.setItem(P + k, String(v)); } catch (e) {} return null; }
  function key() { var d; if (APP === 'wife') { d = String(get('k') || ''); return /^[A-Za-z0-9]{6,64}$/.test(d) ? d : ''; } d = /^[0-9a-f]{6,16}\.([A-Za-z0-9_-]{40,50})$/.exec(String(kvs().dev || '')); return d ? d[1] : ''; }
  function can() { return window.top === window && kvs().fast !== 0 && !!key(); }
  var GONE = null; try { GONE = JSON.parse(get('gone') || 'null'); } catch (x) {}
  if (km && APP === 'wife') GONE = null;   // فتحت الرابط من جديد
  function setGone(g) { GONE = g; set('gone', g ? JSON.stringify(g) : null); }
  if (!GONE) set('gone', null);
  ss('old', null); set('fresh', null);   // من قبل v24.51
  var FAST = can() && !GONE, fellBack = false, SWAPS = false, WANT = '';
  var src = FAST ? 'app.html' : srcOld;
  var n0 = ss('note'); if (n0) { ss('note', null); setTimeout(function () { note(n0, 9000); }, 600); }
  function load() { $('app').src = src; }

  // ── النسخة المحفوظة على الموبايل (v24.51) ──
  // app.html = اللي بتفتح · app.prev.html = اللي قبلها (لو الجديدة مافتحتش) — في نفس مخزن sw.js · مابيدخلش هنا غير ملف اتأكدنا منه
  var HERE = location.origin + location.pathname.replace(/[^\/]*$/, ''), U_NOW = HERE + 'app.html', U_PREV = HERE + 'app.prev.html', STORE = 'wallet-shell-' + (APP === 'wife' ? 'bayt-' : '') + 'v2';
  var FS = {}; try { FS = JSON.parse(get('fs') || '{}') || {}; } catch (x) {}
  var READY = false, PULL = null, T_HELLO = 0, T_AGAIN = 0, SWN = 0;
  function fsSave() { var o = {}; for (var k in FS) if (k !== 'keep') o[k] = FS[k]; set('fs', JSON.stringify(o)); }
  function fsInfo() { return { v: FS.v || '', at: +FS.at || 0, from: FS.from || '', f: FS.f || null, keep: FS.keep === undefined ? null : FS.keep, ready: READY ? 1 : 0, busy: PULL ? 1 : 0, gone: GONE ? { c: GONE.c, at: GONE.at } : null, off: kvs().fast === 0 ? 1 : 0 }; }
  function tellFs() { toApp({ t: 'fs', fs: fsInfo() }); }
  function newer(a, b) { var x = String(a || '').replace(/^v/, '').split('.'), y = String(b || '').replace(/^v/, '').split('.'); for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = +x[i] || 0, q = +y[i] || 0; if (p !== q) return p > q; } return false; }
  // رقم النسخة لو الملف كامل وبتاع التطبيق ده · '' لو لأ
  function uiVer(t) {
    t = String(t || ''); if (!/<\/html>\s*$/.test(t.slice(-200)) || t.slice(0, 40000).indexOf(APP === 'wife' ? 'window.FAMX = ' : 'window.MOBX = ') < 0) return '';
    var m = (APP === 'wife' ? /FAM_VER='(v[\d.]+)'/ : /UI_VER='(v[\d.]+)'/).exec(t); return m ? m[1] : '';
  }
  function store() { try { return window.caches ? caches.open(STORE) : Promise.reject(new Error('caches')); } catch (e) { return Promise.reject(e); } }
  function page(t, v) { return new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Ver': v } }); }
  // الجديدة مكان اللي شغالة، واللي شغالة تبقى «اللي قبلها»
  function keep(t, v, from) {
    return store().then(function (c) {
      return c.match(U_NOW).then(function (m) { return m ? m.text().then(function (o) { var ov = uiVer(o); return ov && ov !== v ? c.put(U_PREV, page(o, ov)) : null; }) : null; }).catch(function () {})
        .then(function () { return c.put(U_NOW, page(t, v)); });
    }).then(function () { FS.v = v; FS.at = Date.now(); FS.from = from; FS.f = null; fsSave(); return v; }, function () { throw { s: 'save' }; });
  }
  function ask(b, ms) {
    var ac = window.AbortController ? new AbortController() : null, tm; b.api = APP === 'wife' ? 2 : 1; b[APP === 'wife' ? 'k' : 'dev'] = key();
    return new Promise(function (res, rej) {
      tm = setTimeout(function () { if (ac) try { ac.abort(); } catch (e) {} rej('net'); }, ms || 90000);
      fetch(EXEC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b), redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: ac ? ac.signal : undefined })
        .then(function (r) { return r.text(); }, function () { throw 'net'; })
        .then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} if (j && typeof j === 'object') res(j); else rej('srv'); }).catch(function (e) { rej(e === 'net' ? 'net' : 'srv'); });
    }).then(function (j) { clearTimeout(tm); return j; }, function (e) { clearTimeout(tm); throw e; });
  }
  // الشاشة من Apps Script نفسه (بمفتاح الموبايل) · وبعدها من app.html اللي هنا
  function fromGas(have) {
    return ask({ a: 'ui', v: have }).then(function (j) {
      if (!j.ok) throw /^(DEV|LOCK|NOPIN|KEY)$/.test(j.code) ? j.code : j.code === 'EXC' ? 'srv' : 'srvDoor';
      if (!j.r) throw 'srvDoor'; if (j.r.same) throw 'srvOld';
      var v = uiVer(j.r.html); if (!v) throw 'srvBad'; if (have && !newer(v, have)) throw 'srvOld';
      return { t: j.r.html, v: v, from: 'gas' };
    });
  }
  function fromGit(have) {
    return fetch('app.html?net=' + Date.now(), { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw r.status === 404 ? 'gh404' : 'ghErr'; return r.text();
    }, function () { throw 'net'; }).then(function (t) {
      var v = uiVer(t); if (!v) throw 'ghBad'; if (have && !newer(v, have)) throw 'ghOld'; return { t: t, v: v, from: 'git' };
    });
  }
  // بيجيب الأحدث في الخلفية — اللي شغالة مابتتلمسش · فشل؟ بنسجّل السبب ونجرّب تاني بعد شوية (30 ثانية · دقيقتين · 10 · 30)
  function due() { var f = FS.f; if (!f || (WANT && f.v !== WANT)) return true; var gap = Date.now() - (+f.at || 0); return gap < 0 || gap > [30, 120, 600, 1800][Math.min(3, (+f.n || 1) - 1)] * 1000; }
  function pull(force) {
    if (PULL) return PULL; if (navigator.onLine === false || !key() || (!force && !due())) return Promise.resolve('');
    if (!force && FS.bad && WANT && !newer(WANT, FS.bad)) return Promise.resolve('');   // النسخة دي مافتحتش قبل كده — نستنى اللي بعدها
    var have = FS.v || '', bad = force ? '' : FS.bad || '';
    var good = function (o) { if (bad && o.v === bad) throw 'crash'; return o; };
    PULL = fromGas(have).then(good).catch(function (s) { return fromGit(have).then(good).catch(function (g) { throw { s: s, g: g }; }); })
      .then(function (o) { return keep(o.t, o.v, o.from); })
      .then(function (v) { PULL = null; READY = true; tellFs(); ready(); return v; }, function (e) {
        PULL = null; if (have && e && e.s === 'srvOld' && !(WANT && newer(WANT, have))) { FS.f = null; fsSave(); tellFs(); return ''; }   // مفيش أحدث
        var w = WANT || '', o = FS.f || {}, one = function (x) { return typeof x === 'string' ? x : x ? 'err' : ''; };
        FS.f = { s: one(e && e.s) || 'err', g: one(e && e.g), at: Date.now(), v: w, n: o.v === w ? (+o.n || 0) + 1 : 1 }; fsSave(); tellFs(); again(); return '';
      });
    tellFs(); return PULL;
  }
  function again() { clearTimeout(T_AGAIN); var n = FS.f ? +FS.f.n || 1 : 1; if (n > 3) return; T_AGAIN = setTimeout(function () { if (document.visibilityState !== 'hidden') { if (FAST) seed(); else heal(); } }, [31, 121, 601][n - 1] * 1000); }
  // بعد فتحة سريعة سليمة: النسخة محفوظة ومتأكدين منها؟ · فيه أحدث؟
  function seed() {
    return store().then(function (c) { return c.match(U_NOW).then(function (m) {
      if (m && m.headers.get('X-Ver')) return m.headers.get('X-Ver');
      return (m ? m.text() : fetch('app.html', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : ''; })).then(function (t) {   // محفوظة من قبل v24.51 أو أول مرة
        var v = uiVer(t); if (!v) return m ? c.delete(U_NOW).then(function () { return ''; }) : ''; return c.put(U_NOW, page(t, v)).then(function () { return v; }); });
    }); }).catch(function () { return ''; }).then(function (v) {
      if (v !== (FS.v || '')) { FS.v = v; FS.from = ''; FS.at = v ? Date.now() : 0; fsSave(); }
      if (v) forever();
      if (WANT && newer(WANT, v)) return pull();
      if (WANT && v) { READY = true; ready(); }   // المحفوظة أحدث من المفتوحة
      if (FS.f && v && !(FS.f.v && newer(FS.f.v, v))) { FS.f = null; fsSave(); }
      tellFs(); return v;
    });
  }
  // الطريقة العادية (والموبايل مربوط): نجهّز نسخة في الخلفية ونرجع للسريع لوحدنا
  function heal() {
    if (FAST || !can()) return Promise.resolve('');
    var go = GONE ? ask({ a: 'ping' }, 25000).then(function (j) { if (j.ok) { setGone(null); return true; } GONE.at = Date.now(); set('gone', JSON.stringify(GONE)); tellFs(); return false; }, function () { return false; }) : Promise.resolve(true);
    return go.then(function (ok) { if (!ok) return ''; return store().then(function (c) { return c.match(U_NOW); }).then(function (m) { return m ? m.text() : ''; }).catch(function () { return ''; }).then(function (t) {
      var v = uiVer(t); if (v !== (FS.v || '')) { FS.v = v; if (!v) { FS.at = 0; FS.from = ''; } fsSave(); }
      if (v) { READY = true; tellFs(); ready(); return v; }
      return pull();
    }); });
  }
  // الآيفون بيمسح المحفوظ لو المساحة ضاقت — بنطلب منه يخليه دايم
  function forever() { if (FS.keep !== undefined) return; FS.keep = null; try { navigator.storage.persisted().then(function (y) { return y || navigator.storage.persist(); }).then(function (y) { FS.keep = !!y; tellFs(); }, function () {}); } catch (e) {} }
  // «جرّب تاني» من الإعدادات: دلوقتي حالاً، ولو نجح بيفتح بالسريع على طول
  function retry() {
    var k = kvs(); if (k.fast === 0) { delete k.fast; set('kv', JSON.stringify(k)); }
    FS.f = null; FS.bad = ''; SWN = 0; fsSave(); clearTimeout(T_AGAIN);
    if (FAST) { pull(true).then(function (v) { if (v) swap(); }); return; }
    if (GONE || !FS.v) { heal().then(function (v) { if (v) swap(); else tellFs(); }); return; }
    pull(true).then(function (v) { if (v || FS.v) swap(); });
  }

  // ── نسخة جديدة جاهزة: بتفتح لوحدها لما مايبقاش فيه حاجة تضيع (شاشة الرمز فاضية · راجع بعد غياب) — غير كده: الفتحة الجاية ──
  var T_OPEN = Date.now(), TOUCHED = false, UPD = 0, HID = 0;
  function touched() { TOUCHED = true; }
  function watchTouch() { try { var d = $('app').contentWindow.document; ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { d.addEventListener(ev, touched, { capture: true, passive: true }); }); } catch (x) {} }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, touched, { capture: true, passive: true }); });
  function newShell() { if (UPD || TOUCHED || Date.now() - T_OPEN > 8000) return; UPD = 1; location.reload(); }   // v24.18.1: ملفات الصفحة نفسها
  function ready(away) {
    if (!READY || !hello || SWN > 1) return;
    if (SWAPS) toApp({ t: 'swap', v: FS.v || '', away: away || 0 });
    else if (FAST && !UPD && !TOUCHED && Date.now() - T_OPEN < 8000) { UPD = 1; swap(); }   // شاشة أقدم من v24.51 (مابتعرفش تجاوب)
  }
  function swap() {
    if (kvs().fast === 0 || GONE || !key()) return; SWN++; READY = false; hello = false; FAST = true; fellBack = false; TRY = 0; WANT = ''; clearTimeout(T_AGAIN);
    var go = function () { go = function () {}; T_OPEN = Date.now(); TOUCHED = false; $('app').src = 'app.html'; };
    if ('serviceWorker' in navigator) { navigator.serviceWorker.ready.then(function () { go(); }, function () { go(); }); setTimeout(function () { go(); }, 3000); } else go();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { HID = Date.now(); return; }
    var w = HID ? Date.now() - HID : 0; HID = 0; if (READY) ready(w); else if (FAST) { if (FS.f) seed(); } else if (hello) heal();
  });
  window.addEventListener('online', function () { if (FAST) { if (FS.f) { FS.f.at = 0; seed(); } } else if (hello) { if (FS.f) FS.f.at = 0; heal(); } });

  // ── الشاشة اتحمّلت ──
  var TRY = 0;
  window.wpWrong = function () {};   // v23.92.1: شاشة التطبيق التاني بتنادي دي قبل ما تفضّي نفسها (بتتعامل زي أي شاشة مافتحتش)
  function mine(w) { try { return !!w && !!(APP === 'wife' ? w.FAMX : w.MOBX) && !(APP === 'wife' ? w.MOBX : w.FAMX); } catch (x) { return false; } }
  // السيرفر قال «الربط اتلغى»: نتأكد منه مرة كمان قبل ما نسيب الفتح السريع (جوجل ساعات بيقع لحظة)
  function sure(msg, c) {
    if (sure.on) return; sure.on = 1;
    ask({ a: 'ping' }, 25000).then(function (j) {
      sure.on = 0; if (j.ok && c !== 'NOPIN') { if ((sure.n = (sure.n || 0) + 1) < 4) { hello = false; $('app').src = 'app.html'; } return; }
      if (!j.ok && !/^(DEV|LOCK|NOPIN|KEY)$/.test(j.code)) return;
      setGone({ c: j.ok ? c : j.code, at: Date.now() }); if (msg) ss('note', msg); location.reload();
    }, function () { sure.on = 0; });
  }
  function normal() {
    clearTimeout(T_HELLO); if (navigator.onLine === false) { note('مفيش نت — افتح التطبيق مرة والنت شغال'); $('splash').classList.add('gone'); return; }
    FAST = false; fellBack = true; hello = false; $('app').src = srcOld; setTimeout(function () { if (!hello) heal(); }, 4000);
  }
  // الشاشة مافتحتش: اللي قبلها لو موجودة · أو المحفوظة لو الصفحة ماشافتهاش · غير كده الطريقة العادية (والنسخة بتيجي في الخلفية)
  function rescue() {
    clearTimeout(T_HELLO); if (!FAST) return; var n = TRY++, js = rescue.js; rescue.js = 0; if (n > 2) { normal(); return; }
    store().then(function (c) { return Promise.all([c.match(U_NOW), c.match(U_PREV)]).then(function (M) {
      return Promise.all([M[0] ? M[0].text() : '', M[1] ? M[1].text() : '']).then(function (T) {
        var a = uiVer(T[0]), b = uiVer(T[1]);
        if (a && !js) { if (!n) return true; FS.f = { s: 'nosw', g: '', at: Date.now(), v: '', n: 1 }; fsSave(); return false; }   // سليمة بس الصفحة ماشافتهاش (الموبايل لسه بيجهّز) → مرة كمان
        if (a) FS.bad = a; if (a) FS.f = { s: 'crash', g: '', at: Date.now(), v: a, n: 3 }; FS.v = b; if (!b) { FS.at = 0; FS.from = ''; } fsSave();
        return (b ? c.put(U_NOW, page(T[1], b)) : c.delete(U_NOW)).then(function () { return c.delete(U_PREV); }).then(function () { return !!b; });
      }); }); }).catch(function () { return false; }).then(function (ok) {
        if (!ok) { normal(); return; }
        var go = function () { go = function () {}; hello = false; $('app').src = 'app.html'; };
        if ('serviceWorker' in navigator) { navigator.serviceWorker.ready.then(function () { go(); }, function () { go(); }); setTimeout(function () { go(); }, 4000); } else go();
      });
  }
  if (navigator.onLine === false && !FAST) { note('مفيش نت — هيفتح أول ما النت يرجع'); window.addEventListener('online', function on() { window.removeEventListener('online', on); $('msg').hidden = true; load(); }); }
  else load();
  if (FAST) T_HELLO = setTimeout(function () { if (!hello && FAST) rescue(); }, 25000);   // مفيش نسخة محفوظة والنت مابيردش
  $('app').addEventListener('load', function () {
    watchTouch();
    if (FAST) {
      var cw = null; try { cw = $('app').contentWindow; } catch (x) {}
      if (!mine(cw)) { rescue(); return; }
      clearTimeout(T_HELLO); T_HELLO = setTimeout(function () { if (!hello && FAST) { rescue.js = 1; rescue(); } }, 10000);   // اتحمّلت بس مابتشتغلش
      return;
    }
    setTimeout(function () { if (!hello) { $('splash').classList.add('gone'); } }, 9000);
    setTimeout(function () { if (!hello && !FAST) note('لو التطبيق مش بيكمّل: من الإعدادات ← 🔔 الإشعارات، حط «رابط تطبيق الموبايل» = ' + location.origin + location.pathname.replace(/bayt\/?(index\.html)?$/, '').replace(/index\.html$/, ''), 12000); }, 15000);
  });

  // ── service worker (التثبيت + الإشعارات + الصفحة من غير نت) ──
  var REG = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function (r) { REG = r; }).catch(function () {});
    navigator.serviceWorker.addEventListener('message', function (e) { var d = e.data || {}; if (d.wp === 1 && d.t === 'go') toApp({ t: 'go', g: String(d.g || '') }); else if (d.wp === 1 && d.t === 'upd') { if (d.f === 'app') seed(); else newShell(); } });
  }
  function reg() { return REG ? Promise.resolve(REG) : ('serviceWorker' in navigator ? navigator.serviceWorker.ready : Promise.reject(new Error('sw'))); }
  function curSub() {
    if (!canPush()) return Promise.resolve(null);
    var t = new Promise(function (res) { setTimeout(function () { res(null); }, 1500); });
    return Promise.race([reg().then(function (r) { return r.pushManager.getSubscription(); }).catch(function () { return null; }), t]);
  }

  // ── الرسايل من التطبيق ──
  window.addEventListener('message', function (e) {
    if (!(GAS.test(e.origin) || (FAST && e.origin === location.origin)) || !e.data || e.data.wp !== 1) return;
    // v23.80: التطبيق اللي مفتوح جوّه الصفحة دي بس — صفحة Apps Script تانية فتحت الصفحة دي (نافذة أو iframe) مالهاش رد ولا بتاخد اللي محفوظ هنا
    try { if (!e.source || e.source.top !== window) return; } catch (x) { return; }
    // v23.92.1: الفتح السريع: من صفحة تطبيقنا اللي في الإطار بس — صفحة التطبيق التاني لو اتحمّلت غلط مالهاش كلام («الرابط مش موجود» بتاعة بيتنا كانت بتقفل المحفظة)
    if (e.origin === location.origin && (e.source !== $('app').contentWindow || !mine(e.source))) return;
    var d = e.data; appWin = e.source; appOrigin = e.origin;
    if (d.t === 'hello') {
      hello = true; SWAPS = !!d.sw; $('splash').classList.add('gone'); clearTimeout(T_HELLO);
      curSub().then(function (s) {
        var kv = kvs();
        toApp({ t: 'boot', app: APP, pin: '', last: get('last') || '', go: pendingGo, sh: 3, fast: FAST ? 1 : 0, fb: fellBack ? 1 : 0, fs: fsInfo(), perm: perm(), ep: s ? s.endpoint : '', ios: IOS, standalone: standalone(), kv: kv });
        pendingGo = ''; ready();
      });
      if (FAST) seed(); else heal();
    }
    else if (d.t === 'pin' && APP === 'owner') set('pin', null);   // نسخ التطبيق القديمة كانت بتبعت الرمز يتحفظ — مابقاش بيتحفظ
    else if (d.t === 'screen') set('last', String(d.s || '').slice(0, 10));
    else if (d.t === 'fresh' && FAST) { WANT = String(d.v || '').slice(0, 24); if (/^v\d/.test(WANT)) seed(); }   // ✔ v24.19: السيرفر أحدث من الشاشة المفتوحة → الأحدث ييجي في الخلفية (v24.51)
    else if (d.t === 'swapOk') { if (READY) swap(); }                          // التطبيق قال: مفيش حاجة هتضيع
    else if (d.t === 'retry') retry();
    else if (d.t === 'kv' && /^[a-zA-Z]{1,20}$/.test(String(d.k || ''))) { var kv = kvs(); kv[d.k] = d.v; set('kv', JSON.stringify(kv)); if (d.k === 'dev') { setGone(null); if (d.v) heal(); } }
    else if (d.t === 'push') askPush(String(d.vapid || ''));
    else if (d.t === 'pushOff') pushOff();
    else if (d.t === 'depth') bkDepth(d.n);
    else if (d.t === 'old') {   // من الإعدادات (keep = لحد ما ترجّعها) · أو السيرفر قال إن الربط اتلغى/الجهاز اتقفل (بنتأكد الأول)
      if (d.keep) { var k0 = kvs(); k0.fast = 0; set('kv', JSON.stringify(k0)); location.reload(); }
      else if (FAST) sure(String(d.msg || '').slice(0, 200), String(d.c || ''));
    }
    else if (d.t === 'fast') { var k1 = kvs(); delete k1.fast; set('kv', JSON.stringify(k1)); setGone(null); location.reload(); }
  });

  // ── زرار الرجوع (أندرويد): طول ما فيه حاجة مفتوحة في التطبيق (نافذة · صفحة غير الرئيسية) بنحط خطوة في التاريخ —
  //    الرجوع بيستهلكها ويقول للتطبيق يقفل اللي فوق بدل ما التطبيق كله يتقفل · مفيش حاجة مفتوحة = الرجوع بيقفل التطبيق عادي ──
  var BK = { n: 0, trap: false, wait: false, t: 0 };
  function bkSync() {
    clearTimeout(BK.t); if (BK.wait) return;
    if (BK.n > 0 && !BK.trap) { try { history.pushState({ wpBack: 1 }, ''); BK.trap = true; } catch (e) {} }
    else if (BK.n === 0 && BK.trap) BK.t = setTimeout(function () { if (BK.n === 0 && BK.trap && !BK.wait) { BK.wait = true; try { history.back(); } catch (e) { BK.wait = false; } } }, 400);   // اتقفل من جوّه (×) — نشيل الخطوة
  }
  function bkDepth(n) { BK.n = Math.max(0, Math.min(9, Number(n) || 0)); bkSync(); }
  window.addEventListener('popstate', function () {
    if (BK.wait) { BK.wait = false; BK.trap = false; bkSync(); return; }   // ده إحنا اللي شلناها
    if (!BK.trap) return;
    BK.trap = false; toApp({ t: 'back' });                                    // المستخدم رجع: التطبيق يقفل اللي فوق ويبعت الحالة الجديدة
  });

  // ── الإشعارات ──
  function u8(b64) { var s = String(b64).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function same(a, b) { if (!a || !b) return false; a = new Uint8Array(a); if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function label() {
    var base = /iPhone/.test(UA) ? 'آيفون' : /iPad/.test(UA) || IOS ? 'آيباد' : /Android/.test(UA) ? 'أندرويد' : 'كمبيوتر';
    try { if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) return navigator.userAgentData.getHighEntropyValues(['model']).then(function (v) { return v && v.model ? base + ' · ' + v.model : base; }).catch(function () { return base; }); } catch (e) {}
    return Promise.resolve(base);
  }
  function fail(msg) { toApp({ t: 'subErr', msg: msg, perm: perm() }); }
  function askPush(vapid) {
    if (!/^[A-Za-z0-9_-]{80,}$/.test(vapid)) return fail('مفتاح الإشعارات مش واضح — حدّث الصفحة');
    if (!canPush()) return fail(IOS && !standalone() ? 'على آيفون: افتح التطبيق من الأيقونة اللي على الشاشة الرئيسية (iOS 16.4 أو أحدث)' : 'الموبايل ده مابيدعمش الإشعارات');
    if (Notification.permission === 'denied') return fail('الإشعارات مقفولة للتطبيق ده من إعدادات الموبايل');
    if (Notification.permission === 'granted') return subscribe(vapid);
    vapidWanted = vapid; $('sheet').hidden = false; setTimeout(function () { $('shYes').focus(); }, 50);
  }
  // الإذن لازم يتطلب من دوسة على الصفحة دي نفسها (آيفون)
  $('shYes').addEventListener('click', function () {
    var v = vapidWanted; $('sheet').hidden = true;
    var p = Notification.requestPermission(function () {});
    (p && p.then ? p : Promise.resolve(Notification.permission)).then(function (r) { if (r === 'granted') subscribe(v); else fail(r === 'denied' ? 'اترفض — تقدر تفتحها من إعدادات الموبايل' : 'ماتفعّلتش'); });
  });
  $('shNo').addEventListener('click', function () { $('sheet').hidden = true; fail('ماتفعّلتش'); });
  function subscribe(vapid) {
    var key = u8(vapid);
    reg().then(function (r) {
      return r.pushManager.getSubscription().then(function (old) {
        if (old && same(old.options && old.options.applicationServerKey, key)) return old;
        return (old ? old.unsubscribe() : Promise.resolve()).then(function () { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); });
      });
    }).then(function (s) { return label().then(function (lb) { toApp({ t: 'sub', sub: JSON.parse(JSON.stringify(s)), lb: lb }); }); })
      .catch(function (e) { fail('ماتفعّلتش (' + String(e && e.message || e).slice(0, 60) + ')'); });
  }
  function pushOff() {
    curSub().then(function (s) { var ep = s ? s.endpoint : ''; return (s ? s.unsubscribe() : Promise.resolve()).then(function () { toApp({ t: 'unsub', ep: ep }); }); })
      .catch(function () { toApp({ t: 'unsub', ep: '' }); });
  }
})();
