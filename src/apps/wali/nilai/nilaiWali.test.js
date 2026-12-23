// Halaman Nilai orang tua: pembentukan data dan sambungan tampilan dengan jawaban server tiruan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { judulPenilaian, ringkasNilai, semesterData, tandaNilai, urutkanNilai } from './dataNilai.js';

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
