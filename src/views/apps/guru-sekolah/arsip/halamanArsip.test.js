// Sambungan halaman Arsip guru (portal Guru dan Guru Arsip): keadaan layar, pemilih tahun, kelompok semester, dan
// galat sebagian. Hook data diganti tiruan; komponen anak tidak dijalankan.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { susunUnit } from '../../../../apps/guru-sekolah/arsip/arsipGuru.js';

let m;
before(async () => {
  m = await muatModulUji({ halaman: 'src/views/apps/guru-sekolah/arsip/ArsipGuru.jsx' }, {
    tiruan: { 'useArsipGuru$': 'export default () => globalThis.__uji.arsip;' },
  });
});

const TA = { id: 'ta-1', nama: '2026/2027', aktif: true };
const TA_LALU = { id: 'ta-0', nama: '2025/2026', aktif: false };
const rekap = (id, sm, mapel) => ({
  offering_id: id, semester_ajaran_id: `s-${sm}`, semester: sm, nama_mapel: mapel, nama_kelas: 'X-1',
  tersedia: { jurnal: true, absensi: true, nilai: false },
});
const SIAP = (isi = { tahun: [], dipilih: null, butir: [] }) => ({ status: 'siap', isi });
const GALAT = (galat) => ({ status: 'galat', galat });
const arsipDasar = (lebih = {}) => ({
  memuat: false,
  tahun: [TA, TA_LALU],
  tahunId: 'ta-1',
  namaTahun: '2026/2027',
  pilihTahun: () => {},
  sumber: { rekap: SIAP(), ekskul: SIAP(), perangkat: SIAP() },
  unit: susunUnit({ rekap: [rekap('o1', 'ganjil', 'IPA'), rekap('o2', 'genap', 'IPS')] }),
  ditolak: false,
  ulang: () => {},
  ...lebih,
});

const dibuka = [];
after(() => dibuka.forEach((d) => d.bongkar()));

function render(arsip) {
  globalThis.__uji = { arsip, state: { user: { userId: 'u' } } };
  let pohon;
  const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
  dibuka.push(dangkal);
  const semua = (nama) => cariSemua(pohon, (_e, n) => n === nama);
  const catatan = () => cariSemua(pohon, (e) => typeof e.props.className === 'string' && e.props.className.split(' ').includes('gp-note'));
  return { pohon: () => pohon, semua, catatan, dangkal };
}

describe('Arsip guru: keadaan layar', () => {
  it('memuat: rangka, pemilih tahun tetap ada, tanpa semester dan tanpa galat', () => {
    const r = render(arsipDasar({ memuat: true, unit: [] }));
    assert.equal(r.semua('Rangka').length, 1);
    assert.equal(r.semua('KartuSemester').length, 0);
    assert.equal(r.semua('GalatKp').length, 0);
    assert.equal(r.semua('Dropdown').length, 1);
  });

  it('data ada: satu kartu per semester (Genap di atas) dan pemilih tahun memuat label (Aktif)', () => {
    const r = render(arsipDasar());
    assert.deepEqual(r.semua('KartuSemester').map((k) => k.props.kelompok.judul), ['Semester Genap 2026/2027', 'Semester Ganjil 2026/2027']);
    const dd = r.semua('Dropdown')[0].props;
    assert.equal(dd.teks, '2026/2027 (Aktif)');
    assert.deepEqual(dd.opsi.map((o) => [o.nilai, o.teks, o.dipilih]), [['ta-1', '2026/2027 (Aktif)', true], ['ta-0', '2025/2026', false]]);
    assert.equal(r.catatan().length, 0);
  });

  it('pilihan tahun diteruskan ke hook', () => {
    const dipilih = [];
    const r = render(arsipDasar({ pilihTahun: (id) => dipilih.push(id) }));
    r.semua('Dropdown')[0].props.onPilih('ta-0');
    assert.deepEqual(dipilih, ['ta-0']);
  });

  it('tahun yang sudah berakhir: catatan berkas tidak berubah lagi', () => {
    const r = render(arsipDasar({ tahunId: 'ta-0', namaTahun: '2025/2026' }));
    assert.equal(r.semua('CatatanTahunLalu').length, 1);
    assert.equal(r.semua('CatatanTahunLalu')[0].props.nama, '2025/2026');
  });

  it('tanpa tahun sama sekali: keadaan kosong, tanpa pemilih dan tanpa galat', () => {
    const r = render(arsipDasar({ tahun: [], tahunId: null, namaTahun: '', unit: [] }));
    assert.equal(r.semua('Kosong')[0].props.judul, 'Belum ada arsip');
    assert.equal(r.semua('Dropdown').length, 0);
    assert.equal(r.semua('GalatKp').length, 0);
  });

  it('tahun tanpa berkas: keadaan kosong, pemilih tetap ada', () => {
    const r = render(arsipDasar({ unit: [] }));
    assert.equal(r.semua('Kosong')[0].props.judul, 'Belum ada berkas');
    assert.equal(r.semua('Dropdown').length, 1);
  });
});

