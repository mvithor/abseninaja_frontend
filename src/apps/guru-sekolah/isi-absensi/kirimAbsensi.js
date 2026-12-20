// Urutan permintaan simpan absensi. Jumlahnya mengikuti jumlah jam dalam satu blok, tidak pernah jumlah murid.
import { kelompokKirim, rencanaUbah, saringEntri, saringJam, selisihServer, susunBlok } from './aturanAbsensi.js';
import { digantikan, gabungGanti, gantiDariMeta } from '../piket/keteranganGanti.js';

/**
 * Kiriman pertama: satu POST untuk satu blok, hanya bila `jamIds` memang seluruh blok (`utuh`). Sisanya, dan sesudah
 * 409 (`kecuali` terisi), dikirim per jam tanpa murid yang berkonflik pada jam itu (operasional.MD 71.4). `ditolak`
 * membawa jam yang bukan KBM; galat membawa `tersimpan` (jam yang sudah diterima), `ditolak`, dan `jam` yang gagal.
 */
export async function kirimBaru({ api, jadwalId, tanggal, entri, jamIds, kecuali = {}, utuh = true, jadwalIds = null, konfig }) {
  if (utuh && Object.keys(kecuali).length === 0) {
    // `jadwalIds`: jam yang tampil. Server menolak tanpa menulis bila blok yang akan ditulisnya berbeda.
    const hasil = await api.submit({
      jadwal_pelajaran_id: jadwalId, tanggal, apply_block: true, entries: entri, ...(jadwalIds?.length ? { jadwal_ids: jadwalIds } : {}),
    }, konfig);
    return { jam: hasil?.applied_to ?? [jadwalId], ditolak: [] };
  }
  const jam = [];
  const ditolak = [];
  for (const id of jamIds) {
    const entries = saringEntri(kecuali, id, entri);
    if (entries.length === 0) continue;
    try {
      // Berurutan dengan sengaja: penolakan satu jam menghentikan sisanya, dan server mengunci per jam.
      await api.submit({ jadwal_pelajaran_id: id, tanggal, apply_block: false, entries }, konfig);
      jam.push(id);
    } catch (galat) {
      if (galat?.response?.data?.kode !== 'JAM_BUKAN_KBM') throw Object.assign(galat, { tersimpan: jam, ditolak, jam: id });
      ditolak.push(Object.assign(galat, { jam: id }));
    }
  }
  if (jam.length === 0 && ditolak.length > 0) throw Object.assign(ditolak[0], { ditolak });
  return { jam, ditolak };
}

export const muatDaftarJam = ({ api, jamIds, tanggal, konfig }) => Promise.all(jamIds.map((id) => api.idList(id, tanggal, konfig)));

export const muatBlok = async (opsi) => susunBlok(opsi.jamIds, await muatDaftarJam(opsi));

/**
 * Simpan ubah. Baris SELALU dibaca ulang lebih dulu: nilai yang berubah di tempat lain tidak ditimpa tanpa
 * persetujuan, dan `sebelumnya` dikirim supaya server menolak perubahan yang terjadi di sela baca dan tulis.
 */
export async function simpanUbah({
  api, jamIds, tanggal, murid, draf, peta, konfig, keJam = (id) => jamIds.indexOf(id) + 1, jam = null,
}) {
  // `jam` terisi: hanya jam itu yang diperiksa dan ditulis. `murid` yang dikembalikan tetap seluruh blok.
  const daftar = await muatDaftarJam({ api, jamIds, tanggal, konfig });
  // Sesi sudah digantikan sejak dibuka: tidak ada yang dikirim.
  const penggantian = gabungGanti(...daftar.map((d) => gantiDariMeta(d?.meta)));
  if (digantikan(penggantian)) return { jenis: 'digantikan', penggantian };
  const semua = susunBlok(jamIds, daftar);
  const kini = saringJam(semua, jam);
  const selisih = selisihServer(murid, kini, draf, peta, keJam);
  if (selisih.length) return { jenis: 'selisih', murid: semua, selisih };
  const idTerkunci = [];
  const rencana = rencanaUbah(kini, draf, peta, idTerkunci);
  if (rencana.belumAda.length) return { jenis: 'status_hilang', belumAda: rencana.belumAda };
  if (rencana.entries.length === 0) return { jenis: 'kosong', murid: semua, terkunci: rencana.terkunci };
  let { terkunci } = rencana;
  let ditolak = 0;
  let terkirim = 0;
  // Baris yang tidak ditulis disebut dengan murid dan jamnya.
  const asal = new Map(kini.flatMap((m) => m.baris.map((b) => [b.id, `${m.nama} (jam ke ${keJam(b.jam)})`])));
  const sebut = (ids) => ids.map((id) => asal.get(id)).filter(Boolean);
  const namaTerkunci = new Set(idTerkunci);
  const namaDitolak = new Set();
  for (const kelompok of kelompokKirim(rencana.entries, kini)) {
    try {
      const hasil = await api.update(kelompok.entries, kelompok.sebelumnya, konfig);
      terkunci += hasil?.summary?.locked ?? 0;
      ditolak += hasil?.summary?.invalid ?? (hasil?.results ?? []).filter((r) => r.status === 'invalid').length;
      (hasil?.results ?? []).forEach((r) => {
        if (r.status === 'invalid') namaDitolak.add(r.id);
        if (r.status === 'locked') namaTerkunci.add(r.id);
      });
      terkirim += 1;
    } catch (galat) {
      throw Object.assign(galat, { sebagian: terkirim > 0 });
    }
  }
  return {
    jenis: 'tersimpan', murid: semua, terkunci, ditolak,
    namaTerkunci: sebut([...namaTerkunci]), namaDitolak: sebut([...namaDitolak]),
  };
}
