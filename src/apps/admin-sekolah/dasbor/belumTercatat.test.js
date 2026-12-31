// Aturan tampilan bersama: bila belum satu pun murid tercatat (belum_tercatat = murid_wajib > 0), persen hadir '-',
// bukan 0%. Jumlah dari server tidak diubah, dan bidang yang tidak dikirim tidak memunculkan '-' palsu.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { persenHadir, petakanRingkasan, susunSel } from './sumber/ringkasan.js';
import { stripLibur } from './aturan/keadaan.js';

const hari = (tanggal, hadir, belum, ubah = {}) => ({
  tanggal, hari_sekolah: true, lengkap: true, murid_wajib: 6, hadir_termasuk_terlambat: hadir, terlambat: 0, sakit: 0, izin: 0,
  tanpa_keterangan: 0, belum_tercatat: belum, sesi_wajib: 2, sesi_belum_diisi: 2, ...ubah,
});
const ringkasan = (hariIni, seri, pembanding) => petakanRingkasan({ data: { tanggal: hariIni.tanggal, hari_ini: hariIni, seri, pembanding } });

describe('persen hadir dasbor admin', () => {
  it("'-' hanya bila semua belum tercatat; tanpa bidangnya atau murid wajib 0 perilaku lama", () => {
    assert.equal(persenHadir({ hadir: 0, muridWajib: 6, belumTercatat: 6 }), null);
    assert.equal(persenHadir({ hadir: 0, muridWajib: 6, belumTercatat: 5 }), 0);
    assert.equal(persenHadir({ hadir: 0, muridWajib: 6, belumTercatat: null }), 0);
    assert.equal(persenHadir({ hadir: 3, muridWajib: 6 }), 50);
  });

  it('kartu, selisih, dan garis: tanpa 0%; jumlah lain tetap', () => {
    const sel = susunSel(ringkasan(
      hari('2026-12-15', 0, 6),
      [hari('2026-12-14', 0, 6), hari('2026-12-15', 0, 6)],
      hari('2026-12-08', 0, 6),
    ), { selesai: true });
    const [hadir, tanpaKeterangan] = sel;
    assert.deepEqual([hadir.nilai, hadir.satuan, hadir.selisih.teks], ['-', '', 'Belum ada data hari ini']);
    assert.deepEqual(hadir.seri.map((t) => t.nilai), [null, null]);
    assert.equal(tanpaKeterangan.nilai, '0');
  });

  it('pembanding yang belum tercatat tidak dibaca 0% pada selisih', () => {
    const [hadir] = susunSel(ringkasan(hari('2026-12-15', 3, 3), [], hari('2026-12-08', 0, 6)), { selesai: true });
    assert.equal(hadir.nilai, '50,0');
    assert.match(hadir.selisih.teks, /^Belum ada data/);
  });

  it('strip libur memakai hari terakhir yang sudah ada catatannya; hitungan murid tetap hari terakhir', () => {
    const libur = hari('2026-12-15', null, null, { hari_sekolah: false, murid_wajib: null });
    const [hadir, tanpaKeterangan] = stripLibur(ringkasan(libur, [hari('2026-12-11', 3, 0), hari('2026-12-14', 0, 6)], null));
    assert.match(hadir.keterangan, /11 Des.*50,0%/);
    assert.match(tanpaKeterangan.keterangan, /Senin: 0 murid/);
  });
});
