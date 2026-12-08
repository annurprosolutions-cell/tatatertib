/* JsCore: rangka SPA. Pembina DOM selamat (tiada innerHTML untuk data), router hash, pembantu umum. */
(function (global) {
  'use strict';
  var doc = global.document;

  var App = global.App = {
    views: {},
    state: { rekod: {}, cari: null, meta: null, importan: null },
    sesi: null,
    renderId: 0,
    pembersih: []
  };

  /* ---------- pembina DOM ---------- */
  function tambah(el, anak) {
    if (anak === null || anak === undefined || anak === false) return;
    if (Array.isArray(anak)) { anak.forEach(function (a) { tambah(el, a); }); return; }
    if (anak.nodeType) { el.appendChild(anak); return; }
    el.appendChild(doc.createTextNode(String(anak)));
  }
  var h = App.h = function (tag, attrs) {
    var el = doc.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) tambah(el, arguments[i]);
    return el;
  };
  App.kosongkan = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  App.teks = function (v) { return v === undefined || v === null || String(v) === '' ? '-' : String(v); };
  App.enc = function (s) { return encodeURIComponent(s); };

  App.spinner = function (teks) {
    return h('div', { class: 'memuat', role: 'status' },
      h('span', { class: 'putar', 'aria-hidden': 'true' }), h('span', null, teks || 'Memuatkan...'));
  };
  /* jenis: ralat-b | amaran-b | maklumat-b | ok-b */
  App.banner = function (jenis, isi) {
    return h('div', { class: 'banner ' + jenis, role: jenis === 'ralat-b' ? 'alert' : 'status' }, isi);
  };
  App.kosong = function (mesej, tindakan) {
    return h('div', { class: 'kosong' }, h('p', null, mesej), tindakan || null);
  };
  App.lencana = function (teks) {
    var t = String(teks || '').toLowerCase();
    var kelas = 'kelabu';
    if (/lulus|diluluskan|berjaya/.test(t)) kelas = 'hijau';
    else if (/tolak|ditolak|gagal/.test(t)) kelas = 'merah';
    return h('span', { class: 'lencana ' + kelas }, App.teks(teks));
  };
  App.tajuk = function (teks, sub, tindakan) {
    return h('div', { class: 'tajuk-baris' },
      h('div', null, h('h1', { tabindex: '-1' }, teks), sub ? h('div', { class: 'sub-tajuk' }, sub) : null),
      tindakan ? h('div', { class: 'tindakan' }, tindakan) : null);
  };

  /* ---------- panggilan server ----------
   * Mod hos Apps Script: google.script.run (identiti daripada sesi Google).
   * Mod hos statik (GitHub Pages / Netlify): fetch ke URL web app Apps Script dengan ID token Google (identiti disahkan di server). */
  var CFG = global.APP_CONFIG || {};
  var DIHOS = !!(global.google && global.google.script && global.google.script.run);
  var token = null;          // { jwt, exp }  (hanya dalam memori, tidak disimpan)
  var menunggu = [];
  var gsiJanji = null;
  var sesiBermula = false;

  function nyahkod(jwt) {
    try {
      var b = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var bait = Uint8Array.from(global.atob(b), function (c) { return c.charCodeAt(0); });
      return JSON.parse(new global.TextDecoder().decode(bait));
    } catch (e) { return null; }
  }

  function terimaKredensial(resp) {
    var p = resp && resp.credential ? nyahkod(resp.credential) : null;
    if (!p || !p.exp) return;
    token = { jwt: resp.credential, exp: p.exp };
    doc.getElementById('logmasuk').hidden = true;
    menunggu.splice(0).forEach(function (f) { f(token.jwt); });
    if (App.sesiMula) App.sesiMula();
  }

  function muatGsi() {
    if (gsiJanji) return gsiJanji;
    gsiJanji = new Promise(function (resolve, reject) {
      if (global.google && global.google.accounts && global.google.accounts.id) return resolve();
      var s = doc.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('gsi')); };
      doc.head.appendChild(s);
    }).then(function () {
      global.google.accounts.id.initialize({ client_id: CFG.clientId, callback: terimaKredensial, auto_select: true, cancel_on_tap_outside: false });
    });
    return gsiJanji;
  }

  App.paparLogMasuk = function (mesej) {
    var el = doc.getElementById('logmasuk');
    App.kosongkan(el);
    var butang = h('div', { id: 'gsi-butang' });
    el.appendChild(h('div', { class: 'card', style: 'max-width:420px;width:100%' },
      h('h1', { id: 'log-tajuk' }, 'Log masuk'),
      h('p', { style: 'margin-top:8px' }, mesej || 'Log masuk dengan akaun Google yang didaftarkan sebagai admin.'),
      butang,
      h('p', { class: 'caption', style: 'margin-top:16px' }, 'Akses untuk admin yang dibenarkan sahaja. Percubaan akses direkodkan.')));
    el.hidden = false;
    muatGsi().then(function () {
      global.google.accounts.id.renderButton(butang, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'ms' });
    }).catch(function () {
      butang.appendChild(App.banner('ralat-b', 'Skrip log masuk Google tidak dapat dimuatkan. Semak sambungan atau tetapan rangkaian.'));
    });
  };

  /* Dapatkan ID token yang masih sah. Jika tamat, cuba senyap dahulu, kemudian minta log masuk semula. */
  App.token = function () {
    if (token && token.exp * 1000 - Date.now() > 60000) return Promise.resolve(token.jwt);
    return new Promise(function (resolve) {
      menunggu.push(resolve);
      muatGsi().then(function () { global.google.accounts.id.prompt(); }).catch(function () { /* paparan log masuk di bawah */ });
      setTimeout(function () { if (menunggu.indexOf(resolve) !== -1) App.paparLogMasuk('Sesi tamat. Sila log masuk semula.'); }, 3000);
    });
  };

  function panggilHos(fn, args) {
    return new Promise(function (resolve) {
      var run = global.google.script.run
        .withSuccessHandler(function (res) {
          resolve(res || { ok: false, kod: 'RALAT', mesej: 'Tiada respons daripada server.' });
        })
        .withFailureHandler(function () {
          resolve({ ok: false, kod: 'RALAT', mesej: 'Sambungan ke server gagal. Sila cuba lagi.' });
        });
      run[fn].apply(run, args);
    });
  }

  function panggilStatik(fn, args, ulang) {
    return App.token().then(function (jwt) {
      return global.fetch(CFG.apiUrl, {
        method: 'POST', redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // "permintaan ringkas": tiada preflight CORS
        body: JSON.stringify({ fn: fn, args: args, token: jwt })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.kod === 'TOKEN_TAMAT' && !ulang) { token = null; return panggilStatik(fn, args, true); }
        return res || { ok: false, kod: 'RALAT', mesej: 'Tiada respons daripada server.' };
      });
    }).catch(function () {
      return { ok: false, kod: 'RALAT', mesej: 'Sambungan ke server gagal. Sila cuba lagi.' };
    });
  }

  App.api = function (fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return (DIHOS ? panggilHos(fn, args) : panggilStatik(fn, args, false)).then(function (res) {
      if (res && res.ok === false && res.kod === 'TIADA_KEBENARAN') App.sekat(res.mesej);
      return res;
    });
  };

  /* Sesi tidak sah lagi (contoh: admin dinyahaktifkan). Halang semua paparan. */
  App.sekat = function (mesej) {
    var el = doc.getElementById('sekat');
    App.kosongkan(el);
    el.appendChild(h('div', { class: 'card denied', style: 'max-width:460px' },
      h('h1', { id: 'sekat-tajuk' }, 'Tiada kebenaran'),
      h('p', null, mesej || 'Akaun anda tidak lagi dibenarkan menggunakan sistem ini.'),
      h('p', { class: 'caption' }, 'Hubungi pentadbir sistem jika ini satu kesilapan.'),
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: function () {
          if (!DIHOS && global.google && global.google.accounts) global.google.accounts.id.disableAutoSelect();
          global.location.reload();
        }
      }, DIHOS ? 'Muat semula' : 'Guna akaun lain')));
    el.hidden = false;
  };

  /* ---------- toast dan modal ---------- */
  App.toast = function (mesej, jenis) {
    var kotak = doc.getElementById('toasts');
    var t = h('div', { class: 'toast ' + (jenis === 'ralat' ? 'ralat-t' : 'ok'), role: 'status' }, mesej);
    kotak.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
  };

  App.sahkan = function (tajuk, mesej, labelOk, bahaya) {
    return new Promise(function (resolve) {
      var terdahulu = doc.activeElement;
      var batal = h('button', { type: 'button', class: 'btn btn-secondary', onclick: function () { tutup(false); } }, 'Batal');
      var ok = h('button', { type: 'button', class: 'btn ' + (bahaya ? 'btn-danger' : 'btn-primary'), onclick: function () { tutup(true); } }, labelOk || 'Teruskan');
      var kotak = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-tajuk' },
        h('h2', { id: 'modal-tajuk' }, tajuk), h('div', null, mesej), h('div', { class: 'modal-butang' }, batal, ok));
      var latar = h('div', { class: 'modal-latar' }, kotak);
      function kekunci(e) {
        if (e.key === 'Escape') { e.preventDefault(); tutup(false); }
        else if (e.key === 'Tab') {
          e.preventDefault();
          (doc.activeElement === ok ? batal : ok).focus();
        }
      }
      function tutup(hasil) {
        doc.removeEventListener('keydown', kekunci, true);
        if (latar.parentNode) latar.parentNode.removeChild(latar);
        if (terdahulu && terdahulu.focus) terdahulu.focus();
        resolve(hasil);
      }
      doc.addEventListener('keydown', kekunci, true);
      doc.body.appendChild(latar);
      ok.focus();
    });
  };

  /* ---------- muat turun ---------- */
  App.muatTurunBlob = function (nama, blob) {
    var url = global.URL.createObjectURL(blob);
    var a = h('a', { href: url, download: nama });
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    setTimeout(function () { global.URL.revokeObjectURL(url); }, 5000);
  };
  App.csv = function (baris) {
    return '\uFEFF' + baris.map(function (b) {
      return b.map(function (c) {
        var s = String(c === undefined || c === null ? '' : c);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  };

  /* ---------- Chart.js (CDN, dengan pilihan ganti). Jika gagal, dashboard guna jadual sahaja. ---------- */
  var SUMBER_CHART = [
    { src: 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js' },
    { src: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js', integrity: 'sha384-dug+JxfBvklEQdJ4AYuBBAIScUz0bVN73xpy273gcAwHjb3qI0fXmuYNaNfdyYJG' }
  ];
  App.muatChart = function () {
    if (global.Chart) return Promise.resolve(true);
    if (App._chartJanji) return App._chartJanji;
    App._chartJanji = new Promise(function (resolve) {
      var i = 0;
      var selesai = false;
      function tamat(ok) { if (!selesai) { selesai = true; resolve(ok); } }
      var tamatMasa = setTimeout(function () { tamat(!!global.Chart); }, 10000);
      (function cuba() {
        if (global.Chart) { clearTimeout(tamatMasa); return tamat(true); }
        if (i >= SUMBER_CHART.length) { clearTimeout(tamatMasa); return tamat(false); }
        var sumber = SUMBER_CHART[i++];
        var s = doc.createElement('script');
        s.src = sumber.src;
        if (sumber.integrity && sumber.integrity.indexOf('sha384-') === 0) { s.integrity = sumber.integrity; s.crossOrigin = 'anonymous'; }
        s.onload = cuba;
        s.onerror = cuba;
        doc.head.appendChild(s);
      })();
    });
    return App._chartJanji;
  };

  /* ---------- router ---------- */
  var NAV = { cari: 'cari', rekod: 'cari', opr: 'cari', tambah: 'tambah', dashboard: 'dashboard', audit: 'audit', import: 'import' };

  App.laluan = function () {
    var hash = String(global.location.hash || '').replace(/^#\/?/, '');
    var bahagian = hash.split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    return { nama: bahagian[0] || 'cari', param: bahagian.slice(1) };
  };

  App.pergi = function (hash) {
    if (global.location.hash === hash) App.lukis();
    else global.location.hash = hash;
  };

  /* Daftar fungsi yang dijalankan sebelum paparan seterusnya (contoh: lepaskan URL blob). */
  App.bersihkanNanti = function (fn) { App.pembersih.push(fn); };

  App.lukis = function () {
    var l = App.laluan();
    var nama = App.views[l.nama] ? l.nama : 'cari';
    App.pembersih.splice(0).forEach(function (fn) { try { fn(); } catch (e) { /* abaikan */ } });
    App.renderId++;
    var id = App.renderId;
    var el = doc.getElementById('paparan');
    App.kosongkan(el);

    var aktif = NAV[nama] || 'cari';
    Array.prototype.forEach.call(doc.querySelectorAll('nav.menu a[data-nav]'), function (a) {
      if (a.getAttribute('data-nav') === aktif) { a.classList.add('aktif'); a.setAttribute('aria-current', 'page'); }
      else { a.classList.remove('aktif'); a.removeAttribute('aria-current'); }
    });

    var ctx = { el: el, param: l.param, aktif: function () { return id === App.renderId; } };
    try {
      App.views[nama](ctx);
    } catch (err) {
      el.appendChild(App.banner('ralat-b', 'Paparan tidak dapat dimuatkan. Sila muat semula halaman.'));
      if (global.console) global.console.error(err);
    }
    var tajuk = el.querySelector('h1');
    if (tajuk) tajuk.focus({ preventScroll: true });
    global.scrollTo(0, 0);
  };

  /* Ralat tak dijangka dalam panggilan balik: beritahu pengguna, jangan biarkan spinner tergantung senyap. */
  global.addEventListener('unhandledrejection', function () {
    App.toast('Ralat tidak dijangka. Sila muat semula halaman jika paparan tidak berubah.', 'ralat');
  });

  function sesiMula() {
    if (sesiBermula) return;
    sesiBermula = true;
    var el = doc.getElementById('paparan');
    App.kosongkan(el).appendChild(App.spinner('Mengesahkan sesi...'));
    App.api('api_whoami').then(function (res) {
      if (!res.ok) {
        sesiBermula = false;
        if (res.kod !== 'TIADA_KEBENARAN') {
          App.kosongkan(el).appendChild(App.banner('ralat-b', res.mesej || 'Sistem tidak tersedia.'));
        }
        return;
      }
      App.sesi = res;
      doc.getElementById('nama').textContent = res.nama;
      var emelEl = doc.getElementById('emel');
      if (emelEl && res.emel) emelEl.textContent = res.emel;
      if (!DIHOS) {
        var imp = doc.querySelector('nav.menu a[data-nav="import"]');
        if (imp && !res.bolehImport) imp.parentNode.removeChild(imp);
        var jenama = doc.querySelector('.brand');
        if (jenama && res.mod !== 'production' && !jenama.querySelector('.lencana-uji')) {
          jenama.appendChild(h('span', { class: 'lencana-uji', title: 'Sistem dalam mod ujian (tab config, kunci MOD)' }, 'UJIAN'));
        }
      }
      Array.prototype.forEach.call(doc.querySelectorAll('nav.menu a[data-nav]'), function (a) {
        a.addEventListener('click', function (e) { e.preventDefault(); App.pergi(a.getAttribute('href')); });
      });
      global.addEventListener('hashchange', App.lukis);
      App.lukis();
    });
  }

  App.mula = function () {
    if (DIHOS) { sesiMula(); return; }
    var el = doc.getElementById('paparan');
    if (!CFG.apiUrl || !CFG.clientId || /ISI_/.test(String(CFG.apiUrl) + String(CFG.clientId))) {
      App.kosongkan(el).appendChild(App.banner('ralat-b', 'Konfigurasi belum diisi. Isi apiUrl dan clientId dalam config.js.'));
      return;
    }
    App.sesiMula = sesiMula;
    App.paparLogMasuk();
  };
})(window);

/* S-02 Carian dan S-03 senarai hasil. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;
  var SAIZ = 25;
  var LAJUR = [['Nama', 'nama'], ['No. IC', 'ic'], ['Gred', 'gred'], ['Negeri', 'negeri'], ['Tahun', 'tahun'],
    ['Salah laku', 'salahlaku'], ['Keputusan', 'keputusan_tatatertib']];

  function jadual(senarai, halaman) {
    var potong = senarai.slice((halaman - 1) * SAIZ, halaman * SAIZ);
    var tbody = h('tbody');
    potong.forEach(function (r) {
      var pautan = '#/rekod/' + App.enc(r.id);
      var tr = h('tr', {
        class: 'baris-klik',
        onclick: function (e) { if (!e.target.closest('a')) App.pergi(pautan); }
      });
      LAJUR.forEach(function (l, i) {
        var nilai = App.teks(r[l[1]]);
        tr.appendChild(h('td', { 'data-label': l[0] }, i === 0 ? h('a', { href: pautan }, nilai) : nilai));
      });
      tbody.appendChild(tr);
    });
    return h('div', { class: 'jadual-bungkus' },
      h('table', { class: 'data' },
        h('thead', null, h('tr', null, LAJUR.map(function (l) { return h('th', { scope: 'col' }, l[0]); }))),
        tbody));
  }

  App.views.cari = function (c) {
    var s = App.state.cari || { q: '', hasil: null, halaman: 1 };
    App.state.cari = s;

    var input = h('input', {
      type: 'search', id: 'q', name: 'q', autocomplete: 'off', maxlength: '100',
      placeholder: 'Taip nama atau No. IC', 'aria-label': 'Carian nama atau No. IC'
    });
    input.value = s.q;
    var butang = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Cari');
    var hasilEl = h('div', { id: 'hasil', 'aria-live': 'polite' });

    c.el.appendChild(App.tajuk('Carian rekod', null,
      h('a', { href: '#/tambah', class: 'btn btn-secondary' }, 'Tambah rekod')));
    c.el.appendChild(h('section', { class: 'card' },
      h('form', {
        class: 'cari-borang', role: 'search',
        onsubmit: function (e) { e.preventDefault(); cari(); }
      }, h('div', { class: 'medan-cari' }, input), butang)));
    c.el.appendChild(hasilEl);

    function pesanan(jenis, mesej) {
      App.kosongkan(hasilEl).appendChild(App.banner(jenis, mesej));
    }

    function cari() {
      var q = input.value.trim();
      if (q.length < 2) { pesanan('amaran-b', 'Taip sekurang-kurangnya 2 aksara.'); input.focus(); return; }
      butang.disabled = true;
      App.kosongkan(hasilEl).appendChild(App.spinner('Mencari...'));
      App.api('cariRekod', q).then(function (res) {
        if (!c.aktif()) return;
        butang.disabled = false;
        if (!res.ok) { pesanan('ralat-b', res.mesej); return; }
        s.q = q; s.hasil = res; s.halaman = 1;
        lukis();
      });
    }

    function halamanButang(jumlah) {
      var maks = Math.max(Math.ceil(jumlah / SAIZ), 1);
      if (maks <= 1) return null;
      return h('nav', { class: 'halaman', 'aria-label': 'Halaman hasil carian' },
        h('button', { type: 'button', class: 'btn btn-secondary btn-kecil', disabled: s.halaman <= 1, onclick: function () { s.halaman--; lukis(); } }, 'Sebelum'),
        h('span', null, 'Halaman ' + s.halaman + ' daripada ' + maks),
        h('button', { type: 'button', class: 'btn btn-secondary btn-kecil', disabled: s.halaman >= maks, onclick: function () { s.halaman++; lukis(); } }, 'Seterusnya'));
    }

    function lukis() {
      App.kosongkan(hasilEl);
      var r = s.hasil;
      if (!r) {
        if (App.sesi && App.sesi.jumlahRekod === 0) {
          hasilEl.appendChild(App.kosong('Belum ada rekod.', h('div', { class: 'tindakan', style: 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap' },
            h('a', { href: '#/tambah', class: 'btn btn-primary' }, 'Tambah rekod pertama'),
            App.sesi.bolehImport ? h('a', { href: '#/import', class: 'btn btn-secondary' }, 'Import data sedia ada') : null)));
        } else {
          hasilEl.appendChild(h('p', { class: 'ringkasan-hasil' }, 'Taip nama atau No. IC, kemudian tekan Cari.'));
        }
        return;
      }
      if (r.kosong) {
        hasilEl.appendChild(App.kosong('Belum ada rekod.', h('a', { href: '#/tambah', class: 'btn btn-primary' }, 'Tambah rekod')));
        return;
      }
      if (r.jumlah === 0) {
        hasilEl.appendChild(App.kosong('Tiada rekod dijumpai untuk "' + s.q + '".'));
        return;
      }
      var ringkas = r.jumlah + ' rekod dijumpai';
      if (r.terhad) ringkas += '. Menunjukkan ' + r.hasil.length + ' yang pertama, perincikan carian anda.';
      hasilEl.appendChild(h('p', { class: 'ringkasan-hasil' }, ringkas));
      hasilEl.appendChild(jadual(r.hasil, s.halaman));
      var nav = halamanButang(r.hasil.length);
      if (nav) hasilEl.appendChild(nav);
    }

    lukis();
    if (!s.hasil) input.focus();
  };
})(window);

/* S-04 Profil rekod (lihat). Edit dikendalikan oleh JsBorang. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;

  function kv(pasangan) {
    var dl = h('dl', { class: 'kv' });
    pasangan.forEach(function (p) {
      dl.appendChild(h('dt', null, p[0]));
      dl.appendChild(h('dd', { class: p[2] ? 'teks-panjang' : null }, p[1]));
    });
    return dl;
  }

  App.views.rekod = function (c) {
    var id = c.param[0];
    if (c.param[1] === 'edit') { App.views.borang(c, id); return; }
    if (!id) { App.pergi('#/cari'); return; }

    c.el.appendChild(App.spinner('Memuatkan rekod...'));
    App.api('api_lihatRekod', id).then(function (res) {
      if (!c.aktif()) return;
      App.kosongkan(c.el);
      if (!res.ok) {
        c.el.appendChild(App.tajuk('Rekod tidak dapat dibuka', null,
          h('a', { href: '#/cari', class: 'btn btn-secondary' }, 'Kembali ke carian')));
        c.el.appendChild(App.banner('ralat-b', res.mesej));
        return;
      }
      var r = res.rekod;
      App.state.rekod[r.id] = r;
      var pid = App.enc(r.id);

      c.el.appendChild(App.tajuk(r.nama, 'No. IC ' + r.ic, [
        h('a', { href: '#/cari', class: 'btn btn-secondary' }, 'Kembali'),
        h('a', { href: '#/rekod/' + pid + '/edit', class: 'btn btn-secondary' }, 'Edit'),
        h('a', { href: '#/opr/' + pid, class: 'btn btn-primary' }, 'Jana OPR')
      ]));

      c.el.appendChild(h('div', { class: 'grid-2' },
        h('section', { class: 'card' }, h('h2', null, 'Maklumat pegawai'), kv([
          ['Nama', App.teks(r.nama)], ['No. kad pengenalan', App.teks(r.ic)], ['Gred', App.teks(r.gred)],
          ['Skim', App.teks(r.skim)], ['Tempat bertugas', App.teks(r.tpt_bertugas)], ['Negeri', App.teks(r.negeri)]
        ])),
        h('section', { class: 'card' }, h('h2', null, 'Maklumat kes'), kv([
          ['Tahun', App.teks(r.tahun)], ['Salah laku', App.teks(r.salahlaku)],
          ['Keputusan tatatertib', App.teks(r.keputusan_tatatertib)], ['Tarikh kuat kuasa', App.teks(r.tarikh_kuatkuasa)],
          ['Rayuan', r.rayuan_tatatertib ? App.lencana(r.rayuan_tatatertib) : '-'],
          ['Status semasa', App.lencana(r.status_semasa)]
        ]))));

      c.el.appendChild(h('section', { class: 'card' }, h('h2', null, 'Butiran kes'),
        h('p', { class: 'caption' }, 'Tidak dimasukkan dalam OPR.'),
        h('div', { style: 'white-space:pre-wrap;overflow-wrap:anywhere' }, App.teks(r.butiran_kes))));

      c.el.appendChild(h('p', { class: 'caption' },
        'Dicipta oleh ' + App.teks(r.created_by) + ' pada ' + App.teks(r.created_at) +
        (r.updated_at ? '. Dikemas kini pada ' + r.updated_at + '.' : '.')));
      var tajuk = c.el.querySelector('h1');
      if (tajuk) tajuk.focus({ preventScroll: true });
    });
  };
})(window);

/* S-05 Borang tambah / edit rekod (13 medan). Validasi di sini hanya untuk kemudahan; server menyemak semula. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

  function normalTarikh(v) {
    var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(String(v).trim());
    return m ? pad(m[1]) + '/' + pad(m[2]) + '/' + m[3] : v;
  }

  function tarikhSah(t) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
    if (!m) return 'Tarikh mesti dalam format DD/MM/YYYY';
    var y = +m[3], mo = +m[2], d = +m[1];
    var x = new Date(Date.UTC(y, mo - 1, d));
    if (y < 1900 || y > 2100 || x.getUTCFullYear() !== y || x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d) return 'Tarikh tidak sah';
    return '';
  }

  /* Cermin peraturan di server (Records.gs sahkanRekod_). */
  function sahkanMedan(def, nilai, meta) {
    var t = String(nilai === undefined || nilai === null ? '' : nilai);
    if (def.jenis === 'ic') t = t.replace(/[\s-]/g, '');
    else if (def.jenis === 'textarea') t = t.trim();
    else t = t.replace(/\s+/g, ' ').trim();
    if (t === '') return def.wajib ? def.label + ' wajib diisi' : '';
    if (def.jenis === 'ic') return /^\d{12}$/.test(t) ? '' : 'IC mesti 12 digit';
    if (def.jenis === 'tahun') {
      if (!/^\d{4}$/.test(t)) return 'Tahun mesti 4 digit';
      if (+t < meta.tahunMin || +t > meta.tahunMaks) return 'Tahun mesti antara ' + meta.tahunMin + ' dan ' + meta.tahunMaks;
      return '';
    }
    if (def.jenis === 'tarikh') return tarikhSah(t);
    if (def.jenis === 'pilihan') {
      var p = meta.pilihan[def.key];
      if (p.disahkan) {
        var ada = p.senarai.some(function (n) { return n.toLowerCase() === t.toLowerCase(); });
        return ada ? '' : '"' + t + '" tiada dalam senarai ' + def.label.toLowerCase();
      }
      return t.length > 200 ? 'Maksimum 200 aksara' : '';
    }
    if (def.maks && t.length > def.maks) return 'Maksimum ' + def.maks + ' aksara';
    return '';
  }

  function binaMedan(def, meta, rek) {
    var idEl = 'f-' + def.key;
    var ralatEl = h('div', { class: 'ralat', id: 'ralat-' + def.key, role: 'alert' });
    var awal = rek ? String(rek[def.key] || '') : (def.lalai || '');
    var kawalan;
    var bantuan = null;

    if (def.jenis === 'textarea') {
      kawalan = h('textarea', { id: idEl, name: def.key, rows: '5', maxlength: String(def.maks || 2000) });
      kawalan.value = awal;
      bantuan = h('div', { class: 'bantuan' }, 'Tidak dipaparkan dalam OPR.');
    } else if (def.jenis === 'pilihan') {
      var p = meta.pilihan[def.key];
      if (p.disahkan) {
        kawalan = h('select', { id: idEl, name: def.key });
        kawalan.appendChild(h('option', { value: '' }, '- Pilih -'));
        var padan = null;
        p.senarai.forEach(function (n) {
          kawalan.appendChild(h('option', { value: n }, n));
          if (n.toLowerCase() === awal.toLowerCase()) padan = n;
        });
        if (awal && !padan) kawalan.appendChild(h('option', { value: awal }, awal + ' (tiada dalam senarai)'));
        kawalan.value = padan || awal;
      } else {
        var dl = 'dl-' + def.key;
        kawalan = h('input', { type: 'text', id: idEl, name: def.key, list: dl, autocomplete: 'off', maxlength: '200' });
        kawalan.value = awal;
        bantuan = h('div', null,
          h('div', { class: 'bantuan' }, 'Taip atau pilih daripada cadangan.'),
          h('datalist', { id: dl }, p.senarai.map(function (n) { return h('option', { value: n }); })));
      }
    } else {
      kawalan = h('input', { type: 'text', id: idEl, name: def.key, autocomplete: 'off' });
      if (def.jenis === 'ic') { kawalan.setAttribute('inputmode', 'numeric'); kawalan.setAttribute('maxlength', '14'); kawalan.setAttribute('placeholder', '12 digit tanpa sengkang'); }
      else if (def.jenis === 'tahun') { kawalan.setAttribute('inputmode', 'numeric'); kawalan.setAttribute('maxlength', '4'); kawalan.setAttribute('placeholder', 'YYYY'); }
      else if (def.jenis === 'tarikh') { kawalan.setAttribute('inputmode', 'numeric'); kawalan.setAttribute('maxlength', '10'); kawalan.setAttribute('placeholder', 'DD/MM/YYYY'); }
      else kawalan.setAttribute('maxlength', String(def.maks || 200));
      kawalan.value = awal;
    }
    kawalan.setAttribute('aria-describedby', 'ralat-' + def.key);
    if (def.wajib) kawalan.setAttribute('aria-required', 'true');

    var m = {
      def: def, kawalan: kawalan, ralatEl: ralatEl, sentuh: false,
      el: h('div', { class: 'medan' + (def.jenis === 'textarea' ? ' lebar' : '') },
        h('label', { for: idEl }, def.label, def.wajib ? h('span', { class: 'wajib', 'aria-hidden': 'true' }, ' *') : null),
        kawalan, bantuan, ralatEl)
    };
    m.papar = function (mesej) {
      m.ralatEl.textContent = mesej || '';
      if (mesej) m.kawalan.setAttribute('aria-invalid', 'true'); else m.kawalan.removeAttribute('aria-invalid');
    };
    kawalan.addEventListener('input', function () {
      m.sentuh = true;
      if (m.ralatEl.textContent) m.papar(sahkanMedan(def, kawalan.value, meta));
    });
    kawalan.addEventListener('change', function () { m.sentuh = true; });
    kawalan.addEventListener('blur', function () {
      if (def.jenis === 'ic') kawalan.value = kawalan.value.replace(/[\s-]/g, '');
      if (def.jenis === 'tarikh') kawalan.value = normalTarikh(kawalan.value);
      if (m.sentuh || kawalan.value !== '') m.papar(sahkanMedan(def, kawalan.value, meta));
    });
    return m;
  }

  function muatMeta() {
    if (App.state.meta) return Promise.resolve(App.state.meta);
    return App.api('api_borangMeta').then(function (res) { if (res.ok) App.state.meta = res; return res; });
  }

  /* Kekalkan senarai carian yang sedang dipaparkan selepas simpan. */
  function kemasKiniCari(rk) {
    var s = App.state.cari;
    if (!s || !s.hasil || !s.hasil.hasil) return;
    s.hasil.hasil.forEach(function (x) {
      if (x.id === rk.id) {
        ['nama', 'ic', 'gred', 'negeri', 'tahun', 'salahlaku', 'keputusan_tatatertib', 'status_semasa'].forEach(function (k) { x[k] = rk[k]; });
      }
    });
  }

  function borang(c, id) {
    var edit = !!id;
    c.el.appendChild(App.tajuk(edit ? 'Edit rekod' : 'Tambah rekod'));
    c.el.appendChild(App.spinner('Memuatkan borang...'));
    var rekodJanji = !edit ? Promise.resolve(null)
      : (App.state.rekod[id] ? Promise.resolve({ ok: true, rekod: App.state.rekod[id] }) : App.api('api_lihatRekod', id));

    Promise.all([muatMeta(), rekodJanji]).then(function (hasil) {
      if (!c.aktif()) return;
      var meta = hasil[0];
      var rr = hasil[1];
      App.kosongkan(c.el);
      if (!meta.ok || (edit && !rr.ok)) {
        c.el.appendChild(App.tajuk(edit ? 'Edit rekod' : 'Tambah rekod', null, h('a', { href: '#/cari', class: 'btn btn-secondary' }, 'Kembali')));
        c.el.appendChild(App.banner('ralat-b', (!meta.ok ? meta.mesej : rr.mesej) || 'Borang tidak dapat dimuatkan.'));
        return;
      }
      var rek = rr ? rr.rekod : null;
      c.el.appendChild(App.tajuk(edit ? 'Edit rekod' : 'Tambah rekod', edit ? rek.nama : null));

      var bannerEl = h('div', { id: 'banner-borang', 'aria-live': 'polite' });
      var peta = {};
      var grid = h('div', { class: 'grid-borang' });
      meta.medan.forEach(function (def) {
        peta[def.key] = binaMedan(def, meta, rek);
        grid.appendChild(peta[def.key].el);
      });
      var simpanTeks = edit ? 'Simpan perubahan' : 'Simpan rekod';
      var simpanBtn = h('button', { type: 'submit', class: 'btn btn-primary' }, simpanTeks);
      var batal = h('a', { href: edit ? '#/rekod/' + App.enc(id) : '#/cari', class: 'btn btn-secondary' }, 'Batal');
      var form = h('form', { novalidate: true, onsubmit: hantar }, bannerEl, grid, h('div', { class: 'bar-butang' }, simpanBtn, batal));
      c.el.appendChild(h('section', { class: 'card' }, h('p', { class: 'caption' }, 'Medan bertanda * wajib diisi.'), form));
      var tajuk = c.el.querySelector('h1');
      if (tajuk) tajuk.focus({ preventScroll: true });

      function paparRalat(ralat) {
        var pertama = null;
        meta.medan.forEach(function (def) {
          var msg = ralat[def.key] || '';
          peta[def.key].papar(msg);
          if (msg && !pertama) pertama = peta[def.key];
        });
        return pertama;
      }

      function hantar(e) {
        e.preventDefault();
        App.kosongkan(bannerEl);
        var payload = {};
        var ralat = {};
        meta.medan.forEach(function (def) {
          var v = peta[def.key].kawalan.value;
          if (def.jenis === 'ic') v = v.replace(/[\s-]/g, '');
          if (def.jenis === 'tarikh') v = normalTarikh(v);
          peta[def.key].kawalan.value = v;
          payload[def.key] = v;
          var msg = sahkanMedan(def, v, meta);
          if (msg) ralat[def.key] = msg;
        });
        var pertama = paparRalat(ralat);
        if (pertama) {
          var n = Object.keys(ralat).length;
          bannerEl.appendChild(App.banner('ralat-b', 'Sila betulkan ' + n + ' medan yang bertanda.'));
          pertama.kawalan.focus();
          return;
        }
        if (edit) { payload.id = id; payload.versi = rek.versi; }
        simpanBtn.disabled = true;
        simpanBtn.textContent = 'Menyimpan...';
        App.api('api_simpanRekod', payload).then(function (res) {
          if (!c.aktif()) return;
          simpanBtn.disabled = false;
          simpanBtn.textContent = simpanTeks;
          if (res.ok) {
            var rk = res.rekod;
            App.state.meta = null;               // cadangan dropdown mungkin berubah
            App.state.rekod[rk.id] = rk;
            if (res.baru && App.sesi) App.sesi.jumlahRekod = (App.sesi.jumlahRekod || 0) + 1;
            kemasKiniCari(rk);
            App.toast(res.tiadaUbah ? 'Tiada perubahan untuk disimpan' : 'Rekod disimpan');
            App.pergi('#/rekod/' + App.enc(rk.id));
            return;
          }
          if (res.kod === 'VALIDASI' && res.ralat) {
            var p1 = paparRalat(res.ralat);
            if (res.duplikatId && peta.ic.ralatEl.textContent) {
              peta.ic.ralatEl.appendChild(doc().createTextNode(' '));
              peta.ic.ralatEl.appendChild(h('a', { href: '#/rekod/' + App.enc(res.duplikatId) }, 'Buka rekod itu'));
            }
            bannerEl.appendChild(App.banner('ralat-b', res.mesej));
            if (p1) p1.kawalan.focus();
          } else if (res.kod === 'KONFLIK') {
            bannerEl.appendChild(App.banner('amaran-b', h('div', null, res.mesej, ' ',
              h('button', { type: 'button', class: 'btn btn-secondary btn-kecil', onclick: function () { delete App.state.rekod[id]; App.lukis(); } }, 'Muat semula rekod'))));
          } else {
            bannerEl.appendChild(App.banner('ralat-b', res.mesej || 'Rekod tidak dapat disimpan.'));
          }
        });
      }
    });
  }

  function doc() { return global.document; }

  App.views.tambah = function (c) { borang(c, null); };
  App.views.borang = function (c, id) { borang(c, id); };
})(window);

/* S-06 Dashboard. Chart.js dimuat dari CDN. Jika CDN disekat, carta jadi bar ringkas dan jadual angka tetap ada. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;
  var MAKS_BAR = 15;

  var pluginNilai = {
    id: 'nilaiHujung',
    afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 12px "Noto Sans", system-ui, Arial, sans-serif';
      ctx.fillStyle = '#1C1C1C';
      ctx.textBaseline = 'middle';
      chart.getDatasetMeta(0).data.forEach(function (bar, i) {
        ctx.fillText(String(chart.data.datasets[0].data[i]), bar.x + 6, bar.y);
      });
      ctx.restore();
    }
  };

  /* Papar yang teratas sahaja dalam carta; selebihnya digabung supaya jumlah kekal sama. Jadual menunjukkan semua. */
  function untukCarta(data) {
    if (data.length <= MAKS_BAR) return data;
    var atas = data.slice(0, MAKS_BAR - 1);
    var baki = data.slice(MAKS_BAR - 1);
    atas.push({ label: 'Lain-lain (' + baki.length + ' nilai)', kiraan: baki.reduce(function (a, x) { return a + x.kiraan; }, 0) });
    return atas;
  }

  function jadualAngka(data, jumlah) {
    var tbody = h('tbody');
    data.forEach(function (d) {
      tbody.appendChild(h('tr', null,
        h('td', { 'data-label': 'Nilai' }, d.label),
        h('td', { class: 'nombor', 'data-label': 'Bilangan' }, String(d.kiraan)),
        h('td', { class: 'nombor', 'data-label': 'Peratus' }, jumlah ? (d.kiraan / jumlah * 100).toFixed(1) + '%' : '-')));
    });
    tbody.appendChild(h('tr', null,
      h('td', { 'data-label': 'Nilai', class: 'tebal' }, 'Jumlah'),
      h('td', { class: 'nombor tebal', 'data-label': 'Bilangan' }, String(jumlah)),
      h('td', { class: 'nombor', 'data-label': 'Peratus' }, '')));
    return h('div', { class: 'jadual-bungkus' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Nilai'), h('th', { scope: 'col', class: 'nombor' }, 'Bilangan'), h('th', { scope: 'col', class: 'nombor' }, 'Peratus'))),
      tbody));
  }

  function barCss(data) {
    var maks = data.reduce(function (m, x) { return Math.max(m, x.kiraan); }, 1);
    var kotak = h('div', { class: 'bar-css', role: 'img', 'aria-label': 'Carta bar ringkas' });
    data.forEach(function (d) {
      kotak.appendChild(h('div', null, d.label));
      kotak.appendChild(h('div', null, h('div', { class: 'bar', style: 'width:' + Math.max(d.kiraan / maks * 100, 1) + '%' })));
      kotak.appendChild(h('div', { class: 'tebal' }, String(d.kiraan)));
    });
    return kotak;
  }

  App.views.dashboard = function (c) {
    var tahun = App.state.dashTahun || '';
    var carta = [];
    App.bersihkanNanti(function () { carta.forEach(function (x) { x.destroy(); }); carta = []; });

    var pilihTahun = h('select', { id: 'tahun', 'aria-label': 'Tapis ikut tahun', style: 'width:auto;min-width:160px' });
    var kandungan = h('div', { id: 'kandungan-dash' });
    c.el.appendChild(App.tajuk('Dashboard', 'Statistik rekod tatatertib', h('div', null,
      h('label', { for: 'tahun', class: 'caption', style: 'margin-bottom:2px' }, 'Tahun'), pilihTahun)));
    c.el.appendChild(kandungan);

    pilihTahun.addEventListener('change', function () {
      tahun = pilihTahun.value;
      App.state.dashTahun = tahun;
      muat();
    });

    function muat() {
      carta.forEach(function (x) { x.destroy(); });
      carta = [];
      App.kosongkan(kandungan).appendChild(App.spinner('Mengira statistik...'));
      App.api('api_dashboard', tahun).then(function (d) {
        if (!c.aktif()) return;
        App.kosongkan(kandungan);
        if (!d.ok) { kandungan.appendChild(App.banner('ralat-b', d.mesej)); return; }

        App.kosongkan(pilihTahun);
        pilihTahun.appendChild(h('option', { value: '' }, 'Semua tahun'));
        d.senaraiTahun.forEach(function (t) { pilihTahun.appendChild(h('option', { value: t }, t)); });
        pilihTahun.value = d.tahun;

        if (d.jumlahSemua === 0) {
          kandungan.appendChild(App.kosong('Belum ada rekod.', h('a', { href: '#/tambah', class: 'btn btn-primary' }, 'Tambah rekod')));
          return;
        }
        kandungan.appendChild(h('div', { class: 'jubin sempit' },
          h('div', { class: 'kad' }, h('div', { class: 'angka', id: 'jumlah-rekod' }, String(d.jumlah)),
            h('div', { class: 'caption' }, d.tahun ? 'Rekod tahun ' + d.tahun : 'Jumlah rekod (semua tahun)')),
          d.tahun ? h('div', { class: 'kad' }, h('div', { class: 'angka' }, String(d.jumlahSemua)), h('div', { class: 'caption' }, 'Jumlah semua tahun')) : null));

        var grid = h('div', { class: 'carta-grid' });
        kandungan.appendChild(grid);
        var tempat = [];
        d.carta.forEach(function (ct) {
          var kotak = h('div', { class: 'carta-kotak' });
          var butiran = h('details', { class: 'angka-jadual' }, h('summary', null, 'Lihat angka (' + ct.data.length + ' nilai)'), jadualAngka(ct.data, d.jumlah));
          grid.appendChild(h('section', { class: 'card', 'data-carta': ct.kunci }, h('h2', null, ct.tajuk), kotak, butiran));
          tempat.push({ ct: ct, kotak: kotak, butiran: butiran });
        });
        if (d.jumlah === 0) {
          tempat.forEach(function (t) { t.kotak.appendChild(h('p', { class: 'caption' }, 'Tiada rekod untuk tahun ini.')); });
          return;
        }

        App.muatChart().then(function (ok) {
          if (!c.aktif()) return;
          tempat.forEach(function (t) {
            var data = untukCarta(t.ct.data);
            if (!ok || !global.Chart) {
              t.kotak.appendChild(barCss(data));
              t.butiran.open = true;
              return;
            }
            t.kotak.style.height = Math.max(120, data.length * 30 + 48) + 'px';
            var kanvas = h('canvas', { role: 'img', 'aria-label': t.ct.tajuk + ': ' + data.map(function (x) { return x.label + ' ' + x.kiraan; }).join(', ') });
            t.kotak.appendChild(kanvas);
            carta.push(new global.Chart(kanvas.getContext('2d'), {
              type: 'bar',
              data: {
                labels: data.map(function (x) { return x.label; }),
                datasets: [{ data: data.map(function (x) { return x.kiraan; }), backgroundColor: '#1F3A5F', borderRadius: 2, barThickness: 18 }]
              },
              options: {
                indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (i) {
                  return i.parsed.x + ' rekod (' + (d.jumlah ? (i.parsed.x / d.jumlah * 100).toFixed(1) : 0) + '%)';
                } } } },
                scales: {
                  x: { beginAtZero: true, grace: '12%', ticks: { precision: 0, color: '#4A6A8A' }, grid: { color: '#E3E6EA' } },
                  y: { ticks: { autoSkip: false, color: '#1C1C1C' }, grid: { display: false } }
                }
              },
              plugins: [pluginNilai]
            }));
          });
        });
      });
    }
    muat();
  };
})(window);

