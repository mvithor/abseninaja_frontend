// Ekskul orang tua: pembentukan data dan sambungan halaman (anak terpilih, sekolah berbeda, dan label prestasi).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { bedaSekolah, medali, prestasiPerTahun, saringKatalog, teksHari, teksJadwal, teksLatihan } from './dataEkskul.js';

const jadwal = (hari, mulai = '15:30:00', selesai = '17:00:00') => ({ hari, jam_mulai: mulai, jam_selesai: selesai });

describe('data ekskul', () => {
  it('jadwal dibaca sebagai kalimat', () => {
    assert.equal(teksHari([jadwal('Rabu'), jadwal('Sabtu')]), 'Rabu dan Sabtu');
    assert.equal(teksHari([]), 'Jadwal belum diatur');
    assert.equal(teksJadwal([jadwal('Rabu')]), 'Rabu, 15.30–17.00');
  });

  it('hari latihan yang jatuh hari ini disebut', () => {
    assert.equal(teksLatihan([jadwal('Rabu'), jadwal('Sabtu')], 'Sabtu'), 'Latihan hari ini, 15.30');
    assert.equal(teksLatihan([jadwal('Rabu')], 'Kamis'), 'Rabu, 15.30–17.00');
  });

  it('saring hari dan cari pembina', () => {
    const daftar = [
      { nama_ekskul: 'Pramuka', pembina: ['Kak Dimas'], jadwal: [jadwal('Senin')] },
      { nama_ekskul: 'PMR', pembina: ['Bu Sari'], jadwal: [jadwal('Kamis')] },
    ];
    assert.deepEqual(saringKatalog(daftar, { cari: 'dimas' }).map((e) => e.nama_ekskul), ['Pramuka']);
    assert.deepEqual(saringKatalog(daftar, { hariIni: 'Kamis' }).map((e) => e.nama_ekskul), ['PMR']);
  });

  it('prestasi per tahun terbaru dulu, tanpa tanggal di akhir; medali dari kode', () => {
    const grup = prestasiPerTahun([{ id: 1, tanggal: '2025-01-01' }, { id: 2 }, { id: 3, tanggal: '2026-10-03' }]);
    assert.deepEqual(grup.map(([t]) => t), [2026, 2025, 'Tanpa tanggal']);
    assert.deepEqual(medali('JUARA_2'), { kelas: 'm2', ikon: 'medali' });
    assert.deepEqual(medali('FINALIS'), { kelas: 'm0', ikon: 'pita' });
  });

  it('anak di sekolah lain dikenali', () => {
    const a = (sekolah) => ({ siswa: { sekolah } });
    assert.equal(bedaSekolah(a('B'), [a('A')]), true);
    assert.equal(bedaSekolah(a('A'), [a('A')]), false);
  });
});

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    halaman: 'src/views/apps/wali/EkskulWali.jsx',
    rincian: 'src/apps/wali/ekskul/RincianEkskul.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' });",
      'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
      'wali-mobile/useMobileWali$': `
        export const useNamaAnakBeranda = () => ({ data: { data: [] } });
        export const useEkskulAnak = () => globalThis.__uji.anak;
        export const useKatalogEkskul = () => globalThis.__uji.katalog;`,
    },
  });
});

const anak = (id, nama, sekolah, ekskul) => ({
  siswa: { id, nama, kelas: `X ${id}`, sekolah },
  terdaftar: Boolean(ekskul), status: 'disetujui', is_approved: true,
  ...(ekskul ? { ekskul, jadwal: [jadwal('Senin')], pembina: ['Kak Dimas'], anggota: [{ id: 'm1', nama: 'Bima' }] } : {}),
});
const PRAMUKA = { id: 'e1', nama_ekskul: 'Pramuka' };
const KATALOG = { data: { daftar_ekskul: [{ ...PRAMUKA, deskripsi: 'Kepramukaan', jadwal: [] }], semester: { semester: 'ganjil' } } };

// Isi halaman saat data ada: children KeadaanPantau terluar.
const buka = (daftar, url = '') => {
  globalThis.__uji = { anak: { data: { anak: daftar } }, katalog: KATALOG, searchParams: [new URLSearchParams(url), () => {}] };
  const pohon = renderDangkal(m.halaman.default).render();
  return cariSemua(pohon, (el, n) => n === 'KeadaanPantau')[0].props.children();
};
const diikuti = (isi) => cariSemua(isi, (el, n) => n === 'KartuDiikuti')[0];

describe('EkskulWali', () => {
  const daftar = [anak('r', 'Raka Mahendra', 'SMK A', PRAMUKA), anak('s', 'Salsa', 'SMK A'), anak('t', 'Tia', 'SMK B')];

  it('kartu dan keterangan mengikuti anak terpilih', () => {
    const raka = buka(daftar);
    assert.equal(diikuti(raka).props.ekskul.nama_ekskul, 'Pramuka');
    assert.equal(diikuti(raka).props.ekskul.deskripsi, 'Kepramukaan');
    const salsa = buka(daftar, 'anak=s');
    assert.equal(diikuti(salsa), undefined);
    assert.equal(cariSemua(salsa, (el, n) => n === 'Kosong')[0].props.judul, 'Salsa belum ikut ekskul semester ini');
  });

  it('anak di sekolah lain: tidak menampilkan katalog sekolah lain', () => {
    const tia = buka(daftar, 'anak=t');
    assert.equal(cariSemua(tia, (el, n) => n === 'Jelajah').length, 0);
    assert.match(teksPohon(tia), /tanyakan ke SMK B/);
  });

  it('rincian: prestasi tampil sebagai kata, anggota hanya untuk ekskul yang diikuti', () => {
    const e = { ...PRAMUKA, jadwal: [jadwal('Senin')], pembina: [], prestasi: [{ id: 'p', nama_prestasi: 'Kemah', peringkat: 'JUARA_1', tingkat: 'KABUPATEN', tanggal: '2026-08-17' }] };
    const gambar = (ikut) => {
      const dialog = renderDangkal(m.rincian.default, { e, ikut, onTutup: () => {} }).render();
      const linimasa = cariSemua(dialog, (el) => namaElemen(el) === 'LinimasaPrestasi')[0];
      return { dialog, linimasa: renderDangkal(linimasa.type, linimasa.props).render() };
    };
    const { dialog, linimasa } = gambar(undefined);
    assert.match(teksPohon(linimasa), /Juara 1 · Tingkat Kabupaten/);
    assert.doesNotMatch(teksPohon(linimasa), /JUARA_1|KABUPATEN/);
    assert.doesNotMatch(teksPohon(dialog), /Teman satu ekskul/);
    assert.match(teksPohon(gambar({ nama: 'Raka', disetujui: true, anggota: [{ id: 'm', nama: 'Bima' }] }).dialog), /Teman satu ekskul.*Bima/);
  });

  it('rincian: server yang mengirim jumlah anggota tidak menulis anak sendiri sebagai teman', () => {
    const ikut = { nama: 'Raka', disetujui: true, anggota: [{ id: 'r', nama: 'Raka' }], jumlah: 12 };
    const teks = teksPohon(renderDangkal(m.rincian.default, { e: PRAMUKA, ikut, onTutup: () => {} }).render());
    assert.match(teks, /Anggota12 murid/);
    assert.doesNotMatch(teks, /Teman satu ekskul/);
  });
});
