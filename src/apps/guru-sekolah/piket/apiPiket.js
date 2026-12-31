// Rute guru piket. Semua badan permintaan ketat di server, jadi hanya kunci yang dikenal yang dikirim. Tanggal
// penggantian selalu hari ini menurut server, jadi tidak dikirim. `konfig` membawa `sesiMasihSama`.
const JALUR = '/api/v1/guru/piket';
const data = (janji) => janji.then((r) => r?.data?.data ?? null);

export const kunciPiket = Object.freeze({
  status: (userId, hariIni) => ['guru-piket', userId, 'status', hariIni],
  dasbor: (userId, hariIni) => ['guru-piket', userId, 'dasbor', hariIni],
  kandidat: (userId, jadwalIds) => ['guru-piket', userId, 'kandidat', jadwalIds.join()],
});

export const ambilStatusPiket = (klien) => data(klien.get(`${JALUR}/status`));
export const ambilDasborPiket = (klien) => data(klien.get(`${JALUR}/dasbor`));
/** `{ daftar, guruAsal }`; `guruAsal` (`{ pegawai_id, berizin, jenis_izin }`) bersebelahan dengan `data`, null pada server lama. */
export const ambilKandidat = (klien, jadwalIds) => klien.get(`${JALUR}/kandidat`, { params: { jadwal_ids: jadwalIds.join(',') } })
  .then((r) => ({ daftar: r?.data?.data ?? [], guruAsal: r?.data?.guru_asal ?? null }));

export const tunjukPengganti = (klien, badan, konfig) => data(klien.post(`${JALUR}/penggantian`, badan, konfig));
export const gantiPengganti = (klien, kelompokId, penggantiId, konfig) => data(klien.put(
  `${JALUR}/penggantian/${encodeURIComponent(kelompokId)}`, { pengganti_pegawai_id: penggantiId }, konfig,
));
export const batalkanPenggantian = (klien, kelompokId, alasan, konfig) => data(klien.delete(
  `${JALUR}/penggantian/${encodeURIComponent(kelompokId)}`, { ...konfig, data: alasan ? { alasan } : {} },
));
