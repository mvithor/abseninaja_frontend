// Penjaga pola kontras di komponen. `kontras.test.js` menguji palet dan override tema; berkas ini membaca sumber
// komponen, karena warna yang dipasangkan sendiri lewat `sx` tidak terlihat dari tema.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { parse } from 'espree';
import { rasioKontras, tumpukWarna } from './kontras.js';

registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('./susunTema.js');
const { warnaRingkasan } = await import('../apps/guru-lad/ringkasan/gayaRingkasan.js');

const akar = new URL('../', import.meta.url);
const parseJsx = (isi) => parse(isi, { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true }, range: true, loc: true });

function telusuri(simpul, kunjungi, leluhur = []) {
  if (!simpul || typeof simpul.type !== 'string') return;
  kunjungi(simpul, leluhur);
  const jalur = [...leluhur, simpul];
  for (const nilai of Object.values(simpul)) {
    for (const anak of Array.isArray(nilai) ? nilai : [nilai]) telusuri(anak, kunjungi, jalur);
  }
}

const sumber = readdirSync(akar, { recursive: true })
  .filter((nama) => /\.jsx?$/.test(nama) && !/\.test\.js$|^theme\/|^views\/landing\//.test(nama))
  .map((nama) => {
    const isi = readFileSync(new URL(nama, akar), 'utf8');
    return { nama, isi, pohon: parseJsx(isi) };
  });

const teks = (berkas, simpul) => (simpul ? berkas.isi.slice(...simpul.range) : '');
const kunci = (properti) => properti.key?.name ?? properti.key?.value;
const cari = (objek, ...nama) => (objek?.type === 'ObjectExpression' ? objek.properties.find((p) => nama.includes(kunci(p))) : undefined);
const LATAR = ['bgcolor', 'backgroundColor', 'background'];
const lokasi = (berkas, simpul) => `${berkas.nama}:${simpul.loc.start.line}`;

/** Menjalankan `periksa` pada semua berkas dan mengumpulkan pesan temuan. */
function pindai(periksa) {
  assert.ok(sumber.length > 300, 'pemindaian tidak menemukan berkas sumber');
  const temuan = [];
  for (const berkas of sumber) {
    telusuri(berkas.pohon, (simpul, leluhur) => periksa({ berkas, simpul, leluhur, lapor: (pesan) => temuan.push(`${lokasi(berkas, simpul)} ${pesan}`) }));
  }
  return temuan;
}

const atribut = (elemen, nama) => elemen.attributes.find((a) => a.name?.name === nama)?.value;
const ekspresi = (nilai) => (nilai?.type === 'JSXExpressionContainer' ? nilai.expression : nilai);

test('isian bertulisan contrastText tidak berganti ke latar muda saat hover tanpa mengganti warna tulisan', () => {
  // Warna `contrastText` dan latar hover menu ini memakai syarat yang sama: latar muda hanya muncul saat
  // tulisannya `text.secondary`.
  const DIKECUALIKAN = new Set(['layouts/full/horizontal/navbar/NavCollapse/NavCollapse.jsx']);
  const temuan = pindai(({ berkas, simpul, lapor }) => {
    if (simpul.type !== 'ObjectExpression' || DIKECUALIKAN.has(berkas.nama)) return;
    const warna = cari(simpul, 'color');
    const hover = cari(simpul, '&:hover')?.value;
    if (!/contrastText/.test(teks(berkas, warna?.value)) || cari(hover, 'color')) return;
    const latar = teks(berkas, cari(hover, ...LATAR)?.value);
    if (/\.light\b/.test(latar)) lapor(`hover ${latar}`);
  });
  assert.deepEqual(temuan, []);
});

test('warna pekat khusus panel tidak dipakai sebagai warna tulisan', () => {
  const temuan = [];
  for (const berkas of sumber.filter((b) => /\bdarken\(/.test(b.isi))) {
    const pekat = new Set(['darken']);
    // Nama yang nilainya berasal dari `darken`, langsung maupun lewat fungsi pembantu.
    telusuri(berkas.pohon, (simpul) => {
      if (simpul.type !== 'VariableDeclarator' || !simpul.init) return;
      if ([...pekat].some((nama) => new RegExp(`\\b${nama}\\(`).test(teks(berkas, simpul.init)))) pekat.add(simpul.id.name);
    });
    telusuri(berkas.pohon, (simpul) => {
      if (simpul.type !== 'Property' || kunci(simpul) !== 'color') return;
      const dipakai = new Set();
      telusuri(simpul.value, (anak, leluhur) => {
        const induk = leluhur.at(-1);
        const namaAnggota = induk?.type === 'MemberExpression' && induk.property === anak && !induk.computed;
        if (anak.type === 'Identifier' && !namaAnggota && pekat.has(anak.name)) dipakai.add(anak.name);
      });
      if (dipakai.size) temuan.push(`${lokasi(berkas, simpul)} color memakai ${[...dipakai].join(', ')}`);
    });
  }
  assert.deepEqual(temuan, []);
});

test('tulisan di atas isian contrastText tidak diredupkan dengan opacity', () => {
  const temuan = pindai(({ berkas, simpul, lapor }) => {
    if (simpul.type !== 'JSXElement') return;
    const warna = cari(ekspresi(atribut(simpul.openingElement, 'sx')), 'color')?.value;
    if (!/contrastText/.test(teks(berkas, warna))) return;
    // Pada warna bersyarat, opacity boleh meredup hanya di cabang yang tidak memakai isian.
    const syarat = warna.type === 'ConditionalExpression' ? teks(berkas, warna.test) : null;
    telusuri(simpul, (anak) => {
      if (anak.type !== 'JSXOpeningElement') return;
      for (const nama of ['sx', 'style']) {
        const opacity = cari(ekspresi(atribut(anak, nama)), 'opacity')?.value;
        if (!opacity || opacity.value === 1) continue;
        const aman = syarat && opacity.type === 'ConditionalExpression' && teks(berkas, opacity.test) === syarat && opacity.consequent.value === 1;
        if (!aman) lapor(`opacity ${teks(berkas, opacity)} di baris ${anak.loc.start.line}`);
      }
    });
  });
  assert.deepEqual(temuan, []);
});

test('tombol isi berlatar gelap tulisan langsung menulis warna teksnya', () => {
  // Pada mode gelap `contrastText` primary gelap, jadi latar gelap yang ditulis langsung butuh warna teks sendiri.
  const TINTA = '#111827';
  const temuan = pindai(({ simpul, lapor }) => {
    if (simpul.type !== 'JSXOpeningElement') return;
    const nama = simpul.name.name ?? '';
    const isian = nama === 'Fab' || (/Button$/.test(nama) && atribut(simpul, 'variant')?.value === 'contained');
    if (!isian) return;
    const gaya = ['sx', 'style'].map((n) => ekspresi(atribut(simpul, n))).filter(Boolean);
    if (gaya.some((g) => cari(g, 'color'))) return;
    const latar = gaya.flatMap((g) => [g, cari(g, '&:hover')?.value])
      .map((g) => cari(g, ...LATAR)?.value?.value)
      .filter((v) => /^#[0-9a-f]{6}$/i.test(v ?? ''));
    const gelap = latar.filter((v) => rasioKontras(TINTA, v) < 4.5);
    if (gelap.length) lapor(`<${nama}> latar ${gelap.join(', ')} tanpa color`);
  });
  assert.deepEqual(temuan, []);
});

test('warning.dark hanya menjadi warna tulisan atau ikon pada mode gelap', () => {
  const temuan = pindai(({ berkas, simpul, lapor }) => {
    if (simpul.type !== 'Property' || kunci(simpul) !== 'color') return;
    telusuri(simpul.value, (anak, leluhur) => {
      const cocok = (anak.type === 'MemberExpression' && /warning\??\.dark$/.test(teks(berkas, anak)))
        || (anak.type === 'Literal' && anak.value === 'warning.dark');
      if (!cocok) return;
      const dijaga = [...leluhur, anak].some((s, i, jalur) => s.type === 'ConditionalExpression'
        && /gelap|dark/i.test(teks(berkas, s.test)) && jalur[i + 1] === s.consequent);
      if (!dijaga) lapor(teks(berkas, simpul));
    });
  });
  assert.deepEqual(temuan, []);
});

test('FormHelperText dan Link tidak memakai warna peringatan sebagai tulisan', () => {
  const temuan = pindai(({ berkas, simpul, lapor }) => {
    if (simpul.type !== 'JSXOpeningElement' || !['FormHelperText', 'Link'].includes(simpul.name.name)) return;
    const warna = [atribut(simpul, 'color'), cari(ekspresi(atribut(simpul, 'sx')), 'color')?.value].map((v) => teks(berkas, v)).join(' ');
    if (/\bwarning\b/.test(warna)) lapor(`<${simpul.name.name}> ${warna.trim()}`);
  });
  assert.deepEqual(temuan, []);
});

test('ikon peringatan banner data tertinggal tidak lebih redup daripada warna lamanya', () => {
  // Warna sebelum palet C pada kedua mode.
  const LAMA = '#AE8E59';
  const berkas = sumber.find((b) => b.nama === 'apps/guru-lad/beranda/BannerTertinggal.jsx');
  let warnaIkon;
  telusuri(berkas.pohon, (simpul) => {
    if (simpul.type !== 'JSXElement' || !simpul.children.some((a) => a.openingElement?.name.name === 'IconAlertTriangle')) return;
    warnaIkon = cari(ekspresi(atribut(simpul.openingElement, 'sx')), 'color')?.value;
  });
  assert.ok(warnaIkon, 'warna ikon peringatan tidak ditemukan');
  // Ekspresi warna dijalankan dengan nama yang sama seperti di komponen.
  const hitung = new Function('tema', 'w', `return ${teks(berkas, warnaIkon)};`);

  for (const mode of ['light', 'dark']) {
    for (const namaTema of ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME']) {
      const tema = susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
      const w = warnaRingkasan(tema);
      const rgba = w.bgPeringatan.match(/^rgba\((\d+),(\d+),(\d+),(\.\d+)\)$/);
      const latar = rgba
        ? tumpukWarna(`#${rgba.slice(1, 4).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`, w.kartu, Number(rgba[4]))
        : w.bgPeringatan;
      const sekarang = rasioKontras(hitung(tema, w), latar);
      const dulu = rasioKontras(LAMA, latar);
      assert.ok(sekarang >= dulu, `${mode} ${namaTema}: ${sekarang.toFixed(2)} di bawah ${dulu.toFixed(2)}`);
    }
  }
});

test('sesi kalender BK lain berisian primer tidak dipudarkan pada mode gelap', () => {
  const berkas = sumber.find((b) => b.nama === 'apps/guru-bk/jadwal/KalenderJadwal.jsx');
  let badan;
  telusuri(berkas.pohon, (simpul) => {
    if (simpul.type === 'VariableDeclarator' && simpul.id.name === 'eventPropGetter') badan = teks(berkas, simpul.init);
  });
  assert.ok(badan, 'eventPropGetter tidak ditemukan');
  for (const namaTema of ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME']) {
    const tema = susunTema({ mode: 'dark', namaTema, borderRadius: 7, direction: 'ltr' });
    // Fungsi gaya dijalankan dengan tema nyata, seperti di komponen.
    const gaya = new Function('theme', `return ${badan};`)(tema)({ resource: { status: { kode: 'terjadwal' }, bisa_ubah: false } }).style;
    const alfa = gaya.opacity ?? 1;
    const latar = tema.palette.background.paper;
    const rasio = rasioKontras(tumpukWarna(gaya.color, latar, alfa), tumpukWarna(gaya.backgroundColor, latar, alfa));
    assert.ok(rasio >= 4.5, `${namaTema}: ${rasio.toFixed(2)}`);
    assert.equal(gaya.borderStyle, 'dashed');
    assert.notEqual(gaya.borderColor, gaya.backgroundColor);
  }
});
