// Aturan murni layar Piket: susunan baris sesi, alasan, teks keadaan, dan galat. Data yang tidak ada ditulis "-".
import { adalahEndpointBelumAda, PESAN_LAYANAN_BELUM_TERSEDIA, teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { titikJam } from '../dasbor/presensiDasbor.js';
import { jamMenit } from '../isi-absensi/aturanRiwayat.js';

export const MIN_ALASAN = 5;
export const MAKS_ALASAN = 300;

export const jamTampil = (nilai) => titikJam(jamMenit(nilai)) ?? '-';
export const rentangJam = (baris) => `${jamTampil(baris.jamMulai)} sampai ${jamTampil(baris.jamSelesai)}`;

const TUTUP = {
  BUKAN_JADWAL: ['Bukan jadwal piket hari ini', 'Halaman Piket hanya terbuka pada hari jadwal piket.'],
  LIBUR: ['Hari ini libur', 'Tidak ada piket pada hari libur.'],
  BERIZIN: ['Tercatat berizin hari ini', 'Piket tidak dibuka bagi guru yang sedang berizin.'],
};
export const teksTutup = (alasan) => TUTUP[alasan] ?? ['Piket belum terbuka', 'Halaman ini terbuka saat dijadwalkan piket.'];

const KOSONG = {
  TIDAK_ADA_SEMESTER: ['Belum ada semester aktif', 'Sesi muncul setelah semester ajaran aktif diatur admin sekolah.'],
  LIBUR: ['Hari ini libur', 'Tidak ada sesi pelajaran pada hari libur.'],
  TANPA_SESI: ['Tidak ada sesi pelajaran', 'Tidak ada sesi pelajaran hari ini.'],
};
export const teksKosong = (alasan) => KOSONG[alasan] ?? null;

export const TAG_KEBUTUHAN = Object.freeze({
  IZIN: { nada: 'ms', ikon: 'alt', teks: 'Guru berizin' },
  BELUM_ISI: { nada: 'ms', ikon: 'clk', teks: 'Belum diisi' },
});
export const TAG_FASE = Object.freeze({
  MENUNGGU_JAM: { nada: null, ikon: 'clk', teks: 'Menunggu jam' },
  BERJALAN: { nada: 'ms', ikon: 'clk', teks: 'Sedang berjalan' },
  TERISI: { nada: 'm', ikon: 'chk', teks: 'Terisi' },
  TIDAK_TERISI: { nada: 'ms', ikon: 'alt', teks: 'Tidak terisi' },
});
const PERAN_PEMILIH = { PIKET: 'guru piket', ADMIN: 'admin' };
export const dipilihOleh = (p) => {
  const peran = PERAN_PEMILIH[p?.peran_pemilih];
  if (!p?.dipilih_oleh) return peran ? `Dipilih oleh ${peran}` : '';
  return `Dipilih oleh ${p.dipilih_oleh}${peran ? ` (${peran})` : ''}`;
};

const aktif = (p) => (p && p.status !== 'DIBATALKAN' ? p : null);

const baris = (s, penggantian, kunci, kebutuhan) => ({
  kunci,
  jadwalIds: s.jadwal_ids ?? [],
  kelas: s.kelas || '-',
  mapel: s.mata_pelajaran || '-',
  jamMulai: s.jam_mulai,
  jamSelesai: s.jam_selesai,
  guruAsal: s.guru_asal?.nama || '-',
  kebutuhan,
  terisi: Boolean(s.terisi),
  penggantian,
});

/**
 * Baris daftar sesi. Penggantian aktif yang tidak menempel pada sesi mana pun tetap ditampilkan sebagai baris sendiri,
 * supaya masih dapat diganti atau dibatalkan.
 */
export function susunBarisPiket(dasbor) {
  const sesi = (dasbor?.sesi ?? []).map((s) => baris(
    s, aktif(s.penggantian), s.kelompok_kunci ?? (s.jadwal_ids ?? []).join(), s.kebutuhan ?? null,
  ));
  const tercakup = new Set(sesi.map((b) => b.penggantian?.kelompok_id).filter(Boolean));
  const lain = (dasbor?.penggantian ?? [])
    .filter((p) => p.status === 'DIKONFIRMASI' && !tercakup.has(p.kelompok_id))
    .map((p) => baris(p, p, `ganti-${p.kelompok_id}`, null));
  return [...sesi, ...lain];
}

export const bolehTunjuk = (b) => !b.penggantian && !b.terisi && b.jadwalIds.length > 0;
export const bolehUbah = (b) => Boolean(b.penggantian) && !b.terisi && b.penggantian.fase !== 'TERISI';

export const jenisAlasan = (b) => (b.kebutuhan === 'IZIN' ? 'IZIN' : 'BERHALANGAN');

/** '' = sah. Guru berizin boleh tanpa alasan; selain itu wajib 5 sampai 300 karakter. */
export function periksaAlasan(jenis, teks) {
  const n = teks.trim().length;
  if (n > MAKS_ALASAN) return `Alasan paling banyak ${MAKS_ALASAN} karakter.`;
  if (jenis === 'BERHALANGAN' && n < MIN_ALASAN) return `Alasan wajib diisi, ${MIN_ALASAN} sampai ${MAKS_ALASAN} karakter.`;
  return '';
}

export function badanTunjuk(b, penggantiId, teks) {
  const alasan = teks.trim();
  return {
    jadwal_pelajaran_ids: b.jadwalIds,
    pengganti_pegawai_id: penggantiId,
    alasan_jenis: jenisAlasan(b),
    ...(alasan ? { alasan } : {}),
  };
}

/** Jam yang dilewati server karena sudah diisi, disebut menurut urutannya dalam sesi. '' = tidak ada yang dilewati. */
export function pesanDilewati(b, dilewati) {
  if (!dilewati?.length) return '';
  const ke = dilewati.map((id) => b.jadwalIds.indexOf(id) + 1).filter((n) => n > 0).sort((x, y) => x - y);
  const sesi = `sesi ${b.mapel} · ${b.kelas}, ${rentangJam(b)}`;
  const jam = ke.length === dilewati.length ? `Jam ke ${ke.join(', ')}` : `${dilewati.length} jam`;
  return `${jam} pada ${sesi} sudah diisi, jadi tidak digantikan.`;
}

const DETIK_BAWAAN = 5;
export function uraiGalatPiket(galat) {
  const respons = galat?.response;
  if (!respons) return { jenis: 'jaringan', kode: null, pesan: 'Koneksi terputus atau server tidak menjawab. Periksa koneksi lalu coba lagi.' };
  const { status } = respons;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : {};
  const kode = data.kode ?? null;
  const dariServer = teksServerAman(data.message ?? data.msg)?.replace(/\bsiswa\b/gi, 'murid');
  const detik = Number(respons.headers?.['retry-after']);
  const jeda = detik > 0 ? Math.min(detik, 60) : DETIK_BAWAAN;
  if (status === 429) return { jenis: 'sibuk', kode, pesan: dariServer ?? 'Server sedang sibuk. Coba lagi sebentar.', detik: jeda };
  if (status >= 500) {
    return { jenis: 'server', kode, pesan: 'Server sedang bermasalah. Coba lagi sebentar.', ...(status === 503 ? { detik: jeda } : {}) };
  }
  if (adalahEndpointBelumAda(galat)) return { jenis: 'belum_ada', kode, pesan: PESAN_LAYANAN_BELUM_TERSEDIA };
  return {
    jenis: kode === 'BUKAN_PIKET_SAAT_INI' ? 'bukan_piket' : 'ditolak', kode, pesan: dariServer ?? 'Permintaan ditolak server.',
  };
}

export const ulangiPiket = (jumlahGagal, galat) => {
  const status = galat?.response?.status;
  return !(status >= 400 && status < 500) && jumlahGagal < 2;
};
