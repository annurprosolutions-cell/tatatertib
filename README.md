# Sistem Tatatertib

Sistem rekod tatatertib jabatan. Backend dalam **Google Apps Script** (data dalam Google Sheet), frontend dihos di **GitHub Pages / Netlify**.

## Isi repo (hanya ini)

| Fail / folder | Untuk apa |
|---|---|
| `dist/` | 7 fail yang ditampal ke Apps Script |
| `docs/` | Frontend yang dipublish ke GitHub Pages / Netlify |
| `netlify.toml` | Tetapan Netlify (publish `docs`, header keselamatan) |
| `README.md` | Panduan ini |

Kod sumber modular dan ujian automatik ada pada branch `sumber-penuh` (tidak perlu untuk guna sistem).

## Aliran

```
Pelayar (GitHub Pages / Netlify)  -- Google Sign-In -->  ID token (dalam memori sahaja)
        | fetch POST /exec { fn, args, token }
        v
Apps Script doPost: sahkan token Google -> semak admin_whitelist -> jalankan fungsi
        v
Google Sheet / Drive
```

URL `/exec` terbuka, tetapi tanpa token Google yang sah milik admin dalam whitelist semua panggilan ditolak. Emel hanya diambil daripada token yang disahkan.
Hos statik tidak menyimpan data. Hanya kod dan `docs/config.js` (URL dan Client ID, bukan rahsia) berada di GitHub.

## Setup dari awal (kira-kira 45 minit)

### A. Apps Script (backend)

1. Dalam akaun Google pemilik (akaun klien untuk production): cipta folder `RuzTatatertib` dan satu Google Sheet baharu di dalamnya.
2. Dari dalam Sheet itu: Extensions > Apps Script (mesti dari dalam Sheet). Project Settings (gear) > tanda **Show "appsscript.json" manifest file in editor**.
3. Masukkan 7 fail daripada `dist/`. Nama dalam editor ialah nama fail tanpa sambungan dan mesti sama tepat:
   - `Code.gs`: padam isi `Code.gs` lalai, tampal isi `dist/Code.gs`.
   - `Index`, `Styles`, `Js`, `Denied`, `Message`: klik **+** > **HTML**, taip nama, padam kandungan lalai, tampal. (Fail HTML ini tidak digunakan oleh API, tetapi kekalkan supaya membuka `/exec` dalam pelayar memberi mesej yang betul.)
   - `appsscript.json`: ganti semua isinya dengan `dist/appsscript.json`.
   - Dalam GitHub: buka fail, klik **Copy raw file**. Tekan Ctrl+S.
4. Pilih `setupSystem` dalam dropdown fungsi > **Run** > Review permissions > Advanced > Go to ... (unsafe) > Allow. Sheet akan ada 4 tab: `rekod_tatatertib`, `admin_whitelist`, `audit_log`, `config`.
5. Tab `admin_whitelist`: baris 2 ialah pemilik. Tambah admin lain (emel, nama) dan **tanda kotak `aktif`**.
6. Run `setupOpr` (benarkan Drive dan Docs). Ia cipta folder `RuzTatatertib/OPR` dan template OPR. Kongsi folder OPR dengan admin sahaja.

### B. Google OAuth Client ID (percuma)

1. https://console.cloud.google.com > cipta project.
2. APIs & Services > OAuth consent screen > **External** > isi nama aplikasi dan emel sokongan. Skop: `openid`, `email`, `profile` sahaja.
   Status "Testing" hanya membenarkan "Test users" yang disenaraikan (tambah emel admin). "In production" membenarkan sesiapa log masuk, tetapi whitelist tetap menolak mereka.
3. Credentials > Create credentials > OAuth client ID > **Web application**. Authorized JavaScript origins: alamat hos anda, contoh `https://annurprosolutions-cell.github.io` dan `https://nama-site.netlify.app` (domain sahaja). Tiada redirect URI.
4. Salin **Client ID** (berakhir `.apps.googleusercontent.com`).
5. Dalam tab `config` Sheet, isi kunci `GOOGLE_CLIENT_ID` dengan Client ID itu.

