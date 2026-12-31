import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { rasioKontras, tumpukWarna } from './kontras.js';

// Berkas tema berakhiran .jsx tetapi tidak berisi JSX; node cukup diberi tahu bahwa isinya modul biasa.
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('./susunTema.js');
const { gayaChip, gayaTautan, gayaTombol, warnaRingkasan } = await import('../apps/guru-lad/ringkasan/gayaRingkasan.js');

const MODE = ['light', 'dark'];
const TEMA = ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME'];
const WARNA = ['primary', 'secondary', 'success', 'error', 'info', 'warning'];
const AMBANG = 4.5;

// Pasangan di bawah ambang yang diterima. Kuncinya persis, supaya pasangan baru yang gagal tetap tertangkap.
const DITERIMA = [
  // Primary bawaan #5E5CE6 diputuskan pemilik tidak berubah: 4,44:1 di latar halaman #f0f0f0.
  /^light (BLUE|AQUA|PURPLE|GREEN|CYAN)_THEME: (tulisan|outlined|chip outlined) primary di default( hover)? /,
  // Info mode gelap diputuskan tetap: 4,46:1 sebagai tulisan langsung di latar tema BLUE. Halaman memang memakai
  // `color="info"`, tetapi pada Chip (termasuk StatPill) dan Alert, yang beralih ke warna teks biasa lewat
  // override tema. Uji ini tidak memeriksa pemakaian baru `info` sebagai Typography atau tautan.
  /^dark BLUE_THEME: tulisan info di (paper|default) /,
];

const huruf = (nama) => nama[0].toUpperCase() + nama.slice(1);

