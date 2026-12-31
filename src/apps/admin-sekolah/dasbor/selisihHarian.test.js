// Baris selisih kartu ringkasan: selama hari berjalan hanya angka pembanding; naik atau turun sesudah jam pulang.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JALUR_JAM, ambilJamPulang, hariSelesai, petakanRingkasan, susunSel } from './sumber/ringkasan.js';

const hari = (tanggal, lebih) => ({
  tanggal, hari_sekolah: true, lengkap: false, murid_terdaftar: 100, murid_wajib: 100, hadir_termasuk_terlambat: 60, terlambat: 5,
  sakit: 0, izin: 0, tanpa_keterangan: 9, belum_tercatat: 0, sesi_wajib: 10, sesi_berakhir: 5, sesi_terisi: 4, sesi_belum_diisi: 1, ...lebih,
});
const ringkasan = (lebih = {}) => petakanRingkasan({
  data: {
    tanggal: '2027-01-25', zona: 'Asia/Jakarta', dihitung_pada: '2027-01-25T04:30:00Z', hari_ini: hari('2027-01-25'),
    pembanding: hari('2027-01-18', { hadir_termasuk_terlambat: 68.2, tanpa_keterangan: 12, terlambat: 12, sesi_belum_diisi: 3 }), seri: [], ...lebih,
  },
});

describe('hari selesai menurut dihitung_pada dan jam pulang', () => {
  it('sebelum jam pulang belum, tepat dan sesudahnya sudah, di tiga zona', () => {
    // 15.00 WIB = 08.00Z, 15.00 WITA = 07.00Z, 15.00 WIT = 06.00Z.
    for (const [zona, z] of [['Asia/Jakarta', '08'], ['Asia/Makassar', '07'], ['Asia/Jayapura', '06']]) {
      const pada = (menit) => ringkasan({ zona, dihitung_pada: `2027-01-25T${menit}` });
      const sebelum = `0${Number(z) - 1}:59:00Z`;
      assert.equal(hariSelesai(pada(sebelum), '15:00:00', zona), false, `${zona} sebelum`);
      assert.equal(hariSelesai(pada(`${z}:00:00Z`), '15:00', zona), true, `${zona} tepat`);
      assert.equal(hariSelesai(pada(`${z}:30:00Z`), '15.00', zona), true, `${zona} sesudah`);
    }
  });

  it('jam pulang berdetik dibandingkan sampai detik', () => {
    const pada = (waktu) => hariSelesai(ringkasan({ zona: 'Asia/Jayapura', dihitung_pada: `2027-01-25T${waktu}Z` }), '15:00:45', 'Asia/Jayapura');
    assert.equal(pada('06:00:01'), false);
    assert.equal(pada('06:00:44'), false);
    assert.equal(pada('06:00:45'), true);
    assert.equal(pada('06:01:00'), true);
  });

  it('dihitung sesudah tanggalnya lewat berarti selesai; zona server diutamakan, tanpa itu zona sekolah', () => {
    assert.equal(hariSelesai(ringkasan({ dihitung_pada: '2027-01-25T17:30:00Z' }), '15:00', 'Asia/Jakarta'), true);
    assert.equal(hariSelesai(ringkasan({ zona: undefined, dihitung_pada: '2027-01-25T06:30:00Z' }), '15:00', 'Asia/Jayapura'), true);
    assert.equal(hariSelesai(ringkasan({ zona: undefined, dihitung_pada: '2027-01-25T06:30:00Z' }), '15:00', 'Asia/Jakarta'), false);
  });

  it('jam kosong atau dihitung_pada tidak ada: belum selesai', () => {
    for (const jam of [null, undefined, '', 'sore']) assert.equal(hariSelesai(ringkasan(), jam, 'Asia/Jakarta'), false, String(jam));
    assert.equal(hariSelesai(ringkasan({ dihitung_pada: null }), '07:00', 'Asia/Jakarta'), false);
  });

  it('jam dibaca sekali dari pengaturan jam; 404 berarti kosong, galat lain dilempar', async () => {
    const klien = (jawab) => ({ get: async (url) => { assert.equal(url, JALUR_JAM); return jawab(); } });
    assert.equal(await ambilJamPulang(klien(() => ({ data: { data: { jam_pulang: '15:00:00' } } }))), '15:00:00');
    assert.equal(await ambilJamPulang(klien(() => ({ data: { data: null } }))), null);
    assert.equal(await ambilJamPulang(klien(() => { throw Object.assign(new Error('x'), { response: { status: 404 } }); })), null);
    await assert.rejects(ambilJamPulang(klien(() => { throw Object.assign(new Error('x'), { response: { status: 500 } }); })));
  });
});

describe('teks baris selisih', () => {
  const teks = (sel) => sel.map((s) => [s.selisih.arah, s.selisih.teks]);

  it('hari berjalan: angka pembanding apa adanya, tanpa panah', () => {
    assert.deepEqual(teks(susunSel(ringkasan())), [
      [null, 'Senin lalu 68,2%'], [null, 'Senin lalu 12 murid'], [null, 'Senin lalu 12 murid'], [null, 'Senin lalu 3 sesi'],
    ]);
  });

  it('sesudah hari selesai: naik atau turun seperti rancangan', () => {
    assert.deepEqual(teks(susunSel(ringkasan(), { selesai: true }))[1], ['turun', 'turun 3 dari Senin lalu']);
    assert.equal(susunSel(ringkasan(), { selesai: true })[0].selisih.arah, 'turun');
  });

  it('pembanding atau angka hari ini kosong tidak berubah', () => {
    for (const selesai of [false, true]) {
      assert.equal(susunSel(ringkasan({ pembanding: null }), { selesai })[1].selisih.teks, 'Belum ada data pekan lalu'.replace('pekan', 'Senin'));
      assert.equal(susunSel(ringkasan({ hari_ini: hari('2027-01-25', { tanpa_keterangan: null }) }), { selesai })[1].selisih.teks, 'Belum ada data hari ini');
    }
  });
});