### C. Deploy API

Apps Script: Deploy > New deployment > gear > **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy dan salin URL `/exec`.

### D. Frontend

Edit `docs/config.js` dan commit:

```js
window.APP_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/XXXX/exec",
  clientId: "XXXX.apps.googleusercontent.com"
};
```

- **GitHub Pages:** repo Settings > Pages > Source: Deploy from a branch > pilih branch dan folder **/docs** > Save. Alamat: `https://<akaun>.github.io/<repo>/`.
  Pages tidak boleh menetapkan header HTTP (hanya CSP melalui tag meta), jadi gunakan untuk draf.
- **Netlify (disyorkan untuk production):** Add new site > Import from Git > pilih repo. Build command kosong, publish directory `docs` (sudah dalam `netlify.toml`).

Tambah alamat hos pada Authorized JavaScript origins (B3). Buka alamat hos dan log masuk dengan akaun admin.

Selepas mengubah kod dalam Apps Script: Deploy > Manage deployments > pensel > Version: **New version**.

## Tab config

| Kunci | Fungsi |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth Client ID. Kosong bermaksud semua panggilan ditolak |
| `TEMPLATE_OPR_ID` | ID Google Docs template OPR (diisi `setupOpr`). Letak ID template rasmi klien di sini jika ada |
| `FOLDER_PDF_ID` | ID folder PDF OPR (diisi `setupOpr`) |
| `MOD` | `dev` atau `production`. Selain `production`, tanda UJIAN dipaparkan |
| `EMEL_IMPORT` | Emel (asing dengan koma) yang boleh import. Kosong bermaksud semua admin |

Tempat letak dalam template OPR: `{{nama}} {{ic}} {{gred}} {{skim}} {{tpt_bertugas}} {{negeri}} {{salahlaku}} {{tahun}} {{keputusan_tatatertib}} {{tarikh_kuatkuasa}} {{rayuan_tatatertib}} {{status_semasa}} {{tarikh_cetak}}`.
`{{butiran_kes}}` sentiasa dikosongkan.

## Perlu disahkan dalam akaun sebenar

1. `fetch` dari GitHub Pages/Netlify ke `/exec` dan butang Google Sign-In berfungsi.
2. Masa jana PDF OPR (sasaran 10 saat), muat turun PDF, susun atur template.
3. Import data sebenar (kira-kira 650 rekod): jumlah sebelum dan selepas sepadan.
4. Dua admin menyimpan serentak: mesej "sistem sibuk" atau "rekod diubah pengguna lain", tiada data hilang.
5. Admin biasa tidak boleh edit tab `audit_log`, `admin_whitelist`, `config` terus dalam Sheet.
6. Kuota Apps Script (UrlFetch untuk pengesahan token, penukaran PDF).

## Keputusan reka bentuk

- IC unik (ikut BSD): seorang pegawai satu baris. Baris kedua dengan IC sama ditolak semasa import dan borang.
- Tiada fungsi padam rekod. Import dicatat sebagai `TAMBAH` dengan butiran bermula `IMPORT:`.
- OPR dijana bila admin menekan "Jana PDF" (satu klik, satu fail, satu baris `CETAK_OPR`).
- Akses ditolak dicatat sekali seminit bagi setiap emel.
- Dropdown selain negeri menerima teks bebas dengan cadangan sehingga klien beri senarai rasmi.

## Soalan untuk klien

1. Template OPR rasmi dan contoh laporan. 2. Senarai rasmi gred, skim, kesalahan, hukuman dan status.
3. Pemilik akaun Google dan Sheet. 4. Boleh seorang pegawai ada lebih satu kes? (jika ya, peraturan IC unik perlu diubah).
5. Tempoh retention dan jadual backup mingguan.
