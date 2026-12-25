// Halaman Nilai orang tua: pembentukan data dan sambungan tampilan dengan jawaban server tiruan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { asalTugas, judulPenilaian, ringkasNilai, semesterData, tandaNilai, urutkanNilai } from './dataNilai.js';

const baris = (nama, nilai, keterangan, kkm = 75) => ({ offering_id: nama, mata_pelajaran: nama, kkm, nilai, keterangan });
const CONTOH = [baris('Matematika', 70, 'Tidak Lulus'), baris('IPA', 90, 'Lulus'), baris('PJOK', null, '-', null), baris('Seni', 81, '-', null)];

describe('data nilai', () => {
  it('ringkasan hanya menghitung yang bernilai', () => {
    assert.deepEqual(ringkasNilai(CONTOH), { total: 4, terisi: 3, rata: 80, tercapai: 1, dibawah: 1 });
    assert.equal(ringkasNilai([baris('x', null, '-')]).rata, null);
  });

  it('nilai tanpa KKTP tidak disebut belum ada nilai', () => {
    assert.equal(tandaNilai(CONTOH[3]).label, 'KKTP belum diatur');
    assert.equal(tandaNilai(CONTOH[2]).label, 'Belum ada nilai');
    assert.equal(tandaNilai(CONTOH[0]).label, 'Di bawah KKTP');
    assert.equal(tandaNilai(CONTOH[1]).label, 'Tercapai');
  });

  it('urut terendah: yang belum bernilai di akhir, daftar asli tidak berubah', () => {
    assert.deepEqual(urutkanNilai(CONTOH, 'rendah').map((r) => r.mata_pelajaran), ['Matematika', 'Seni', 'IPA', 'PJOK']);
    assert.equal(urutkanNilai(CONTOH, 'mapel'), CONTOH);
    assert.equal(CONTOH[0].mata_pelajaran, 'Matematika');
  });

  it('semester dan judul mengikuti data yang tampil', () => {
    const opsi = { semester: { ganjil: { id: 'a' }, genap: { id: 'b' } } };
    assert.equal(semesterData(opsi, 'b', 'ganjil'), 'genap');
    assert.equal(semesterData(opsi, undefined, 'ganjil'), 'ganjil');
    assert.equal(judulPenilaian('Praktik', { butuh_posisi: true, posisi_dipilih: 2 }), 'Praktik ke-2');
    assert.equal(judulPenilaian('PTS', { butuh_posisi: false }), 'PTS');
  });
});

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    halaman: 'src/views/apps/wali/NilaiWali.jsx',
    isi: 'src/apps/wali/nilai/IsiNilai.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' });",
      'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
      'wali-mobile/useMobileWali$': `
        export const useOpsiNilai = () => globalThis.__uji.opsi;
        export const useNamaAnakBeranda = () => globalThis.__uji.anak;
        export const useNilai = (p) => { globalThis.__uji.param = p; return globalThis.__uji.nilai; };`,
      'dasbor/Info$': 'export default function Info() { return null; }',
    },
  });
});

const OPSI = { data: { data: { kelas: { nama_kelas: 'X TKJ 1' }, tahun_ajaran: { tahun_ajaran: '2026/2027' }, semester: { ganjil: { id: 'g1' }, genap: { id: 'g2' } }, semester_aktif: { semester: 'genap' } } } };
const perluas = (el) => renderDangkal(el.type, el.props).render();
const halaman = ({ anak = 1, nilai }) => {
  globalThis.__uji = { opsi: OPSI, anak: { data: { data: Array.from({ length: anak }, (_, i) => ({ siswa_id: i })) } }, nilai };
  return renderDangkal(m.halaman.default).render();
};
// Keadaan berlapis: opsi dulu, lalu isi nilai.
const dalam = (pohon) => {
  const luar = cariSemua(pohon, (el, n) => n === 'KeadaanPantau')[0];
  const isi = luar.props.children();
  return { isi, kueri: cariSemua(isi, (el, n) => n === 'KeadaanPantau')[0] };
};

