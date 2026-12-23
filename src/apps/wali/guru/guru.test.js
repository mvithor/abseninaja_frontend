// Guru & Staf orang tua: penggabungan empat daftar direktori, saringan menurut anak, dan sambungan halaman.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    data: 'src/apps/wali/guru/dataGuru.js',
    halaman: 'src/views/apps/wali/GuruStaffWali.jsx',
  }, {
    tiruan: {
      'wali-mobile/apiMobile$': 'export default {}; export const masukMobile = async () => {};',
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 'u1' });",
      'wali-mobile/useMobileWali$': `
        export const useNamaAnakBeranda = () => globalThis.__uji.anak;
        export const useStatusBeranda = () => globalThis.__uji.status;
        export const useJadwalBeranda = () => globalThis.__uji.jadwal;`,
      'wali/guru/useDirektori$': `
        export const useJadwalMingguan = () => ({});
        export default (arg) => { globalThis.__uji.diminta.push(arg); return globalThis.__uji.direktori; };`,
      'container/PageContainer$': 'export default function PageContainer() { return null; }',
    },
  });
});

const guru = { groups: [{ tingkat: '10', items: [
  { guru_mata_pelajaran_id: 1, pegawai_id: 'p1', nama: 'Drs. Budi Santoso, M.Pd', mapel: 'Matematika', kelas: 'X A' },
  { guru_mata_pelajaran_id: 2, pegawai_id: 'p2', nama: 'Ani Wijaya', mapel: 'Fisika', kelas: 'X A' },
  { guru_mata_pelajaran_id: 3, pegawai_id: 'p3', nama: 'Citra Dewi', mapel: 'Kimia', kelas: 'X B' },
] }] };
const waliKelas = { groups: [{ tingkat: '10', items: [{ wali_kelas_id: 9, pegawai_id: 'p2', nama: 'Ani Wijaya', kelas: 'X A' }] }] };
const staff = { items: [{ pegawai_id: 'p4', nama: 'Dodi', jabatan: 'Tata Usaha' }] };
const struktural = { kepala_sekolah: { pegawai_id: null, nama: 'Eka Putra', jabatan: 'Kepala Sekolah' }, waka: [] };
const orang = () => m.data.susunOrang({ guru, waliKelas, staff, struktural });

describe('dataGuru', () => {
  it('satu baris per pegawai walau muncul di beberapa daftar; kepala sekolah tanpa id tetap tampil', () => {
    const hasil = orang();
    assert.equal(hasil.length, 5);
    const ani = hasil.find((o) => o.id === 'p2');
    assert.deepEqual(ani.wk, ['X A']);
    assert.deepEqual(ani.ajar, [['Fisika', 'X A']]);
    assert.equal(hasil.find((o) => o.nama === 'Eka Putra').pim, 'Kepala Sekolah');
  });

  it('saringan anak: hanya guru kelasnya, wali kelas lebih dulu; pencarian menjangkau mapel', () => {
    const { saringOrang } = m.data;
    assert.deepEqual(saringOrang(orang(), 'anak', { kelas: 'X A' }).map((o) => o.id), ['p2', 'p1']);
    assert.deepEqual(saringOrang(orang(), 'guru', { q: 'kimia' }).map((o) => o.id), ['p3']);
    assert.deepEqual(saringOrang(orang(), 'staff', {}).map((o) => o.id), ['p4']);
    assert.deepEqual(saringOrang(orang(), 'anak', { kelas: null }), []);
  });

  it('inisial melewati sapaan dan gelar', () => {
    assert.equal(m.data.inisialOrang('Drs. Budi Santoso, M.Pd'), 'BS');
  });

  it('jam hari ini melewati guru yang sedang izin; jadwal mingguan menolak jawaban anak lain', () => {
    const { jamHariIni, jamMingguan } = m.data;
    const budi = orang().find((o) => o.id === 'p1');
    const slot = (tambahan) => ({ kategori: 'KBM', guru_pegawai_id: 'p1', jam_mulai: '07:00:00', jam_selesai: '08:30:00', mata_pelajaran: 'Matematika', nama_mapel: 'Matematika', ...tambahan });
    assert.deepEqual(jamHariIni({ jadwal: [slot({ blocked_by_perizinan: true })] }, budi), []);
    assert.equal(jamHariIni({ jadwal: [slot()] }, budi)[0].mulai, '07.00');
    const jawab = (id) => ({ siswa: { id }, meta: { selected_hari: 'Senin' }, data: [slot()] });
    assert.deepEqual(jamMingguan([jawab('lain')], 's1', budi), []);
    assert.deepEqual(jamMingguan([jawab('s1')], 's1', budi), [{ hari: 'Senin', jam: [{ mulai: '07.00', selesai: '08.30', mapel: 'Matematika' }] }]);
  });
});

const jadi = (data) => ({ data, isPending: false, isError: false });
const namaAnak = (fitur) => ({
  meta: { fitur },
  data: [{ siswa_id: 's1', nama_siswa: 'Rina Lestari', sekolah_id: 7 }, { siswa_id: 's2', nama_siswa: 'Doni Lestari', sekolah_id: 8 }],
});

