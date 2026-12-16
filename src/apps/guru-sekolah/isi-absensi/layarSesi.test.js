// Sambungan LayarSesi dengan hook absensi dan jurnal sungguhan: sasaran jurnal per jam yang dipilih layar.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx' },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

// Klien tiruan yang meneruskan rute web ke server tiruan.
const klien = (s) => {
  const rute = async (url, isi) => {
    const j = url.replace('/api/v1/guru/', '');
    const q = isi?.params ?? {};
    if (j === 'absensi-mapel/status-kehadiran') return { data: await s.api.status() };
    if (j === 'absensi-mapel/roster') return s.api.roster();
    if (j === 'absensi-mapel/id-list') return s.api.idList(q.jadwal_pelajaran_id);
    if (j === 'absensi-mapel/submit') return s.api.submit(isi);
    if (j === 'jurnal-harian/pilihan') return s.api.pilihan();
    if (j === 'jurnal-harian/submit') return s.api.kirimJurnal(isi);
    return { data: await s.api.jurnal(j.split('/')[1]) };
  };
  const bungkus = async (...a) => {
    const r = await rute(...a);
    return { data: j2(a[0]) ? { data: r.data } : r };
  };
  const j2 = (url) => /status-kehadiran$|jurnal-harian\/u/.test(url);
  return { get: bungkus, post: bungkus, put: bungkus };
};

const terisi = (lain) => blok({
  absensi_sudah_diisi: true, keadaan: 'dapat_diisi',
  jam: [jamKe(1, { absensi_sudah_diisi: true, ...lain?.[0] }), jamKe(2, { absensi_sudah_diisi: true, ...lain?.[1] })],
});

const layar = async (s, b) => {
  globalThis.__klien = klien(s);
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => {} });
  await r.tunggu();
  const jurnal = () => cariNama(r.nilai(), 'PanelJurnal')?.props;
  return { ...r, jurnal };
};
const siapkan = () => {
  const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });
  return s;
};

describe('LayarSesi: sasaran jurnal', () => {
  it('jam yang belum berjurnal dibuka lebih dulu', async () => {
    const s = siapkan();
    s.jurnalRinci['u-j1'] = jurnalTersimpan({ materi: 'Jam satu' });
    const r = await layar(s, terisi([{ jurnal_id: 'u-j1' }]));
    assert.equal(r.jurnal().edit, false);
    assert.equal(r.jurnal().j.isi.materi, '');
  });

  it('sesudah 409, yang dibuka jurnal jam yang bentrok dan isian tadi bisa diputuskan', async () => {
    const s = siapkan();
    s.tolak.kirimJurnal = () => galat(409, { message: 'Jurnal untuk sesi ini sudah diisi' });
    const r = await layar(s, terisi());
    r.jurnal().j.ubah({ materi: 'Materi web' });
    r.gambar();
    await r.jurnal().j.simpan();
    s.jurnalRinci['u-j1'] = { ...jurnalTersimpan({ materi: 'Milik ponsel' }), jadwal_pelajaran_id: 'j1' };
    r.ganti({ blok: terisi([{ jurnal_id: 'u-j1' }]) });
    await r.tunggu();
    assert.equal(r.jurnal().edit, true);
    assert.equal(r.jurnal().j.isi.materi, 'Milik ponsel');
    assert.deepEqual(r.jurnal().j.tertunda, { materi: 'Materi web' });
    assert.equal(r.jurnal().j.tertundaBoleh, true);
  });
});
