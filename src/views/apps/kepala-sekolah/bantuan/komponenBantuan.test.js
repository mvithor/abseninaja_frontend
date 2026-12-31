// Komponen Bantuan (K3-C): teks dari server, bagian kosong tidak tampil, kata cari disorot. Data contoh hanya di berkas uji ini.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { susunBantuan } from '../../../../apps/kepala-sekolah/aturanBantuan.js';

let m;
before(async () => {
  m = await muatModulUji({
    kelompok: 'src/views/apps/kepala-sekolah/bantuan/KelompokBantuan.jsx',
    daftarIsi: 'src/views/apps/kepala-sekolah/bantuan/DaftarIsiBantuan.jsx',
  });
});

const { kelompok } = susunBantuan({
  data: {
    kelompok: [
      {
        kunci: 'angka', judul: 'Arti setiap angka', deskripsi: 'Apa arti tiap angka.',
        butir: [
          { kunci: 'a', judul: 'Status hari', arti: 'Hari masuk atau libur.', rumus: 'Kalender sekolah', sumber: 'Kalender', catatan: 'Libur nasional ikut.' },
          { kunci: 'b', judul: 'Murid hadir', arti: 'Murid yang hadir.', rumus: null, sumber: null, catatan: null },
        ],
      },
    ],
  },
});

const kelas = (pohon, nama) => cariSemua(pohon, (el) => String(el.props?.className ?? '').split(' ').includes(nama));

describe('KelompokBantuan', () => {
  it('judul dan deskripsi kelompok, artikel per butir dengan id tetap', () => {
    const r = renderDangkal(m.kelompok.default, { kelompok, kata: '' });
    const pohon = r.render();
    const seksi = kelas(pohon, 'hb-sec');
    assert.equal(seksi.length, 1);
    assert.equal(seksi[0].props.id, 'hb-g-angka');
    assert.equal(teksPohon(cariSemua(pohon, (el) => el.type === 'h2')[0]), 'Arti setiap angka');
    assert.equal(teksPohon(kelas(pohon, 'kx-sb')[0]), 'Apa arti tiap angka.');
    const artikel = cariSemua(pohon, (el) => el.type === 'article');
    assert.deepEqual(artikel.map((a) => a.props.id), ['hb-e-angka-a', 'hb-e-angka-b']);
    r.bongkar();
  });

  it('butir lengkap: sumber, arti, rumus, catatan; butir tanpa sumber, rumus, catatan hanya arti', () => {
    const r = renderDangkal(m.kelompok.default, { kelompok, kata: '' });
    const [satu, dua] = cariSemua(r.render(), (el) => el.type === 'article');
    assert.equal(teksPohon(kelas(satu, 'hb-meta')[0]), 'Sumber dataKalender');
    assert.deepEqual(cariSemua(satu, (el) => el.type === 'p').map(teksPohon), ['Hari masuk atau libur.', 'Rumus: Kalender sekolah', 'Libur nasional ikut.']);
    assert.equal(kelas(dua, 'hb-meta').length, 0);
    assert.deepEqual(cariSemua(dua, (el) => el.type === 'p').map(teksPohon), ['Murid yang hadir.']);
    r.bongkar();
  });

  it('kata cari disorot dengan mark pada judul dan arti', () => {
    const r = renderDangkal(m.kelompok.default, { kelompok, kata: 'hari' });
    const tanda = cariSemua(r.render(), (el) => el.type === 'mark').map(teksPohon);
    assert.ok(tanda.length >= 2);
    assert.ok(tanda.every((t) => t.toLowerCase() === 'hari'));
    r.bongkar();
  });
});

describe('DaftarIsiBantuan', () => {
  it('tautan per butir menurut kelompok, tanpa tombol laporan', () => {
    // Efek pemantau gulir berjalan di harness; peramban tiruan secukupnya.
    globalThis.document = { getElementById: () => null };
    globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    const r = renderDangkal(m.daftarIsi.default, { kelompok, kata: '' });
    const pohon = r.render();
    const tautan = cariSemua(pohon, (el) => el.type === 'a');
    assert.deepEqual(tautan.map((a) => [a.props.href, teksPohon(a)]), [['#hb-e-angka-a', 'Status hari'], ['#hb-e-angka-b', 'Murid hadir']]);
    assert.equal(kelas(pohon, 'g').length, 1);
    assert.equal(teksPohon(kelas(pohon, 'g')[0]), 'Arti setiap angka');
    assert.equal(cariSemua(pohon, (el) => el.type === 'button').length, 0);
    r.bongkar();
    delete globalThis.document;
    delete globalThis.window;
  });
});
