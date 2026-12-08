// Ujian UI untuk hos statik (docs/): halaman dihidangkan seperti GitHub Pages/Netlify, panggilan pergi ke /exec yang
// menjalankan doPost sebenar (mock Apps Script). Google Sign-In digantikan skrip palsu. Jalankan: node test/e2e-web.js
// Pilihan: CHARTJS_PATH, AXE_PATH.
process.env.TZ = 'Asia/Kuala_Lumpur';
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const { chromium } = require('playwright');
const { makeEnv } = require('./mockenv');

const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 8767, BASE = 'http://localhost:' + PORT + '/';
const CID = 'KLIEN123.apps.googleusercontent.com';
const OWNER = 'owner@gmail.com', ADMIN = 'b@gmail.com';
const CHART = process.env.CHARTJS_PATH && fs.existsSync(process.env.CHARTJS_PATH) ? process.env.CHARTJS_PATH : null;
const AXE = process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH) ? process.env.AXE_PATH : null;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' };
let lulus = 0, gagal = 0;
async function langkah(n, fn) { try { await fn(); lulus++; console.log('  ok  ' + n); } catch (e) { gagal++; console.log('FAIL  ' + n + '\n      ' + String(e.stack || e).split('\n').slice(0, 6).join('\n      ')); } }

const GIS = `window.google = window.google || {};
window.google.accounts = { id: {
  initialize: function (o) { window.__cb = o.callback; },
  renderButton: function (el) { var b = document.createElement('button'); b.id = 'fake-gsi'; b.textContent = 'Sign in with Google';
    b.onclick = function () { window.__cb({ credential: window.__jwt(window.__akaun) }); }; el.appendChild(b); },
  prompt: function () { window.__promptBil = (window.__promptBil || 0) + 1; if (window.__autoPrompt) setTimeout(function () { window.__cb({ credential: window.__jwt(window.__akaun) }); }, 30); },
  disableAutoSelect: function () { window.__disable = true; } } };`;
const INIT = `window.__akaun = ''; window.__sig = 'sig'; window.__expOfset = 3600;
window.__jwt = function (email) { function b(o) { return btoa(JSON.stringify(o)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, ''); }
  return b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ aud: '${CID}', iss: 'https://accounts.google.com', email: email, email_verified: 'true',
    exp: Math.floor(Date.now() / 1000) + window.__expOfset, pad: 'x'.repeat(60) }) + '.' + window.__sig; };`;

