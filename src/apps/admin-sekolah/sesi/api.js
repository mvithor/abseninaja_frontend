// Permintaan dan opsi kueri Sesi Mengajar admin sekolah (kontrak v1.2). Klien disuntikkan, jadi teruji tanpa jaringan.
// Satu permintaan per daftar dan satu per rincian yang dibuka: tidak pernah satu permintaan per baris.
import { ambilGenerasiSesi } from '../../../utils/cacheSesi.js';
import { galatBentuk, hormati429, selangPenyegaran } from '../dasbor/sumber/muat.js';
import { adalahHariIni, petakanDaftar, petakanIngatkan, petakanRincian, tanggalSah } from './aturan.js';

export { pesanDiantrekan, pesanGalatIngatkan, pesanGalatSesi } from './pesan.js';

export const JALUR_SESI = '/api/v1/admin-sekolah/monitoring/sesi';
export const JALUR_INGATKAN = `${JALUR_SESI}/ingatkan`;
export const AKAR_KUNCI_SESI = 'sesi-mengajar';

const denganTanggal = (jalur, tanggal) => (tanggalSah(tanggal) ? `${jalur}?tanggal=${tanggal}` : jalur);

/** `tanggal` null berarti hari ini menurut server. `dasar`: jalur daftar milik portal pemanggil. */
export async function ambilDaftarSesi(klien, tanggal, dasar = JALUR_SESI) {
  const hasil = petakanDaftar((await klien.get(denganTanggal(dasar, tanggal))).data);
  if (!hasil) throw galatBentuk();
  return hasil;
}

export async function ambilRincianSesi(klien, sesiId, tanggal, dasar = JALUR_SESI) {
  const jalur = `${dasar}/${encodeURIComponent(sesiId)}`;
  const hasil = petakanRincian((await klien.get(denganTanggal(jalur, tanggal))).data);
  if (!hasil) throw galatBentuk();
  return hasil;
}

/** `{ dikirimPada, bolehLagiPada }`, atau null bila hasilnya belum pasti. */
export const kirimPengingat = async (klien, sesiId) => (
  petakanIngatkan((await klien.post(JALUR_INGATKAN, { jadwal_id: sesiId })).data)
);

// `diingatkan_pada` baru terisi setelah antrean server diproses, jadi jawaban kiriman disimpan sampai tenggatnya.
// Hanya di memori, milik satu sekolah dan satu sesi masuk.
const kiriman = new Map();
const kunciKiriman = (sekolahId, sesiId) => `${ambilGenerasiSesi()}:${sekolahId}:${sesiId}`;

const tandai = (sesi, { dikirimPada, bolehLagiPada }) => ({
  ...sesi, bisaDiingatkan: false, bolehLagiPada, diingatkanPada: dikirimPada ?? sesi.diingatkanPada,
});

/**
 * Menimpa satu sesi dengan kiriman yang jedanya masih berlaku. `pengingatAntre` selalu ditempel (riwayat server bisa
 * terlambat beberapa detik); jedanya hanya pada baris yang masih dibolehkan server atau belum punya waktu kirim: baris
 * tanggal lain (tidak bisa diingatkan) tidak ikut ditandai.
 */
export function gabungKiriman(sekolahId, sesi, sekarang = Date.now()) {
  const catatan = kiriman.get(kunciKiriman(sekolahId, sesi.sesiId));
  if (!catatan || !(Date.parse(catatan.bolehLagiPada ?? '') > sekarang)) return sesi;
  const perlu = sesi.bisaDiingatkan || (sesi.bolehLagiPada && !sesi.diingatkanPada);
  return { ...(perlu ? tandai(sesi, catatan) : sesi), pengingatAntre: { pada: catatan.dikirimPada } };
}

// Satu kiriman berjalan per generasi sesi, sekolah, dan sesi: tombol di baris, panel, dan dasbor berbagi penjaga ini,
// juga sesudah yang memulainya ditutup.
const berjalan = new Set();
const SUDAH_BERJALAN = Symbol('sudah berjalan');

export const kunciIngatkan = (sekolahId, sesiId) => [AKAR_KUNCI_SESI, 'ingatkan', ambilGenerasiSesi(), sekolahId, sesiId];

async function kirimSekali(klien, sekolahId, sesiId) {
  const kunci = kunciKiriman(sekolahId, sesiId);
  if (berjalan.has(kunci)) return SUDAH_BERJALAN;
  berjalan.add(kunci);
  try {
    return await kirimPengingat(klien, sesiId);
  } finally {
    berjalan.delete(kunci);
  }
}

