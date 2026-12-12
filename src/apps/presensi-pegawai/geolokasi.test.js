import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALASAN_LOKASI, bacaLokasiSekali, keteranganTanpaLokasi, pesanLokasiAdmin } from './geolokasi.js';

const geoTiruan = (perilaku) => {
  const panggilan = { ambil: 0, pantau: 0, opsi: null };
  return {
    panggilan,
    getCurrentPosition: (ok, gagal, opsi) => { panggilan.ambil += 1; panggilan.opsi = opsi; perilaku(ok, gagal); },
    watchPosition: () => { panggilan.pantau += 1; return 1; },
  };
};

describe('geolokasi sekali', () => {
  it('berhasil: satu pembacaan, akurasi tinggi, batas waktu pendek, tanpa watchPosition', async () => {
    const geo = geoTiruan((ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 8 } }));
    const hasil = await bacaLokasiSekali(geo);
    assert.equal(hasil.ada, true);
    assert.equal(hasil.koordinat.accuracy, 8);
    assert.equal(geo.panggilan.ambil, 1);
    assert.equal(geo.panggilan.pantau, 0);
    assert.deepEqual(geo.panggilan.opsi, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  });

  it('ditolak, tidak tersedia, dan habis waktu tidak pernah menolak janji', async () => {
    for (const [code, alasan] of [[1, ALASAN_LOKASI.DITOLAK], [2, ALASAN_LOKASI.TIDAK_TERSEDIA], [3, ALASAN_LOKASI.HABIS_WAKTU], [99, ALASAN_LOKASI.TIDAK_TERSEDIA]]) {
      const hasil = await bacaLokasiSekali(geoTiruan((_, gagal) => gagal({ code })));
      assert.deepEqual(hasil, { ada: false, alasan }, String(code));
    }
    assert.deepEqual(await bacaLokasiSekali(undefined), { ada: false, alasan: ALASAN_LOKASI.TIDAK_TERSEDIA });
    assert.deepEqual(await bacaLokasiSekali({}), { ada: false, alasan: ALASAN_LOKASI.TIDAK_TERSEDIA });
    const melempar = { getCurrentPosition: () => { throw new Error('x'); } };
    assert.deepEqual(await bacaLokasiSekali(melempar), { ada: false, alasan: ALASAN_LOKASI.TIDAK_TERSEDIA });
  });

  it('peramban yang tidak pernah memanggil balik dibatasi pengaman waktu', async () => {
    const geo = geoTiruan(() => {});
    const hasil = await bacaLokasiSekali(geo, { batasMs: -1999 });
    assert.deepEqual(hasil, { ada: false, alasan: ALASAN_LOKASI.HABIS_WAKTU });
  });

  it('keterangan baku tanpa kata "Anda"', () => {
    for (const alasan of Object.values(ALASAN_LOKASI)) {
      assert.match(keteranganTanpaLokasi(alasan), /lokasi tidak disertakan/);
      assert.doesNotMatch(`${keteranganTanpaLokasi(alasan)} ${pesanLokasiAdmin(alasan)}`, /\banda\b/i);
    }
  });
});
