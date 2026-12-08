/**
 * FAIL JANAAN. Jangan edit di sini. Sumber: folder src/ (11 fail .gs).
 * Jana semula dengan: node tools/bundle.js
 * Urutan: Config dahulu, kemudian ikut abjad: Config.gs, Api.gs, AuditView.gs, Auth.gs, Code.gs, Dashboard.gs, Import.gs, Opr.gs, Records.gs, Setup.gs, Util.gs
 */

// ==================== Config.gs ====================
/**
 * Config.gs - pemalar dan skema (rujuk BSD seksyen 3 dan 6).
 * Tiada ID Sheet atau folder di sini. ID disimpan dalam Script Properties dan tab config.
 *
 * PERATURAN FAIL: fail .gs lain dimuatkan ikut urutan fail, jadi kod di luar fungsi
 * (top-level) tidak boleh merujuk pemalar daripada fail lain. Rujuk hanya di dalam fungsi.
 */

const APP_NAME = 'Sistem Tatatertib';
const PROP_SPREADSHEET_ID = 'SPREADSHEET_ID';
const TZ_SISTEM = 'Asia/Kuala_Lumpur';

const SHEETS = {
  REKOD: 'rekod_tatatertib',
  WHITELIST: 'admin_whitelist',
  AUDIT: 'audit_log',
  CONFIG: 'config'
};

// Susunan lajur mengikut BSD seksyen 3. Kod lain baca ikut NAMA header, bukan nombor lajur.
const HEADERS = {
  rekod_tatatertib: [
    'id', 'nama', 'ic', 'gred', 'skim', 'tpt_bertugas', 'negeri', 'salahlaku',
    'butiran_kes', 'tahun', 'keputusan_tatatertib', 'tarikh_kuatkuasa',
    'rayuan_tatatertib', 'status_semasa', 'created_at', 'created_by', 'updated_at'
  ],
  admin_whitelist: ['emel', 'nama', 'aktif'],
  audit_log: ['timestamp', 'emel', 'tindakan', 'rekod_id', 'butiran'],
  config: ['kunci', 'nilai']
};

// Nilai tindakan mengikut BSD seksyen 3 (audit_log). Import dicatat sebagai TAMBAH dengan butiran "IMPORT: ...".
const TINDAKAN = {
  CARIAN: 'CARIAN',
  LIHAT: 'LIHAT',
  TAMBAH: 'TAMBAH',
  KEMAS_KINI: 'KEMAS_KINI',
  CETAK_OPR: 'CETAK_OPR',
  LOG_MASUK: 'LOG_MASUK',
  AKSES_DITOLAK: 'AKSES_DITOLAK'
};

/**
 * Kunci tab config. Nilai kosong diisi kemudian.
 * - TEMPLATE_OPR_ID, FOLDER_PDF_ID: diisi oleh setupOpr().
 * - MOD: dev atau production (papar tanda UJIAN dalam sistem jika bukan production).
 * - EMEL_IMPORT: senarai emel (asing dengan koma) yang dibenarkan import. Kosong = semua admin.
 * - GOOGLE_CLIENT_ID: OAuth Client ID (Web) untuk log masuk Google bila frontend dihoskan di GitHub Pages / Netlify. Bukan rahsia.
 */
const CONFIG_SEED = [
  ['TEMPLATE_OPR_ID', ''],
  ['FOLDER_PDF_ID', ''],
  ['MOD', 'dev'],
  ['EMEL_IMPORT', ''],
  ['GOOGLE_CLIENT_ID', '']
];

/**
 * Senarai dropdown.
 * disahkan=true : strict. Hanya nilai dalam senarai diterima.
 * disahkan=false: senarai belum dimuktamadkan klien (PRD soalan terbuka 3). Borang menerima
 *                 teks bebas dengan cadangan (senarai ini + nilai sedia ada dalam Sheet), dan
 *                 ejaan yang sama (beza huruf besar/kecil atau ruang) disatukan secara automatik.
 * Bila klien beri senarai rasmi: isi nilai, tukar disahkan kepada true, run setupSystem() semula.
 */
const DROPDOWNS = {
  negeri: {
    disahkan: true,
    nilai: [
      'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis',
      'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
      'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya'
    ]
  },
  status_semasa: { disahkan: false, nilai: ['Aktif', 'Dalam Rayuan', 'Selesai'] },
  gred: { disahkan: false, nilai: [] },
  skim: { disahkan: false, nilai: [] },
  salahlaku: { disahkan: false, nilai: [] },
  keputusan_tatatertib: { disahkan: false, nilai: [] }
};

/**
 * 13 medan rekod (BSD seksyen 3) untuk borang, validasi dan import.
 * jenis: text | textarea | ic | tahun | tarikh | pilihan
 */
const FIELDS = [
  { key: 'nama', label: 'Nama penuh', jenis: 'text', wajib: true, maks: 200 },
  { key: 'ic', label: 'No. kad pengenalan', jenis: 'ic', wajib: true },
  { key: 'gred', label: 'Gred', jenis: 'pilihan', wajib: true },
  { key: 'skim', label: 'Skim', jenis: 'pilihan', wajib: true },
  { key: 'tpt_bertugas', label: 'Tempat bertugas', jenis: 'text', wajib: true, maks: 200 },
  { key: 'negeri', label: 'Negeri', jenis: 'pilihan', wajib: true },
  { key: 'salahlaku', label: 'Salah laku', jenis: 'pilihan', wajib: true },
  { key: 'butiran_kes', label: 'Butiran kes', jenis: 'textarea', wajib: false, maks: 2000 },
  { key: 'tahun', label: 'Tahun', jenis: 'tahun', wajib: true },
  { key: 'keputusan_tatatertib', label: 'Keputusan tatatertib', jenis: 'pilihan', wajib: true },
  { key: 'tarikh_kuatkuasa', label: 'Tarikh kuat kuasa', jenis: 'tarikh', wajib: true },
  { key: 'rayuan_tatatertib', label: 'Rayuan tatatertib', jenis: 'text', wajib: false, maks: 200 },
  { key: 'status_semasa', label: 'Status semasa', jenis: 'pilihan', wajib: true, lalai: 'Aktif' }
];

const HAD = {
  CARIAN_MIN: 2,
  CARIAN_MAKS_AKSARA: 100,
  CARIAN_MAKS_HASIL: 500,
  TAHUN_MIN: 1950,
  PILIHAN_TEKS_MAKS: 200,
  AUDIT_SAIZ_HALAMAN: 25,
  AUDIT_BACA_MAKS: 20000,
  CSV_MAKS_AKSARA: 5000000,
  CSV_MAKS_BARIS: 20000,
  LAPORAN_SENARAI_MAKS: 1000
};

const RESPONSE_ERROR = {
  TIADA_KEBENARAN: 'Tiada kebenaran',
  BELUM_DISEDIAKAN: 'Sistem belum disediakan. Sila hubungi pentadbir.',
  RALAT_UMUM: 'Ralat sistem. Sila cuba lagi atau hubungi pentadbir.',
  SIBUK: 'Sistem sedang digunakan oleh admin lain. Sila cuba sekali lagi dalam beberapa saat.'
};

// ==================== Api.gs ====================
/**
 * Api.gs - SEMUA fungsi yang boleh dipanggil dari browser (google.script.run) selain doGet dan checkAdmin.
 * Setiap fungsi mesti bermula dengan apiRun_() yang menyemak whitelist di server.
 * Fungsi lain dalam projek berakhir _ dan tidak boleh dipanggil dari browser.
 * Hasil: { ok: true, ... } atau { ok: false, kod, mesej, ... }.
 */

/** Dipanggil browser selepas halaman dimuat. Sahkan sesi masih sah di server. */
function api_whoami() {
  return apiRun_(function (auth) {
    return {
      ok: true,
      nama: auth.nama,
      emel: auth.emel,
      bolehImport: bolehImport_(auth),
      jumlahRekod: kiraRekod_(),
      mod: modSistem_()
    };
  });
}

/** F-02: cari ikut nama atau IC. Setiap carian direkod dalam audit_log. */
function cariRekod(keyword) {
  return apiRun_(function (auth) { return cariRekodProses_(auth, keyword); });
}

function api_lihatRekod(id) {
  return apiRun_(function (auth) { return lihatRekodProses_(auth, id); });
}

function api_borangMeta() {
  return apiRun_(function () { return borangMeta_(); });
}

/** F-03: tambah (tiada payload.id) atau kemas kini (ada payload.id dan payload.versi). */
function api_simpanRekod(payload) {
  return apiRun_(function (auth) { return simpanRekodProses_(auth, payload); });
}

function api_dashboard(tahun) {
  return apiRun_(function () { return dashboardData_(tahun); });
}

function api_auditLog(tapis) {
  return apiRun_(function () { return auditLogData_(tapis); });
}

function api_importAnalisis(csv) {
  return apiRun_(function (auth) { return importDibenarkan_(auth) || importAnalisis_(csv); });
}

function api_importSemak(csv, pemetaan, alias, opsyen) {
  return apiRun_(function (auth) { return importDibenarkan_(auth) || importSemak_(csv, pemetaan, alias, opsyen); });
}

function api_importLaksana(csv, pemetaan, alias, opsyen, namaFail) {
  return apiRun_(function (auth) {
    return importDibenarkan_(auth) || importLaksana_(auth, csv, pemetaan, alias, opsyen, namaFail);
  });
}

function api_janaOpr(id) {
  return apiRun_(function (auth) { return janaOpr_(auth, id); });
}

// ==================== AuditView.gs ====================
/**
 * AuditView.gs - paparan S-08 (F-07). Log ditulis oleh logAudit_() di Auth.gs, bukan di sini.
 * Log hanya boleh dibaca melalui fungsi ini. Tiada fungsi untuk edit atau padam.
 */

function tarikhIso_(teks) {
  const t = String(teks === null || teks === undefined ? '' : teks).trim();
  if (t === '') return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m || !buatTarikh_(+m[1], +m[2], +m[3])) return null;
  return t;
}

/**
 * tapis: { halaman, tindakan, emel, kata, dari, hingga } dengan dari/hingga dalam bentuk YYYY-MM-DD.
 * Hasil terbaru dahulu, 25 baris setiap halaman.
 */
