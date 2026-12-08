#!/usr/bin/env node
// Menjana docs/ (frontend statik untuk GitHub Pages dan Netlify) daripada dist/.
//   node tools/build-web.js           jana docs/
//   node tools/build-web.js --check   semak docs/ selaras dengan src/ (keluar 1 jika tidak)
//
// docs/config.js ditulis oleh pengguna (apiUrl, clientId). Ia dicipta sekali dan TIDAK ditimpa.
// Semua JavaScript dan CSS diasingkan kepada fail luaran supaya CSP boleh melarang skrip inline.
const fs = require('fs');
const path = require('path');
const { bina } = require('./bundle');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function render(src, vars, include_) {
  const parts = src.split(/(<\?(?:!=|=)?[\s\S]*?\?>)/);
  let code = 'var __o=[];with(__v){';
  parts.forEach((p) => {
    const m = /^<\?(!=|=)?([\s\S]*?)\?>$/.exec(p);
    if (!m) { code += '__o.push(' + JSON.stringify(p) + ');'; return; }
    if (m[1] === '=') code += '__o.push(__esc(' + m[2] + '));';
    else if (m[1] === '!=') code += '__o.push(' + m[2] + ');';
    else code += m[2] + '\n';
  });
  code += '}return __o.join("");';
  return new Function('__v', '__esc', 'include_', code)(vars, esc, include_);
}

// Skrip dimuat dari domain sendiri, Google (log masuk) dan CDN Chart.js. Tiada skrip inline.
const CSP = [
  "default-src 'none'",
  "script-src 'self' https://accounts.google.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: https://*.googleusercontent.com https://accounts.google.com",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com https://accounts.google.com",
  "frame-src https://accounts.google.com blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');

const CONFIG_CONTOH = `// Tetapan frontend. Kedua-dua nilai BUKAN rahsia (kelihatan dalam pelayar).
// apiUrl   : URL web app Apps Script (berakhir /exec)
// clientId : OAuth Client ID (Web application) daripada Google Cloud Console
window.APP_CONFIG = {
  apiUrl: "ISI_URL_WEB_APP_APPS_SCRIPT",
  clientId: "ISI_CLIENT_ID.apps.googleusercontent.com"
};
`;

function jana() {
  const d = bina();
  const include_ = (n) => {
    if (n === 'Styles') return '<link rel="stylesheet" href="style.css">';
    if (n === 'Js') return '<script src="config.js"></script>\n  <script src="app.js"></script>';
    throw new Error('include tidak dijangka: ' + n);
  };
  let html = render(d['Index.html'], { appName: 'Sistem Tatatertib', nama: '', emel: '', bolehImport: true, mod: 'production' }, include_);
  html = html.replace(/\s*<script>App\.mula\(\);<\/script>/, '');
  html = html.replace(/\s*<link rel="preconnect"[^>]*>/g, '');   // preconnect dikawal connect-src dan hanya petua prestasi
  if (/<script>/.test(html)) throw new Error('index.html masih ada skrip inline');
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="' + CSP + '">\n  <meta name="referrer" content="no-referrer">');

  const css = d['Styles.html'].replace(/^\s*<style>\s*\n?/, '').replace(/\s*<\/style>\s*$/, '\n');
  const js = d['Js.html'].replace(/^<!--[\s\S]*?-->\n/, '').replace(/<script>\n?/g, '').replace(/<\/script>\n?/g, '') + '\nApp.mula();\n';
  return { 'index.html': html, 'style.css': css, 'app.js': js };
}

function main() {
  const hasil = jana();
  if (process.argv.includes('--check')) {
    const salah = Object.keys(hasil).filter((n) => !fs.existsSync(path.join(OUT, n)) || fs.readFileSync(path.join(OUT, n), 'utf8') !== hasil[n]);
    if (!fs.existsSync(path.join(OUT, 'config.js'))) salah.push('config.js');
    if (salah.length) { console.error('docs/ tidak selaras: ' + salah.join(', ') + '\nJalankan: node tools/build-web.js'); process.exit(1); }
    console.log('docs/ selaras dengan src/');
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  Object.keys(hasil).forEach((n) => { fs.writeFileSync(path.join(OUT, n), hasil[n]); console.log('docs/' + n + '  ' + Buffer.byteLength(hasil[n]) + ' bait'); });
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  if (!fs.existsSync(path.join(OUT, 'config.js'))) { fs.writeFileSync(path.join(OUT, 'config.js'), CONFIG_CONTOH); console.log('docs/config.js dicipta (isi nilai anda)'); }
  else console.log('docs/config.js dikekalkan');
}

if (require.main === module) main();
module.exports = { jana, CSP };
