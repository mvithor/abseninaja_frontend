// Urutan permintaan simpan absensi. Jumlahnya mengikuti jumlah jam dalam satu blok, tidak pernah jumlah murid.
import { dikoreksiLain, rencanaUbah, saringEntri, susunBlok } from './aturanAbsensi.js';

/**
 * Kiriman pertama: satu POST untuk satu blok. Sesudah 409 (`kecuali` terisi) dikirim per jam tanpa murid yang
 * berkonflik pada jam itu (operasional.MD 71.4). Galat membawa `tersimpan`: jam yang sudah diterima.
 */
export async function kirimBaru({ api, jadwalId, tanggal, entri, jamIds, kecuali = {} }) {
  if (Object.keys(kecuali).length === 0) {
    const hasil = await api.submit({ jadwal_pelajaran_id: jadwalId, tanggal, apply_block: true, entries: entri });
    return { jam: hasil?.applied_to ?? [jadwalId], ditolak: [] };
  }
  const jam = [];
  const ditolak = [];
  for (const id of jamIds) {
    const entries = saringEntri(kecuali, id, entri);
    if (entries.length === 0) continue;
    try {
      // Berurutan dengan sengaja: penolakan satu jam menghentikan sisanya, dan server mengunci per jam.
      // eslint-disable-next-line no-await-in-loop
      await api.submit({ jadwal_pelajaran_id: id, tanggal, apply_block: false, entries });
      jam.push(id);
    } catch (galat) {
      if (galat?.response?.data?.kode !== 'JAM_BUKAN_KBM') throw Object.assign(galat, { tersimpan: jam });
      ditolak.push(galat);
    }
  }
  if (jam.length === 0 && ditolak.length > 0) throw ditolak[0];
  return { jam, ditolak };
}

export const muatDaftarJam = ({ api, jamIds, tanggal }) => Promise.all(jamIds.map((id) => api.idList(id, tanggal)));

export const muatBlok = async (opsi) => susunBlok(opsi.jamIds, await muatDaftarJam(opsi));

/** `periksa`: simpan sebelumnya gagal, jadi baris dibaca ulang dan yang dikoreksi di tempat lain tidak dikirim. */
export async function simpanUbah({ api, jamIds, tanggal, murid, draf, peta, periksa = false }) {
  let kini = murid;
  if (periksa) {
    kini = await muatBlok({ api, jamIds, tanggal });
    const ids = dikoreksiLain(murid, kini, draf, peta);
    if (ids.length) return { jenis: 'dikoreksi', murid: kini, ids };
  }
  const rencana = rencanaUbah(kini, draf, peta);
  if (rencana.belumAda.length) return { jenis: 'status_hilang', belumAda: rencana.belumAda };
  if (rencana.entries.length === 0) return { jenis: 'kosong', terkunci: rencana.terkunci };
  const hasil = await api.update(rencana.entries);
  return { jenis: 'tersimpan', terkunci: rencana.terkunci + (hasil?.summary?.locked ?? 0) };
}