function auditLogData_(tapis) {
  const t = tapis && typeof tapis === 'object' ? tapis : {};
  const tindakan = String(t.tindakan || '').trim();
  if (tindakan && !Object.prototype.hasOwnProperty.call(TINDAKAN, tindakan)) {
    return gagal_('VALIDASI', 'Jenis tindakan tidak sah');
  }
  const dari = tarikhIso_(t.dari);
  const hingga = tarikhIso_(t.hingga);
  if (dari === null || hingga === null) return gagal_('VALIDASI', 'Tarikh tidak sah');
  if (dari && hingga && dari > hingga) return gagal_('VALIDASI', 'Tarikh "dari" mesti sebelum "hingga"');

  const emelCari = normKey_(t.emel);
  const kata = normKey_(t.kata);
  const saiz = HAD.AUDIT_SAIZ_HALAMAN;
  const halaman = Math.max(parseInt(t.halaman, 10) || 1, 1);

  const sheet = getSheet_(SHEETS.AUDIT);
  const lastRow = sheet.getLastRow();
  const padan = [];
  if (lastRow >= 2) {
    const mula = Math.max(2, lastRow - HAD.AUDIT_BACA_MAKS + 1);
    const nilai = sheet.getRange(mula, 1, lastRow - mula + 1, 5).getValues();
    for (let i = nilai.length - 1; i >= 0; i--) {
      const b = nilai[i];
      const masa = b[0];
      if (dari || hingga) {
        if (isDate_(masa)) {
          const hari = Utilities.formatDate(masa, tz_(), 'yyyy-MM-dd');
          if (hingga && hari > hingga) continue;
          if (dari && hari < dari) break;   // baris disusun ikut masa, yang lebih lama tak perlu disemak
        }
      }
      const tind = String(b[2]);
      if (tindakan && tind !== tindakan) continue;
      if (emelCari && normKey_(b[1]).indexOf(emelCari) === -1) continue;
      if (kata && (normKey_(b[4]) + ' ' + normKey_(b[3])).indexOf(kata) === -1) continue;
      padan.push(b);
    }
  }

  const jumlah = padan.length;
  const jumlahHalaman = Math.max(Math.ceil(jumlah / saiz), 1);
  const hal = Math.min(halaman, jumlahHalaman);
  const potong = padan.slice((hal - 1) * saiz, hal * saiz);

  // Nama rekod dicari semasa paparan sahaja, supaya log tidak menyimpan salinan data peribadi.
  const nama = new Map();
  if (potong.some(function (b) { return String(b[3]) !== ''; })) {
    bacaSemuaRekod_().rekod.forEach(function (r) { nama.set(r.id, r.nama); });
  }

  return {
    ok: true,
    jumlah: jumlah,
    halaman: hal,
    jumlahHalaman: jumlahHalaman,
    baris: potong.map(function (b) {
      return {
        masa: isDate_(b[0]) ? formatMasa_(b[0]) : String(b[0]),
        emel: String(b[1]),
        tindakan: String(b[2]),
        rekod_id: String(b[3]),
        namaRekod: nama.has(String(b[3])) ? nama.get(String(b[3])) : '',
        butiran: String(b[4])
      };
    })
  };
}

// ==================== Auth.gs ====================
/**
 * Auth.gs - checkAdmin(), audit log, akses Sheet dan config (TRD seksyen 5, BSD seksyen 4).
 * Semakan role hanya di server. Kegagalan sentiasa menolak akses (fail closed).
 */

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(PROP_SPREADSHEET_ID);
  if (!id) throw new Error('BELUM_DISEDIAKAN');
  return SpreadsheetApp.openById(id);
}

function getSheet_(nama) {
  const sheet = getSpreadsheet_().getSheetByName(nama);
  if (!sheet) throw new Error('BELUM_DISEDIAKAN');
  return sheet;
}

// Mod API (doPost): identiti HANYA daripada token Google yang telah disahkan, tidak pernah daripada Session.
let _modeApi = false;
let _emelToken = '';

/** Emel pengguna yang sedang melawat. JANGAN guna getEffectiveUser (itu pemilik skrip). */
function getVisitorEmail_() {
  if (_modeApi) return _emelToken;
  try {
    return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (err) {
    return '';
  }
}

function isTrue_(v) {
  return v === true || String(v).trim().toUpperCase() === 'TRUE';
}

// ---------- pengesahan token Google (hos statik: GitHub Pages / Netlify) ----------

function hexSha256_(teks) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, teks)
    .map(function (b) { return ((b < 0 ? b + 256 : b)).toString(16).padStart(2, '0'); }).join('');
}

/** Baca tarikh luput (saat) daripada payload JWT tanpa mempercayainya. Hanya untuk mesej TOKEN_TAMAT. */
function expJwt_(token) {
  try {
    const payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString());
    return Number(payload.exp) || 0;
  } catch (err) {
    return 0;
  }
}

/**
 * Sahkan ID token Google melalui tokeninfo. Semak aud (= GOOGLE_CLIENT_ID dalam config), iss, emel disahkan dan luput.
 * Hasil: { ok, emel } atau { ok:false, kod: TOKEN_TAMAT | TIADA_KEBENARAN | BELUM_DISEDIAKAN }. Fail-closed.
 */
function sahkanTokenGoogle_(token) {
  const clientId = getConfigValue_('GOOGLE_CLIENT_ID');
  if (!clientId) return { ok: false, kod: 'BELUM_DISEDIAKAN' };
  if (typeof token !== 'string' || token.length < 100 || token.length > 4096 || token.split('.').length !== 3) {
    return { ok: false, kod: 'TIADA_KEBENARAN' };
  }
  const sekarang = Math.floor(Date.now() / 1000);
  const exp0 = expJwt_(token);
  if (exp0 && exp0 <= sekarang) return { ok: false, kod: 'TOKEN_TAMAT' };

  const cache = CacheService.getScriptCache();
  const kunci = 'tok:' + hexSha256_(token);
  try {
    const ada = cache.get(kunci);
    if (ada) {
      const c = JSON.parse(ada);
      if (!c.ok) return { ok: false, kod: 'TIADA_KEBENARAN' };
      if (c.exp > sekarang) return { ok: true, emel: c.emel };
    }
  } catch (err) { /* cache gagal: sahkan semula */ }

  let d = null;
  try {
    const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) d = JSON.parse(r.getContentText());
  } catch (err) {
    Logger.log('tokeninfo gagal: ' + err.message);
  }
  const sah = !!d && d.aud === clientId && (d.iss === 'accounts.google.com' || d.iss === 'https://accounts.google.com') &&
    String(d.email_verified) === 'true' && !!d.email && Number(d.exp) > sekarang;
  try {
    if (sah) cache.put(kunci, JSON.stringify({ ok: true, emel: String(d.email).toLowerCase(), exp: Number(d.exp) }), Math.max(Math.min(Number(d.exp) - sekarang, 3000), 1));
    else cache.put(kunci, JSON.stringify({ ok: false }), 60);
  } catch (err) { /* abaikan */ }
  return sah ? { ok: true, emel: String(d.email).toLowerCase() } : { ok: false, kod: 'TIADA_KEBENARAN' };
}

/** Hasil: { ok, emel, nama, sebab }. sebab: TIADA_EMEL | TIADA_DALAM_WHITELIST | TIDAK_AKTIF */
function checkAdmin() {
  const emel = getVisitorEmail_();
  if (!emel) {
    logDitolak_('(tidak dikesan)', 'Emel tidak dapat dikesan');
    return { ok: false, emel: '', nama: '', sebab: 'TIADA_EMEL' };
  }

  const sheet = getSheet_(SHEETS.WHITELIST);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const iEmel = header.indexOf('emel');
    const iNama = header.indexOf('nama');
    const iAktif = header.indexOf('aktif');
    const data = sheet.getRange(2, 1, lastRow - 1, header.length).getValues();
    for (let i = 0; i < data.length; i++) {
      if (String(data[i][iEmel]).trim().toLowerCase() === emel) {
        if (!isTrue_(data[i][iAktif])) {
          logDitolak_(emel, 'Admin tidak aktif');
          return { ok: false, emel: emel, nama: '', sebab: 'TIDAK_AKTIF' };
        }
        return { ok: true, emel: emel, nama: String(data[i][iNama]), sebab: '' };
      }
    }
  }
  logDitolak_(emel, 'Emel tiada dalam whitelist');
  return { ok: false, emel: emel, nama: '', sebab: 'TIADA_DALAM_WHITELIST' };
}

/** Panggil di permulaan setiap fungsi server yang boleh dipanggil dari browser. */
function requireAdmin_() {
  const auth = checkAdmin();
  if (!auth.ok) throw new Error(RESPONSE_ERROR.TIADA_KEBENARAN);
  return auth;
}

/**
 * Fungsi setup dijalankan dari editor oleh pemilik. Ia public (perlu muncul dalam dropdown Run),
 * jadi pelawat web app tidak boleh memanggilnya melalui google.script.run.
 */
function pastikanPemilik_() {
  const aktif = getVisitorEmail_();
  const pemilik = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  if (!aktif || !pemilik || aktif !== pemilik) throw new Error(RESPONSE_ERROR.TIADA_KEBENARAN);
}

/**
 * Bungkus semua fungsi yang dipanggil dari browser. Semak admin dahulu, kemudian jalankan fn(auth).
 * Hasil sentiasa objek { ok: true, ... } atau { ok: false, kod, mesej, ... }. Ralat dalaman tidak didedahkan.
 */
function apiRun_(fn) {
  let auth;
  try {
    auth = requireAdmin_();
  } catch (err) {
    return ralatKeHasil_(err);
  }
  try {
    return fn(auth);
  } catch (err) {
    return ralatKeHasil_(err);
  }
}

function ralatKeHasil_(err) {
  const m = String(err && err.message ? err.message : err);
  if (m === RESPONSE_ERROR.TIADA_KEBENARAN) return gagal_('TIADA_KEBENARAN', m);
  if (m === 'BELUM_DISEDIAKAN') return gagal_('BELUM_DISEDIAKAN', RESPONSE_ERROR.BELUM_DISEDIAKAN);
  if (m === 'SIBUK') return gagal_('SIBUK', RESPONSE_ERROR.SIBUK);
  Logger.log('API ralat: ' + (err && err.stack ? err.stack : m));
  return gagal_('RALAT', RESPONSE_ERROR.RALAT_UMUM);
}

/** Elak formula injection bila kata carian dsb ditulis ke Sheet. */
function safeCell_(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function logAudit_(emel, tindakan, rekodId, butiran) {
  try {
    getSheet_(SHEETS.AUDIT).appendRow([
      new Date(), safeCell_(emel), tindakan, safeCell_(rekodId), safeCell_(butiran)
    ]);
  } catch (err) {
    // Kegagalan log tidak boleh membuka akses. Rekod dalam Apps Script execution log.
    Logger.log('AUDIT GAGAL: ' + tindakan + ' | ' + err.message);
  }
}

/** Akses ditolak: catat sekali seminit bagi setiap emel supaya log tidak dibanjiri. */
function logDitolak_(emel, butiran) {
  try {
    const cache = CacheService.getScriptCache();
    const kunci = 'ditolak:' + String(emel).slice(0, 200);
    if (cache.get(kunci)) return;
    cache.put(kunci, '1', 60);
  } catch (err) {
    // Cache tidak tersedia: catat juga.
  }
  logAudit_(emel, TINDAKAN.AKSES_DITOLAK, '', butiran);
}

// ---------- config ----------

function bacaConfig_() {
  const sheet = getSheet_(SHEETS.CONFIG);
  const out = {};
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    sheet.getRange(2, 1, lastRow - 1, 2).getValues().forEach(function (r) {
      const k = String(r[0]).trim();
      if (k) out[k] = String(r[1] === null || r[1] === undefined ? '' : r[1]).trim();
    });
  }
  return out;
}

function getConfigValue_(kunci) {
  const c = bacaConfig_();
  return Object.prototype.hasOwnProperty.call(c, kunci) ? c[kunci] : '';
}

function setConfigValue_(kunci, nilai) {
  const sheet = getSheet_(SHEETS.CONFIG);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const kunciSedia = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < kunciSedia.length; i++) {
      if (String(kunciSedia[i][0]).trim() === kunci) {
        sheet.getRange(i + 2, 2).setValue(nilai);
        return;
      }
    }
  }
  sheet.appendRow([kunci, nilai]);
}

function modSistem_() {
  try {
    return getConfigValue_('MOD').toLowerCase() || 'dev';
  } catch (err) {
    return 'dev';
  }
}

/** Kosong = semua admin boleh import. Jika ada senarai, hanya emel dalam senarai. */
function bolehImport_(auth) {
  const senarai = getConfigValue_('EMEL_IMPORT')
    .split(/[,;\s]+/)
    .map(function (s) { return s.trim().toLowerCase(); })
    .filter(function (s) { return s !== ''; });
  return senarai.length === 0 || senarai.indexOf(auth.emel) !== -1;
}