/** Mengubah nilai gaya (`#hex` atau jalur palet) menjadi `#hex`. */
const hex = (tema, nilai) => {
  const hasil = nilai.startsWith('#') ? nilai : nilai.split('.').reduce((o, k) => o[k], tema.palette);
  if (hasil === 'white') return '#ffffff';
  if (/^#[0-9a-f]{3}$/i.test(hasil)) return `#${[...hasil.slice(1)].map((c) => c + c).join('')}`;
  assert.match(hasil, /^#[0-9a-f]{6}$/i, `nilai warna tidak dikenali: ${nilai}`);
  return hasil;
};

/** Semua pasangan [label, tulisan, latar] yang dipakai komponen aktif pada satu tema. */
function pasangan(tema) {
  const p = tema.palette;
  const gaya = (komponen, slot) => tema.components[komponen].styleOverrides[slot] ?? {};
  const warna = (nilai) => hex(tema, nilai === 'white' ? '#ffffff' : nilai);
  const latarHalaman = { paper: warna(p.background.paper), default: warna(p.background.default) };
  const daftar = [];
  const tambah = (label, depan, latar) => daftar.push([label, warna(depan), warna(latar)]);

  for (const c of WARNA) {
    const w = p[c];
    const teks = gaya('MuiButton', `text${huruf(c)}`);
    const garis = gaya('MuiButton', `outlined${huruf(c)}`);

    // Tombol contained, Fab, Badge, Avatar, dan chip isi.
    tambah(`isian ${c}`, w.contrastText, w.main);
    tambah(`isian ${c} hover`, w.contrastText, w.dark);

    // Tombol text.
    tambah(`tombol text ${c}`, teks.color ?? w.main, teks.backgroundColor ?? w.light);
    tambah(`tombol text ${c} hover`, teks['&:hover'].color, teks['&:hover'].backgroundColor);

    // Tombol outlined.
    tambah(`tombol outlined ${c} hover`, garis['&:hover'].color, garis['&:hover'].backgroundColor);

    const chip = gaya('MuiChip', `outlined${huruf(c)}`);
    for (const [namaLatar, latar] of Object.entries(latarHalaman)) {
      const tulisanTombol = garis.color ?? w.main;
      tambah(`outlined ${c} di ${namaLatar}`, tulisanTombol, latar);
      const tulisanChip = chip.color ?? w.main;
      tambah(`chip outlined ${c} di ${namaLatar}`, tulisanChip, latar);
      tambah(`chip outlined ${c} di ${namaLatar} hover`, tulisanChip, tumpukWarna(warna(w.main), latar, p.action.hoverOpacity));
      // Typography, tautan, tab, dan ikon bertulisan. Peringatan tidak dipakai sebagai warna tulisan.
      if (c !== 'warning') tambah(`tulisan ${c} di ${namaLatar}`, w.main, latar);
    }
  }

  for (const c of ['success', 'info', 'warning', 'error']) {
    const w = p[c];
    const standar = gaya('MuiAlert', `standard${huruf(c)}`);
    const garis = gaya('MuiAlert', `outlined${huruf(c)}`);
    const isi = gaya('MuiAlert', `filled${huruf(c)}`);
    tambah(`alert standard ${c}`, standar.color, standar.backgroundColor);
    for (const [namaLatar, latar] of Object.entries(latarHalaman)) {
      tambah(`alert outlined ${c} di ${namaLatar}`, garis.color, latar);
    }
    // MUI memakai `dark` sebagai latar alert isi pada mode gelap.
    tambah(`alert filled ${c}`, isi.color, p.mode === 'dark' ? w.dark : w.main);
  }
  return daftar;
}

for (const mode of MODE) {
  for (const namaTema of TEMA) {
    test(`kontras ${mode} ${namaTema} mencapai ${AMBANG}:1`, () => {
      const tema = susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
      const gagal = pasangan(tema)
        .map(([label, depan, latar]) => ({ label, depan, latar, rasio: rasioKontras(depan, latar) }))
        .filter((x) => x.rasio < AMBANG)
        .map((x) => `${mode} ${namaTema}: ${x.label} ${x.depan}/${x.latar} = ${x.rasio.toFixed(2)}`)
        .filter((pesan) => !DITERIMA.some((pola) => pola.test(pesan)));
      assert.deepEqual(gagal, []);
    });
  }
}

test('tombol dan alert peringatan memakai warna teks tema pada kedua mode, ikonnya tetap amber', () => {
  for (const mode of MODE) {
    const tema = susunTema({ mode, namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' });
    const { MuiButton, MuiAlert, MuiChip, MuiCssBaseline } = tema.components;
    const tulisan = tema.palette.text.primary;
    assert.equal(MuiButton.styleOverrides.textWarning.color, tulisan);
    assert.equal(MuiButton.styleOverrides.outlinedWarning.color, tulisan);
    if (mode === 'light') assert.equal(MuiChip.styleOverrides.outlinedWarning.color, tulisan);
    for (const slot of ['standardWarning', 'outlinedWarning']) {
      assert.equal(MuiAlert.styleOverrides[slot].color, tulisan);
      const aksi = MuiAlert.styleOverrides[slot]['& .MuiAlert-action .MuiButton-root:not(.MuiButton-contained):not(:hover)'];
      assert.equal(aksi.color, tulisan);
    }
    const ikon = MuiCssBaseline.styleOverrides['.MuiAlert-root.MuiAlert-colorWarning:not(.MuiAlert-filled) .MuiAlert-icon'];
    assert.equal(ikon.color, `${tema.palette.warning.main}!important`);
  }
});

test('isian peringatan tetap amber saat hover', () => {
  for (const mode of MODE) {
    const { warning } = susunTema({ mode, namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' }).palette;
    assert.equal(warning.main, '#FFAE1F');
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(warning.dark.slice(i, i + 2), 16));
    assert.ok(r > 200 && g > 130 && g < r && b < 80, `warning.dark ${warning.dark} tidak terlihat amber`);
  }
});

test('tombol, chip, dan tautan LAD terbaca pada setiap tema, termasuk hover', () => {
  const gagal = [];
  for (const mode of MODE) {
    for (const namaTema of TEMA) {
      const tema = susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
      const w = warnaRingkasan(tema);
      const isi = gayaTombol(w, { isi: true });
      const teks = gayaTombol(w);
      const garis = gayaTombol(w, { garis: true });
      const tautan = gayaTautan(w);
      const chip = gayaChip(w, true);
      for (const [label, depan, latar] of [
        ['chip utama', chip.color, chip.bgcolor],
        ['tombol isi', isi.color, isi.bgcolor],
        ['tombol isi hover', isi['&:hover'].color, isi['&:hover'].bgcolor],
        ['tombol teks', teks.color, teks.bgcolor],
        ['tombol teks hover', teks['&:hover'].color, teks['&:hover'].bgcolor],
        ['tombol garis', garis.color, w.kartu],
        ['tombol garis hover', garis['&:hover'].color, garis['&:hover'].bgcolor],
        ['tautan', tautan.color, w.kartu],
        ['tautan hover', tautan['&:hover'].color, w.kartu],
      ]) {
        const rasio = rasioKontras(hex(tema, depan), hex(tema, latar));
        if (rasio < AMBANG) gagal.push(`${mode} ${namaTema}: ${label} ${depan}/${latar} = ${rasio.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(gagal, []);
});

test('di luar tema, warna peringatan tidak dipakai sebagai tulisan dan hex status lama tidak ditulis langsung', () => {
  const akar = new URL('../', import.meta.url);
  const berkas = readdirSync(akar, { recursive: true }).filter(
    (nama) => /\.jsx?$/.test(nama) && !/\.test\.js$|^theme\/|^views\/landing\//.test(nama),
  );
  const terlarang = [
    /#(13DEB9|FFAE1F|FA896B|539BFF)\b/i,
    /<Typography\b[^>]*\bcolor=(\{[^}]*)?["']warning(\.main|\.dark)?["']/,
    /(?<![\w.])color:\s*["']warning\.(main|dark)["']/,
    /\?\s*["']text\.secondary["']\s*:\s*["']warning\./,
  ];
  // Warna ikon saja (bukan tulisan) boleh tetap amber.
  const IKON = new Set([
    "components/dashboard-guru-bk/KelasBinaanCard.jsx",
  ]);
  const temuan = [];
  for (const nama of berkas) {
    const isi = readFileSync(new URL(nama, akar), 'utf8');
    terlarang.forEach((pola, i) => {
      if (i === 2 && IKON.has(nama)) return;
      const cocok = isi.match(pola);
      if (cocok) temuan.push(`${nama}: ${cocok[0]}`);
    });
  }
  assert.ok(berkas.length > 300, 'pemindaian tidak menemukan berkas sumber');
  assert.deepEqual(temuan, []);
});

test('rasio kontras mengikuti WCAG', () => {
  assert.equal(rasioKontras('#000000', '#ffffff').toFixed(1), '21.0');
  assert.equal(rasioKontras('#ffffff', '#ffffff').toFixed(1), '1.0');
});

test('token warning.garis terbaca (>= 4,5:1) di atas latar halaman dan warning.light pada semua tema dan mode', () => {
  const gagal = [];
  for (const mode of MODE) {
    for (const namaTema of TEMA) {
      const { palette: p } = susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
      assert.match(p.warning.garis ?? '', /^#[0-9a-f]{6}$/i, `${mode} ${namaTema}: warning.garis tidak ada`);
      for (const [label, latar] of [
        ['paper', p.background.paper], ['default', p.background.default], ['warning.light', p.warning.light],
      ]) {
        const rasio = rasioKontras(p.warning.garis, latar);
        if (rasio < AMBANG) gagal.push(`${mode} ${namaTema}: garis di ${label} = ${rasio.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(gagal, []);
});

test('warning.garis mode terang bernilai #9A5B00 dan terbaca di atas putih', () => {
  const { palette: p } = susunTema({ mode: 'light', namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' });
  assert.equal(p.warning.garis, '#9A5B00');
  assert.ok(rasioKontras(p.warning.garis, '#ffffff') >= AMBANG);
  assert.ok(rasioKontras(p.warning.garis, p.warning.light) >= AMBANG);
});
