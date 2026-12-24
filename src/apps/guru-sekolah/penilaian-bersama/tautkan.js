// Menautkan satu penilaian yang sudah terbit (tugas) atau sudah dibuat (sesi) ke LAD, sesuai pilihan guru (kontrak bagian 8).
// Tidak menimpa isian tangan tanpa persetujuan: 409 NILAI_MANUAL_ADA dikembalikan sebagai `konfirmasi`.
import { uraiGalatNilai } from './galatPenilaian.js';
import { butirPemakaian, cocokkanTp, peranTautan, semuaTp } from './aturanPemakaian.js';

/** Id TP pilihan guru pada kelas ini: id yang sama bila memang kelas itu, selain itu dicocokkan kode dan rumusan. */
function idTpKelas(pilihanTp, dipilih) {
  const calon = semuaTp(pilihanTp);
  const langsung = dipilih.every((t) => calon.some((c) => c.id === t.id && c.kode === t.kode && c.rumusan === t.rumusan));
  return langsung ? dipilih.map((t) => t.id) : cocokkanTp(pilihanTp, dipilih);
}

/**
 * @param {object} opsi
 * @param {'TUGAS_MAPEL'|'PENILAIAN_LANGSUNG'} opsi.asal
 * @param {object} [opsi.pilihKelas] pemakaian khusus kelas ini, bila guru memilih ulang TP untuknya
 * @param {object} [opsi.lama] tautan yang sedang berlaku, bila sudah dibaca
 * @returns {Promise<{status: 'tidak_perlu'|'tertaut'|'tanpa_kelas'|'pilih_tp'|'konfirmasi'|'gagal', pesan?: string,
 *   jumlah?: number, pilihanTp?: object}>} `tanpa_kelas`: kelas belum ada di LAD; penilaian tetap tersimpan seperti biasa.
 */
export async function tautkanPenilaian({ api, offeringId, asal, asalRef, pemakaian, lama = null, konfirmasiTimpa = false, konfig }) {
  if (!peranTautan(pemakaian)) return { status: 'tidak_perlu' };
  try {
    const pilihanTp = await api.pilihanTp(offeringId, konfig);
    if (!pilihanTp?.tersedia) return { status: 'tanpa_kelas' };
    let idTp = [];
    if (pemakaian.pilihan === 'TP') {
      idTp = idTpKelas(pilihanTp, pemakaian.tp);
      // Isi sendiri per TP tidak membawa TP, jadi tidak perlu cocok.
      if (!idTp && peranTautan(pemakaian).tp) return { status: 'pilih_tp', pilihanTp };
    }
    const butir = butirPemakaian(pemakaian, { asal, asalRef, lama, idTp: idTp ?? pemakaian.tp.map((t) => t.id) });
    await api.tautkanTp(pilihanTp.kelas_mapel_id, { tautan: [butir], ...(konfirmasiTimpa ? { konfirmasi_timpa: true } : {}) }, konfig);
    return { status: 'tertaut' };
  } catch (galat) {
    const u = uraiGalatNilai(galat);
    if (u.jenis === 'manual') return { status: 'konfirmasi', jumlah: u.jumlah };
    return { status: 'gagal', pesan: u.pesan };
  }
}