// ==================== Code.gs ====================
/**
 * Code.gs - titik masuk web app (doGet). Fungsi yang dipanggil dari browser ada dalam Api.gs.
 */

function doGet() {
  try {
    const auth = checkAdmin();
    if (!auth.ok) return renderDenied_(auth);

    logAudit_(auth.emel, TINDAKAN.LOG_MASUK, '', '');
    const tpl = HtmlService.createTemplateFromFile('Index');
    tpl.appName = APP_NAME;
    tpl.nama = auth.nama;
    tpl.emel = auth.emel;
    tpl.bolehImport = bolehImport_(auth);
    tpl.mod = modSistem_();
    return tpl.evaluate()
      .setTitle(APP_NAME)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (err) {
    Logger.log('doGet ralat: ' + err.message);
    return renderMessage_('Sistem tidak tersedia', RESPONSE_ERROR.BELUM_DISEDIAKAN);
  }
}

/**
 * API untuk frontend statik (GitHub Pages / Netlify). Permintaan: POST teks JSON { fn, args, token }.
 * Identiti datang daripada ID token Google yang disahkan di sini, bukan daripada apa-apa yang dihantar klien.
 * Hanya fungsi dalam jadual di bawah boleh dipanggil. Setiap fungsi tetap menyemak whitelist melalui apiRun_.
 */
function doPost(e) {
  _modeApi = true;
  _emelToken = '';
  try {
    let req;
    try {
      req = JSON.parse(e && e.postData && e.postData.contents ? e.postData.contents : '');
    } catch (err) {
      return keluarJson_(gagal_('PERMINTAAN_TIDAK_SAH', 'Permintaan tidak sah'));
    }
    const jadual = {
      api_whoami: api_whoami, cariRekod: cariRekod, api_lihatRekod: api_lihatRekod, api_borangMeta: api_borangMeta,
      api_simpanRekod: api_simpanRekod, api_dashboard: api_dashboard, api_auditLog: api_auditLog,
      api_importAnalisis: api_importAnalisis, api_importSemak: api_importSemak, api_importLaksana: api_importLaksana, api_janaOpr: api_janaOpr
    };
    if (!req || typeof req.fn !== 'string' || !Object.prototype.hasOwnProperty.call(jadual, req.fn) ||
        !Array.isArray(req.args || []) || (req.args || []).length > 6) {
      return keluarJson_(gagal_('PERMINTAAN_TIDAK_SAH', 'Permintaan tidak sah'));
    }
    const t = sahkanTokenGoogle_(req.token);
    if (!t.ok) {
      if (t.kod === 'TOKEN_TAMAT') return keluarJson_(gagal_('TOKEN_TAMAT', 'Sesi log masuk tamat'));
      if (t.kod === 'BELUM_DISEDIAKAN') return keluarJson_(gagal_('BELUM_DISEDIAKAN', RESPONSE_ERROR.BELUM_DISEDIAKAN));
      return keluarJson_(gagal_('TIADA_KEBENARAN', RESPONSE_ERROR.TIADA_KEBENARAN));
    }
    _emelToken = t.emel;
    return keluarJson_(jadual[req.fn].apply(null, req.args || []));
  } catch (err) {
    return keluarJson_(ralatKeHasil_(err));
  } finally {
    _modeApi = false;
    _emelToken = '';
  }
}

function keluarJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** S-01 paparan akses ditolak. Tidak dedahkan isi whitelist. */
function renderDenied_(auth) {
  const tpl = HtmlService.createTemplateFromFile('Denied');
  tpl.appName = APP_NAME;
  tpl.emel = auth.emel;
  tpl.tiadaEmel = auth.sebab === 'TIADA_EMEL';
  return tpl.evaluate()
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function renderMessage_(tajuk, mesej) {
  const tpl = HtmlService.createTemplateFromFile('Message');
  tpl.appName = APP_NAME;
  tpl.tajuk = tajuk;
  tpl.mesej = mesej;
  return tpl.evaluate()
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Untuk template: <?!= include_('Styles') ?> */
function include_(nama) {
  return HtmlService.createHtmlOutputFromFile(nama).getContent();
}

// ==================== Dashboard.gs ====================
/**
 * Dashboard.gs - agregat untuk S-06 (F-05). Pelanggan hanya terima angka, bukan rekod.
 * Setiap carta menjumlahkan kepada bilangan rekod yang ditapis (nilai kosong dikira sebagai "(Tiada data)").
 */

const DASHBOARD_CARTA = [
  { kunci: 'negeri', tajuk: 'Ikut negeri' },
  { kunci: 'gred', tajuk: 'Ikut gred' },
  { kunci: 'keputusan_tatatertib', tajuk: 'Ikut jenis hukuman' },
  { kunci: 'salahlaku', tajuk: 'Ikut jenis kesalahan' }
];

/** Kumpul ikut nilai. Ejaan yang beza huruf/ruang sahaja disatukan. */
function kumpulNilai_(rekod, medan, peta) {
  const kumpul = new Map();
  rekod.forEach(function (r) {
    const teks = normSpace_(r[medan]);
    const k = normKey_(teks);
    if (!kumpul.has(k)) kumpul.set(k, { ejaan: new Map(), n: 0 });
    const e = kumpul.get(k);
    e.n++;
    if (teks) e.ejaan.set(teks, (e.ejaan.get(teks) || 0) + 1);
  });
  const senarai = [];
  kumpul.forEach(function (e, k) {
    let label = '(Tiada data)';
    if (k !== '') label = peta.has(k) ? peta.get(k) : ejaanTerbanyak_(e.ejaan);
    senarai.push({ label: label, kiraan: e.n });
  });
  senarai.sort(function (a, b) { return (b.kiraan - a.kiraan) || bandingTeks_(normKey_(a.label), normKey_(b.label)); });
  return senarai;
}

function dashboardData_(tahunTapis) {
  const tahun = String(tahunTapis === undefined || tahunTapis === null ? '' : tahunTapis).trim();
  if (tahun !== '' && !/^\d{4}$/.test(tahun)) return gagal_('VALIDASI', 'Tahun tidak sah');

  const data = bacaSemuaRekod_();
  const semua = data.rekod;
  const pilihan = binaPilihan_(semua);

  const tahunAda = new Set();
  semua.forEach(function (r) { if (/^\d{4}$/.test(r.tahun)) tahunAda.add(r.tahun); });
  const senaraiTahun = Array.from(tahunAda).sort().reverse();

  const tapis = tahun === '' ? semua : semua.filter(function (r) { return r.tahun === tahun; });
  return {
    ok: true,
    tahun: tahun,
    jumlah: tapis.length,
    jumlahSemua: semua.length,
    senaraiTahun: senaraiTahun,
    carta: DASHBOARD_CARTA.map(function (c) {
      const peta = pilihan[c.kunci] ? pilihan[c.kunci].peta : new Map();
      return { kunci: c.kunci, tajuk: c.tajuk, data: kumpulNilai_(tapis, c.kunci, peta) };
    })
  };
}

// ==================== Import.gs ====================
/**
 * Import.gs - import data sedia ada (F-04, BSD seksyen 7, IPD Fasa 3).
 *
 * Aliran: analisis fail -> pemetaan lajur -> semak (tiada tulis) -> laksana (tulis).
 * Peraturan: rekod sedia ada TIDAK pernah diubah atau dipadam. Baris duplikat IC dilangkau dan
 * dilaporkan. Setiap panggilan mengesahkan semula semua baris di server.
 */

// Nama lajur lama yang lazim (selepas huruf kecil dan buang simbol) -> medan baharu.
const ALIAS_LAJUR = {
  nama: ['nama', 'namapenuh', 'namapegawai', 'namapesalah'],
  ic: ['ic', 'noic', 'nokp', 'nokadpengenalan', 'nopengenalan', 'nomborkp', 'nomborkadpengenalan',
    'nomborpengenalan', 'nokpbaru', 'nomykad', 'mykad'],
  gred: ['gred', 'gredjawatan'],
  skim: ['skim', 'skimperkhidmatan', 'skimjawatan'],
  tpt_bertugas: ['tptbertugas', 'tempatbertugas', 'tempatkhidmat', 'jabatan', 'pejabat', 'agensi', 'bahagian'],
  negeri: ['negeri'],
  salahlaku: ['salahlaku', 'kesalahan', 'jeniskesalahan', 'kategorikesalahan', 'jenissalahlaku'],
  butiran_kes: ['butirankes', 'butiran', 'ringkasankes', 'catatan', 'keterangan'],
  tahun: ['tahun', 'tahunkes', 'tahunkesalahan'],
  keputusan_tatatertib: ['keputusantatatertib', 'keputusan', 'hukuman', 'jenishukuman', 'hukumanyangdikenakan'],
  tarikh_kuatkuasa: ['tarikhkuatkuasa', 'tarikhkuasa', 'tarikhberkuatkuasa', 'tarikhkuatkuasahukuman', 'kuatkuasa'],
  rayuan_tatatertib: ['rayuantatatertib', 'rayuan', 'keputusanrayuan'],
  status_semasa: ['statussemasa', 'status']
};

function normHeader_(s) {
  return String(s === null || s === undefined ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function importDibenarkan_(auth) {
  if (!bolehImport_(auth)) return gagal_('DILARANG', 'Anda tidak dibenarkan menggunakan fungsi import.');
  return null;
}

function semakSaizCsv_(csv) {
  if (typeof csv !== 'string' || csv.trim() === '') return gagal_('CSV_KOSONG', 'Fail kosong atau tidak dapat dibaca.');
  if (csv.length > HAD.CSV_MAKS_AKSARA) return gagal_('CSV_BESAR', 'Fail terlalu besar (maksimum 5 juta aksara).');
  return null;
}

// ---------- CSV ----------

function kesanPemisah_(t) {
  const kira = { ',': 0, ';': 0, '\t': 0 };
  let petik = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '"') petik = !petik;
    else if (!petik) {
      if (c === '\n' || c === '\r') break;
      if (c === ',' || c === ';' || c === '\t') kira[c]++;
    }
  }
  let terbaik = ',';
  [';', '\t'].forEach(function (c) { if (kira[c] > kira[terbaik]) terbaik = c; });
  return terbaik;
}

/** Parser CSV (RFC 4180): petik, petik berganda, baris baharu dalam petik, CRLF, BOM. */
function parseCsv_(teks) {
  let t = String(teks);
  if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
  const pemisah = kesanPemisah_(t);
  const baris = [];
  let rekod = [];
  let medan = '';
  let dalamPetik = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dalamPetik) {
      if (c === '"') {
        if (t[i + 1] === '"') { medan += '"'; i++; } else { dalamPetik = false; }
      } else {
        medan += c;
      }
    } else if (c === '"' && medan === '') {
      dalamPetik = true;
    } else if (c === pemisah) {
      rekod.push(medan);
      medan = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      rekod.push(medan);
      medan = '';
      baris.push(rekod);
      rekod = [];
    } else {
      medan += c;
    }
  }
  if (medan !== '' || rekod.length) { rekod.push(medan); baris.push(rekod); }
  return { baris: baris, pemisah: pemisah };
}

function barisKosong_(sel) {
  return sel.every(function (c) { return String(c).trim() === ''; });
}

function indeksPengepala_(baris) {
  for (let i = 0; i < baris.length; i++) if (!barisKosong_(baris[i])) return i;
  return -1;
}

function autoPeta_(pengepala) {
  const norm = pengepala.map(normHeader_);
  const guna = new Set();
  const peta = {};
  FIELDS.forEach(function (f) {
    peta[f.key] = -1;
    const calon = [normHeader_(f.key)].concat(ALIAS_LAJUR[f.key] || []);
    for (let i = 0; i < norm.length; i++) {
      if (!guna.has(i) && norm[i] !== '' && calon.indexOf(norm[i]) !== -1) {
        peta[f.key] = i;
        guna.add(i);
        break;
      }
    }
  });
  return peta;
}

function gabungMesej_(ralat) {
  const label = {};
  FIELDS.forEach(function (f) { label[f.key] = f.label; });
  return Object.keys(ralat).map(function (k) {
    const m = ralat[k];
    return m.indexOf(label[k]) === 0 ? m : label[k] + ': ' + m;
  }).join('; ');
}

// ---------- langkah 1: analisis ----------

function importAnalisis_(csv) {
  const salah = semakSaizCsv_(csv);
  if (salah) return salah;
  const p = parseCsv_(csv);
  const h = indeksPengepala_(p.baris);
  if (h === -1) return gagal_('CSV_KOSONG', 'Fail tidak mengandungi data.');
  const pengepala = p.baris[h].map(function (c) { return String(c).trim(); });
  const data = p.baris.slice(h + 1).filter(function (b) { return !barisKosong_(b); });
  return {
    ok: true,
    pemisah: p.pemisah === '\t' ? 'tab' : p.pemisah,
    pengepala: pengepala,
    cadangan: autoPeta_(pengepala),
    jumlahBaris: data.length,
    contoh: data.slice(0, 3).map(function (b) { return b.map(function (c) { return String(c); }); })
  };
}

// ---------- langkah 2 dan 3: proses ----------

/**
 * Proses penuh tanpa menulis. Pulang { laporan, sah } atau { gagal }.
 * pemetaan: { medan: indeksLajur } (null = cadangan automatik)
 * alias:    { medan: { kunciNilaiAsal: nilaiBaharu } } untuk standardkan nilai dropdown
 * opsyen:   { benarkanKosong, padIc }
 */
function prosesImport_(csv, pemetaanMentah, aliasMentah, opsyenMentah, rekodSedia) {
  const op = {
    benarkanKosong: !!(opsyenMentah && opsyenMentah.benarkanKosong),
    padIc: !!(opsyenMentah && opsyenMentah.padIc)
  };
  const p = parseCsv_(csv);
  const hIdx = indeksPengepala_(p.baris);
  if (hIdx === -1) return { gagal: gagal_('CSV_KOSONG', 'Fail tidak mengandungi data.') };
  const pengepala = p.baris[hIdx].map(function (c) { return String(c).trim(); });

  let pemetaan;
  if (pemetaanMentah && typeof pemetaanMentah === 'object') {
    pemetaan = {};
    FIELDS.forEach(function (f) {
      const v = pemetaanMentah[f.key];
      const n = (v === undefined || v === null || v === '') ? -1 : parseInt(v, 10);
      pemetaan[f.key] = (n >= 0 && n < pengepala.length) ? n : -1;
    });
  } else {
    pemetaan = autoPeta_(pengepala);
  }
  if (pemetaan.nama < 0 || pemetaan.ic < 0) {
    return { gagal: gagal_('PETA', 'Medan Nama dan No. kad pengenalan mesti dipetakan kepada lajur dalam fail.') };
  }
  const dipakai = {};
  for (let i = 0; i < FIELDS.length; i++) {
    const k = FIELDS[i].key;
    const n = pemetaan[k];
    if (n < 0) continue;
    if (Object.prototype.hasOwnProperty.call(dipakai, n)) {
      return { gagal: gagal_('PETA', 'Lajur "' + pengepala[n] + '" dipetakan kepada lebih daripada satu medan.') };
    }
    dipakai[n] = k;
  }

  const alias = {};
  Object.keys(DROPDOWNS).forEach(function (k) {
    alias[k] = new Map();
    const a = aliasMentah && typeof aliasMentah === 'object' ? aliasMentah[k] : null;
    if (a && typeof a === 'object') {
      Object.keys(a).forEach(function (kunci) { alias[k].set(normKey_(kunci), normSpace_(a[kunci])); });
    }
  });

  const dataBaris = [];
  for (let i = hIdx + 1; i < p.baris.length; i++) {
    if (barisKosong_(p.baris[i])) continue;
    dataBaris.push({ no: i + 1, sel: p.baris[i] });
  }
  if (dataBaris.length > HAD.CSV_MAKS_BARIS) {
    return { gagal: gagal_('CSV_BESAR', 'Terlalu banyak baris (maksimum ' + HAD.CSV_MAKS_BARIS + ').') };
  }

  const ambil = function (b, k) {
    const n = pemetaan[k];
    return n >= 0 && n < b.sel.length ? String(b.sel[n]) : '';
  };

  // Senarai pilihan: asal (sebelum dilanjutkan) dan kerja (dilanjutkan dengan ejaan dalam fail).
  const asal = binaPilihan_(rekodSedia);
  const kerja = binaPilihan_(rekodSedia);

  // Kumpul nilai dropdown: sebelum alias (untuk laporan) dan selepas alias (untuk penyatuan ejaan).
  const varian = {};
  const selepasAlias = {};
  Object.keys(DROPDOWNS).forEach(function (k) {
    if (pemetaan[k] < 0) return;
    varian[k] = new Map();
    selepasAlias[k] = new Map();
    dataBaris.forEach(function (b) {
      const mentah = normSpace_(ambil(b, k));
      if (!mentah) { b['_' + k] = ''; return; }
      const kk = normKey_(mentah);
      if (!varian[k].has(kk)) varian[k].set(kk, { ejaan: new Map(), n: 0 });
      const v = varian[k].get(kk);
      v.n++;
      v.ejaan.set(mentah, (v.ejaan.get(mentah) || 0) + 1);
      const ganti = alias[k].has(kk) ? alias[k].get(kk) : mentah;
      b['_' + k] = ganti;
      if (ganti) {
        const k2 = normKey_(ganti);
        if (!selepasAlias[k].has(k2)) selepasAlias[k].set(k2, new Map());
        const e = selepasAlias[k].get(k2);
        e.set(ganti, (e.get(ganti) || 0) + 1);
      }
    });
  });
  Object.keys(kerja).forEach(function (k) {
    if (kerja[k].disahkan || !selepasAlias[k]) return;
    selepasAlias[k].forEach(function (ejaan, k2) {
      if (!kerja[k].peta.has(k2)) kerja[k].peta.set(k2, ejaanTerbanyak_(ejaan));
    });
  });

  const sedia = new Map();
  rekodSedia.forEach(function (r) {
    const ic = normIc_(r.ic);
    if (ic && !sedia.has(ic)) sedia.set(ic, r.nama);
  });
  const dilihat = new Map();

  const sah = [];
  const ralat = [];
  const duplikatFail = [];
  const duplikatSedia = [];
  let jumlahRalat = 0;
  let bilDuplikatFail = 0;
  let bilDuplikatSedia = 0;
  let terbalik = 0;
  let ic11 = 0;
  const contohTarikh = [];
  const contohDilihat = new Set();
  const had = HAD.LAPORAN_SENARAI_MAKS;

  dataBaris.forEach(function (b) {
    const input = {};
    FIELDS.forEach(function (f) { input[f.key] = ambil(b, f.key); });
    Object.keys(DROPDOWNS).forEach(function (k) {
      if (pemetaan[k] >= 0) input[k] = b['_' + k] !== undefined ? b['_' + k] : '';
    });

    let ic = normIc_(input.ic);
    if (/^\d{11}$/.test(ic)) {
      if (op.padIc) ic = '0' + ic; else ic11++;
    }
    input.ic = ic;
    input.tahun = String(input.tahun).trim().replace(/^(\d{4})\.0+$/, '$1');

    let ralatTarikh = '';
    const tarikhMentah = String(input.tarikh_kuatkuasa).trim();
    if (tarikhMentah !== '') {
      const s = semakTarikhLonggar_(tarikhMentah);
      if (s.ok) {
        input.tarikh_kuatkuasa = s.teks;
        if (s.teks !== tarikhMentah && contohTarikh.length < 5 && !contohDilihat.has(tarikhMentah)) {
          contohDilihat.add(tarikhMentah);
          contohTarikh.push({ asal: tarikhMentah, hasil: s.teks });
        }
      } else {
        ralatTarikh = s.ralat;
        if (s.terbalik) terbalik++;
        input.tarikh_kuatkuasa = '';
      }
    }

    const sahan = sahkanRekod_(input, kerja, { baru: true, longgar: op.benarkanKosong });
    const ralatMedan = sahan.ralat;
    if (ralatTarikh) ralatMedan.tarikh_kuatkuasa = ralatTarikh;

    if (Object.keys(ralatMedan).length) {
      jumlahRalat++;
      if (ralat.length < had) ralat.push({ baris: b.no, nama: input.nama, ic: input.ic, mesej: gabungMesej_(ralatMedan) });
      return;
    }
    const icSah = sahan.nilai.ic;
    if (sedia.has(icSah)) {
      bilDuplikatSedia++;
      if (duplikatSedia.length < had) duplikatSedia.push({ baris: b.no, ic: icSah, nama: sahan.nilai.nama, namaSedia: sedia.get(icSah) });
      return;
    }
    if (dilihat.has(icSah)) {
      bilDuplikatFail++;
      if (duplikatFail.length < had) {
        duplikatFail.push({ baris: b.no, ic: icSah, nama: sahan.nilai.nama, barisAsal: dilihat.get(icSah).no, namaAsal: dilihat.get(icSah).nama });
      }
      return;
    }
    dilihat.set(icSah, { no: b.no, nama: sahan.nilai.nama });
    sah.push({ no: b.no, nilai: sahan.nilai });
  });

  // Laporan nilai dropdown untuk skrin standardisasi.
  const nilaiVarian = {};
  Object.keys(varian).forEach(function (k) {
    const strict = kerja[k].disahkan;
    const senarai = [];
    varian[k].forEach(function (v, kk) {
      const paparan = ejaanTerbanyak_(v.ejaan);
      const dikenali = asal[k].peta.get(kk);
      let cadangan;
      if (alias[k].has(kk)) cadangan = alias[k].get(kk);
      else if (dikenali !== undefined) cadangan = dikenali;
      else if (strict) cadangan = '';
      else cadangan = kerja[k].peta.get(kk) || paparan;
      const padan = cadangan !== '' && (!strict || asal[k].peta.has(normKey_(cadangan)));
      senarai.push({ kunci: kk, paparan: paparan, kiraan: v.n, cadangan: cadangan, padan: padan, rasmi: dikenali !== undefined });
    });
    senarai.sort(function (a, b) { return (b.kiraan - a.kiraan) || bandingTeks_(a.kunci, b.kunci); });
    nilaiVarian[k] = senarai.slice(0, 300);
  });
  const pilihanUI = {};
  Object.keys(asal).forEach(function (k) {
    pilihanUI[k] = { disahkan: asal[k].disahkan, senarai: asal[k].senarai.slice(0, 300) };
  });

  const amaran = [];
  if (terbalik > 0) {
    amaran.push(terbalik + ' tarikh nampak seperti format MM/DD/YYYY (bulan melebihi 12). Semak format tarikh dalam fail sumber.');
  }
  if (ic11 > 0) {
    amaran.push(ic11 + ' IC mempunyai 11 digit (sifar di depan mungkin hilang). Tandakan "Tambah sifar di depan IC 11 digit" jika betul.');
  }
  FIELDS.forEach(function (f) {
    if (f.wajib && pemetaan[f.key] < 0 && f.key !== 'status_semasa') {
      amaran.push('Medan "' + f.label + '" tidak dipetakan. ' + (op.benarkanKosong
        ? 'Rekod akan diimport dengan medan ini kosong.'
        : 'Semua baris akan ditolak kecuali pilihan "Benarkan medan wajib kosong" ditanda.'));
    }
  });

  return {
    laporan: {
      pengepala: pengepala,
      pemetaan: pemetaan,
      jumlahBaris: dataBaris.length,
      sah: sah.length,
      jumlahRalat: jumlahRalat,
      bilDuplikatFail: bilDuplikatFail,
      bilDuplikatSedia: bilDuplikatSedia,
      ralat: ralat,
      duplikatFail: duplikatFail,
      duplikatSedia: duplikatSedia,
      nilaiVarian: nilaiVarian,
      pilihan: pilihanUI,
      contohTarikh: contohTarikh,
      amaran: amaran
    },
    sah: sah
  };
}

function importSemak_(csv, pemetaan, alias, opsyen) {
  const salah = semakSaizCsv_(csv);
  if (salah) return salah;
  const data = bacaSemuaRekod_();
  const h = prosesImport_(csv, pemetaan, alias, opsyen, data.rekod);
  if (h.gagal) return h.gagal;
  return { ok: true, sebelum: data.rekod.length, laporan: h.laporan };
}

// ---------- langkah 4: laksana ----------

function bersihkanNamaFail_(teks) {
  return String(teks === null || teks === undefined ? '' : teks)
    .replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 100);
}

