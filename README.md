# Sistem Tatatertib (Google Apps Script + Google Sheets)

Dibina mengikut PRD, TRD, AFD-DBD, BSD dan IPD.

**Status:** Fasa 0 hingga 6 siap (kod dan ujian automatik). **Fasa 7 (ujian dalam akaun klien, deploy, serahan) belum dibuat.**
Semua ujian automatik berjalan terhadap tiruan (mock) Apps Script. Perkara yang hanya boleh disahkan dalam akaun Google sebenar
disenaraikan di bahagian [Senarai semak persekitaran sebenar](#senarai-semak-persekitaran-sebenar).

## Fasa dan skrin

| Fasa | Isi | Skrin | Fail utama |
|------|-----|-------|-----------|
| 0 | `setupSystem()`: 4 tab, header, dropdown, whitelist, perlindungan Sheet | - | `Setup.gs`, `Config.gs` |
| 1 | Login Google, whitelist, akses ditolak | S-01 | `Auth.gs`, `Code.gs`, `Denied.html` |
| 2 | Carian, tambah dan kemas kini rekod | S-02 hingga S-05 | `Records.gs`, `JsCari/JsProfil/JsBorang.html` |
| 3 | Import CSV dengan pemetaan lajur, standardisasi nilai, semakan duplikasi | S-09 | `Import.gs`, `JsImport.html` |
| 4 | Dashboard (Chart.js) | S-06 | `Dashboard.gs`, `JsDashboard.html` |
| 5 | Cetak OPR (template Google Docs ke PDF ke folder Drive) | S-07 | `Opr.gs`, `JsOpr.html` |
| 6 | Paparan audit log | S-08 | `AuditView.gs`, `JsAudit.html` |

`Api.gs` ialah satu-satunya senarai fungsi yang boleh dipanggil dari browser. Setiap fungsi di situ bermula dengan semakan whitelist.
Ujian automatik memastikan tiada fungsi lain boleh dipanggil dari browser.

## Struktur repo

```
dist/    7 fail siap untuk salin-tampal ke Apps Script (dijana, jangan edit terus)
docs/    frontend statik untuk GitHub Pages / Netlify (dijana, kecuali config.js yang awak isi)
src/     sumber sebenar, 24 fail modular. Untuk clasp dan untuk mengubah kod
tools/   bundle.js (jana dist/), build-web.js (jana docs/)
test/    ujian automatik dan mock Apps Script. JANGAN masuk Apps Script
package.json, README.md, .gitignore   JANGAN masuk Apps Script
```

## Dua cara hos

| | Cara 1: semua dalam Apps Script | Cara 2: frontend di GitHub Pages / Netlify |
|---|---|---|
| Halaman dihidang oleh | Apps Script | GitHub Pages atau Netlify (fail statik) |
| Backend dan data | Apps Script + Sheet | Apps Script + Sheet (sama) |
| Login | Akaun Google (Apps Script) | Google Sign-In, token disahkan di Apps Script |
| Web app Apps Script: "Who has access" | Anyone with Google account | **Anyone** |
| Risiko emel admin kedua tidak dikesan | Ada | Tiada (emel datang daripada token) |
| Panduan | [Mula dari awal](#mula-dari-awal-kira-kira-30-minit) | [Hos di GitHub Pages dan Netlify](#hos-di-github-pages-dan-netlify) |

Backend (langkah 1 hingga 8 di bawah) sama untuk kedua-duanya. Hanya langkah deploy dan hos berbeza. Pilih satu cara sahaja.

## Mula dari awal (kira-kira 30 minit)

### Fail mana yang masuk Apps Script

Dua pilihan, hasilnya sama. Pilih satu sahaja.

| Sumber | Bil. fail | Bila guna |
|--------|-----------|-----------|
| `dist/` | **7** | Salin-tampal manual (tanpa pasang apa-apa) |
| `src/` | 24 | clasp, atau bila mahu ubah kod |

Fail dalam `dist/` (nama dalam editor Apps Script ialah nama fail tanpa sambungan):

| Jenis dalam editor Apps Script | Nama | Isi |
|--------------------------------|------|-----|
| Script | `Code` | semua 11 fail `.gs` digabung |
| HTML | `Index` | halaman utama |
| HTML | `Styles` | CSS |
| HTML | `Js` | semua 8 skrip paparan digabung |
| HTML | `Denied` | skrin akses ditolak |
| HTML | `Message` | skrin mesej sistem |
| Manifest | `appsscript.json` | tetapan (V8, zon masa, skop, web app) |

Nama mesti sama tepat dan huruf besar/kecil dikira (`Index`, bukan `index`), sebab kod memanggil fail HTML mengikut nama.
Urutan fail tidak penting. Semua fail ASCII sahaja, jadi selamat disalin-tampal.

`dist/` dijana oleh `node tools/bundle.js`. Jangan edit `dist/` terus: ubah `src/`, jana semula, dan commit kedua-duanya.
Ujian automatik gagal jika `dist/` tidak selaras dengan `src/`.

### Langkah

1. **Akaun pemilik.** Guna akaun Google yang akan memiliki sistem. Untuk production, itu akaun klien (TRD seksyen 9). Jika mahu cuba dahulu dalam akaun sendiri, bolehkan,
   tetapi untuk production mula semula dari langkah ini dalam akaun klien (jangan Make a copy, supaya data ujian tidak ikut).
2. **Drive.** Cipta folder `RuzTatatertib`. Dalam folder itu, cipta satu Google Sheet baharu (nama bebas).
3. **Buka Apps Script dari dalam Sheet itu:** Extensions > Apps Script. Mesti dari dalam Sheet, bukan dari script.google.com, kerana kod ini terikat kepada Sheet.
4. **Manifest.** Dalam editor, Project Settings (ikon gear) > tanda **Show "appsscript.json" manifest file in editor**.
5. **Masukkan fail.** Pilih satu cara:

   **Cara A: salin tampal (disyorkan, tanpa pasang apa-apa, 7 fail dalam `dist/`).**
   1. Dalam editor sudah ada fail `Code.gs` lalai yang mengandungi `myFunction`. Buka, padam semua isinya, tampal isi `dist/Code.gs`. Jangan cipta fail `Code` kedua.
   2. Untuk setiap fail HTML (`Index`, `Styles`, `Js`, `Denied`, `Message`): klik **+** di sebelah Files > **HTML**, taip nama (contoh `Index`),
      padam kandungan lalai, tampal isi fail dalam `dist/`.
   3. Buka `appsscript.json` dalam editor, padam semua isinya, tampal isi `dist/appsscript.json`.
   4. Tekan Ctrl+S.

   Dalam GitHub, buka setiap fail dalam `dist/` dan klik **Copy raw file**.

   **Cara B: clasp (perlu Node.js, guna `src/`).**
   1. Hidupkan Apps Script API di https://script.google.com/home/usersettings.
   2. Dalam Project Settings, salin Script ID. Dalam folder repo ini:
      ```bash
      npm install -g @google/clasp
      clasp login
      echo '{"scriptId":"ISI_SCRIPT_ID","rootDir":"src"}' > .clasp.json
      clasp push
      ```
      Jika ditanya sama ada mahu menimpa manifest, jawab `y`.
6. **Run `setupSystem`.** Pilih `setupSystem` dalam dropdown fungsi di atas editor, klik **Run**. Skrin kebenaran akan keluar:
   Review permissions > pilih akaun > "Google hasn't verified this app" > **Advanced** > **Go to ... (unsafe)** > **Allow**.
   Amaran itu biasa untuk skrip sendiri. Selepas siap, Sheet akan ada 4 tab: `rekod_tatatertib`, `admin_whitelist`, `audit_log`, `config`.
   Execution log tidak patut ada baris yang bermula "AMARAN" (jika ada, baca mesejnya).
7. **Admin.** Dalam tab `admin_whitelist`, baris 2 sudah ada emel pemilik. Isi admin lain pada baris seterusnya (emel, nama) dan **tanda kotak `aktif`**.
8. **Run `setupOpr`** dan benarkan akses Drive dan Docs. Ia cipta folder `RuzTatatertib/OPR` dan dokumen "Template OPR - Sistem Tatatertib", dan menyimpan ID dalam tab `config`.
   Kongsi folder OPR dengan 4 admin sahaja. Jangan guna "anyone with the link".
9. **Deploy web app.** Deploy > New deployment > ikon gear > **Web app**.
   - Execute as: **Me**
   - Cara 1: Who has access: **Anyone with Google account** (Workspace: **Anyone within [domain agensi]**). Untuk Cara 2 pilih **Anyone** (lihat bahagian bawah).
     Untuk Cara 1, **jangan pilih "Anyone"** (tanpa login): sistem tidak dapat mengesan emel pelawat, jadi semua orang ditolak. Untuk Cara 2, "Anyone" ialah pilihan yang betul.
     Manifest `appsscript.json` lalai sudah menetapkan "Anyone" (Cara 2). Untuk Cara 1, tukar pilihan ini dalam dialog Deploy.
   - Klik Deploy dan salin URL yang berakhir `/exec`. Itulah pautan untuk admin.
10. **Uji.** Buka URL dengan akaun admin: skrin Carian dengan tanda UJIAN. Buka dengan akaun yang tiada dalam whitelist: "Tiada kebenaran".
    **Uji dengan akaun admin kedua** (lihat semakan 1 di bawah). Kemudian ikut [senarai semak](#senarai-semak-persekitaran-sebenar).
11. **Bila sedia untuk guna sebenar:** dalam tab `config`, tukar `MOD` kepada `production`. Import data lama di menu Import. Selepas migrasi, letak satu emel dalam `EMEL_IMPORT` untuk mengunci import.

Selepas kemas kini kod: Deploy > Manage deployments > ikon pensel > Version: **New version** > Deploy. URL `/exec` kekal sama.
Untuk cuba kod terkini tanpa deploy baharu, guna Deploy > Test deployments (URL `/dev`, hanya untuk editor).
Jika skop baharu diminta, run sebarang fungsi dari editor dan benarkan.

**Jika `setupSystem` versi Fasa 0 lama sudah pernah dijalankan:** run versi baharu. Versi lama menggunakan `insertCheckboxes()` yang
menetapkan semua tanda `aktif` kepada FALSE. Versi baharu membaiki keadaan itu (seed semula admin pemilik, bersihkan FALSE berselerak) dan tidak lagi
menyahaktifkan admin bila dijalankan berulang kali.

## Hos di GitHub Pages dan Netlify

Frontend (HTML, CSS, JavaScript) dihos sebagai fail statik. Data dan logik kekal dalam Apps Script dan Google Sheet. Hos statik **tidak menyimpan sebarang data**.

```
Pelayar (GitHub Pages / Netlify)
   | 1. Google Sign-In  ->  ID token (disimpan dalam memori sahaja)
   | 2. fetch POST /exec  { fn, args, token }
   v
Apps Script doPost
   | 3. sahkan token (tokeninfo): aud, iss, emel disahkan, belum luput
   | 4. semak emel dalam admin_whitelist, kemudian jalankan fungsi
   v
Google Sheet / Drive
```

Keselamatan tidak bergantung pada URL `/exec` dirahsiakan. URL itu terbuka, tetapi tanpa token Google yang sah daripada admin dalam whitelist, setiap panggilan ditolak
(fail-closed). Emel hanya datang daripada token yang disahkan, tidak pernah daripada apa yang dihantar klien. Hanya 11 fungsi API boleh dipanggil. Fungsi setup tidak boleh.

### Langkah

1. **Backend.** Ikut [Mula dari awal](#mula-dari-awal-kira-kira-30-minit) langkah 1 hingga 8 (guna `dist/`). Manifest baharu menambah skop `script.external_request`, jadi benarkan semula bila diminta.
2. **OAuth Client ID** (percuma):
   1. https://console.cloud.google.com > cipta project (contoh "Sistem Tatatertib").
   2. APIs & Services > OAuth consent screen > User type **External** > isi nama aplikasi dan emel sokongan. Skop: hanya `openid`, `email`, `profile` (tiada semakan Google diperlukan).
      Publishing status "Testing" hanya membenarkan "Test users" yang awak senaraikan (cukup untuk 4 admin, tambah emel mereka). "In production" membenarkan sesiapa log masuk, tetapi whitelist tetap menghalang mereka.
   3. Credentials > Create credentials > OAuth client ID > **Web application**.
      Authorized JavaScript origins: alamat hos statik anda, contoh `https://annurprosolutions-cell.github.io` dan `https://nama-site.netlify.app` (domain sahaja, tanpa laluan). Tiada redirect URI diperlukan.
   4. Salin **Client ID** (berakhir `.apps.googleusercontent.com`). Ini bukan rahsia.
3. **Letak Client ID dalam Sheet.** Tab `config`, kunci `GOOGLE_CLIENT_ID`. Jika kunci tiada (setup lama), run `setupSystem` sekali lagi untuk menambahnya.
4. **Deploy web app Apps Script** (atau edit deployment sedia ada, Version: New version): Execute as **Me**, Who has access **Anyone**. Salin URL `/exec`.
5. **Isi `docs/config.js`:**
   ```js
   window.APP_CONFIG = {
     apiUrl: "https://script.google.com/macros/s/XXXX/exec",
     clientId: "XXXX.apps.googleusercontent.com"
   };
   ```
   Commit dan push. Fail ini tidak ditimpa oleh `node tools/build-web.js`.
6. **Hos:**
   - **GitHub Pages:** repo Settings > Pages > Source: Deploy from a branch > pilih branch dan folder **/docs** > Save. Alamat: `https://<akaun>.github.io/<repo>/`.
     Pages untuk repo peribadi memerlukan pelan berbayar. GitHub Pages tidak boleh menetapkan header HTTP (hanya CSP melalui tag meta), jadi gunakannya untuk draf.
   - **Netlify:** Add new site > Import from Git > pilih repo. Biarkan build command kosong dan publish directory `docs` (sudah ditetapkan dalam `netlify.toml`, termasuk header keselamatan). Untuk production, Netlify disyorkan.
   Selepas dapat alamat, tambahkannya pada Authorized JavaScript origins (langkah 2.3).
7. Buka alamat hos, log masuk dengan akaun admin.

Selepas mengubah `src/`: `node tools/bundle.js` (untuk Apps Script) dan `node tools/build-web.js` (untuk hos statik), commit semuanya. Ujian gagal jika `dist/` atau `docs/` tidak selaras.

### Perlindungan dalam frontend statik

- CSP (tag meta) melarang skrip inline dan skrip dari domain selain sendiri, Google (log masuk) dan CDN Chart.js. Ujian mengesahkan skrip inline disekat.
- ID token hanya dalam memori: tidak dalam localStorage, sessionStorage, kuki atau URL. Permintaan tiada kuki (`credentials: omit`) dan tiada Referer.
- Token tamat dalam kira-kira 1 jam. Klien memperbaharuinya secara senyap sebelum tamat, dan memaparkan skrin Log masuk jika tidak berjaya.
- Netlify menambah `X-Frame-Options: DENY`, HSTS dan `Referrer-Policy: no-referrer`.

### Perkara yang belum disahkan dalam akaun Google sebenar

1. `fetch` dari domain lain ke `/exec` (corak "permintaan ringkas" tanpa preflight, ikut redirect Apps Script). Corak ini lazim digunakan tetapi belum dicuba terhadap web app awak.
2. Skrin Google Sign-In (One Tap / FedCM) dalam pelayar yang menyekat kuki pihak ketiga. Butang log masuk biasa tetap boleh digunakan.
3. Kuota `UrlFetch` Apps Script. Token disahkan sekali setiap sesi kerana hasilnya dicache sehingga luput (maksimum 50 minit).
4. Kelajuan: setiap panggilan melalui Apps Script (kira-kira 0.5 hingga 2 saat).
5. Data peribadi tetap disimpan dalam Google (Sheet/Drive) sahaja. Pastikan repo tidak mengandungi data sebenar. Hanya kod dan `config.js` (URL dan Client ID) berada di GitHub.

## Tab config

| Kunci | Fungsi |
|-------|--------|
| `TEMPLATE_OPR_ID` | ID dokumen Google Docs template OPR. Diisi `setupOpr()`. Letak ID template rasmi klien di sini jika ada |
| `FOLDER_PDF_ID` | ID folder untuk PDF OPR. Diisi `setupOpr()` |
| `MOD` | `dev` atau `production` |
| `GOOGLE_CLIENT_ID` | OAuth Client ID untuk Cara 2 (GitHub Pages / Netlify). Kosong bermaksud API statik menolak semua panggilan |
| `EMEL_IMPORT` | Emel (asing dengan koma) yang dibenarkan import. Kosong bermaksud semua admin. Selepas migrasi siap, letak satu emel sahaja untuk mengunci |

Tempat letak dalam template OPR: `{{nama}} {{ic}} {{gred}} {{skim}} {{tpt_bertugas}} {{negeri}} {{salahlaku}} {{tahun}}
{{keputusan_tatatertib}} {{tarikh_kuatkuasa}} {{rayuan_tatatertib}} {{status_semasa}} {{tarikh_cetak}}`.
`{{butiran_kes}}` sentiasa dikosongkan walaupun ada dalam template (BSD: butiran kes tidak dipaparkan dalam OPR).

## Dropdown

Negeri (16) ialah senarai tertutup. Gred, skim, salah laku, keputusan tatatertib dan status semasa belum disahkan klien, jadi borang menerima teks bebas
dengan cadangan daripada data sedia ada, dan ejaan yang beza huruf besar/kecil atau ruang disatukan secara automatik.
Bila klien beri senarai rasmi: isi `DROPDOWNS` dalam `src/Config.gs`, tukar `disahkan` kepada `true`, push, dan run `setupSystem()` semula.
Skrin Import memaparkan semua nilai unik daripada fail lama dan membolehkan admin menyatukan variasi sebelum import.

## Ujian automatik

```bash
node test/run.js                 # 100 ujian logic server (Fasa 0 hingga 6, doPost dan token) dan semakan dist/ dan docs/
node test/e2e.js                 # 26 langkah UI untuk Cara 1 dalam Chromium (Playwright dipasang secara global)
node test/e2e-web.js             # 14 langkah UI untuk Cara 2: log masuk Google palsu, doPost sebenar, CSP, token, kuki
SRC_DIR=dist node test/run.js    # suite yang sama terhadap fail gabungan dalam dist/
SRC_DIR=dist node test/e2e.js
node tools/bundle.js             # jana semula dist/ selepas mengubah src/
node tools/build-web.js          # jana semula docs/ (hos statik)
node tools/bundle.js --check     # semak dist/ selaras dengan src/
```

Pilihan untuk `e2e.js`: `CHARTJS_PATH` (salinan `chart.umd.js` untuk menggantikan CDN), `AXE_PATH` (`axe.min.js`, menjalankan semakan aksesibiliti WCAG 2.1 A/AA),
`SHOT_DIR` (folder tangkapan skrin).

## Senarai semak persekitaran sebenar

Mock tidak boleh mengesahkan perkara berikut. Semak semasa Fasa 7:

1. **Emel pelawat dikesan untuk admin kedua (hanya Cara 1; Cara 2 tidak terjejas kerana emel datang daripada token).** `Session.getActiveUser().getEmail()` dengan "Execute as: Me" hanya dipercayai untuk pelawat dalam domain Workspace yang sama.
   Kod ini fail-closed: emel kosong ditolak. Jika admin kedua ditolak walaupun ada dalam whitelist, guna Workspace dengan akses domain, atau tukar ke
   "Execute as: User accessing" dan kongsi Sheet kepada 4 admin sahaja.
2. `setupSystem` tidak memberi amaran zon masa. Buka rekod dengan tarikh kuat kuasa 15/03/2013 dan pastikan Sheet dan sistem sama-sama papar 15/03/2013.
3. IC dengan sifar di depan (contoh `050101145678`) kekal 12 digit dalam Sheet, carian dan import.
4. Cetak OPR: masa jana (sasaran PRD: 10 saat), PDF satu halaman, ruang tandatangan dan cop kosong, fail muncul dalam folder OPR, butiran kes tiada.
   Jika template rasmi klien digunakan, semak susun atur.
5. Muat turun PDF dan "Buka untuk cetak" berfungsi dalam Chrome, Edge dan pelayar telefon (di dalam iframe Apps Script).
6. Chart.js dimuat dalam rangkaian pejabat. Jika CDN disekat, dashboard jatuh kepada bar ringkas dan jadual angka, jumlah tetap betul.
7. Import data sebenar (kira-kira 650 rekod): masa, jumlah sebelum dan selepas sepadan, laporan duplikat.
8. Dua admin menyimpan serentak: yang kedua nampak mesej "sistem sibuk" atau "rekod diubah oleh pengguna lain", tiada data hilang.
9. Admin biasa tidak boleh edit tab `audit_log`, `admin_whitelist` dan `config` terus dalam Sheet.
10. Kuota Apps Script untuk penukaran PDF pada akaun Gmail percuma (TRD seksyen 7).

## Keputusan reka bentuk yang perlu klien tahu

- **IC unik (BSD).** Seorang pegawai hanya boleh ada satu baris. Jika ada pegawai yang sama dengan lebih daripada satu kes, baris kedua ditolak semasa import dan borang.
  Perlu keputusan klien (lihat soalan di bawah).
- **Tiada fungsi padam rekod.** AFD tidak mempunyai aliran padam dan audit_log tidak mempunyai tindakan padam.
- **Import dicatat sebagai `TAMBAH`** dengan butiran bermula `IMPORT:`, supaya nilai `tindakan` kekal seperti BSD.
- **OPR dijana bila admin menekan "Jana PDF"**, bukan semasa skrin dibuka. Satu klik menghasilkan satu fail dan satu baris `CETAK_OPR`.
  Pratonton maklumat dipaparkan sebelum itu.
- **Akses ditolak dicatat sekali seminit bagi setiap emel** supaya log tidak dibanjiri oleh percubaan berulang.
- **Konflik suntingan:** jika dua admin mengedit rekod sama, yang kedua diminta muat semula.
- **Audit log tidak menyimpan nama pegawai.** Skrin audit mencari nama daripada `rekod_id` semasa paparan.
- Baris yang ditaip terus dalam Sheet tanpa `id` diberi `id` secara automatik semasa dibaca, supaya tidak terlepas daripada carian. Laluan yang disokong tetap borang dan import.
- Tab `config` ditambah kunci `MOD` dan `EMEL_IMPORT` (tiada perubahan pada skema tab).

## Soalan terbuka untuk klien

1. Workspace (domain rasmi) atau Gmail peribadi? Menentukan kaedah akses (semakan 1 di atas).
2. Template OPR rasmi dan contoh laporan.
3. Senarai rasmi gred, skim, jenis kesalahan, jenis hukuman dan status.
4. Siapa pemilik akaun Google dan Sheet.
5. Bolehkah seorang pegawai mempunyai lebih daripada satu kes? Jika ya, peraturan IC unik perlu diubah (perubahan skema).
6. Tempoh retention rekod dan jadual backup mingguan.
