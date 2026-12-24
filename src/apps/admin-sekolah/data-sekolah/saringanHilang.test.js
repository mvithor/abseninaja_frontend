// Pilihan saringan yang sudah hilang dari data (muat ulang di latar) kembali ke "Semua", supaya label pilihan dan isi
// daftar sama.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const V = 'src/views/apps/admin-sekolah';

let m;
before(async () => {
  m = await muatModulUji({
    izin: `${V}/perizinan-pegawai/PerizinanPegawaiList.jsx`,
    kelas: `${V}/kelas/KelasList.jsx`,
    wali: `${V}/wali-kelas/WaliKelasList.jsx`,
  });
});

const pasang = (komponen, data) => {
  globalThis.__uji = {
    queryClient: { invalidateQueries() {} },
    state: { user: {}, customizer: {} },
    useQuery: (opsi) => {
      const [akar] = opsi.queryKey;
      return { data: data[akar], isLoading: false, isError: false, refetch() {} };
    },
    useMutation: () => ({ mutate() {}, isPending: false }),
  };
  const r = renderDangkal(komponen);
  return {
    pilih: (id) => cariSemua(r.render(), (el) => el.props.id === id)[0].props,
    tingkat: () => cariNama(r.render(), 'Segmen').props,
    anak: (nama) => cariNama(r.render(), nama)?.props,
  };
};

const IZIN = (id, kategori, jenis) => ({
  id, nama_pegawai: `Pegawai ${id}`, kategori, jenis_izin: jenis, status: 'Menunggu', tanggal_izin: '01-12-2026 s.d 01-12-2026',
});

describe('Izin Pegawai', () => {
  it('jabatan dan jenis yang tidak punya baris lagi kembali ke Semua', () => {
    const data = { perizinanPegawai: [IZIN(1, 'Guru', 'Sakit'), IZIN(2, 'Staf', 'Izin')] };
    const layar = pasang(m.izin.default, data);
    layar.pilih('izin-kategori').onPilih('Guru');
    layar.pilih('izin-jenis').onPilih('Sakit');
    assert.deepEqual(layar.anak('PerizinanPegawaiTable').perizinan.map((b) => b.id), [1]);

    data.perizinanPegawai = [IZIN(2, 'Staf', 'Izin')];
    assert.equal(layar.pilih('izin-kategori').nilai, '');
    assert.equal(layar.pilih('izin-jenis').nilai, '');
    assert.deepEqual(layar.anak('PerizinanPegawaiTable').perizinan.map((b) => b.id), [2]);

    // Baris guru yang muncul lagi tidak menghidupkan saringan lama diam-diam.
    data.perizinanPegawai = [IZIN(1, 'Guru', 'Sakit'), IZIN(2, 'Staf', 'Izin')];
    assert.equal(layar.pilih('izin-kategori').nilai, '');
  });
});

const TKJ = { id: 1, nama: 'TKJ' };
const RPL = { id: 2, nama: 'RPL' };
const KELAS = [
  { id: 1, nama_kelas: 'X TKJ 1', Jurusan: TKJ, jumlah_murid_aktif: 30 },
  { id: 2, nama_kelas: 'XI RPL 1', Jurusan: RPL, jumlah_murid_aktif: 30 },
];
const dataKelas = () => ({ kelas: KELAS, waliKelas: [], 'jurusan-fitur-status': { enabled: true } });

for (const [nama, modul, awalan, tabel, isi] of [
  ['Kelas', () => m.kelas, 'kelas', 'KelasTable', (p) => p.kelas.map((k) => k.id)],
  ['Wali Kelas', () => m.wali, 'wali', 'WaliKelasKartu', (p) => p.daftar.map((x) => x.kelas.id)],
]) {
  describe(nama, () => {
    it('jurusan dan tingkat yang tidak punya kelas lagi kembali ke Semua', () => {
      const data = dataKelas();
      const layar = pasang(modul().default, data);
      layar.pilih(`${awalan}-jurusan`).onPilih('1');
      layar.tingkat().onPilih('X');
      assert.deepEqual(isi(layar.anak(tabel)), [1]);

      data.kelas = [KELAS[1]];
      assert.equal(layar.pilih(`${awalan}-jurusan`).nilai, '');
      assert.equal(layar.tingkat().nilai, '');
      assert.deepEqual(isi(layar.anak(tabel)), [2]);
    });
  });
}