function importLaksana_(auth, csv, pemetaan, alias, opsyen, namaFail) {
  const salah = semakSaizCsv_(csv);
  if (salah) return salah;
  return withLock_(function () {
    const data = bacaSemuaRekod_();
    const sebelum = data.rekod.length;
    const h = prosesImport_(csv, pemetaan, alias, opsyen, data.rekod);
    if (h.gagal) return h.gagal;
    const laporan = h.laporan;
    if (h.sah.length === 0) {
      return gagal_('TIADA_BARIS', 'Tiada baris sah untuk diimport. Semak laporan.', { laporan: laporan });
    }

    const sekarang = new Date();
    const mula = Math.max(data.sheet.getLastRow(), 1) + 1;
    pastikanBaris_(data.sheet, mula + h.sah.length - 1);
    const lajur = lajurTerjauh_(data);
    const baris = h.sah.map(function (s) {
      return binaBaris_(data, s.nilai, null, {
        id: Utilities.getUuid(), created_at: sekarang, created_by: auth.emel, updated_at: ''
      }).slice(0, lajur);
    });
    aturFormatSel_(data, mula, h.sah.length);
    data.sheet.getRange(mula, 1, h.sah.length, lajur).setValues(baris);

    const selepas = bacaSemuaRekod_().rekod.length;
    logAudit_(auth.emel, TINDAKAN.TAMBAH, '',
      'IMPORT: ' + h.sah.length + ' rekod ditambah; ' + (laporan.bilDuplikatFail + laporan.bilDuplikatSedia) +
      ' duplikat dilangkau; ' + laporan.jumlahRalat + ' ralat; fail: ' + bersihkanNamaFail_(namaFail));
    return {
      ok: true,
      sebelum: sebelum,
      selepas: selepas,
      ditambah: h.sah.length,
      sepadan: selepas - sebelum === h.sah.length,
      laporan: laporan
    };
  });
}