describe('NilaiWali', () => {
  it('meminta semester aktif dan tidak menambah permintaan', () => {
    halaman({ nilai: {} });
    assert.deepEqual(globalThis.__uji.param, { kategori: 'TUGAS_HARIAN', semester: 'genap', posisi: 1 });
  });

  it('dua anak atau lebih: diberi tahu nilai ini milik kelas mana', () => {
    const { isi } = dalam(halaman({ anak: 2, nilai: {} }));
    assert.match(teksPohon(isi), /Nilai ini untuk anak di kelas X TKJ 1/);
    assert.doesNotMatch(teksPohon(dalam(halaman({ anak: 1, nilai: {} })).isi), /Nilai ini untuk anak/);
  });

  it('judul memakai jenis penilaian milik data lama yang masih tampil, dan diredupkan', () => {
    const data = { meta: { kategori: 'PTS', semester_ajaran_id: 'g1', butuh_posisi: false }, data: CONTOH };
    const { kueri } = dalam(halaman({ nilai: { data, isPlaceholderData: true } }));
    const isi = kueri.props.children(data);
    assert.equal(isi.props.kategori, 'PTS');
    assert.equal(isi.props.semester, 'ganjil');
    assert.equal(isi.props.redup, true);
  });

  it('semua mapel belum bernilai dianggap kosong', () => {
    const { kueri } = dalam(halaman({ nilai: {} }));
    assert.equal(kueri.props.kosong({ data: [baris('x', null, '-')] }), true);
    assert.equal(kueri.props.kosong({ data: CONTOH }), false);
  });

  it('pesan kosong menyebut nomor penilaian yang dipilih bila nomornya lebih dari satu', () => {
    const judul = (meta) => dalam(halaman({ nilai: { data: { meta, data: [] } } })).kueri.props.judulKosong;
    const harian = { kategori: 'TUGAS_HARIAN', butuh_posisi: true, posisi_dipilih: 4, max_posisi: 5 };
    assert.equal(judul(harian), 'Belum ada nilai Tugas Harian ke-4 di semester genap');
    // Tanpa pemilih nomor, pesannya tetap soal seluruh semester.
    assert.equal(judul({ ...harian, posisi_dipilih: 1, max_posisi: 1 }), 'Belum ada nilai Tugas Harian di semester genap');
    assert.equal(judul({ kategori: 'PTS', butuh_posisi: false }), 'Belum ada nilai PTS di semester genap');
  });

  it('tabel dan kartu memakai istilah KKTP, bukan Lulus/KKM', () => {
    const pohon = renderDangkal(m.isi.default, {
      hasil: { meta: {}, data: CONTOH }, kategori: 'Praktik', semester: 'ganjil', urut: 'mapel', onUrut: () => {},
    }).render();
    const tanda = cariSemua(pohon, (el) => namaElemen(el) === 'TandaNilai').map((el) => teksPohon(perluas(el)));
    assert.equal(tanda.length, CONTOH.length * 2);
    assert.ok(tanda.includes('Di bawah KKTP'));
    assert.doesNotMatch(teksPohon(pohon), /Lulus|KKM/);
    assert.match(teksPohon(pohon), /KKTP/);
  });
});

