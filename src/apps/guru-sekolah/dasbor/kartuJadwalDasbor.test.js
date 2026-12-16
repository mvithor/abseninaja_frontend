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

const render = (jadwal) => {
  globalThis.__uji = {};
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
});
