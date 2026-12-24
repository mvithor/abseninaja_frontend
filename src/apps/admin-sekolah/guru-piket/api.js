// Satu-satunya tempat pemanggilan API guru piket admin sekolah. `klien` = axiosInstance (di uji: tiruan).
// Badan permintaan ketat di server, jadi hanya kunci kontrak yang dikirim. Satu permintaan per sumber: tidak ada
// permintaan per baris dan tidak ada polling.
import { PESAN_BENTUK_ASING, bacaGalat } from '../../presensi-pegawai/apiPresensiPegawai.js';
import { ambilAtauBelumTersedia, galatBentuk, hormati429, ulangiMuat } from '../dasbor/sumber/muat.js';

export const JALUR = Object.freeze({
  piket: '/api/v1/admin-sekolah/guru-piket',
  penggantian: '/api/v1/admin-sekolah/penggantian',
  guru: '/api/v1/admin-sekolah/guru',
  opsiGuru: '/api/v1/admin-sekolah/dropdown/guru',
  jadwal: '/api/v1/admin-sekolah/jadwal-mapel',
  sesi: '/api/v1/admin-sekolah/monitoring/sesi',
});

const AKAR = 'guru-piket';
export const kunciPiket = (userId) => [AKAR, userId, 'jadwal'];
/** Awalan semua rentang: satu invalidasi menyegarkan daftar yang tampil dan penanda sesi di dialog. */
export const kunciPenggantianSemua = (userId) => [AKAR, userId, 'penggantian'];
export const kunciPenggantian = (userId, dari, sampai) => [...kunciPenggantianSemua(userId), dari, sampai];
export const kunciPerluSemua = (userId) => [AKAR, userId, 'perlu'];
export const kunciPerlu = (userId, sekolahId) => [...kunciPerluSemua(userId), sekolahId];
export const kunciKandidatSemua = (userId) => [AKAR, userId, 'kandidat'];
export const kunciKandidat = (userId, tanggal, ids) => [...kunciKandidatSemua(userId), tanggal, ids];
export const kunciGuru = (userId) => [AKAR, userId, 'guru'];
export const kunciOpsiGuru = (userId) => [AKAR, userId, 'opsi-guru'];
export const kunciJadwalGuru = (userId, guruId) => [AKAR, userId, 'jadwal-guru', guruId];
export const kunciSesiTanggal = (userId, tanggal) => [AKAR, userId, 'sesi-tanggal', tanggal];

const SEGAR_MS = 30 * 1000;
// Sesi satu tanggal memuat seluruh sekolah dan hanya berubah bila jadwal atau kalender diubah.
const SEGAR_SESI_MS = 5 * 60 * 1000;

async function ambilDaftar(klien, jalur, params) {
  const data = (await klien.get(jalur, params ? { params } : undefined))?.data?.data;
  if (!Array.isArray(data)) throw galatBentuk();
  return data;
}

// Batas baca server berlaku per akun, jadi `Retry-After` satu bacaan menahan semua bacaan layar ini.
const opsiBaca = (queryKey, jalankan) => ({
  queryKey,
  queryFn: hormati429('piket:baca', jalankan),
  retry: ulangiMuat,
  staleTime: SEGAR_MS,
});

export const opsiPiket = (klien, userId) => opsiBaca(kunciPiket(userId), () => ambilDaftar(klien, JALUR.piket));

export const opsiPenggantian = (klien, userId, dari, sampai) => (
  opsiBaca(kunciPenggantian(userId, dari, sampai), () => ambilDaftar(klien, JALUR.penggantian, { dari, sampai }))
);

/** `guru_asal` (keadaan izin guru yang digantikan) tidak dikirim server lama: null. */
export const opsiKandidat = (klien, userId, tanggal, ids) => opsiBaca(kunciKandidat(userId, tanggal, ids), async () => {
  const isi = (await klien.get(`${JALUR.penggantian}/kandidat`, { params: { jadwal_ids: ids, tanggal } }))?.data;
  if (!Array.isArray(isi?.data)) throw galatBentuk();
  return { daftar: isi.data, guruAsal: isi.guru_asal ?? null };
});