describe('halaman Guru & Staf', () => {
  // Alamat tiruan yang menyimpan perubahan, seperti peramban.
  const pakaiAlamat = (awal = '') => {
    const atur = (next) => {
      const lama = globalThis.__uji.searchParams[0];
      globalThis.__uji.searchParams = [new URLSearchParams(typeof next === 'function' ? next(lama) : next), atur];
    };
    globalThis.__uji.searchParams = [new URLSearchParams(awal), atur];
  };

  beforeEach(() => {
    Object.assign(globalThis.__uji, {
      diminta: [],
      anak: jadi(namaAnak(['wali-pilih-anak-v1'])),
      status: jadi({ anak: [{ siswa_id: 's1', kelas: 'X A' }, { siswa_id: 's2', kelas: 'X B' }] }),
      jadwal: jadi({ anak: [] }),
      direktori: { ...jadi({ guru, 'wali-kelas': waliKelas, staff, struktural }), sesi: 'aktif', refetch: () => {} },
    });
    pakaiAlamat();
  });

  const satu = (pohon, nama) => cariSemua(pohon, (_, n) => n === nama);
  const isi = (pohon) => satu(pohon, 'KeadaanPantau')[0].props.children();

  it('berganti anak meminta direktori sekolah anak itu dan menampilkan wali kelasnya', () => {
    const r = renderDangkal(m.halaman.default);
    let pohon = r.render();
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: 's1', sekolahId: 7, aktif: true });
    assert.equal(satu(isi(pohon), 'KartuWaliKelas')[0].props.orang.id, 'p2');
    // wali kelas sudah di kartu utama, tidak diulang di daftar
    assert.deepEqual(satu(isi(pohon), 'KartuOrang').map((e) => e.props.orang.id), ['p1']);

    satu(pohon, 'PilihAnak')[0].props.onPilih('s2');
    pohon = r.render();
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: 's2', sekolahId: 8, aktif: true });
    assert.equal(satu(isi(pohon), 'KartuWaliKelas')[0].props.orang, null);
    assert.deepEqual(satu(isi(pohon), 'KartuOrang').map((e) => e.props.orang.id), ['p3']);
  });

  it('"Lihat jadwal" di profil guru membawa anak terpilih ke Jadwal', () => {
    const r = renderDangkal(m.halaman.default);
    satu(r.render(), 'PilihAnak')[0].props.onPilih('s2');
    satu(isi(r.render()), 'KartuOrang')[0].props.onBuka('p3');
    assert.equal(satu(r.render(), 'DialogGuru')[0].props.urlJadwal, '/dashboard/wali/jadwal?anak=s2');
  });

  it('anak dibaca dari ?anak= seperti halaman lain, dan memilih anak menulisnya ke alamat', () => {
    pakaiAlamat('anak=s2&tab=guru');
    const r = renderDangkal(m.halaman.default);
    const pilihAnak = satu(r.render(), 'PilihAnak')[0].props;
    assert.equal(pilihAnak.terpilih, 's2');
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: 's2', sekolahId: 8, aktif: true });
    pilihAnak.onPilih('s1');
    assert.equal(String(globalThis.__uji.searchParams[0]), 'anak=s1&tab=guru');
    pakaiAlamat('anak=bukan-anak-saya');
    assert.equal(satu(renderDangkal(m.halaman.default).render(), 'PilihAnak')[0].props.terpilih, 's1');
  });

  it('server tanpa fitur pilih anak: siswa_id tidak dikirim', () => {
    globalThis.__uji.anak = jadi(namaAnak(undefined));
    renderDangkal(m.halaman.default);
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: null, sekolahId: null, aktif: true });
  });

  it('?anak= dan daftar anak gagal: direktori sekolah bawaan tidak diminta, galat dengan coba lagi', () => {
    const gagal = { isPending: false, isError: true };
    globalThis.__uji.anak = gagal;
    pakaiAlamat('anak=s2');
    const pohon = renderDangkal(m.halaman.default).render();
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: null, sekolahId: null, aktif: false });
    const keadaan = satu(pohon, 'KeadaanPantau');
    assert.equal(keadaan.length, 1);
    assert.equal(keadaan[0].props.query, gagal);
    // tanpa ?anak= permintaannya tetap seperti server lama
    pakaiAlamat();
    renderDangkal(m.halaman.default).render();
    assert.deepEqual(globalThis.__uji.diminta.at(-1), { siswaId: null, sekolahId: null, aktif: true });
  });

  it('tautan ?tab= lama tetap membuka kelompoknya, termasuk wali kelas', () => {
    globalThis.__uji.searchParams = [new URLSearchParams('tab=wali-kelas'), () => {}];
    const pohon = renderDangkal(m.halaman.default).render();
    assert.deepEqual(satu(isi(pohon), 'KartuOrang').map((e) => [e.props.saring, e.props.orang.id]), [['wali-kelas', 'p2']]);
  });

  it('pencarian tanpa hasil: keadaan "Tidak ada yang cocok" dengan tombol hapus', () => {
    const r = renderDangkal(m.halaman.default);
    satu(isi(r.render()), 'InputBase')[0].props.onChange({ target: { value: 'zzz' } });
    const pohon = isi(r.render());
    assert.equal(satu(pohon, 'Kosong')[0].props.judul, 'Tidak ada yang cocok');
    assert.match(teksPohon(pohon), /Hapus pencarian/);
  });

  it('direktori kosong dan status anak gagal tetap wajar', () => {
    globalThis.__uji.direktori = { ...globalThis.__uji.direktori, data: { guru: { groups: [] }, 'wali-kelas': { groups: [] }, staff: { items: [] }, struktural: { kepala_sekolah: null, waka: [] } } };
    let pohon = isi(renderDangkal(m.halaman.default).render());
    assert.equal(satu(pohon, 'Kosong')[0].props.judul, 'Data guru dan staf belum tersedia');

    globalThis.__uji.direktori.data = { guru, 'wali-kelas': waliKelas, staff, struktural };
    globalThis.__uji.status = { isPending: false, isError: true };
    pohon = isi(renderDangkal(m.halaman.default).render());
    assert.equal(satu(pohon, 'KartuWaliKelas').length, 0);
    assert.equal(satu(pohon, 'KartuOrang').length, 3);
  });
});