/* S-08 Audit log (baca sahaja). Diisi oleh server; tiada kawalan untuk edit atau padam. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;
  var TINDAKAN = ['CARIAN', 'LIHAT', 'TAMBAH', 'KEMAS_KINI', 'CETAK_OPR', 'LOG_MASUK', 'AKSES_DITOLAK'];

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

  /* DD/MM/YYYY (atau D/M/YYYY) -> YYYY-MM-DD untuk server. Kosong dibenarkan. */
  function keIso(teks) {
    var t = String(teks || '').trim();
    if (t === '') return { ok: true, iso: '' };
    var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(t);
    if (!m) return { ok: false };
    var y = +m[3], mo = +m[2], d = +m[1];
    var x = new Date(Date.UTC(y, mo - 1, d));
    if (y < 1900 || y > 2100 || x.getUTCFullYear() !== y || x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d) return { ok: false };
    return { ok: true, iso: y + '-' + pad(mo) + '-' + pad(d) };
  }

  App.views.audit = function (c) {
    var s = App.state.audit || { tapis: { tindakan: '', emel: '', kata: '', dari: '', hingga: '' }, halaman: 1 };
    App.state.audit = s;

    var fTindakan = h('select', { id: 'a-tindakan', name: 'tindakan' }, h('option', { value: '' }, 'Semua tindakan'),
      TINDAKAN.map(function (t) { return h('option', { value: t }, t); }));
    var fEmel = h('input', { type: 'text', id: 'a-emel', name: 'emel', autocomplete: 'off', placeholder: 'Contoh: ahmad@' });
    var fKata = h('input', { type: 'text', id: 'a-kata', name: 'kata', autocomplete: 'off', placeholder: 'Kata carian atau ID rekod' });
    var fDari = h('input', { type: 'text', id: 'a-dari', name: 'dari', placeholder: 'DD/MM/YYYY', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', 'aria-describedby': 'ralat-dari' });
    var fHingga = h('input', { type: 'text', id: 'a-hingga', name: 'hingga', placeholder: 'DD/MM/YYYY', inputmode: 'numeric', maxlength: '10', autocomplete: 'off', 'aria-describedby': 'ralat-hingga' });
    var rDari = h('div', { class: 'ralat', id: 'ralat-dari', role: 'alert' });
    var rHingga = h('div', { class: 'ralat', id: 'ralat-hingga', role: 'alert' });
    fTindakan.value = s.tapis.tindakan; fEmel.value = s.tapis.emel; fKata.value = s.tapis.kata;
    fDari.value = s.tapis.dari; fHingga.value = s.tapis.hingga;

    var hasilEl = h('div', { 'aria-live': 'polite' });
    function medan(label, ctrl, id, ralat) { return h('div', { class: 'medan' }, h('label', { for: id }, label), ctrl, ralat || null); }

    var form = h('form', {
      novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        var d1 = keIso(fDari.value);
        var d2 = keIso(fHingga.value);
        rDari.textContent = d1.ok ? '' : 'Tarikh mesti dalam format DD/MM/YYYY';
        rHingga.textContent = d2.ok ? '' : 'Tarikh mesti dalam format DD/MM/YYYY';
        if (d1.ok) fDari.removeAttribute('aria-invalid'); else fDari.setAttribute('aria-invalid', 'true');
        if (d2.ok) fHingga.removeAttribute('aria-invalid'); else fHingga.setAttribute('aria-invalid', 'true');
        if (!d1.ok || !d2.ok) { (d1.ok ? fHingga : fDari).focus(); return; }
        s.tapis = { tindakan: fTindakan.value, emel: fEmel.value.trim(), kata: fKata.value.trim(), dari: fDari.value.trim(), hingga: fHingga.value.trim() };
        s.halaman = 1;
        muat();
      }
    },
    h('div', { class: 'grid-borang' },
      medan('Tindakan', fTindakan, 'a-tindakan'), medan('Emel admin', fEmel, 'a-emel'),
      medan('Dari tarikh', fDari, 'a-dari', rDari), medan('Hingga tarikh', fHingga, 'a-hingga', rHingga),
      h('div', { class: 'medan lebar' }, h('label', { for: 'a-kata' }, 'Kata kunci (butiran atau ID rekod)'), fKata)),
    h('div', { class: 'bar-butang' },
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Tapis'),
      h('button', {
        type: 'button', class: 'btn btn-secondary',
        onclick: function () {
          s.tapis = { tindakan: '', emel: '', kata: '', dari: '', hingga: '' }; s.halaman = 1;
          fTindakan.value = ''; fEmel.value = ''; fKata.value = ''; fDari.value = ''; fHingga.value = '';
          rDari.textContent = ''; rHingga.textContent = '';
          fDari.removeAttribute('aria-invalid'); fHingga.removeAttribute('aria-invalid');
          muat();
        }
      }, 'Set semula')));

    c.el.appendChild(App.tajuk('Audit log', 'Rekod carian, paparan, perubahan dan cetakan. Hanya boleh dibaca.'));
    c.el.appendChild(h('section', { class: 'card' }, form));
    c.el.appendChild(hasilEl);

    function lencanaTindakan(t) {
      return h('span', { class: 'lencana ' + (t === 'AKSES_DITOLAK' ? 'merah' : (t === 'CETAK_OPR' || t === 'KEMAS_KINI' || t === 'TAMBAH' ? 'hijau' : 'kelabu')) }, t);
    }

    function muat() {
      App.kosongkan(hasilEl).appendChild(App.spinner('Memuatkan log...'));
      var tapis = Object.assign({ halaman: s.halaman }, s.tapis, { dari: keIso(s.tapis.dari).iso || '', hingga: keIso(s.tapis.hingga).iso || '' });
      App.api('api_auditLog', tapis).then(function (res) {
        if (!c.aktif()) return;
        App.kosongkan(hasilEl);
        if (!res.ok) { hasilEl.appendChild(App.banner('ralat-b', res.mesej)); return; }
        s.halaman = res.halaman;
        if (res.jumlah === 0) { hasilEl.appendChild(App.kosong('Tiada entri log yang sepadan.')); return; }
        hasilEl.appendChild(h('p', { class: 'ringkasan-hasil' }, res.jumlah + ' entri, terbaru dahulu.'));
        var tbody = h('tbody');
        res.baris.forEach(function (b) {
          tbody.appendChild(h('tr', null,
            h('td', { 'data-label': 'Masa', class: 'nowrap' }, b.masa),
            h('td', { 'data-label': 'Admin', class: 'nowrap' }, b.emel),
            h('td', { 'data-label': 'Tindakan' }, lencanaTindakan(b.tindakan)),
            h('td', { 'data-label': 'Rekod' }, b.rekod_id ? h('a', { href: '#/rekod/' + App.enc(b.rekod_id) }, b.namaRekod || 'Buka rekod') : '-'),
            h('td', { 'data-label': 'Butiran' }, App.teks(b.butiran))));
        });
        hasilEl.appendChild(h('div', { class: 'jadual-bungkus' }, h('table', { class: 'data', id: 'jadual-audit' },
          h('thead', null, h('tr', null, ['Masa', 'Admin', 'Tindakan', 'Rekod', 'Butiran'].map(function (t) { return h('th', { scope: 'col' }, t); }))),
          tbody)));
        if (res.jumlahHalaman > 1) {
          hasilEl.appendChild(h('nav', { class: 'halaman', 'aria-label': 'Halaman audit log' },
            h('button', { type: 'button', class: 'btn btn-secondary btn-kecil', disabled: res.halaman <= 1, onclick: function () { s.halaman--; muat(); } }, 'Sebelum'),
            h('span', null, 'Halaman ' + res.halaman + ' daripada ' + res.jumlahHalaman),
            h('button', { type: 'button', class: 'btn btn-secondary btn-kecil', disabled: res.halaman >= res.jumlahHalaman, onclick: function () { s.halaman++; muat(); } }, 'Seterusnya')));
        }
      });
    }
    muat();
  };
})(window);