/** Jam yang perlu pengganti, rentang bawaan server (hari ini sampai +14). Server lama menjawab 404: belum tersedia. */
export const opsiPerlu = (klien, userId, sekolahId) => opsiBaca(kunciPerlu(userId, sekolahId), () => (
  ambilAtauBelumTersedia(klien, `${JALUR.penggantian}/perlu`, (isi) => {
    if (!Array.isArray(isi?.data)) throw galatBentuk();
    const { alasan_kosong: alasanKosong = null, dari = null, sampai = null } = isi.meta ?? {};
    return { baris: isi.data, alasanKosong, dari, sampai };
  })
));

export const opsiGuru = (klien, userId) => opsiBaca(kunciGuru(userId), () => ambilDaftar(klien, JALUR.guru));

export const opsiGuruAsal = (klien, userId) => opsiBaca(kunciOpsiGuru(userId), () => ambilDaftar(klien, JALUR.opsiGuru));

/** Seluruh jadwal pelajaran satu guru; hari dipilih di layar, jadi ganti tanggal tidak meminta ulang. */
export const opsiJadwalGuru = (klien, userId, guruId) => (
  opsiBaca(kunciJadwalGuru(userId, guruId), () => ambilDaftar(klien, JALUR.jadwal, { guru_id: guruId, limit: 'all' }))
);

/**
 * Sesi mengajar seluruh sekolah pada satu tanggal, disimpan per tanggal dan disaring per guru di layar. Batas lajunya
 * terpisah di server, jadi jeda 429-nya tidak menahan bacaan lain.
 */
export const opsiSesiTanggal = (klien, userId, tanggal) => ({
  queryKey: kunciSesiTanggal(userId, tanggal),
  queryFn: hormati429('piket:sesi', async () => {
    const isi = (await klien.get(JALUR.sesi, { params: { tanggal } }))?.data;
    if (!Array.isArray(isi?.data)) throw galatBentuk();
    const { keadaan = null, keterangan_libur: keteranganLibur = null } = isi.meta ?? {};
    return { sesi: isi.data, keadaan, keteranganLibur };
  }),
  retry: ulangiMuat,
  staleTime: SEGAR_SESI_MS,
});

const satu = (jalur, id) => `${jalur}/${encodeURIComponent(id)}`;

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

/**
 * Penulisan: `Retry-After` menahan semua penulisan layar ini, dan 2xx berbentuk asing menjadi hasil belum pasti (pola
 * `tulis()` presensi pegawai). Galat axios dibiarkan apa adanya.
 */
const tulis = (permintaan, periksa) => hormati429('piket:tulis', async () => {
  const isi = (await permintaan())?.data;
  if (!periksa(isi)) throw new Error(PESAN_BENTUK_ASING);
  return isi.data ?? null;
})();

const berkelompok = (isi) => Boolean(isi?.data?.kelompok_id);

// Kontrak tidak menyebut badan jawaban tambah piket: cukup objek JSON.
export const tambahPiket = (klien, badan) => tulis(() => klien.post(JALUR.piket, badan), adalahObjek);
export const cabutPiket = (klien, id) => tulis(() => klien.delete(satu(JALUR.piket, id)), (isi) => Boolean(isi?.data?.id));
export const tunjukPengganti = (klien, badan) => tulis(() => klien.post(JALUR.penggantian, badan), berkelompok);
export const gantiPengganti = (klien, { kelompokId, penggantiId }) => (
  tulis(() => klien.put(satu(JALUR.penggantian, kelompokId), { pengganti_pegawai_id: Number(penggantiId) }), berkelompok)
);
export const batalkanPenggantian = (klien, { kelompokId, alasan }) => {
  const teks = String(alasan ?? '').trim();
  return tulis(
    () => klien.delete(satu(JALUR.penggantian, kelompokId), { data: teks ? { alasan: teks } : {} }),
    (isi) => berkelompok(isi) && isi.data.status === 'DIBATALKAN',
  );
};

/** Teks galat bacaan: pesan server bila ada, selain itu kalimat baku repo. */
export const pesanMuat = (galat) => (galat?.bentukAsing ? galat.message : bacaGalat(galat).pesan);
