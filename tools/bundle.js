#!/usr/bin/env node
// Menggabungkan src/ (24 fail) menjadi dist/ (7 fail) supaya mudah disalin-tampal ke editor Apps Script.
//
//   node tools/bundle.js           jana dist/
//   node tools/bundle.js --check   semak dist/ selaras dengan src/ (keluar 1 jika tidak)
//
// Hasil (nama dalam editor Apps Script):
//   Code.gs          semua fail .gs (Config dahulu, kemudian ikut abjad)
//   Index.html       sama seperti src, tetapi lapan include Js* diganti satu include_('Js')
//   Js.html          semua Js*.html mengikut urutan include dalam Index.html
//   Styles.html, Denied.html, Message.html, appsscript.json   salinan terus
//
// src/ ialah sumber sebenar. Jangan edit dist/ terus.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const baca = (nama) => fs.readFileSync(path.join(SRC, nama), 'utf8');
const potong = (teks) => teks.replace(/\s+$/, '') + '\n';

function bina() {
  const semua = fs.readdirSync(SRC);

  // ---------- Code.gs ----------
  const gs = semua.filter((f) => f.endsWith('.gs')).sort((a, b) => {
    if (a === 'Config.gs') return -1;
    if (b === 'Config.gs') return 1;
    return a < b ? -1 : (a > b ? 1 : 0);
  });
  if (!gs.length) throw new Error('Tiada fail .gs dalam src/');
  const kod = '/**\n' +
    ' * FAIL JANAAN. Jangan edit di sini. Sumber: folder src/ (' + gs.length + ' fail .gs).\n' +
    ' * Jana semula dengan: node tools/bundle.js\n' +
    ' * Urutan: Config dahulu, kemudian ikut abjad: ' + gs.join(', ') + '\n' +
    ' */\n\n' +
    gs.map((f) => '// ==================== ' + f + ' ====================\n' + potong(baca(f))).join('\n');

  // ---------- Index.html dan Js.html ----------
  const index = baca('Index.html');
  const reJs = /^[ \t]*<\?!= include_\('(Js\w*)'\) \?>[ \t]*\r?\n/gm;
  const jsFail = [];
  let m;
  while ((m = reJs.exec(index)) !== null) jsFail.push(m[1] + '.html');
  if (!jsFail.length) throw new Error("Index.html tiada include_('Js...')");

  const adaJs = semua.filter((f) => /^Js\w*\.html$/.test(f)).sort();
  if (JSON.stringify(adaJs) !== JSON.stringify(jsFail.slice().sort())) {
    throw new Error('Fail Js*.html dalam src/ tidak sepadan dengan include dalam Index.html.\n  fail: ' +
      adaJs.join(', ') + '\n  include: ' + jsFail.join(', '));
  }
  const dikenali = new Set(['Index.html', 'Styles.html', 'Denied.html', 'Message.html'].concat(jsFail));
  const asing = semua.filter((f) => f.endsWith('.html') && !dikenali.has(f));
  if (asing.length) throw new Error('Fail HTML tidak dikendalikan oleh bundle.js: ' + asing.join(', '));

  let sudah = false;
  const indexBaru = index.replace(reJs, () => {
    if (sudah) return '';
    sudah = true;
    return "  <?!= include_('Js') ?>\n";
  });

  const js = '<!-- FAIL JANAAN. Jangan edit di sini. Sumber: src/' + jsFail.join(', src/') + '. Jana semula: node tools/bundle.js -->\n' +
    jsFail.map((f) => {
      const t = potong(baca(f));
      if (!/^<script>/.test(t) || !/<\/script>\n$/.test(t)) throw new Error(f + ' mesti bermula <script> dan berakhir </script>');
      return t;
    }).join('\n');

  const hasil = {
    'Code.gs': kod,
    'Index.html': indexBaru,
    'Styles.html': baca('Styles.html'),
    'Js.html': js,
    'Denied.html': baca('Denied.html'),
    'Message.html': baca('Message.html'),
    'appsscript.json': baca('appsscript.json')
  };
  return hasil;
}

function main() {
  const hasil = bina();
  const nama = Object.keys(hasil);
  if (process.argv.includes('--check')) {
    const salah = [];
    nama.forEach((n) => {
      const f = path.join(DIST, n);
      if (!fs.existsSync(f)) salah.push('tiada: dist/' + n);
      else if (fs.readFileSync(f, 'utf8') !== hasil[n]) salah.push('tidak selaras: dist/' + n);
    });
    if (fs.existsSync(DIST)) {
      fs.readdirSync(DIST).filter((f) => !nama.includes(f)).forEach((f) => salah.push('fail lebihan: dist/' + f));
    }
    if (salah.length) {
      console.error('dist/ tidak selaras dengan src/:\n  ' + salah.join('\n  ') + '\nJalankan: node tools/bundle.js');
      process.exit(1);
    }
    console.log('dist/ selaras dengan src/ (' + nama.length + ' fail)');
    return;
  }
  fs.mkdirSync(DIST, { recursive: true });
  fs.readdirSync(DIST).filter((f) => !nama.includes(f)).forEach((f) => fs.rmSync(path.join(DIST, f), { recursive: true, force: true }));
  nama.forEach((n) => {
    fs.writeFileSync(path.join(DIST, n), hasil[n]);
    console.log('dist/' + n + '  ' + Buffer.byteLength(hasil[n]) + ' bait');
  });
}

if (require.main === module) main();
module.exports = { bina, DIST, SRC };
