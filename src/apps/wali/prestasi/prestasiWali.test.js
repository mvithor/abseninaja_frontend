// Prestasi orang tua: label kode, pembentukan data, dan sambungan galeri, rincian, serta rekap dengan server tiruan.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { anakTerlibat, kataCari, label, tautanAman, tingkatTertinggi } from './dataPrestasi.js';

describe('data prestasi', () => {
  it('kode tampil sebagai kata wajar; kata biasa dibiarkan', () => {
    assert.equal(label('JUARA_2'), 'Juara 2');
    assert.equal(label('HARAPAN_1'), 'Harapan 1');
    assert.equal(label('KABUPATEN'), 'Kabupaten');
    assert.equal(label('NON_AKADEMIK'), 'Non-akademik');
    assert.equal(label('REGU'), 'Kelompok');
    assert.equal(label('Juara 1'), 'Juara 1');
    assert.equal(label(''), '');
  });

  it('tingkat tertinggi dari kode', () => {
    assert.equal(tingkatTertinggi([{ tingkat: 'KOTA' }, { tingkat: 'PROVINSI' }, { tingkat: 'SEKOLAH' }]), 'Provinsi');
    assert.equal(tingkatTertinggi([]), '');
  });

  it('nama anak hanya untuk anak yang tercantum sebagai anggota', () => {
    const anak = [{ siswa_id: 'r', nama_siswa: 'Raka' }, { siswa_id: 's', nama_siswa: 'Salsa' }];
    assert.deepEqual(anakTerlibat({ anggota_preview: [{ siswa_id: 's' }, { siswa_id: 'x' }] }, anak), ['Salsa']);
    assert.deepEqual(anakTerlibat({}, anak), []);
  });

  it('pencarian "juara 2" menjangkau kode JUARA_2; tautan bukan web ditolak', () => {
    assert.equal(kataCari('juara 2'), 'juara_2');
    assert.equal(kataCari(' olimpiade '), 'olimpiade');
    assert.equal(tautanAman('javascript:alert(1)'), '');
    assert.equal(tautanAman('https://x.test/a.pdf'), 'https://x.test/a.pdf');
  });
});

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    halaman: 'src/views/apps/wali/PrestasiWali.jsx',
    kartu: 'src/apps/wali/prestasi/KartuPrestasi.jsx',
    rincian: 'src/apps/wali/prestasi/RincianPrestasi.jsx',
    ringkasan: 'src/apps/wali/prestasi/Ringkasan.jsx',
    rekap: 'src/apps/wali/prestasi/DialogRekap.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.ambil(...a) };',
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' });",
      'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
      'wali-mobile/useMobileWali$': `
        export const useJumlahPrestasi = () => ({ data: { AKADEMIK: 1, NON_AKADEMIK: 0 } });
        export const useNamaAnakBeranda = () => ({ data: { data: [] } });
        export const useOpsiNilai = () => ({});
        export const usePrestasi = (p) => { globalThis.__uji.param.push(p); return { data: { data: [], meta: { total: 0 } } }; };
        export const usePrestasiDetail = () => ({});`,
      'dasbor/Info$': 'export default function Info() { return null; }',
    },
  });
});

const PRESTASI = {
  id: 'p1', nama_prestasi: 'Lomba Robot', peringkat: 'JUARA_2', tingkat: 'PROVINSI', kategori_sifat: 'NON_AKADEMIK', kategori_bidang: 'TEKNOLOGI',
  jenis_peserta: 'REGU', penyelenggara: 'Dinas', tanggal_pencapaian: '2026-10-03', bukti_sertifikat_url: 'https://x.test/s.pdf', anggota_total: 4,
  anggota: [{ siswa_id: 'r', nama_siswa: 'Raka' }, { siswa_id: 'x', nama_siswa: 'Bima' }],
};

// Teks seluruh pohon, termasuk yang ada di prop.
const semuaTeks = (pohon) => cariSemua(pohon, () => true).map((el) => (typeof el.props.children === 'string' ? el.props.children : teksPohon(el))).join(' | ');

