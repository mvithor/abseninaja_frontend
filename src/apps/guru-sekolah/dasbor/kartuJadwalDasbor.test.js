// Kartu jadwal hari ini: tersembunyi bila server belum mendukung, galat dan kosong, serta tombol Isi absensi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ kartu: 'src/apps/guru-sekolah/dasbor/KartuJadwalDasbor.jsx' });
});

const ISI = {
  data: [{
    id: 'a', jam_mulai: '10:30', jam_selesai: '12:00', mapel: 'Informatika', kelas: 'XI AKL 1', absensi_sudah_diisi: false,
    keadaan: 'dapat_diisi', izin_guru: false,
  }],
  hari: { libur: false }, meta: { tanggal: '2026-12-16' },
};

const render = (jadwal, uji = {}) => {
  globalThis.__uji = uji;
  let pohon;
  const layar = renderDangkal(() => { pohon = m.kartu.default({ jadwal: { refetch: () => {}, ...jadwal }, hariIni: '2026-12-16' }); return pohon; });
  return { pohon: () => pohon, layar };
};
const nama = (pohon, n) => cariSemua(pohon, (_e, x) => x === n);
const tombol = (pohon) => cariSemua(pohon, (e) => e.type === 'button');

describe('KartuJadwalDasbor', () => {
  it('tidak merender apa pun saat memuat atau server belum mendukung', () => {
    assert.equal(render({ isPending: true }).pohon(), null);
    assert.equal(render({ data: null }).pohon(), null);
  });

  it('galat server: pesan dengan coba lagi', () => {
    assert.equal(nama(render({ isError: true, error: new Error('x') }).pohon(), 'GalatKp').length, 1);
  });

  it('kosong: Tidak ada jadwal mengajar', () => {
    const { pohon } = render({ data: { data: [], hari: { libur: true } } });
    assert.match(teksPohon(pohon()), /Tidak ada jadwal mengajar.*Hari ini libur\./);
  });

  it('Isi absensi tidak menuju rute: hanya memunculkan keterangan', () => {
    const r = render({ data: ISI });
    assert.match(teksPohon(r.pohon()), /10\.30.*sampai 12\.00.*Informatika · XI AKL 1.*Absensi kelas belum diisi/);
    assert.doesNotMatch(teksPohon(r.pohon()), /aplikasi ponsel/);
    assert.equal(tombol(r.pohon()).length, 1);
    tombol(r.pohon())[0].props.onClick();
    r.layar.render();
    assert.match(teksPohon(r.pohon()), /Pengisian absensi dilakukan lewat aplikasi ponsel\./);
  });

  const blok = (lain) => ({ ...ISI, data: [{ ...ISI.data[0], id: 'j1', jadwal_ids: ['j1', 'j2'], jurnal_sudah_diisi: false, jurnal_id: null, ...lain }] });
  const labelTombol = (lain) => tombol(render({ data: blok(lain) }).pohon()).map((t) => teksPohon(t));

  it('server yang mendukung: aksi mengikuti keadaan dan bagian yang belum tersimpan', () => {
    assert.deepEqual(labelTombol({}), ['Isi absensi']);
    assert.deepEqual(labelTombol({ absensi_sudah_diisi: true }), ['Isi jurnal']);
    assert.deepEqual(labelTombol({ keadaan: 'selesai', absensi_sudah_diisi: true, jurnal_sudah_diisi: true }), ['Lihat isian']);
    assert.deepEqual(labelTombol({ absensi_sudah_diisi: true, jurnal_sudah_diisi: true }), ['Lihat isian']);
    assert.deepEqual(labelTombol({ keadaan: 'tertutup', absensi_sudah_diisi: true }), ['Lihat isian']);
    assert.deepEqual(labelTombol({ keadaan: 'tertutup' }), []);
    assert.deepEqual(labelTombol({ keadaan: 'akan_datang' }), []);
    assert.deepEqual(labelTombol({ izin_guru: true }), []);
    assert.deepEqual(labelTombol({ izin_guru: true, keadaan: 'selesai', absensi_sudah_diisi: true, jurnal_sudah_diisi: true }), ['Lihat isian']);
  });

  it('per jam: melengkapi tidak ditawarkan; jurnal hanya bila absensi semua jam ada dan belum berjurnal', () => {
    const jam = (...baris) => baris.map((b, i) => ({ jadwal_id: `j${i + 1}`, jam_ke: i + 1, absensi_sudah_diisi: false, jurnal_id: null, bisa_diisi: true, ...b }));
    const ada = { absensi_sudah_diisi: true };
    assert.deepEqual(labelTombol({ ...ada, jam: jam(ada, {}) }), ['Lihat isian']);
    assert.deepEqual(labelTombol({ ...ada, jam: jam(ada, ada) }), ['Isi jurnal']);
    assert.deepEqual(labelTombol({ ...ada, jam: jam(ada, { ...ada, jurnal_id: 'u' }) }), ['Lihat isian']);
    assert.deepEqual(labelTombol({ ...ada, jam: jam(ada, { ...ada, bisa_diisi_jurnal: false }) }), ['Lihat isian']);
    assert.match(teksPohon(render({ data: blok({ ...ada, jam: jam(ada, {}) }) }).pohon()), /baru sebagian diisi/);
  });

  it('tombol membuka rute sesi yang dipilih, hanya dengan id di alamat', () => {
    const tujuan = [];
    const r = render({ data: blok({}) }, { navigate: (ke) => tujuan.push(ke) });
    tombol(r.pohon())[0].props.onClick();
    r.layar.render();
    assert.deepEqual(tujuan, ['/dashboard/guru-sekolah/isi-absensi?sesi=j1']);
    assert.doesNotMatch(teksPohon(r.pohon()), /aplikasi ponsel/);
  });

  it('libur: menampilkan jadwal berikutnya bila server mengirimnya', () => {
    const isi = { data: [], hari: { libur: true }, berikutnya: { tanggal: '2027-01-25', hari: 'Senin', jumlah_blok: 2, jam_mulai: '07:00' } };
    assert.match(teksPohon(render({ data: isi }).pohon()), /Hari ini libur\. Jadwal berikutnya Senin, 25 Januari 2027\./);
    assert.doesNotMatch(teksPohon(render({ data: { ...isi, berikutnya: null } }).pohon()), /berikutnya/);
  });
});