/* S-09 Import data sedia ada (CSV). Aliran: pilih fail -> pemetaan lajur -> semak (tiada tulis) -> import. */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;

  var MEDAN = [['Nama penuh', 'nama', 1], ['No. kad pengenalan', 'ic', 1], ['Gred', 'gred', 1], ['Skim', 'skim', 1],
    ['Tempat bertugas', 'tpt_bertugas', 1], ['Negeri', 'negeri', 1], ['Salah laku', 'salahlaku', 1], ['Butiran kes', 'butiran_kes', 0],
    ['Tahun', 'tahun', 1], ['Keputusan tatatertib', 'keputusan_tatatertib', 1], ['Tarikh kuat kuasa', 'tarikh_kuatkuasa', 1],
    ['Rayuan tatatertib', 'rayuan_tatatertib', 0], ['Status semasa', 'status_semasa', 1]];
  var LABEL = {};
  MEDAN.forEach(function (m) { LABEL[m[1]] = m[0]; });

  function jubin(angka, label, kelas) {
    return h('div', { class: 'kad' }, h('div', { class: 'angka ' + (kelas || '') }, String(angka)), h('div', { class: 'caption' }, label));
  }

  App.views.import = function (c) {
    c.el.appendChild(App.tajuk('Import data sedia ada', 'Import fail CSV ke dalam rekod tatatertib'));
    if (!App.sesi || !App.sesi.bolehImport) {
      c.el.appendChild(App.banner('ralat-b', 'Anda tidak dibenarkan menggunakan fungsi import.'));
      return;
    }

    var im = { csv: '', nama: '', analisis: null, pemetaan: {}, alias: {}, cadangan: {}, opsyen: { benarkanKosong: false, padIc: false }, laporan: null, segar: false };

    var s1 = h('section', { class: 'card' });
    var s2 = h('section', { class: 'card', hidden: true });
    var s3 = h('section', { class: 'card', hidden: true });
    var s4 = h('section', { class: 'card', hidden: true });
    c.el.appendChild(h('div', { class: 'langkah' }, s1, s2, s3, s4));

    /* ---------- 1. fail ---------- */
    var failInput = h('input', { type: 'file', id: 'fail-csv', accept: '.csv,.txt,text/csv,text/plain' });
    var maklumFail = h('div', { 'aria-live': 'polite' });
    s1.appendChild(h('h2', null, 'Pilih fail CSV'));
    s1.appendChild(App.banner('maklumat-b', h('div', null,
      h('p', { style: 'margin:0 0 4px' }, 'Sebelum import, buat salinan Sheet (File > Make a copy).'),
      h('ul', null,
        h('li', null, 'Baris pertama fail mesti nama lajur. Simpan sebagai CSV UTF-8.'),
        h('li', null, 'Rekod sedia ada tidak diubah atau dipadam.'),
        h('li', null, 'Baris yang IC-nya sudah wujud dilangkau dan dilaporkan, tidak dipadam atau ditimpa.')))));
    s1.appendChild(h('label', { for: 'fail-csv' }, 'Fail CSV'));
    s1.appendChild(failInput);
    s1.appendChild(maklumFail);

    failInput.addEventListener('change', function () {
      var fail = failInput.files && failInput.files[0];
      if (!fail) return;
      App.kosongkan(maklumFail);
      if (fail.size > 5000000) { maklumFail.appendChild(App.banner('ralat-b', 'Fail terlalu besar (maksimum 5 MB).')); return; }
      var fr = new global.FileReader();
      fr.onload = function () {
        im.csv = String(fr.result || '');
        im.nama = fail.name;
        s2.hidden = true; s3.hidden = true; s4.hidden = true;
        maklumFail.appendChild(App.spinner('Membaca fail...'));
        App.api('api_importAnalisis', im.csv).then(function (res) {
          if (!c.aktif()) return;
          App.kosongkan(maklumFail);
          if (!res.ok) { maklumFail.appendChild(App.banner('ralat-b', res.mesej)); return; }
          im.analisis = res;
          im.pemetaan = Object.assign({}, res.cadangan);
          im.alias = {}; im.cadangan = {}; im.laporan = null; im.segar = false;
          maklumFail.appendChild(App.banner('ok-b', fail.name + ': ' + res.jumlahBaris + ' baris data, ' + res.pengepala.length + ' lajur.'));
          if (im.csv.indexOf('\uFFFD') !== -1) {
            maklumFail.appendChild(App.banner('amaran-b', 'Fail mungkin bukan UTF-8 (ada aksara rosak). Simpan semula sebagai CSV UTF-8 jika nama kelihatan pelik.'));
          }
          lukisPeta();
        });
      };
      fr.onerror = function () { maklumFail.appendChild(App.banner('ralat-b', 'Fail tidak dapat dibaca.')); };
      fr.readAsText(fail, 'UTF-8');
    });

    /* ---------- 2. pemetaan ---------- */
    var semakBtn = h('button', { type: 'button', class: 'btn btn-primary', id: 'btn-semak' }, 'Semak data');
    function tandaTidakSegar() {
      im.segar = false;
      if (im.laporan) { s4.hidden = false; lukisImportBar(); }
    }

    function lukisPeta() {
      App.kosongkan(s2);
      s2.hidden = false;
      var a = im.analisis;
      s2.appendChild(h('h2', null, 'Padankan lajur'));
      s2.appendChild(h('p', { class: 'caption' }, 'Cadangan dibuat secara automatik berdasarkan nama lajur. Semak dan betulkan jika perlu. Nama dan No. kad pengenalan wajib dipadankan.'));
      var tbody = h('tbody');
      MEDAN.forEach(function (m) {
        var sel = h('select', { id: 'peta-' + m[1], 'aria-label': 'Lajur untuk ' + m[0], class: 'kecil-input' },
          h('option', { value: '-1' }, '- Tiada -'),
          a.pengepala.map(function (p, i) { return h('option', { value: String(i) }, (i + 1) + '. ' + (p || '(tanpa nama)')); }));
        sel.value = String(im.pemetaan[m[1]] === undefined ? -1 : im.pemetaan[m[1]]);
        var contoh = h('td', { 'data-label': 'Contoh', class: 'caption' });
        function kemasContoh() {
          var n = parseInt(sel.value, 10);
          contoh.textContent = n >= 0 && a.contoh[0] ? String(a.contoh[0][n] === undefined ? '' : a.contoh[0][n]).slice(0, 60) : '';
        }
        sel.addEventListener('change', function () { im.pemetaan[m[1]] = parseInt(sel.value, 10); kemasContoh(); tandaTidakSegar(); });
        kemasContoh();
        tbody.appendChild(h('tr', null,
          h('td', { 'data-label': 'Medan' }, m[0], m[2] ? h('span', { class: 'wajib', 'aria-hidden': 'true' }, ' *') : null),
          h('td', { 'data-label': 'Lajur dalam fail' }, sel), contoh));
      });
      s2.appendChild(h('div', { class: 'jadual-bungkus' }, h('table', { class: 'data peta-jadual' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Medan'), h('th', { scope: 'col' }, 'Lajur dalam fail'), h('th', { scope: 'col' }, 'Contoh baris pertama'))), tbody)));

      s2.appendChild(h('div', { style: 'margin-top:16px' },
        h('label', { class: 'pilihan-baris' },
          h('input', { type: 'checkbox', id: 'op-kosong', onchange: function (e) { im.opsyen.benarkanKosong = e.target.checked; tandaTidakSegar(); } }),
          h('span', null, 'Benarkan medan wajib kosong (kecuali Nama dan IC). Rekod tidak lengkap diimport dan boleh dilengkapkan kemudian melalui Edit.')),
        h('label', { class: 'pilihan-baris' },
          h('input', { type: 'checkbox', id: 'op-padic', onchange: function (e) { im.opsyen.padIc = e.target.checked; tandaTidakSegar(); } }),
          h('span', null, 'Tambah sifar di depan IC 11 digit (sifar hilang apabila fail dibuka dalam Excel).'))));
      s2.appendChild(h('div', { class: 'bar-butang' }, semakBtn));
    }

    semakBtn.addEventListener('click', function () {
      semakBtn.disabled = true;
      s3.hidden = false;
      App.kosongkan(s3).appendChild(App.spinner('Menyemak data. Tiada perubahan dibuat pada Sheet...'));
      App.api('api_importSemak', im.csv, im.pemetaan, im.alias, im.opsyen).then(function (res) {
        if (!c.aktif()) return;
        semakBtn.disabled = false;
        if (!res.ok) { App.kosongkan(s3).appendChild(App.banner('ralat-b', res.mesej)); s4.hidden = true; return; }
        im.laporan = res.laporan; im.sebelum = res.sebelum; im.segar = true;
        lukisLaporan();
        s4.hidden = false;
        lukisImportBar();
      });
    });

    /* ---------- 3. laporan semakan ---------- */
    function jadualMasalah(tajuk, kepala, baris) {
      var sel = h('tbody');
      baris.forEach(function (b) { sel.appendChild(h('tr', null, b.map(function (x, i) { return h('td', { 'data-label': kepala[i] }, App.teks(x)); }))); });
      return h('div', null, h('h3', null, tajuk), h('div', { class: 'jadual-bungkus' }, h('table', { class: 'data' },
        h('thead', null, h('tr', null, kepala.map(function (k) { return h('th', { scope: 'col' }, k); }))), sel)));
    }

    function lukisAlias(l) {
      var kotak = h('div');
      Object.keys(l.nilaiVarian).forEach(function (medan) {
        var senarai = l.nilaiVarian[medan];
        var pil = l.pilihan[medan];
        var perlu = senarai.filter(function (x) { return !x.padan; }).length;
        var dlId = 'alias-dl-' + medan;
        var tbody = h('tbody');
        senarai.forEach(function (v) {
          im.cadangan[medan] = im.cadangan[medan] || {};
          im.cadangan[medan][v.kunci] = v.cadangan;
          var ctrl;
          if (pil.disahkan) {
            ctrl = h('select', { class: 'kecil-input', 'aria-label': 'Standardkan ' + v.paparan });
            ctrl.appendChild(h('option', { value: '' }, '- Pilih -'));
            pil.senarai.forEach(function (n) { ctrl.appendChild(h('option', { value: n }, n)); });
            ctrl.value = v.cadangan;
          } else {
            ctrl = h('input', { type: 'text', class: 'kecil-input', list: dlId, 'aria-label': 'Standardkan ' + v.paparan, maxlength: '200' });
            ctrl.value = v.cadangan;
          }
          ctrl.addEventListener('change', function () {
            im.alias[medan] = im.alias[medan] || {};
            if (ctrl.value === im.cadangan[medan][v.kunci]) delete im.alias[medan][v.kunci];
            else im.alias[medan][v.kunci] = ctrl.value;
            tandaTidakSegar();
          });
          tbody.appendChild(h('tr', null,
            h('td', { 'data-label': 'Nilai dalam fail' }, v.paparan, ' ', v.padan ? null : h('span', { class: 'lencana merah' }, 'Perlu dipadankan')),
            h('td', { class: 'nombor', 'data-label': 'Bilangan' }, String(v.kiraan)),
            h('td', { 'data-label': 'Standardkan kepada' }, ctrl)));
        });
        var det = h('details', { class: 'angka-jadual' },
          h('summary', null, LABEL[medan] + ': ' + senarai.length + ' nilai unik' + (perlu ? ' (' + perlu + ' perlu dipadankan)' : '')),
          pil.disahkan ? null : h('datalist', { id: dlId }, pil.senarai.map(function (n) { return h('option', { value: n }); })),
          h('div', { class: 'jadual-bungkus' }, h('table', { class: 'data' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Nilai dalam fail'), h('th', { scope: 'col', class: 'nombor' }, 'Bilangan'), h('th', { scope: 'col' }, 'Standardkan kepada'))), tbody)));
        if (perlu) det.open = true;
        kotak.appendChild(det);
      });
      return kotak;
    }

    function lukisLaporan() {
      var l = im.laporan;
      App.kosongkan(s3);
      s3.appendChild(h('h2', null, 'Semakan data'));
      s3.appendChild(h('div', { class: 'jubin', id: 'jubin-semak' },
        jubin(l.jumlahBaris, 'Baris dalam fail'),
        jubin(l.sah, 'Sah, boleh diimport', 'hijau'),
        jubin(l.jumlahRalat, 'Ada ralat, ditolak', l.jumlahRalat ? 'merah' : ''),
        jubin(l.bilDuplikatFail, 'IC berulang dalam fail, dilangkau'),
        jubin(l.bilDuplikatSedia, 'IC sudah wujud dalam sistem, dilangkau')));
      s3.appendChild(h('p', { class: 'caption' }, 'Rekod dalam sistem sekarang: ' + im.sebelum + '.'));
      l.amaran.forEach(function (a) { s3.appendChild(App.banner('amaran-b', a)); });
      if (l.contohTarikh.length) {
        s3.appendChild(h('p', { class: 'caption' }, 'Contoh pertukaran format tarikh (semak orientasi hari/bulan): ' +
          l.contohTarikh.map(function (x) { return x.asal + ' \u2192 ' + x.hasil; }).join(', ')));
      }
      if (Object.keys(l.nilaiVarian).length) {
        s3.appendChild(h('h3', { style: 'margin-top:16px' }, 'Standardkan nilai'));
        s3.appendChild(h('p', { class: 'caption' }, 'Ejaan yang beza huruf besar/kecil atau ruang disatukan secara automatik. Ubah nilai di bawah untuk menggabungkan ejaan lain (contoh "lewat" kepada "Lewat masuk"), kemudian tekan Semak data semula.'));
        s3.appendChild(lukisAlias(l));
      }
      if (l.ralat.length) {
        s3.appendChild(jadualMasalah('Baris ditolak (' + l.jumlahRalat + ')', ['Baris', 'Nama', 'IC', 'Sebab'],
          l.ralat.map(function (x) { return [x.baris, x.nama, x.ic, x.mesej]; })));
      }
      if (l.duplikatFail.length) {
        s3.appendChild(jadualMasalah('IC berulang dalam fail (' + l.bilDuplikatFail + ')', ['Baris', 'Nama', 'IC', 'Sama dengan baris'],
          l.duplikatFail.map(function (x) { return [x.baris, x.nama, x.ic, x.barisAsal + ' (' + x.namaAsal + ')']; })));
      }
      if (l.duplikatSedia.length) {
        s3.appendChild(jadualMasalah('IC sudah wujud dalam sistem (' + l.bilDuplikatSedia + ')', ['Baris', 'Nama dalam fail', 'IC', 'Nama dalam sistem'],
          l.duplikatSedia.map(function (x) { return [x.baris, x.nama, x.ic, x.namaSedia]; })));
      }
    }

    /* ---------- 4. import ---------- */
    function muatTurunMasalah() {
      var l = im.laporan;
      var baris = [['Baris', 'Jenis', 'Nama', 'IC', 'Butiran']];
      l.ralat.forEach(function (x) { baris.push([x.baris, 'Ralat', x.nama, x.ic, x.mesej]); });
      l.duplikatFail.forEach(function (x) { baris.push([x.baris, 'Duplikat dalam fail', x.nama, x.ic, 'Sama dengan baris ' + x.barisAsal]); });
      l.duplikatSedia.forEach(function (x) { baris.push([x.baris, 'Sudah wujud dalam sistem', x.nama, x.ic, x.namaSedia]); });
      App.muatTurunBlob('laporan-semakan-import.csv', new global.Blob([App.csv(baris)], { type: 'text/csv;charset=utf-8' }));
    }

    function lukisImportBar() {
      var l = im.laporan;
      App.kosongkan(s4);
      s4.appendChild(h('h2', null, 'Import'));
      if (!im.segar) {
        s4.appendChild(App.banner('amaran-b', 'Pemetaan, pilihan atau nilai standard telah diubah. Tekan Semak data semula sebelum import.'));
      }
      var importBtn = h('button', { type: 'button', class: 'btn btn-primary', id: 'btn-import', disabled: !im.segar || l.sah === 0 }, 'Import ' + l.sah + ' rekod');
      var semulaBtn = h('button', { type: 'button', class: 'btn btn-secondary', id: 'btn-semak-semula', onclick: function () { semakBtn.click(); } }, 'Semak data semula');
      var laporanBtn = (l.jumlahRalat + l.bilDuplikatFail + l.bilDuplikatSedia) > 0
        ? h('button', { type: 'button', class: 'btn btn-secondary', id: 'btn-laporan', onclick: muatTurunMasalah }, 'Muat turun baris bermasalah (CSV)') : null;
      s4.appendChild(h('div', { class: 'bar-butang', style: 'margin-top:0' }, importBtn, semulaBtn, laporanBtn));
      if (l.sah === 0) s4.appendChild(h('p', { class: 'caption', style: 'margin-top:8px' }, 'Tiada baris sah untuk diimport. Semak ralat di atas atau betulkan pemetaan.'));

      importBtn.addEventListener('click', function () {
        var langkau = l.jumlahRalat + l.bilDuplikatFail + l.bilDuplikatSedia;
        App.sahkan('Import ' + l.sah + ' rekod?', h('div', null,
          h('p', null, l.sah + ' rekod baharu akan ditambah. Rekod sedia ada tidak diubah.'),
          h('p', null, langkau + ' baris dilangkau (ralat atau duplikat).'),
          h('p', { class: 'caption' }, 'Pastikan salinan Sheet telah dibuat.')), 'Import sekarang').then(function (ya) {
          if (!ya) return;
          importBtn.disabled = true; semulaBtn.disabled = true;
          App.kosongkan(s4).appendChild(App.spinner('Mengimport rekod...'));
          App.api('api_importLaksana', im.csv, im.pemetaan, im.alias, im.opsyen, im.nama).then(function (res) {
            if (!c.aktif()) return;
            if (!res.ok) {
              if (res.laporan) { im.laporan = res.laporan; im.segar = true; lukisLaporan(); }
              lukisImportBar();
              s4.insertBefore(App.banner('ralat-b', res.mesej), s4.firstChild.nextSibling);
              return;
            }
            if (App.sesi) App.sesi.jumlahRekod = res.selepas;
            App.state.meta = null; App.state.cari = null;
            s1.hidden = true; s2.hidden = true; s3.hidden = true;
            App.kosongkan(s4);
            s4.appendChild(h('h2', null, 'Import selesai'));
            s4.appendChild(h('div', { class: 'jubin', id: 'jubin-hasil' },
              jubin(res.sebelum, 'Rekod sebelum import'), jubin(res.ditambah, 'Rekod ditambah', 'hijau'), jubin(res.selepas, 'Rekod selepas import')));
            s4.appendChild(App.banner(res.sepadan ? 'ok-b' : 'ralat-b', res.sepadan
              ? 'Jumlah sepadan: ' + res.sebelum + ' + ' + res.ditambah + ' = ' + res.selepas + '.'
              : 'Jumlah tidak sepadan. Semak Sheet secara manual sebelum meneruskan.'));
            s4.appendChild(h('div', { class: 'bar-butang' },
              h('a', { href: '#/cari', class: 'btn btn-primary' }, 'Pergi ke carian'),
              h('a', { href: '#/dashboard', class: 'btn btn-secondary' }, 'Lihat dashboard'),
              h('button', { type: 'button', class: 'btn btn-secondary', onclick: function () { App.lukis(); } }, 'Import fail lain')));
          });
        });
      });
    }
  };
})(window);

/* S-07 Pratonton dan cetak OPR. PDF dijana di server hanya bila admin menekan "Jana PDF" (satu klik = satu fail + satu baris audit). */
(function (global) {
  'use strict';
  var App = global.App;
  var h = App.h;

  var MEDAN_OPR = [['Nama', 'nama'], ['No. kad pengenalan', 'ic'], ['Gred', 'gred'], ['Skim', 'skim'], ['Tempat bertugas', 'tpt_bertugas'],
    ['Negeri', 'negeri'], ['Salah laku', 'salahlaku'], ['Tahun', 'tahun'], ['Keputusan tatatertib', 'keputusan_tatatertib'],
    ['Tarikh kuat kuasa', 'tarikh_kuatkuasa'], ['Rayuan', 'rayuan_tatatertib'], ['Status semasa', 'status_semasa']];

  function base64KeBlob(b64) {
    var bin = global.atob(b64);
    var u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new global.Blob([u8], { type: 'application/pdf' });
  }

  App.views.opr = function (c) {
    var id = c.param[0];
    if (!id) { App.pergi('#/cari'); return; }
    c.el.appendChild(App.spinner('Memuatkan rekod...'));
    var janji = App.state.rekod[id] ? Promise.resolve({ ok: true, rekod: App.state.rekod[id] }) : App.api('api_lihatRekod', id);

    janji.then(function (res) {
      if (!c.aktif()) return;
      App.kosongkan(c.el);
      if (!res.ok) {
        c.el.appendChild(App.tajuk('Cetak OPR', null, h('a', { href: '#/cari', class: 'btn btn-secondary' }, 'Kembali ke carian')));
        c.el.appendChild(App.banner('ralat-b', res.mesej));
        return;
      }
      var r = res.rekod;
      App.state.rekod[r.id] = r;

      c.el.appendChild(App.tajuk('Cetak OPR', r.nama,
        h('a', { href: '#/rekod/' + App.enc(r.id), class: 'btn btn-secondary' }, 'Kembali ke rekod')));

      var dl = h('dl', { class: 'kv' });
      MEDAN_OPR.forEach(function (m) { dl.appendChild(h('dt', null, m[0])); dl.appendChild(h('dd', null, App.teks(r[m[1]]))); });

      var kawasan = h('div', { id: 'kawasan-pdf', 'aria-live': 'polite' });
      var jana = h('button', { type: 'button', class: 'btn btn-primary', id: 'btn-jana' }, 'Jana PDF');

      c.el.appendChild(h('section', { class: 'card' },
        h('h2', null, 'Pratonton maklumat OPR'),
        dl,
        h('p', { class: 'caption', style: 'margin-top:16px' }, 'Butiran kes tidak dimasukkan dalam OPR. Ruang tandatangan dan cop dibiarkan kosong untuk tandatangan fizikal.'),
        h('div', { class: 'bar-butang' }, jana)));
      c.el.appendChild(kawasan);

      jana.addEventListener('click', function () {
        jana.disabled = true;
        App.kosongkan(kawasan).appendChild(App.spinner('Menjana PDF. Ini boleh mengambil beberapa saat...'));
        App.api('api_janaOpr', r.id).then(function (hasil) {
          if (!c.aktif()) return;
          jana.disabled = false;
          App.kosongkan(kawasan);
          if (!hasil.ok) { kawasan.appendChild(App.banner('ralat-b', hasil.mesej)); return; }
          jana.textContent = 'Jana PDF semula';
          var blob = base64KeBlob(hasil.pdfBase64);
          var url = global.URL.createObjectURL(blob);
          App.bersihkanNanti(function () { global.URL.revokeObjectURL(url); });
          kawasan.appendChild(App.banner('ok-b', 'PDF dijana dan disimpan dalam folder OPR: ' + hasil.namaFail));
          kawasan.appendChild(h('div', { class: 'bar-butang', style: 'margin-top:0;margin-bottom:16px' },
            h('button', { type: 'button', class: 'btn btn-primary', id: 'btn-muat-turun', onclick: function () { App.muatTurunBlob(hasil.namaFail, blob); } }, 'Muat turun'),
            h('button', {
              type: 'button', class: 'btn btn-secondary', id: 'btn-cetak',
              onclick: function () {
                var w = global.open(url, '_blank');
                if (!w) App.toast('Tab baharu disekat penyemak imbas. Guna Muat turun.', 'ralat');
              }
            }, 'Buka untuk cetak')));
          kawasan.appendChild(h('iframe', { class: 'pdf-bingkai', src: url, title: 'Pratonton PDF OPR' }));
        });
      });
    });
  };
})(window);

App.mula();
