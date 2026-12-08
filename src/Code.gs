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