describe('galeri dan rincian', () => {
  it('kartu menulis peringkat, tingkat, dan jenis sebagai kata', () => {
    const pohon = renderDangkal(m.kartu.default, { p: PRESTASI, onRincian: () => {}, onSertifikat: () => {} }).render();
    const teks = semuaTeks(pohon);
    assert.match(teks, /Juara 2 · Provinsi/);
    assert.match(teks, /Non-akademik/);
    assert.doesNotMatch(teks, /JUARA_2|PROVINSI|NON_AKADEMIK/);
  });

  it('rincian: REGU ditulis Kelompok dengan jumlah, tanpa kode', () => {
    const pohon = renderDangkal(m.rincian.IsiRincian, { p: PRESTASI, daftarAnak: [{ siswa_id: 'r', nama_siswa: 'Raka' }], onSertifikat: () => {} }).render();
    const teks = semuaTeks(pohon);
    assert.match(teks, /Kelompok, 4 murid/);
    assert.match(teks, /Teknologi/);
    assert.match(teks, /bersama 3 murid lain/);
    assert.match(teks, /Bima/);
    assert.doesNotMatch(teks, /JUARA_2|REGU|TEKNOLOGI/);
  });

  it('ringkasan: tingkat tertinggi hanya bila daftar lengkap', () => {
    const gambar = (daftar) => {
      const pohon = renderDangkal(m.ringkasan.default, { jumlah: { AKADEMIK: 1, NON_AKADEMIK: 1 }, daftar }).render();
      return cariSemua(pohon, (el) => namaElemen(el) === 'Kotak').map((el) => el.props.judul);
    };
    assert.deepEqual(gambar([PRESTASI]), ['Prestasi tercatat', 'Akademik']);
    assert.deepEqual(gambar([PRESTASI, PRESTASI]), ['Prestasi tercatat', 'Akademik', 'Tingkat tertinggi']);
  });

  it('rekap meminta satu halaman sampai batas server, hanya saat dibuka', () => {
    globalThis.__uji.param = [];
    renderDangkal(m.rekap.default, { onTutup: () => {} });
    assert.deepEqual(globalThis.__uji.param, [{ jenis: 'SEMUA', page: 1, q: '', limit: 50 }]);
  });

  it('halaman tanpa saringan: daftar dan ringkasan memakai parameter yang sama (tanpa permintaan tambahan)', () => {
    globalThis.__uji = { param: [], searchParams: [new URLSearchParams('q=juara 2'), () => {}] };
    renderDangkal(m.halaman.default);
    assert.equal(globalThis.__uji.param[0].q, 'juara_2');
    globalThis.__uji = { param: [] };
    renderDangkal(m.halaman.default);
    assert.deepEqual(globalThis.__uji.param[0], globalThis.__uji.param[1]);
  });
});

describe('cetak rekap dengan kop sekolah', () => {
  const jendelaAsli = globalThis.window;
  let dicetak;
  let diminta;
  beforeEach(() => {
    dicetak = 0;
    diminta = [];
    globalThis.window = { print: () => { dicetak += 1; } };
  });
  afterEach(() => {
    if (jendelaAsli === undefined) delete globalThis.window; else globalThis.window = jendelaAsli;
  });

  const tunggu = async () => { for (let i = 0; i < 4; i += 1) await giliranBerikut(); };
  const pasang = (props, jawab) => {
    globalThis.__uji = { param: [], ambil: async (url) => { diminta.push(url); return jawab(); } };
    const h = renderDangkal(m.rekap.default, { onTutup: () => {}, ...props });
    const tekan = () => cariSemua(h.render(), (el) => el.type === 'button' && el.props.className === 'btn-p')[0].props.onClick();
    const kop = () => cariSemua(h.render(), (el) => el.props.className === 'kopc')[0];
    return { h, tekan, kop };
  };
  const satuAnak = { anak: { fitur: true, siswaId: 's-1' }, daftarAnak: [{ siswa_id: 's-1', nama_siswa: 'Raka' }] };

  it('membuka dialog tidak meminta kop; satu cetak satu permintaan, lalu dicetak dengan kop', async () => {
    const d = pasang(satuAnak, () => ({ data: { data: { baris: ['SMA UJI', 'SMA UJI'], logo: null } } }));
    assert.deepEqual(diminta, []);
    d.tekan();
    await tunggu();
    assert.equal(teksPohon(d.kop()), 'SMA UJISMA UJI');
    await tunggu();
    assert.equal(dicetak, 1);
    assert.deepEqual(diminta, ['/api/v1/wali/anak/s-1/kop-sekolah']);
  });

  it('gagal ambil kop: tetap dicetak, tanpa kop', async () => {
    const d = pasang(satuAnak, () => { throw new Error('putus'); });
    d.tekan();
    await tunggu();
    assert.equal(d.kop(), undefined);
    await tunggu();
    assert.equal(dicetak, 1);
  });

  it('server lama dengan satu anak memakai id anak itu; beberapa anak sekaligus dicetak tanpa permintaan', async () => {
    const lama = { fitur: false, siswaId: null };
    const satu = pasang({ anak: lama, daftarAnak: [{ siswa_id: 'r', nama_siswa: 'Raka' }] }, () => ({ data: {} }));
    satu.tekan();
    await tunggu();
    assert.deepEqual(diminta, ['/api/v1/wali/anak/r/kop-sekolah']);
    diminta = [];
    dicetak = 0;
    const dua = pasang({ anak: lama, daftarAnak: [{ siswa_id: 'r' }, { siswa_id: 's' }] }, () => ({ data: {} }));
    dua.tekan();
    assert.equal(dicetak, 1);
    assert.deepEqual(diminta, []);
  });

  it('dialog ditutup selagi menunggu kop: tidak mencetak', async () => {
    let selesaikan;
    const d = pasang(satuAnak, () => new Promise((selesai) => { selesaikan = selesai; }));
    d.tekan();
    await tunggu();
    d.h.bongkar();
    selesaikan({ data: {} });
    await tunggu();
    assert.equal(dicetak, 0);
  });
});