describe('Arsip guru: galat', () => {
  const semuaGalat = (galat) => ({ rekap: GALAT(galat), ekskul: GALAT(galat), perangkat: GALAT(galat) });

  it('semua sumber gagal 429: pesan dengan detik dan tombol coba lagi dikunci selama jeda', () => {
    const galat = { jenis: 'batas_laju', pesan: 'Terlalu banyak permintaan. Coba lagi dalam 12 detik.', detik: 12, bisaCobaLagi: true };
    const r = render(arsipDasar({ sumber: semuaGalat(galat), unit: [] }));
    const g = r.semua('GalatKp')[0].props;
    assert.equal(g.judul, 'Arsip belum bisa dimuat');
    assert.match(g.pesan, /12 detik/);
    assert.equal(typeof g.onUlang, 'function');
  });

  it('semua sumber gagal 403: ditolak, tanpa tombol coba lagi', () => {
    const galat = { jenis: 'ditolak', pesan: 'Akses ke Arsip ditolak.', bisaCobaLagi: false };
    const r = render(arsipDasar({ sumber: semuaGalat(galat), unit: [], ditolak: true }));
    const g = r.semua('GalatKp')[0].props;
    assert.equal(g.pesan, 'Akses ke Arsip ditolak.');
    assert.equal(g.onUlang, undefined);
  });

  it('403 pada satu sumber saja tetap ditolak seluruh halaman (akses dicabut)', () => {
    const galat = { jenis: 'ditolak', pesan: 'Akses ke Arsip ditolak.', bisaCobaLagi: false };
    const r = render(arsipDasar({ sumber: { rekap: GALAT(galat), ekskul: SIAP(), perangkat: SIAP() }, ditolak: true }));
    assert.equal(r.semua('GalatKp').length, 1);
    assert.equal(r.semua('KartuSemester').length, 0);
  });

  it('sebagian sumber gagal: kartu sumber lain tetap tampil dan catatan menyebut bagian yang gagal', () => {
    const galat = { jenis: 'sibuk', pesan: 'Layanan sedang sibuk. Coba lagi dalam 30 detik.', detik: 30, bisaCobaLagi: true };
    const r = render(arsipDasar({ sumber: { rekap: SIAP(), ekskul: SIAP(), perangkat: GALAT(galat) } }));
    assert.equal(r.semua('KartuSemester').length, 2);
    assert.equal(r.semua('GalatKp').length, 0);
    const teks = teksPohon(r.catatan()[0]);
    assert.match(teks, /Perangkat ajar belum bisa dimuat/);
    assert.match(teks, /Layanan sedang sibuk/);
  });

  it('galat umum: tombol coba lagi memanggil ulang', () => {
    let dipanggil = 0;
    const galat = { jenis: 'umum', pesan: 'Arsip gagal dimuat. Coba lagi beberapa saat lagi.', bisaCobaLagi: true };
    const r = render(arsipDasar({ sumber: semuaGalat(galat), unit: [], ulang: () => { dipanggil += 1; } }));
    r.semua('GalatKp')[0].props.onUlang();
    assert.equal(dipanggil, 1);
  });
});