export const kunciDaftarSesi = (userId, sekolahId, ...sisa) => [AKAR_KUNCI_SESI, userId, sekolahId, 'daftar', ...sisa];
export const kunciRincianSesi = (userId, sekolahId, ...sisa) => [AKAR_KUNCI_SESI, userId, sekolahId, 'rincian', ...sisa];

// Pola dasbor: tanpa ulang otomatis, hari ini disegarkan tiap menit, tanggal lain tidak.
const penyegaran = (tanggal, hariSekolah) => ({
  staleTime: 30_000,
  retry: false,
  refetchInterval: (kueri) => {
    const { data, error } = kueri.state;
    const hariIni = data?.meta ? adalahHariIni(data.meta) : (tanggal ?? hariSekolah) === hariSekolah;
    return hariIni ? selangPenyegaran(data, error) : false;
  },
});

/**
 * Data: `{ daftar, meta }`. `tanggal` null = hari ini; `hariSekolah` (tanggal di zona sekolah) ikut kunci supaya
 * pergantian hari tidak menampilkan data kemarin sebagai "hari ini".
 */
export const opsiDaftarSesi = (klien, { userId, sekolahId, tanggal = null, hariSekolah, aktif = true }) => ({
  queryKey: kunciDaftarSesi(userId, sekolahId, tanggal ?? `kini:${hariSekolah}`),
  queryFn: hormati429('sesi:daftar', async () => {
    const hasil = await ambilDaftarSesi(klien, tanggal);
    return { ...hasil, daftar: hasil.daftar.map((s) => gabungKiriman(sekolahId, s)) };
  }),
  enabled: aktif,
  ...penyegaran(tanggal, hariSekolah),
});

/** Data: `{ rincian, meta }`. */
export const opsiRincianSesi = (klien, { userId, sekolahId, sesiId, tanggal, hariSekolah, aktif = true }) => ({
  queryKey: kunciRincianSesi(userId, sekolahId, tanggal, sesiId),
  queryFn: hormati429('sesi:rincian', async () => {
    const hasil = await ambilRincianSesi(klien, sesiId, tanggal);
    return { ...hasil, rincian: gabungKiriman(sekolahId, hasil.rincian) };
  }),
  enabled: aktif && Boolean(sesiId),
  ...penyegaran(tanggal, hariSekolah),
});

const perbarui = (sekolahId, sesiId) => (data) => {
  const ubah = (s) => (s.sesiId === sesiId ? gabungKiriman(sekolahId, s) : s);
  if (data?.daftar) return { ...data, daftar: data.daftar.map(ubah) };
  return data?.rincian ? { ...data, rincian: ubah(data.rincian) } : data;
};

/**
 * Opsi `useMutation` pengingat; variabelnya model sesi. `saatBerhasil(hasil, sesi)` (hasil null = belum pasti) dan
 * `saatGagal(galat, sesi)` tetap terpanggil walau tombolnya sudah tidak tampil. Panggilan yang ditolak karena sesinya
 * sedang dikirim tidak memberi tahu apa pun; `saatSelesai` terpanggil pada semua akhir.
 */
export const opsiIngatkan = (klien, queryClient, { userId, sekolahId, sesiId, saatBerhasil, saatGagal, saatSelesai }) => {
  // Dasbor memakai kueri daftar yang sama, jadi satu akar kunci sudah mencakup keduanya.
  const segarkan = () => queryClient.invalidateQueries({ queryKey: [AKAR_KUNCI_SESI, userId, sekolahId] });
  return {
    ...(sesiId && { mutationKey: kunciIngatkan(sekolahId, sesiId) }),
    mutationFn: (sesi) => kirimSekali(klien, sekolahId, sesi.sesiId),
    onSettled: () => saatSelesai?.(),
    onSuccess: (hasil, sesi) => {
      if (hasil === SUDAH_BERJALAN) return;
      if (hasil) {
        kiriman.set(kunciKiriman(sekolahId, sesi.sesiId), hasil);
        queryClient.setQueriesData({ queryKey: [AKAR_KUNCI_SESI, userId, sekolahId] }, perbarui(sekolahId, sesi.sesiId));
      }
      segarkan();
      saatBerhasil?.(hasil, sesi);
    },
    onError: (galat, sesi) => {
      segarkan();
      saatGagal?.(galat, sesi);
    },
  };
};