// ==================== Opr.gs ====================
/**
 * Opr.gs - cetak OPR (F-06): template Google Docs -> salinan -> PDF -> folder Drive (BSD seksyen 5).
 * OPR hanya maklumat asas. butiran_kes TIDAK PERNAH dimasukkan ke OPR walaupun template ada {{butiran_kes}}.
 * Ruang tandatangan dan cop dibiarkan kosong untuk tandatangan fizikal.
 */

const OPR_MEDAN = [
  'nama', 'ic', 'gred', 'skim', 'tpt_bertugas', 'negeri', 'salahlaku', 'tahun',
  'keputusan_tatatertib', 'tarikh_kuatkuasa', 'rayuan_tatatertib', 'status_semasa'
];

/** Escape aksara khas dalam teks ganti replaceText (\ dan $). */
function escapeGanti_(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\$/g, '\\$');
}

function isiTemplate_(doc, r) {
  const nilai = { tarikh_cetak: formatTarikh_(new Date()), butiran_kes: '' };
  OPR_MEDAN.forEach(function (k) { nilai[k] = r[k] === '' ? '-' : r[k]; });
  const bahagian = [doc.getBody(), doc.getHeader(), doc.getFooter()].filter(function (b) { return !!b; });
  Object.keys(nilai).forEach(function (k) {
    bahagian.forEach(function (b) {
      b.replaceText('\\{\\{' + k + '\\}\\}', escapeGanti_(nilai[k]));
    });
  });
}

function namaFailUnik_(folder, asas) {
  let nama = asas + '.pdf';
  let n = 1;
  while (n < 50 && folder.getFilesByName(nama).hasNext()) {
    n++;
    nama = asas + '_' + n + '.pdf';
  }
  return nama;
}

/** Dokumen yang baru disalin kadangkala belum boleh dibuka serta-merta. Cuba sehingga 3 kali. */
function bukaDokumen_(id) {
  let salah = null;
  for (let i = 0; i < 3; i++) {
    try {
      return DocumentApp.openById(id);
    } catch (err) {
      salah = err;
      Utilities.sleep(700);
    }
  }
  throw salah;
}

function janaOpr_(auth, id) {
  const cfg = bacaConfig_();
  const templateId = cfg.TEMPLATE_OPR_ID || '';
  const folderId = cfg.FOLDER_PDF_ID || '';
  if (!templateId || !folderId) {
    return gagal_('OPR_BELUM_SEDIA', 'Template OPR belum disediakan. Pemilik sistem perlu run setupOpr() sekali.');
  }
  const data = bacaSemuaRekod_();
  const r = cariDenganId_(data.rekod, id);
  if (!r) return gagal_('TIADA_REKOD', 'Rekod tidak dijumpai');
  lengkapkan_(r);

  let folder;
  let templat;
  try {
    folder = DriveApp.getFolderById(folderId);
    templat = DriveApp.getFileById(templateId);
  } catch (err) {
    Logger.log('OPR akses: ' + err.message);
    return gagal_('OPR_AKSES', 'Template atau folder OPR tidak boleh diakses. Semak TEMPLATE_OPR_ID dan FOLDER_PDF_ID dalam tab config.');
  }

  const asas = 'OPR_' + (normIc_(r.ic) || 'TIADA_IC') + '_' + Utilities.formatDate(new Date(), tz_(), 'yyyyMMdd');
  const namaPdf = namaFailUnik_(folder, asas);
  let salinan = null;
  try {
    salinan = templat.makeCopy('TEMP_' + asas, folder);
    const doc = bukaDokumen_(salinan.getId());
    isiTemplate_(doc, r);
    doc.saveAndClose();
    const blob = salinan.getAs('application/pdf').setName(namaPdf);
    folder.createFile(blob);
    const bytes = blob.getBytes();
    logAudit_(auth.emel, TINDAKAN.CETAK_OPR, r.id, 'Fail: ' + namaPdf);
    return { ok: true, namaFail: namaPdf, pdfBase64: Utilities.base64Encode(bytes), saiz: bytes.length };
  } catch (err) {
    Logger.log('OPR gagal: ' + (err && err.stack ? err.stack : err));
    return gagal_('OPR_GAGAL', 'PDF tidak dapat dijana. Cuba lagi, atau hubungi pentadbir jika berterusan.');
  } finally {
    if (salinan) {
      try { salinan.setTrashed(true); } catch (err) { Logger.log('Gagal buang salinan sementara: ' + err.message); }
    }
  }
}

// ---------- setup template (dijalankan sekali oleh pemilik) ----------

/**
 * Cipta folder OPR dan template OPR lalai jika belum ada, dan simpan ID dalam tab config.
 * Run SEKALI selepas setupSystem(). Selamat dijalankan semula (tidak menimpa template sedia ada).
 * Jika klien ada template rasmi: letak ID dokumen Google Docs itu dalam config (TEMPLATE_OPR_ID).
 */
function setupOpr() {
  pastikanPemilik_();
  const laporan = [];
  const ss = getSpreadsheet_();
  const ibu = DriveApp.getFileById(ss.getId()).getParents();
  const induk = ibu.hasNext() ? ibu.next() : DriveApp.getRootFolder();

  let folder = null;
  const folderId = getConfigValue_('FOLDER_PDF_ID');
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); } catch (err) { folder = null; }
  }
  if (!folder) {
    const sedia = induk.getFoldersByName('OPR');
    folder = sedia.hasNext() ? sedia.next() : induk.createFolder('OPR');
    setConfigValue_('FOLDER_PDF_ID', folder.getId());
    laporan.push('Folder OPR disediakan di ' + induk.getName() + '/OPR');
  } else {
    laporan.push('Folder OPR sedia ada dikekalkan.');
  }

  let templat = null;
  const templateId = getConfigValue_('TEMPLATE_OPR_ID');
  if (templateId) {
    try { templat = DriveApp.getFileById(templateId); } catch (err) { templat = null; }
  }
  if (!templat) {
    const doc = DocumentApp.create('Template OPR - ' + APP_NAME);
    binaTemplateOpr_(doc);
    doc.saveAndClose();
    const fail = DriveApp.getFileById(doc.getId());
    fail.moveTo(induk);
    setConfigValue_('TEMPLATE_OPR_ID', doc.getId());
    laporan.push('Template OPR lalai dicipta. Buka dan ubah suai jika perlu, kekalkan tempat letak {{...}}.');
  } else {
    laporan.push('Template OPR sedia ada dikekalkan.');
  }
  laporan.push('Kongsi folder OPR dengan 4 admin sahaja (Drive > Share). Jangan guna "anyone with the link".');
  const teks = laporan.join('\n');
  Logger.log(teks);
  return teks;
}

