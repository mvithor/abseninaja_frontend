import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALASAN_LOKASI, bacaLokasiSekali, keteranganTanpaLokasi, komputerMeja, pesanLokasiAdmin, petunjukLokasi,
} from './geolokasi.js';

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

describe('arahan sesudah server menolak lokasi', () => {
  const PONSEL = 'Gunakan ponsel dengan GPS aktif di tempat terbuka.';

  it('komputer meja dikenali dari user agent; ponsel dan tablet bukan', () => {
    const nav = (userAgent, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints });
    assert.equal(komputerMeja(nav('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0')), true);
    assert.equal(komputerMeja(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1')), true);
    assert.equal(komputerMeja(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1', 5)), false, 'iPad');
    assert.equal(komputerMeja(nav('Mozilla/5.0 (Linux; Android 15; K) Chrome/140.0 Mobile')), false);
    assert.equal(komputerMeja(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')), false);
    assert.equal(komputerMeja(null), false);
  });

  it('izin atau pembacaan yang gagal diminta diperbaiki; akurasi buruk atau komputer meja diarahkan ke ponsel', () => {
    assert.equal(petunjukLokasi('LIBUR', { meja: true }), null);
    assert.equal(petunjukLokasi('DI_LUAR_AREA', { akurasi: 10 }), null);
    assert.equal(petunjukLokasi('LOKASI_WAJIB', {}), 'Aktifkan lokasi perangkat dan izinkan lokasi untuk situs ini, lalu tekan lagi.');
    assert.equal(petunjukLokasi('DI_LUAR_AREA', { akurasi: 10, meja: true }), PONSEL);
    assert.equal(petunjukLokasi('LOKASI_TIDAK_AKURAT', { akurasi: 90 }), PONSEL);
    assert.equal(petunjukLokasi('DI_LUAR_AREA', { akurasi: 101 }), PONSEL);
    assert.equal(
      petunjukLokasi('LOKASI_WAJIB', { alasan: 'DITOLAK' }),
      'Izin lokasi belum diberikan. Izinkan lokasi untuk situs ini di pengaturan peramban, lalu tekan lagi.',
    );
    assert.equal(
      petunjukLokasi('LOKASI_WAJIB', { alasan: 'HABIS_WAKTU', meja: true }),
      `Lokasi belum terbaca. Aktifkan lokasi perangkat dan izinkan lokasi untuk situs ini, lalu tekan lagi. ${PONSEL}`,
    );
    for (const kode of ['LOKASI_WAJIB', 'LOKASI_TIDAK_AKURAT', 'DI_LUAR_AREA']) {
      assert.doesNotMatch(petunjukLokasi(kode, { alasan: 'DITOLAK', meja: true }), /\banda\b/i);
    }
  });
});