(async () => {
  const env = makeEnv({});
  env.setup(OWNER); env.asUser(OWNER); env.call('setupOpr');
  env.sheet('config').getRange(6, 2).setValue(CID);
  const s = env.sheet('admin_whitelist'); s.getRange(3, 1).setValue(ADMIN); s.getRange(3, 2).setValue('Admin B'); s.getRange(3, 3).setValue(true);
  env.asUser('');
  const permintaan = [];
  let paksaTamat = 0;
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/exec') {
      let body = '';
      req.on('data', (d) => { body += d; });
      req.on('end', () => {
        permintaan.push({ metod: req.method, ct: req.headers['content-type'], cookie: req.headers.cookie, body });
        if (paksaTamat > 0) { paksaTamat--; res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":false,"kod":"TOKEN_TAMAT","mesej":"Sesi log masuk tamat"}'); }
        const o = vm.runInContext('doPost(' + JSON.stringify({ postData: { contents: body } }) + ')', env.ctx);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(o.content);
      });
      return;
    }
    if (url === '/test-config.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); return res.end('window.APP_CONFIG={apiUrl:"/exec",clientId:"' + CID + '"};'); }
    const f = path.join(DOCS, url === '/' ? 'index.html' : url);
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain' }); res.end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch();
  const ralat = [];

  async function buka(akaun, opsyen) {
    const o = opsyen || {};
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    await ctx.route('**/fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await ctx.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: GIS }));
    const cdn = (r) => (CHART ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CHART) }) : r.abort());
    await ctx.route('**/cdnjs.cloudflare.com/**', cdn); await ctx.route('**/cdn.jsdelivr.net/**', cdn);
    if (!o.configAsal) await ctx.route('**/config.js', (r) => r.fulfill({ status: 302, headers: { Location: '/test-config.js' } }));
    await ctx.addInitScript(INIT + 'window.__akaun = ' + JSON.stringify(akaun) + ';');
    if (AXE) await ctx.addInitScript({ content: fs.readFileSync(AXE, 'utf8') });   // init-script tidak tertakluk kepada CSP
    const p = await ctx.newPage();
    p.on('pageerror', (e) => ralat.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') ralat.push('console: ' + m.text() + ' @' + JSON.stringify(m.location()) + ' halaman=' + p.url()); });
    return { ctx, p };
  }
  const h1 = (p, t) => p.waitForFunction((x) => { const e = document.querySelector('#paparan h1'); return e && e.textContent === x; }, t, { timeout: 8000 });

  await langkah('config.js belum diisi: paparan jelas, tiada panggilan rangkaian ke server', async () => {
    const { ctx, p } = await buka(ADMIN, { configAsal: true });
    const sebelum = permintaan.length;
    await p.goto(BASE);
    await p.waitForSelector('#paparan .banner');
    assert.ok((await p.locator('#paparan .banner').textContent()).includes('Konfigurasi belum diisi'));
    assert.strictEqual(permintaan.length, sebelum);
    await ctx.close();
  });

  const { ctx, p } = await buka(ADMIN);
  await langkah('belum log masuk: hanya skrin Log masuk, tiada panggilan ke server, CSP aktif (skrip inline disekat)', async () => {
    const sebelum = permintaan.length;
    await p.goto(BASE);
    await p.waitForSelector('#fake-gsi');
    assert.strictEqual(permintaan.length, sebelum);
    assert.ok((await p.locator('#logmasuk').textContent()).includes('Log masuk'));
    const bil = ralat.length;
    assert.strictEqual(await p.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__x=1'; document.head.appendChild(s); return window.__x; }), undefined);
    await p.waitForTimeout(100);
    const csp = ralat.splice(bil);               // pelanggaran yang disengajakan: bukti CSP berfungsi
    assert.ok(csp.length >= 1 && /Content Security Policy/.test(csp[0]));
    if (AXE) {
      const r = await p.evaluate(() => window.axe.run(document, { preload: false, runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }));
      assert.deepStrictEqual(r.violations.map((v) => v.id), []);
    }
  });
  await langkah('log masuk admin: aplikasi dimuat; nama dan emel dari server; tiada kuki; token dalam badan sahaja', async () => {
    await p.click('#fake-gsi');
    await h1(p, 'Carian rekod');
    assert.strictEqual((await p.locator('#nama').textContent()).trim(), 'Admin B');
    assert.strictEqual((await p.locator('#emel').textContent()).trim(), ADMIN);
    assert.strictEqual(await p.locator('nav.menu a').count(), 5);
    assert.strictEqual(await p.locator('.lencana-uji').count(), 1);
    assert.strictEqual(await p.locator('#logmasuk').isHidden(), true);
    const r = permintaan[permintaan.length - 1];
    assert.strictEqual(r.metod, 'POST');
    assert.ok(/^text\/plain/.test(r.ct), 'bukan permintaan ringkas: ' + r.ct);
    assert.strictEqual(r.cookie, undefined);
    assert.ok(JSON.parse(r.body).token.split('.').length === 3);
  });
  await langkah('token tidak bocor: bukan dalam DOM, URL atau storan', async () => {
    const tok = JSON.parse(permintaan[permintaan.length - 1].body).token;
    assert.ok(!(await p.content()).includes(tok));
    assert.ok(!p.url().includes(tok));
    assert.deepStrictEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
  });
  await langkah('tambah rekod, cari, profil: berfungsi melalui fetch ke doPost; audit guna emel daripada token', async () => {
    await p.click('nav.menu a[data-nav="tambah"]'); await p.waitForSelector('#f-nama');
    const o = { nama: 'Ahmad bin Ali', ic: '900101145678', gred: 'N41', skim: 'Pegawai Tadbir', tpt_bertugas: 'Pejabat X', negeri: 'Selangor', salahlaku: 'Lewat masuk', tahun: '2013', keputusan_tatatertib: 'Amaran', tarikh_kuatkuasa: '15/3/2013' };
    for (const [k, v] of Object.entries(o)) { const el = p.locator('#f-' + k); (await el.evaluate((e) => e.tagName)) === 'SELECT' ? await el.selectOption(v) : await el.fill(v); }
    await p.click('button[type=submit]'); await h1(p, 'Ahmad bin Ali');
    await p.click('nav.menu a[data-nav="cari"]'); await p.fill('#q', 'ahmad'); await p.press('#q', 'Enter');
    await p.waitForSelector('table.data tbody tr');
    const log = env.rows('audit_log').map((r) => [r[2], r[1]]);
    assert.deepStrictEqual(log.filter((x) => x[0] !== 'LOG_MASUK'), [['TAMBAH', ADMIN], ['LIHAT', ADMIN], ['CARIAN', ADMIN]]);
    assert.strictEqual(env.rows('rekod_tatatertib')[0][15], ADMIN);
  });
  await langkah('jana OPR dan muat turun PDF melalui API (base64)', async () => {
    await p.click('table.data tbody tr td:nth-child(2)'); await p.waitForSelector('a:has-text("Jana OPR")');
    await p.click('a:has-text("Jana OPR")'); await h1(p, 'Cetak OPR');
    await p.click('#btn-jana'); await p.waitForSelector('#btn-muat-turun', { timeout: 8000 });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#btn-muat-turun')]);
    assert.ok(fs.readFileSync(await d.path(), 'utf8').startsWith('%PDF'));
  });
  await langkah('dashboard (Chart.js dibenarkan CSP), audit dan import', async () => {
    await p.click('nav.menu a[data-nav="dashboard"]');
    await p.waitForSelector(CHART ? '.carta-grid canvas' : '.carta-grid', { timeout: 10000 });
    await p.click('nav.menu a[data-nav="audit"]'); await p.waitForSelector('#jadual-audit tbody tr');
    await p.click('nav.menu a[data-nav="import"]'); await p.waitForSelector('#fail-csv');
    const csv = 'NAMA,NO. K/P,GRED,SKIM,TEMPAT BERTUGAS,NEGERI,SALAH LAKU,TAHUN,HUKUMAN,TARIKH KUAT KUASA\nSiti,850505105050,N41,Pegawai Tadbir,PD X,Perak,Ponteng,2020,Amaran,1/2/2020';
    await p.setInputFiles('#fail-csv', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await p.waitForSelector('#peta-nama'); await p.click('#btn-semak'); await p.waitForSelector('#jubin-semak');
    await p.click('#btn-import'); await p.click('.modal .btn-primary'); await p.waitForSelector('#jubin-hasil', { timeout: 8000 });
    assert.strictEqual(env.rows('rekod_tatatertib').length, 2);
  });
  await langkah('server membalas TOKEN_TAMAT: klien minta token baharu dan mengulang sekali, pengguna tidak perasan', async () => {
    await p.evaluate(() => { window.__autoPrompt = true; window.__promptBil = 0; });
    paksaTamat = 1;
    await p.click('nav.menu a[data-nav="cari"]'); await p.fill('#q', 'siti'); await p.press('#q', 'Enter');
    await p.waitForSelector('table.data tbody tr');
    assert.ok(await p.evaluate(() => window.__promptBil) >= 1);
  });
  await langkah('token hampir luput (<60s): diperbaharui sebelum panggilan, tanpa paparan log masuk', async () => {
    await p.evaluate(() => { window.__autoPrompt = true; window.__promptBil = 0; window.__expOfset = 30; window.__cb({ credential: window.__jwt(window.__akaun) }); window.__expOfset = 3600; });
    await p.fill('#q', 'ahmad'); await p.press('#q', 'Enter');
    await p.waitForSelector('table.data tbody tr');
    assert.ok(await p.evaluate(() => window.__promptBil) >= 1);
    assert.strictEqual(await p.locator('#logmasuk').isHidden(), true);
  });
  await langkah('token luput dan auto-prompt gagal: skrin Log masuk dipaparkan semula', async () => {
    await p.evaluate(() => { window.__autoPrompt = false; window.__expOfset = 5; window.__cb({ credential: window.__jwt(window.__akaun) }); window.__expOfset = 3600; });
    await p.fill('#q', 'siti'); await p.press('#q', 'Enter');
    await p.waitForSelector('#logmasuk:not([hidden])', { timeout: 6000 });
    assert.ok((await p.locator('#logmasuk').textContent()).includes('Sesi tamat'));
    await p.click('#fake-gsi');
    await p.waitForSelector('table.data tbody tr');
  });
  await langkah('konsol bersih: tiada ralat JS, tiada pelanggaran CSP', async () => {
    assert.deepStrictEqual(ralat.filter((m) => !/Failed to load resource|ERR_FAILED|ERR_BLOCKED/.test(m)), []);
  });
  await ctx.close();

  await langkah('akaun Google sah tetapi bukan admin: skrin Tiada kebenaran, tiada data, dicatat; "Guna akaun lain"', async () => {
    const { ctx: c, p: q } = await buka('orang@gmail.com');
    await q.goto(BASE); await q.click('#fake-gsi');
    await q.waitForSelector('#sekat:not([hidden])');
    const teks = await q.locator('body').textContent();
    assert.ok(teks.includes('Tiada kebenaran') && !teks.includes('Ahmad'));
    assert.strictEqual(await q.locator('#paparan table').count(), 0);
    assert.ok(env.rows('audit_log').some((r) => r[2] === 'AKSES_DITOLAK' && r[1] === 'orang@gmail.com'));
    await q.click('#sekat button');
    await q.waitForSelector('#fake-gsi');
    await c.close();
  });
  await langkah('token dengan tandatangan palsu (penyerang): ditolak oleh server, tiada data', async () => {
    const { ctx: c, p: q } = await buka(OWNER);
    await q.addInitScript('window.__sig = "palsu";');
    await q.goto(BASE); await q.click('#fake-gsi');
    await q.waitForSelector('#sekat:not([hidden])');
    assert.ok(!(await q.locator('body').textContent()).includes('Ahmad'));
    await c.close();
  });
  await langkah('permintaan terus ke /exec tanpa token atau dengan fungsi setup ditolak', async () => {
    for (const badan of [{ fn: 'cariRekod', args: ['ahmad'] }, { fn: 'setupSystem', args: [], token: 'x' }, { fn: 'api_whoami', args: [], token: 'a.b.c' }]) {
      const r = await fetch(BASE + 'exec', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(badan) });
      const j = await r.json();
      assert.strictEqual(j.ok, false);
      assert.ok(!JSON.stringify(j).includes('Ahmad'));
    }
  });

  await browser.close(); server.close();
  console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal'); process.exit(gagal ? 1 : 0);
})();