/** Susun atur OPR lalai, satu halaman A4. Tempat letak: {{nama}} dsb. Ruang tandatangan dan cop kosong. */
function binaTemplateOpr_(doc) {
  const body = doc.getBody();
  body.clear();
  body.setPageWidth(595.28).setPageHeight(841.89);
  body.setMarginTop(54).setMarginBottom(54).setMarginLeft(54).setMarginRight(54);

  body.appendParagraph('LAPORAN SATU MUKA SURAT (OPR)')
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER).setBold(true).setFontSize(15).setSpacingAfter(2);
  body.appendParagraph('REKOD TATATERTIB PEGAWAI')
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER).setBold(true).setFontSize(12).setSpacingAfter(18);

  const baris = [
    ['Nama', '{{nama}}'],
    ['No. kad pengenalan', '{{ic}}'],
    ['Gred', '{{gred}}'],
    ['Skim', '{{skim}}'],
    ['Tempat bertugas', '{{tpt_bertugas}}'],
    ['Negeri', '{{negeri}}'],
    ['Salah laku', '{{salahlaku}}'],
    ['Tahun', '{{tahun}}'],
    ['Keputusan tatatertib', '{{keputusan_tatatertib}}'],
    ['Tarikh kuat kuasa', '{{tarikh_kuatkuasa}}'],
    ['Rayuan', '{{rayuan_tatatertib}}'],
    ['Status semasa', '{{status_semasa}}']
  ];
  const jadual = body.appendTable(baris);
  jadual.setColumnWidth(0, 160);
  jadual.setColumnWidth(1, 320);
  jadual.setBorderWidth(1);
  for (let i = 0; i < baris.length; i++) {
    jadual.getRow(i).getCell(0).editAsText().setBold(true);
    jadual.getRow(i).getCell(0).setBackgroundColor('#EEF1F5');
  }

  body.appendParagraph('').setSpacingAfter(30);
  const tandatangan = body.appendTable([
    ['Tandatangan pegawai pengesah', 'Cop rasmi jabatan'],
    ['', '']
  ]);
  tandatangan.setColumnWidth(0, 240);
  tandatangan.setColumnWidth(1, 240);
  tandatangan.setBorderWidth(1);
  tandatangan.getRow(0).getCell(0).editAsText().setBold(true);
  tandatangan.getRow(0).getCell(1).editAsText().setBold(true);
  tandatangan.getRow(1).setMinimumHeight(100);

  body.appendParagraph('').setSpacingAfter(12);
  body.appendParagraph('Tarikh cetak: {{tarikh_cetak}}').setFontSize(9);
}

// ==================== Records.gs ====================
/**
 * Records.gs - rekod_tatatertib: baca, validasi, carian dan simpan (F-02, F-03).
 * Semua fungsi di sini private (berakhir _). Fungsi awam ada dalam Api.gs.
 */

function kiraRekod_() {
  return Math.max(getSheet_(SHEETS.REKOD).getLastRow() - 1, 0);
}

function infoRekod_() {
  const sheet = getSheet_(SHEETS.REKOD);
  const lastCol = sheet.getLastColumn();
  if (lastCol < 1) throw new Error('BELUM_DISEDIAKAN');
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const idx = {};
  header.forEach(function (h, i) { if (!Object.prototype.hasOwnProperty.call(idx, h)) idx[h] = i; });
  HEADERS.rekod_tatatertib.forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(idx, k)) throw new Error('BELUM_DISEDIAKAN');
  });
  return { sheet: sheet, header: header, idx: idx, lastCol: lastCol };
}

/** Tukar nilai sel kepada teks untuk dipaparkan dan dibandingkan. */
function nilaiKeTeks_(kunci, v) {
  if (v === null || v === undefined) return '';
  if (kunci === 'tarikh_kuatkuasa') return isDate_(v) ? formatTarikh_(v) : String(v).trim();
  if (kunci === 'created_at' || kunci === 'updated_at') return isDate_(v) ? formatMasa_(v) : String(v).trim();
  if (kunci === 'ic') return typeof v === 'number' ? pad_(v, 12) : String(v).trim();
  if (kunci === 'butiran_kes') return String(v).replace(/\r\n/g, '\n').trim();
  if (isDate_(v)) return formatTarikh_(v);
  return String(v).trim();
}

// Medan tarikh diformat secara malas (lengkapkan_) kerana Utilities.formatDate mahal dan carian/dashboard
// membaca semua baris tetapi tidak memerlukan tarikh.
const MEDAN_TARIKH = ['tarikh_kuatkuasa', 'created_at', 'updated_at'];

/** Token versi untuk kesan konflik suntingan: cap masa terakhir pada resolusi milisaat. */
function versiDariSel_(v) {
  if (v === null || v === undefined || v === '') return '';
  return isDate_(v) ? Utilities.formatDate(v, tz_(), 'yyyyMMddHHmmssSSS') : String(v).trim();
}

function barisKeRekod_(baris, idx, noBaris) {
  const r = { _baris: noBaris, _lengkap: false, _mentah: {} };
  HEADERS.rekod_tatatertib.forEach(function (k) {
    if (MEDAN_TARIKH.indexOf(k) !== -1) { r._mentah[k] = baris[idx[k]]; r[k] = ''; }
    else r[k] = nilaiKeTeks_(k, baris[idx[k]]);
  });
  return r;
}

/** Format medan tarikh dan token versi. Wajib dipanggil sebelum memaparkan, membanding atau menyimpan. */
function lengkapkan_(r) {
  if (r._lengkap) return r;
  MEDAN_TARIKH.forEach(function (k) { r[k] = nilaiKeTeks_(k, r._mentah[k]); });
  r._versi = versiDariSel_(r._mentah.updated_at) || versiDariSel_(r._mentah.created_at);
  r._lengkap = true;
  return r;
}

/** Baca semula satu baris daripada Sheet supaya respons sama dengan apa yang tersimpan. */
function bacaBaris_(info, noBaris) {
  const nilai = info.sheet.getRange(noBaris, 1, 1, info.lastCol).getValues()[0];
  return lengkapkan_(barisKeRekod_(nilai, info.idx, noBaris));
}

/**
 * Baca semua rekod. Baris yang ditaip terus dalam Sheet tanpa id diberi id baharu supaya
 * tidak terlepas daripada carian (id ditulis balik; jika gagal, id sementara digunakan).
 */
function bacaSemuaRekod_() {
  const info = infoRekod_();
  const lastRow = info.sheet.getLastRow();
  const rekod = [];
  const tanpaId = [];
  if (lastRow >= 2) {
    const nilai = info.sheet.getRange(2, 1, lastRow - 1, info.lastCol).getValues();
    for (let i = 0; i < nilai.length; i++) {
      const r = barisKeRekod_(nilai[i], info.idx, i + 2);
      if (r.id === '' && r.nama === '' && r.ic === '') continue;
      if (r.id === '') {
        r.id = Utilities.getUuid();
        tanpaId.push(r);
      }
      rekod.push(r);
    }
  }
  if (tanpaId.length) {
    try {
      tanpaId.forEach(function (r) {
        info.sheet.getRange(r._baris, info.idx.id + 1).setNumberFormat('@').setValue(r.id);
      });
    } catch (err) {
      Logger.log('Gagal tulis id baharu: ' + err.message);
    }
  }
  info.rekod = rekod;
  return info;
}

function cariDenganId_(rekod, id) {
  const cari = String(id === null || id === undefined ? '' : id);
  if (!cari) return null;
  for (let i = 0; i < rekod.length; i++) if (rekod[i].id === cari) return rekod[i];
  return null;
}

function versi_(r) { return lengkapkan_(r)._versi || ''; }

function ringkas_(r) {
  return {
    id: r.id, nama: r.nama, ic: r.ic, gred: r.gred, negeri: r.negeri, tahun: r.tahun,
    salahlaku: r.salahlaku, keputusan_tatatertib: r.keputusan_tatatertib, status_semasa: r.status_semasa
  };
}

function penuh_(r) {
  lengkapkan_(r);
  const o = {};
  HEADERS.rekod_tatatertib.forEach(function (k) { o[k] = r[k]; });
  o.versi = versi_(r);
  return o;
}

// ---------- pilihan dropdown ----------

function ejaanTerbanyak_(ejaan) {
  let terbaik = '';
  let n = -1;
  ejaan.forEach(function (kiraan, teks) {
    if (kiraan > n || (kiraan === n && bandingTeks_(teks, terbaik) < 0)) { terbaik = teks; n = kiraan; }
  });
  return terbaik;
}

/**
 * Bina senarai pilihan setiap dropdown.
 * peta: normKey -> ejaan kanonik (senarai rasmi didahulukan, kemudian ejaan paling kerap dalam data
 * untuk senarai yang belum disahkan). Dipakai untuk menyatukan ejaan yang beza huruf/ruang sahaja.
 */
function binaPilihan_(rekodList) {
  const hasil = {};
  Object.keys(DROPDOWNS).forEach(function (medan) {
    const def = DROPDOWNS[medan];
    const peta = new Map();
    const senarai = [];
    def.nilai.forEach(function (v) {
      const teks = normSpace_(v);
      const k = normKey_(teks);
      if (teks && !peta.has(k)) { peta.set(k, teks); senarai.push(teks); }
    });
    if (!def.disahkan) {
      const kumpul = new Map();
      rekodList.forEach(function (r) {
        const teks = normSpace_(r[medan]);
        if (!teks) return;
        const k = normKey_(teks);
        if (!kumpul.has(k)) kumpul.set(k, new Map());
        const e = kumpul.get(k);
        e.set(teks, (e.get(teks) || 0) + 1);
      });
      const tambahan = [];
      kumpul.forEach(function (ejaan, k) {
        if (peta.has(k)) return;
        let jumlah = 0;
        ejaan.forEach(function (n) { jumlah += n; });
        const mod = ejaanTerbanyak_(ejaan);
        peta.set(k, mod);
        tambahan.push({ teks: mod, n: jumlah });
      });
      tambahan.sort(function (a, b) { return (b.n - a.n) || bandingTeks_(normKey_(a.teks), normKey_(b.teks)); });
      tambahan.forEach(function (t) { senarai.push(t.teks); });
    }
    hasil[medan] = { disahkan: def.disahkan, senarai: senarai, peta: peta };
  });
  return hasil;
}

function borangMeta_() {
  const data = bacaSemuaRekod_();
  const pilihan = binaPilihan_(data.rekod);
  const untukPelanggan = {};
  Object.keys(pilihan).forEach(function (k) {
    untukPelanggan[k] = { disahkan: pilihan[k].disahkan, senarai: pilihan[k].senarai.slice(0, 300) };
  });
  return {
    ok: true,
    medan: FIELDS.map(function (f) {
      return { key: f.key, label: f.label, jenis: f.jenis, wajib: f.wajib, maks: f.maks || 0, lalai: f.lalai || '' };
    }),
    pilihan: untukPelanggan,
    tahunMin: HAD.TAHUN_MIN,
    tahunMaks: new Date().getFullYear() + 1
  };
}

// ---------- validasi ----------

/**
 * Sahkan dan normalkan input. opsyen: { baru, longgar }.
 * longgar (import): medan wajib selain nama dan IC boleh kosong.
 * Hasil: { ok, ralat: {medan: mesej}, nilai: {medan: teks ternormal} }
 */
function sahkanRekod_(input, pilihan, opsyen) {
  const op = opsyen || {};
  const ralat = {};
  const nilai = {};
  const tahunMaks = new Date().getFullYear() + 1;
  FIELDS.forEach(function (f) {
    const mentah = input[f.key] === undefined || input[f.key] === null ? '' : String(input[f.key]);
    const wajib = f.wajib && !(op.longgar && f.key !== 'nama' && f.key !== 'ic');
    let t;
    if (f.jenis === 'ic') t = normIc_(mentah);
    else if (f.jenis === 'textarea') t = mentah.replace(/\r\n/g, '\n').trim();
    else if (f.jenis === 'tahun' || f.jenis === 'tarikh') t = mentah.trim();
    else t = normSpace_(mentah);

    if (t === '' && f.lalai && op.baru) t = f.lalai;
    if (t === '') {
      nilai[f.key] = '';
      if (wajib) ralat[f.key] = f.label + ' wajib diisi';
      return;
    }

    if (f.jenis === 'ic') {
      if (!/^\d{12}$/.test(t)) ralat[f.key] = 'IC mesti 12 digit';
    } else if (f.jenis === 'tahun') {
      if (!/^\d{4}$/.test(t)) ralat[f.key] = 'Tahun mesti 4 digit';
      else if (+t < HAD.TAHUN_MIN || +t > tahunMaks) ralat[f.key] = 'Tahun mesti antara ' + HAD.TAHUN_MIN + ' dan ' + tahunMaks;
    } else if (f.jenis === 'tarikh') {
      const s = semakTarikh_(t);
      if (s.ok) t = s.teks; else ralat[f.key] = s.ralat;
    } else if (f.jenis === 'pilihan') {
      const p = pilihan[f.key];
      const kanon = p.peta.get(normKey_(t));
      if (kanon !== undefined) t = kanon;
      else if (p.disahkan) ralat[f.key] = '"' + t + '" tiada dalam senarai ' + f.label.toLowerCase();
      else if (t.length > HAD.PILIHAN_TEKS_MAKS) ralat[f.key] = 'Maksimum ' + HAD.PILIHAN_TEKS_MAKS + ' aksara';
    } else if (f.maks && t.length > f.maks) {
      ralat[f.key] = 'Maksimum ' + f.maks + ' aksara';
    }
    nilai[f.key] = t;
  });
  return { ok: Object.keys(ralat).length === 0, ralat: ralat, nilai: nilai };
}

