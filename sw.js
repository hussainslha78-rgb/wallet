/* المحفظة — service worker: التثبيت · الصفحة من غير نت · الإشعارات
   نفس الملف شغال للتطبيقين: هنا («المحفظة») و bayt/sw.js («بيتنا» — بيستورد الملف ده) */
var SCOPE = self.registration.scope, WIFE = /\/bayt\/$/.test(SCOPE), ROOT = WIFE ? SCOPE.replace(/bayt\/$/, '') : SCOPE;
var NAME = WIFE ? 'بيتنا' : 'المحفظة', ICON = ROOT + 'icons/' + (WIFE ? 'bayt-192.png' : 'icon-192.png');
var CACHE = 'wallet-shell-' + (WIFE ? 'bayt-' : '') + 'v2';
var FILES = [SCOPE, SCOPE + 'index.html', SCOPE + 'manifest.webmanifest', ROOT + 'shell.js', ROOT + 'shell.css', ROOT + 'config.js', ICON, ROOT + 'icons/badge-96.png'].concat([SCOPE + 'app.html']);   // v23.81/83: app.html = التطبيق نفسه (الفتح السريع) — في كل تطبيق جنب صفحته
var APPF = SCOPE + 'app.html';
// ✔ v24.51: الملف اللي على GitHub سليم وبتاع التطبيق ده؟ — ملف غلط أو ناقص مابياخدش مكان النسخة السليمة اللي على الموبايل
// (أي نسخة جديدة من الملفات دي لازم تعدّي من الفحص ده — وإلا الموبايل مش هياخدها)
function okFile(p, t) {
  if (/\/app\.html$/.test(p)) return t.slice(0, 40000).indexOf(WIFE ? 'window.FAMX = ' : 'window.MOBX = ') > 0 && /<\/html>\s*$/.test(t.slice(-200));
  if (/\/config\.js$/.test(p)) return /WALLET_EXEC\s*=\s*['"]\s*https:\/\/script\.google\.com\/(a\/[^\/]+\/)?macros\/s\/[A-Za-z0-9_-]{20,}\/(exec|dev)\s*['"]/.test(t);
  if (/\/shell\.js$/.test(p)) return t.indexOf('WALLET_EXEC') > 0 && /\}\)\(\);\s*$/.test(t);
  if (/\/shell\.css$/.test(p)) return t.indexOf('#splash') >= 0;
  return t.indexOf('data-app="' + (WIFE ? 'wife' : 'owner') + '"') > 0 && t.indexOf('shell.js') > 0;   // صفحة التطبيق نفسها
}
// التثبيت: كل ملف يتأكد منه الأول · وشاشة التطبيق المحفوظة مابتتلمسش (shell.js هو اللي بيحدّثها)
function put1(c, u) {
  return (u === APPF ? c.match(u) : Promise.resolve(null)).then(function (m) { if (m) return; return fetch(new Request(u, { cache: 'no-cache', credentials: 'same-origin' })).then(function (r) {
    if (!r.ok || r.redirected) return; if (!WATCH.test(u)) return c.put(u, r);
    var cp = r.clone(); return r.text().then(function (t) { if (okFile(u, t)) return c.put(u, cp); });
  }); }).catch(function () {});
}
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(FILES.map(function (u) { return put1(c, u); })); }).catch(function () {}).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (K) { return Promise.all(K.filter(function (k) { return k.indexOf('wallet-shell-' + (WIFE ? 'bayt-' : '')) === 0 && k !== CACHE && (WIFE || k.indexOf('wallet-shell-bayt-') !== 0); }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
// ملفات الصفحة (v24.18.1) — غير شاشة التطبيق: النسخة المحفوظة على طول · وفي الخلفية بنجيب الأحدث — اتغيرت والتطبيق لسه فاتح ومحدش لمسه → shell.js بيعيد الفتح بالجديدة · غير كده: المرة الجاية
// الخط (Google Fonts) ومكتبة الرسومات (cdnjs): المحفوظ الأول ويتحدّث في الخلفية
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  if (/^https:\/\/(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com\/ajax\/libs)\//.test(r.url)) {   // v23.91: مكتبة الرسومات كمان — عشان تشتغل من غير نت
    e.respondWith(caches.open(CACHE).then(function (c) { return c.match(r).then(function (m) {
      var net = fetch(r).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; });
      if (m) { net.catch(function () {}); return m; } return net; }); }));
    return;
  }
  if (r.url.indexOf(ROOT) !== 0) return;
  // v23.92.1: النسخة المحفوظة من مخزن التطبيق ده بس (مش من مخزن التطبيق التاني) · ?fresh= = الصفحة طالبة الملف من النت (النسخة المحفوظة طلعت غلط) — بيتحفظ مكانها
  var u = r.url.split('#')[0]; if (/[?&]net=\d+/.test(u)) return;   // ✔ v24.51: shell.js بيسأل GitHub نفسه — من غير ما يتحفظ حاجة قبل ما يتأكد
  var fresh = /[?&]fresh=\d+/.test(u), key = fresh ? u.split('?')[0] : r;
  var saved = function () { return caches.open(CACHE).then(function (c) { return c.match(key, { ignoreSearch: true }).then(function (m) { return m || (r.mode === 'navigate' && r.destination === 'document' ? c.match(SCOPE) : undefined); }); }); };
  var net = function () { return fetch(r).then(function (res) { if (res && res.ok && !res.redirected) { var p = u.split('?')[0], cp = res.clone(), t = WATCH.test(p) ? res.clone().text() : null; Promise.resolve(t).then(function (x) { if (t && !okFile(p, x)) return; return caches.open(CACHE).then(function (c) { return c.put(key, cp); }); }).catch(function () {}); } return res; }); };
  if (fresh) {   // ✔ v24.19: من النت على طول · ✔ v24.51: لو GitHub ردّ بغلط أو بملف غلط → النسخة السليمة اللي على الموبايل
    var nf = fetch(new Request(u, { cache: 'no-cache', credentials: 'same-origin' })).then(function (res) {
      if (!res || !res.ok || res.redirected) throw new Error('bad'); var cp = res.clone();
      return res.clone().text().then(function (t) { if (!okFile(key, t)) throw new Error('bad'); return caches.open(CACHE).then(function (c) { return c.put(key, cp); }).catch(function () {}).then(function () { return res; }); });
    });
    e.respondWith(nf.catch(function () { return saved().then(function (m) { return m || net(); }); })); return; }
  // ✔ v24.18.1: النسخة اللي على الموبايل على طول (مفيش استنى للنت) — ومفيش نسخة (أول مرة) → من النت
  var got = saved();
  e.respondWith(got.then(function (m) { return m ? m.clone() : net(); }));
  // وفي الخلفية بنسأل النت (لو الملف ماتغيرش الرد بيبقى صغير): نسخة أحدث → بتتحفظ للمرة الجاية ونقول للصفحة
  if (u.split('?')[0] !== APPF) e.waitUntil(got.then(function (m) { if (m) return fresher(u, key, m); }).catch(function () {}));   // ✔ v24.51: الشاشة نفسها بيحدّثها shell.js (بيتأكد منها الأول)
});
var WATCH = /\/(app\.html|index\.html|shell\.js|shell\.css|config\.js)?$/;
function fresher(u, key, m) {
  var p = u.split('?')[0];
  return fetch(new Request(u, { cache: 'no-cache', credentials: 'same-origin' })).then(function (res) {
    if (!res || !res.ok || res.redirected) return;
    var cp = res.clone(), w = WATCH.test(p);
    return (w ? Promise.all([m.text(), res.text()]) : Promise.resolve(null)).then(function (T) {
      if (T && !okFile(p, T[1])) return;   // ملف غلط على GitHub → السليم يفضل
      return caches.open(CACHE).then(function (c) { return c.put(key, cp); }).then(function () {
        if (T && T[0] !== T[1]) return tell('shell');
      });
    });
  });
}
// الصفحات اللي بتاعة التطبيق ده بس (زي الإشعارات)
function tell(f) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (L) {
    L.forEach(function (cl) { var cu = cl.url; if (cu.indexOf(SCOPE) === 0 && (WIFE || cu.indexOf(ROOT + 'bayt/') !== 0)) cl.postMessage({ wp: 1, t: 'upd', f: f }); });
  });
}
// الإشعار: {t, b, g, tag}
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { b: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.t || NAME, { body: d.b || '', icon: ICON, badge: ROOT + 'icons/badge-96.png', tag: d.tag || undefined, renotify: !!d.tag, lang: 'ar', dir: 'rtl', data: { g: d.g || '' } }));
});
// الدوسة: التطبيق مفتوح → يروح للشاشة · مقفول → يفتح عليها
self.addEventListener('notificationclick', function (e) {
  e.notification.close(); var g = (e.notification.data || {}).g || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (L) {
    for (var i = 0; i < L.length; i++) { var u = L[i].url; if (u.indexOf(SCOPE) === 0 && (WIFE || u.indexOf(ROOT + 'bayt/') !== 0)) { L[i].postMessage({ wp: 1, t: 'go', g: g }); return L[i].focus(); } }
    return self.clients.openWindow(SCOPE + (g ? '#go=' + g : ''));
  }));
});