describe('NilaiWali: Proyek dan susulan (NW-12)', () => {
  const tabKategori = (isi) => cariSemua(isi, (el, n) => n === 'TabPil')[0];
  /** Membuka satu tab: opsi dulu, klik tab, lalu render ulang. */
  const buka = (kategori, nilai) => {
    globalThis.__uji = { opsi: OPSI, anak: { data: { data: [{ siswa_id: 0 }] } }, nilai };
    const layar = renderDangkal(m.halaman.default);
    tabKategori(dalam(layar.render()).isi).props.onUbah(kategori);
    return dalam(layar.render());
  };

  it('delapan tab, Proyek sesudah Tugas Harian dan Susulan paling akhir', () => {
    const { isi } = dalam(halaman({ nilai: {} }));
    assert.deepEqual(tabKategori(isi).props.opsi.map((o) => o.label),
      ['Tugas Harian', 'Proyek', 'Praktik', 'Tes Lisan', 'Tes Tertulis', 'PTS', 'PAS', 'Susulan']);
    buka('TUGAS_PROYEK', {});
    assert.equal(globalThis.__uji.param.kategori, 'TUGAS_PROYEK');
  });

  it('judul kartu tanpa nomor urut: posisi dinomori ulang per murid', () => {
    const meta = { butuh_posisi: true, posisi_dipilih: 2 };
    assert.equal(judulPenilaian('Proyek', { ...meta, kategori: 'TUGAS_PROYEK' }), 'Proyek');
    assert.equal(judulPenilaian('Susulan', { ...meta, kategori: 'TUGAS_SUSULAN' }), 'Susulan');
    assert.equal(judulPenilaian('Praktik', { ...meta, kategori: 'PRAKTIK' }), 'Praktik ke-2');
  });

  it('judul tugas, dan untuk susulan asalnya', () => {
    assert.equal(asalTugas({ judul: 'Poster Sejarah', kategori_tugas: 'PROYEK' }), 'Poster Sejarah');
    assert.equal(asalTugas({ judul: 'Susulan Sejarah', kategori_tugas: 'PTS' }), 'Mid · Susulan Sejarah');
    assert.equal(asalTugas({ judul: 'Susulan Kimia', kategori_tugas: 'PAS' }), 'Ujian Semester · Susulan Kimia');
    assert.equal(asalTugas({ judul: null, kategori_tugas: null }), '');
    assert.equal(asalTugas(baris('x', 80, 'Lulus')), '');
  });

  it('judul tugas tampil di tabel dan di kartu', () => {
    const data = [{ ...baris('Sejarah', 88, 'Lulus'), judul: 'Susulan Sejarah', kategori_tugas: 'PTS' }, baris('Kimia', null, '-', null)];
    const pohon = renderDangkal(m.isi.default, {
      hasil: { meta: { kategori: 'TUGAS_SUSULAN', butuh_posisi: true, posisi_dipilih: 1 }, data },
      kategori: 'Susulan', semester: 'ganjil', urut: 'mapel', onUrut: () => {},
    }).render();
    assert.equal(teksPohon(pohon).split('Mid · Susulan Sejarah').length - 1, 2);
    assert.doesNotMatch(teksPohon(pohon), /Susulan ke-1/);
  });

  it('server lama membalas 400: keterangan belum tersedia, tab tetap bisa dipakai', () => {
    const galat = { isError: true, error: { response: { status: 400, data: { message: 'kategori harus salah satu dari' } } } };
    const { isi, kueri } = buka('TUGAS_SUSULAN', galat);
    assert.equal(kueri, undefined);
    assert.equal(cariSemua(isi, (el, n) => n === 'Kosong')[0].props.judul, 'Susulan belum dapat ditampilkan');
    assert.ok(tabKategori(isi));
    // Kategori lama dan galat lain tetap lewat keadaan bersama (dengan Coba lagi).
    assert.ok(buka('PRAKTIK', galat).kueri);
    assert.ok(buka('TUGAS_PROYEK', { isError: true, error: { response: { status: 500 } } }).kueri);
  });

  it('belum ada tugas (max_posisi 0): tanpa pemilih urutan dan dianggap kosong', () => {
    const data = { meta: { kategori: 'TUGAS_PROYEK', butuh_posisi: true, posisi_dipilih: 1, max_posisi: 0 }, data: [baris('Kimia', null, '-', null)] };
    const { isi, kueri } = buka('TUGAS_PROYEK', { data });
    assert.equal(cariSemua(isi, (el, n) => n === 'TabPil').length, 1);
    assert.equal(kueri.props.kosong(data), true);
  });
});