// ---------- carian (F-02) ----------

function cariDalam_(rekod, q) {
  const semuaDigit = /^[\d\s-]+$/.test(q);
  const digit = normIc_(q);
  const tokens = normKey_(q).split(' ').filter(function (t) { return t !== ''; });
  const padanan = [];
  rekod.forEach(function (r) {
    const nama = normKey_(r.nama);
    const ic = normIc_(r.ic);
    let padan;
    if (semuaDigit) {
      padan = ic.indexOf(digit) !== -1;
    } else {
      padan = tokens.every(function (t) {
        if (nama.indexOf(t) !== -1) return true;
        if (/^[\d-]+$/.test(t)) {
          const d = t.replace(/-/g, '');
          return d !== '' && ic.indexOf(d) !== -1;
        }
        return false;
      });
    }
    if (!padan) return;
    let skor = 2;
    if (semuaDigit && ic === digit) skor = 0;
    else if (!semuaDigit && nama.indexOf(tokens[0]) === 0) skor = 1;
    padanan.push({ r: r, skor: skor, nama: nama });
  });
  padanan.sort(function (a, b) { return (a.skor - b.skor) || bandingTeks_(a.nama, b.nama); });
  return padanan.map(function (x) { return x.r; });
}

function cariRekodProses_(auth, keyword) {
  const q = normSpace_(keyword);
  if (q.length < HAD.CARIAN_MIN) {
    return gagal_('VALIDASI', 'Taip sekurang-kurangnya ' + HAD.CARIAN_MIN + ' aksara');
  }
  if (q.length > HAD.CARIAN_MAKS_AKSARA) {
    return gagal_('VALIDASI', 'Kata carian terlalu panjang');
  }
  if (/^[\d\s-]+$/.test(q) && normIc_(q).length < HAD.CARIAN_MIN) {
    return gagal_('VALIDASI', 'Taip sekurang-kurangnya ' + HAD.CARIAN_MIN + ' digit');
  }
  const data = bacaSemuaRekod_();
  const padan = cariDalam_(data.rekod, q);
  logAudit_(auth.emel, TINDAKAN.CARIAN, '', q + ' (' + padan.length + ' hasil)');
  return {
    ok: true,
    kosong: data.rekod.length === 0,
    jumlah: padan.length,
    terhad: padan.length > HAD.CARIAN_MAKS_HASIL,
    hasil: padan.slice(0, HAD.CARIAN_MAKS_HASIL).map(ringkas_)
  };
}

function lihatRekodProses_(auth, id) {
  const data = bacaSemuaRekod_();
  const r = cariDenganId_(data.rekod, id);
  if (!r) return gagal_('TIADA_REKOD', 'Rekod tidak dijumpai');
  logAudit_(auth.emel, TINDAKAN.LIHAT, r.id, '');
  return { ok: true, rekod: penuh_(r) };
}

// ---------- simpan (F-03) ----------

/** Pastikan IC kekal teks, teks kekal teks (bukan formula) dan tarikh/nombor betul sebelum tulis. */
function aturFormatSel_(info, baris, bil) {
  const sheet = info.sheet;
  sheet.getRange(baris, 1, bil, info.lastCol).setNumberFormat('@');
  sheet.getRange(baris, info.idx.tarikh_kuatkuasa + 1, bil, 1).setNumberFormat('dd/mm/yyyy');
  sheet.getRange(baris, info.idx.created_at + 1, bil, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  sheet.getRange(baris, info.idx.updated_at + 1, bil, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  sheet.getRange(baris, info.idx.tahun + 1, bil, 1).setNumberFormat('0');
}

function nilaiUntukSel_(kunci, t) {
  if (t === '' || t === undefined || t === null) return '';
  if (kunci === 'tahun') return Number(t);
  if (kunci === 'tarikh_kuatkuasa') return siriTarikh_(t);
  return t;
}

/** Tulis medan rekod + meta ke dalam tatasusunan baris. dasar = baris sedia ada (kemas kini) atau null. */
function binaBaris_(info, nilai, dasar, meta) {
  const baris = [];
  for (let i = 0; i < info.lastCol; i++) baris.push(dasar ? dasar[i] : '');
  FIELDS.forEach(function (f) { baris[info.idx[f.key]] = nilaiUntukSel_(f.key, nilai[f.key]); });
  Object.keys(meta).forEach(function (k) { baris[info.idx[k]] = meta[k]; });
  return baris;
}

function lajurTerjauh_(info) {
  let maks = 0;
  HEADERS.rekod_tatatertib.forEach(function (k) { if (info.idx[k] + 1 > maks) maks = info.idx[k] + 1; });
  return maks;
}

function medanBerubah_(sedia, nilai) {
  return FIELDS.filter(function (f) {
    const a = f.key === 'ic' ? normIc_(sedia.ic) : String(sedia[f.key]);
    return a !== String(nilai[f.key]);
  }).map(function (f) { return f.key; });
}

function simpanRekodProses_(auth, payload) {
  if (!payload || typeof payload !== 'object') return gagal_('VALIDASI', 'Data tidak sah');
  return withLock_(function () {
    const data = bacaSemuaRekod_();
    const id = payload.id ? String(payload.id) : '';
    const sedia = id ? cariDenganId_(data.rekod, id) : null;
    if (id && !sedia) return gagal_('TIADA_REKOD', 'Rekod tidak dijumpai');
    if (sedia) lengkapkan_(sedia);

    const pilihan = binaPilihan_(data.rekod);
    const sah = sahkanRekod_(payload, pilihan, { baru: !sedia });
    const ralat = sah.ralat;
    let duplikatId = '';
    if (!ralat.ic && sah.nilai.ic) {
      const diri = sedia ? sedia.id : '';
      for (let i = 0; i < data.rekod.length; i++) {
        const r = data.rekod[i];
        if (r.id !== diri && normIc_(r.ic) === sah.nilai.ic) {
          ralat.ic = 'IC ini sudah wujud dalam sistem (' + r.nama + ')';
          duplikatId = r.id;
          break;
        }
      }
    }
    if (Object.keys(ralat).length) {
      return gagal_('VALIDASI', 'Sila betulkan medan yang bertanda.', { ralat: ralat, duplikatId: duplikatId });
    }

    const sekarang = new Date();
    const lajur = lajurTerjauh_(data);

    if (sedia) {
      if (String(payload.versi || '') !== versi_(sedia)) {
        return gagal_('KONFLIK', 'Rekod ini telah diubah oleh pengguna lain. Muat semula halaman dan cuba semula.');
      }
      const ubah = medanBerubah_(sedia, sah.nilai);
      if (!ubah.length) return { ok: true, id: sedia.id, tiadaUbah: true, rekod: penuh_(sedia) };

      const dasar = data.sheet.getRange(sedia._baris, 1, 1, data.lastCol).getValues()[0];
      const baris = binaBaris_(data, sah.nilai, dasar, { updated_at: sekarang });
      aturFormatSel_(data, sedia._baris, 1);
      data.sheet.getRange(sedia._baris, 1, 1, lajur).setValues([baris.slice(0, lajur)]);
      logAudit_(auth.emel, TINDAKAN.KEMAS_KINI, sedia.id, 'Medan: ' + ubah.join(', '));

      return { ok: true, id: sedia.id, baru: false, rekod: penuh_(bacaBaris_(data, sedia._baris)) };
    }

    const idBaru = Utilities.getUuid();
    const noBaris = Math.max(data.sheet.getLastRow(), 1) + 1;
    pastikanBaris_(data.sheet, noBaris);
    const baris = binaBaris_(data, sah.nilai, null, {
      id: idBaru, created_at: sekarang, created_by: auth.emel, updated_at: ''
    });
    aturFormatSel_(data, noBaris, 1);
    data.sheet.getRange(noBaris, 1, 1, lajur).setValues([baris.slice(0, lajur)]);
    logAudit_(auth.emel, TINDAKAN.TAMBAH, idBaru, 'Rekod baharu');

    return { ok: true, id: idBaru, baru: true, rekod: penuh_(bacaBaris_(data, noBaris)) };
  });
}

// ==================== Setup.gs ====================
/**
 * Setup.gs - setupSystem() (BSD seksyen 6).
 * Run SEKALI dari editor Apps Script oleh pemilik Sheet. Selamat dijalankan semula (idempotent):
 * tab sedia ada tidak dipadam, data tidak disentuh, hanya yang kurang ditambah.
 */

function setupSystem() {
  pastikanPemilik_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Projek ini mesti dibuka melalui Extensions > Apps Script dari dalam Google Sheet.');
  }
  PropertiesService.getScriptProperties().setProperty(PROP_SPREADSHEET_ID, ss.getId());

  const laporan = [];
  try {
    // Sejajarkan zon masa supaya cap masa audit dan tarikh dipaparkan ikut waktu Malaysia.
    if (ss.getSpreadsheetTimeZone() !== TZ_SISTEM) {
      ss.setSpreadsheetTimeZone(TZ_SISTEM);
      laporan.push('Zon masa Sheet ditetapkan: ' + TZ_SISTEM);
    }
  } catch (err) {
    laporan.push('AMARAN: zon masa Sheet tidak dapat ditetapkan (' + err.message + '). Tetapkan di File > Settings.');
  }
  // Tarikh dibaca melalui Date; jika zon masa skrip dan Sheet berbeza, hari boleh teranjak.
  const zonSkrip = Session.getScriptTimeZone();
  if (zonSkrip && zonSkrip !== TZ_SISTEM) {
    laporan.push('AMARAN: zon masa skrip (' + zonSkrip + ') berbeza daripada ' + TZ_SISTEM +
      '. Dalam editor: Project Settings > tanda "Show appsscript.json" > tetapkan "timeZone": "' + TZ_SISTEM + '".');
  }

  const sheets = {};
  Object.keys(HEADERS).forEach(function (nama) {
    sheets[nama] = ensureSheet_(ss, nama, HEADERS[nama], laporan);
  });

  setupRekodFormat_(sheets[SHEETS.REKOD]);
  setupDropdowns_(sheets[SHEETS.REKOD], laporan);
  setupAuditFormat_(sheets[SHEETS.AUDIT]);
  seedWhitelist_(sheets[SHEETS.WHITELIST], laporan);
  seedConfig_(sheets[SHEETS.CONFIG], laporan);
  removeDefaultSheet_(ss, laporan);

  [SHEETS.WHITELIST, SHEETS.AUDIT, SHEETS.CONFIG].forEach(function (nama) {
    protectSheet_(sheets[nama], laporan);
  });

  const belumSah = Object.keys(DROPDOWNS).filter(function (k) { return !DROPDOWNS[k].disahkan; });
  if (belumSah.length) {
    laporan.push('CATATAN: senarai dropdown belum disahkan klien (teks bebas diterima): ' + belumSah.join(', '));
  }

  const teks = laporan.join('\n');
  Logger.log(teks);
  return teks;
}

function ensureSheet_(ss, nama, headers, laporan) {
  let sheet = ss.getSheetByName(nama);
  if (!sheet) {
    sheet = ss.insertSheet(nama);
    laporan.push('Tab dicipta: ' + nama);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    // Tab sudah ada: tambah header yang kurang di hujung, jangan ubah susunan sedia ada.
    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const sedia = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    const kurang = headers.filter(function (h) { return sedia.indexOf(h) === -1; });
    if (kurang.length) {
      const mula = sedia.filter(function (h) { return h !== ''; }).length + 1;
      sheet.getRange(1, mula, 1, kurang.length).setValues([kurang]);
      laporan.push('Header ditambah dalam ' + nama + ': ' + kurang.join(', '));
    }
  }
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#1F3A5F')
    .setFontColor('#FFFFFF');
  return sheet;
}

function colIndex_(sheet, nama) {
  const lastCol = sheet.getLastColumn();
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const i = header.indexOf(nama);
  if (i === -1) throw new Error('Header tiada: ' + nama);
  return i + 1;
}

function setupRekodFormat_(sheet) {
  const baris = Math.max(sheet.getMaxRows() - 1, 1);
  // Semua lajur teks (termasuk IC supaya sifar di depan tidak hilang, dan nama yang bermula "=")
  // berformat teks. Lajur tarikh dan nombor ditetapkan semula di bawah.
  sheet.getRange(2, 1, baris, sheet.getLastColumn()).setNumberFormat('@');
  sheet.getRange(2, colIndex_(sheet, 'tarikh_kuatkuasa'), baris, 1).setNumberFormat('dd/mm/yyyy');
  sheet.getRange(2, colIndex_(sheet, 'created_at'), baris, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  sheet.getRange(2, colIndex_(sheet, 'updated_at'), baris, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  sheet.getRange(2, colIndex_(sheet, 'tahun'), baris, 1).setNumberFormat('0');
}

function setupDropdowns_(sheet, laporan) {
  const baris = Math.max(sheet.getMaxRows() - 1, 1);
  const dipasang = [];
  Object.keys(DROPDOWNS).forEach(function (medan) {
    const def = DROPDOWNS[medan];
    const julat = sheet.getRange(2, colIndex_(sheet, medan), baris, 1);
    if (!def.nilai.length) {
      julat.clearDataValidations();   // senarai belum ada: teks bebas
      return;
    }
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(def.nilai, true)
      .setAllowInvalid(!def.disahkan)
      .build();
    julat.setDataValidation(rule);
    dipasang.push(medan);
  });
  laporan.push('Dropdown dipasang: ' + (dipasang.join(', ') || '(tiada)'));
}

function setupAuditFormat_(sheet) {
  const baris = Math.max(sheet.getMaxRows() - 1, 1);
  sheet.getRange(2, 1, baris, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
}

/**
 * Seed admin pertama (pemilik) jika belum ada sebarang emel.
 * PENTING: jangan guna Range.insertCheckboxes() di sini. Ia menetapkan semula semua sel kepada
 * "tidak ditanda" (FALSE), jadi run kali kedua akan menyahaktifkan semua admin. Guna peraturan
 * pengesahan data checkbox, yang tidak mengubah nilai sedia ada.
 */
function seedWhitelist_(sheet, laporan) {
  const emelCol = colIndex_(sheet, 'emel');
  const namaCol = colIndex_(sheet, 'nama');
  const aktifCol = colIndex_(sheet, 'aktif');
  const baris = Math.max(sheet.getMaxRows() - 1, 1);

  // Baiki baki FALSE pada baris tanpa emel (contoh: daripada setupSystem versi lama).
  const aktifJulat = sheet.getRange(2, aktifCol, baris, 1);
  const emelNilai = sheet.getRange(2, emelCol, baris, 1).getValues();
  const aktifNilai = aktifJulat.getValues();
  let diubah = false;
  for (let i = 0; i < baris; i++) {
    if (String(emelNilai[i][0]).trim() === '' && aktifNilai[i][0] === false) {
      aktifNilai[i][0] = '';
      diubah = true;
    }
  }
  if (diubah) aktifJulat.setValues(aktifNilai);

  const adaAdmin = emelNilai.some(function (r) { return String(r[0]).trim() !== ''; });
  if (!adaAdmin) {
    // setupSystem dijalankan manual oleh pemilik, jadi effective user = pemilik.
    const emel = String(Session.getEffectiveUser().getEmail() || Session.getActiveUser().getEmail() || '')
      .trim().toLowerCase();
    if (!emel) {
      laporan.push('AMARAN: emel pemilik tidak dapat dikesan. Isi baris pertama admin_whitelist secara manual.');
    } else {
      sheet.getRange(2, emelCol).setValue(emel);
      sheet.getRange(2, namaCol).setValue('Pemilik');
      sheet.getRange(2, aktifCol).setValue(true);
      laporan.push('Whitelist di-seed dengan 1 admin (pemilik). Tambah admin lain secara manual dan tanda aktif.');
    }
  }

  // Kotak tanda untuk 50 baris pertama (4 admin sahaja, jadi mencukupi).
  const peraturan = SpreadsheetApp.newDataValidation().requireCheckbox().build();
  sheet.getRange(2, aktifCol, Math.min(baris, 50), 1).setDataValidation(peraturan);
}

function seedConfig_(sheet, laporan) {
  const ada = sheet.getLastRow() >= 2
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); })
    : [];
  CONFIG_SEED.forEach(function (par) {
    if (ada.indexOf(par[0]) === -1) {
      sheet.appendRow(par);
      laporan.push('Config ditambah: ' + par[0]);
    }
  });
}

function removeDefaultSheet_(ss, laporan) {
  const lazim = ['Sheet1', 'Helaian1'];
  const semua = ss.getSheets();
  if (semua.length <= 1) return;
  semua.forEach(function (s) {
    if (lazim.indexOf(s.getName()) !== -1 && s.getLastRow() === 0 && s.getLastColumn() === 0) {
      ss.deleteSheet(s);
      laporan.push('Tab kosong lalai dibuang: ' + s.getName());
    }
  });
}

/** Hanya pemilik boleh edit tab. Server (Execute as: Me) tetap boleh tulis. */
function protectSheet_(sheet, laporan) {
  const desc = 'Dilindungi oleh setupSystem';
  try {
    const sedia = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
      .filter(function (p) { return p.getDescription() === desc; });
    if (sedia.length) return;
    const p = sheet.protect().setDescription(desc);
    const saya = Session.getEffectiveUser();
    p.addEditor(saya);
    const lain = p.getEditors().filter(function (u) { return u.getEmail() !== saya.getEmail(); });
    if (lain.length) p.removeEditors(lain);
    if (p.canDomainEdit()) p.setDomainEdit(false);
    laporan.push('Perlindungan dipasang: ' + sheet.getName());
  } catch (err) {
    laporan.push('AMARAN: gagal pasang perlindungan pada ' + sheet.getName() + ' (' + err.message + '). Pasang manual: Data > Protect sheets.');
  }
}

// ==================== Util.gs ====================
/**
 * Util.gs - fungsi bantu umum. Semua nama berakhir _ supaya tidak boleh dipanggil dari browser.
 */

let _tzCache = null;

function isDate_(v) {
  // Guna tag objek, bukan instanceof, supaya betul merentas konteks.
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

/** Zon masa Sheet. Semua tarikh dipaparkan ikut zon ini. */
function tz_() {
  if (!_tzCache) {
    try { _tzCache = getSpreadsheet_().getSpreadsheetTimeZone(); } catch (err) { _tzCache = ''; }
    if (!_tzCache) _tzCache = Session.getScriptTimeZone() || TZ_SISTEM;
  }
  return _tzCache;
}

function pad_(n, lebar) {
  let s = String(n);
  while (s.length < lebar) s = '0' + s;
  return s;
}

function formatTarikh_(d) { return Utilities.formatDate(d, tz_(), 'dd/MM/yyyy'); }
function formatMasa_(d) { return Utilities.formatDate(d, tz_(), 'dd/MM/yyyy HH:mm:ss'); }
function teksTarikh_(p) { return pad_(p.d, 2) + '/' + pad_(p.m, 2) + '/' + p.y; }

/** Pulangkan {y,m,d} jika tarikh wujud dalam kalendar, jika tidak null. */
function buatTarikh_(y, m, d) {
  if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return { y: y, m: m, d: d };
}

/** Borang: format DD/MM/YYYY sahaja. */
function semakTarikh_(teks) {
  const t = String(teks === null || teks === undefined ? '' : teks).trim();
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (!m) return { ok: false, ralat: 'Tarikh mesti dalam format DD/MM/YYYY' };
  const p = buatTarikh_(+m[3], +m[2], +m[1]);
  if (!p) return { ok: false, ralat: 'Tarikh tidak sah' };
  return { ok: true, teks: teksTarikh_(p) };
}

/**
 * Import: terima D/M/YYYY, D-M-YYYY, D.M.YYYY dan YYYY-MM-DD (dengan atau tanpa masa).
 * terbalik=true bila tarikh hanya sah jika bulan dan hari ditukar (tanda fail format MM/DD/YYYY).
 */
function semakTarikhLonggar_(teks) {
  let t = String(teks === null || teks === undefined ? '' : teks).trim();
  t = t.replace(/[ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*(am|pm)?\s*$/i, '').trim();
  let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(t);
  if (m) {
    const p = buatTarikh_(+m[3], +m[2], +m[1]);
    if (p) return { ok: true, teks: teksTarikh_(p) };
    const terbalik = +m[2] > 12 && !!buatTarikh_(+m[3], +m[1], +m[2]);
    return { ok: false, terbalik: terbalik, ralat: 'Tarikh tidak sah' };
  }
  m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(t);
  if (m) {
    const p = buatTarikh_(+m[1], +m[2], +m[3]);
    if (p) return { ok: true, teks: teksTarikh_(p) };
    return { ok: false, terbalik: false, ralat: 'Tarikh tidak sah' };
  }
  return { ok: false, terbalik: false, ralat: 'Format tarikh tidak dikenali' };
}

/** DD/MM/YYYY -> nombor siri Sheets (tiada kaitan zon masa). */
function siriTarikh_(teks) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(teks);
  if (!m) return '';
  return Math.round(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000) + 25569;
}

function normSpace_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
}
function normKey_(s) { return normSpace_(s).toLowerCase(); }
function normIc_(s) { return String(s === null || s === undefined ? '' : s).replace(/[\s-]/g, ''); }

function gagal_(kod, mesej, tambahan) {
  const out = { ok: false, kod: kod, mesej: mesej };
  if (tambahan) Object.keys(tambahan).forEach(function (k) { out[k] = tambahan[k]; });
  return out;
}

/** Jalankan fn dengan kunci skrip supaya dua admin tidak menulis serentak. */
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    throw new Error('SIBUK');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/** Pastikan Sheet ada sekurang-kurangnya `perlu` baris. */
function pastikanBaris_(sheet, perlu) {
  const maks = sheet.getMaxRows();
  if (maks < perlu) sheet.insertRowsAfter(maks, perlu - maks);
}

function bandingTeks_(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }
