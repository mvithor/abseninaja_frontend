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

const menit = (nilai) => {
  const cocok = /^(\d\d):(\d\d)/.exec(nilai ?? '');
  return cocok ? Number(cocok[1]) * 60 + Number(cocok[2]) : NaN;
};

// Entri `penggantian[]` tingkat atas yang menjadi bagian satu sesi (blok jam). Bila entri membawa `jadwal_ids`, semuanya harus
// termasuk jam sesi itu. Bila tidak, dicocokkan lewat guru asal, kelas, mata pelajaran, dan rentang jam yang ada di dalam sesi.
function kelompokDalamSesi(s, entri) {
  if (!entri?.kelompok_id || entri.status === 'DIBATALKAN') return false;
  const jamSesi = s.jadwal_ids ?? [];
  if (Array.isArray(entri.jadwal_ids) && entri.jadwal_ids.length > 0) {
    return entri.jadwal_ids.every((id) => jamSesi.includes(id));
  }
  const [mulai, selesai, mulaiSesi, selesaiSesi] = [entri.jam_mulai, entri.jam_selesai, s.jam_mulai, s.jam_selesai].map(menit);
  if (![mulai, selesai, mulaiSesi, selesaiSesi].every(Number.isFinite) || selesai <= mulai) return false;
  const sama = (a, b) => a !== undefined && a !== null && a === b;
  return mulai >= mulaiSesi && selesai <= selesaiSesi
    && sama(entri.guru_asal?.pegawai_id, s.guru_asal?.pegawai_id) && sama(entri.kelas, s.kelas)
    && sama(entri.mata_pelajaran, s.mata_pelajaran);
}

// Sesi dua jam atau lebih yang dipegang beberapa kelompok pengganti dipecah satu baris per kelompok, urut menurut jam, dengan
// jam dan nama pengganti masing-masing. Jam yang belum punya pengganti menjadi satu baris sendiri. Null bila tidak dapat
// dipecah dengan pasti (kelompok pada sesi tidak ada di larik atas, jam tumpang tindih, atau sisa jamnya ambigu).
function pecahSesi(s, kelompok, kunci, kebutuhan) {
  const terurut = [...kelompok].sort((x, y) => menit(x.jam_mulai) - menit(y.jam_mulai));
  const rentang = terurut.map((g) => [menit(g.jam_mulai), menit(g.jam_selesai)]);
  const awal = menit(s.jam_mulai);
  const akhir = menit(s.jam_selesai);
  if (![awal, akhir, ...rentang.flat()].every(Number.isFinite)) return null;
  if (rentang.some(([m, a], i) => a <= m || (i > 0 && m < rentang[i - 1][1]))) return null;
  const hasil = terurut.map((g) => baris(
    { ...s, jadwal_ids: g.jadwal_ids ?? [], jam_mulai: g.jam_mulai, jam_selesai: g.jam_selesai, terisi: g.terisi ?? g.fase === 'TERISI' },
    g, `${kunci}#${g.kelompok_id}`, kebutuhan,
  ));
  const celah = [];
  let kursor = awal;
  rentang.forEach(([m, a]) => {
    if (m > kursor) celah.push([kursor, m]);
    kursor = Math.max(kursor, a);
  });
  if (kursor < akhir) celah.push([kursor, akhir]);
  if (celah.length === 0) return hasil;
  if (celah.length > 1 || terurut.some((g) => !(g.jadwal_ids?.length > 0))) return null;
  const dipegang = new Set(terurut.flatMap((g) => g.jadwal_ids));
  const sisaIds = (s.jadwal_ids ?? []).filter((id) => !dipegang.has(id));
  if (sisaIds.length === 0) return hasil;
  const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}:00`;
  const [m, a] = celah[0];
  const sisa = baris(
    { ...s, jadwal_ids: sisaIds, jam_mulai: hhmm(m), jam_selesai: hhmm(a), terisi: Boolean(s.terisi) && !terurut.some((g) => g.fase === 'TERISI') },
    null, `${kunci}#sisa`, kebutuhan,
  );
  return [...hasil, sisa].sort((x, y) => menit(x.jamMulai) - menit(y.jamMulai));
}

/**
 * Baris daftar sesi dan jumlah penugasan tambahan akibat sesi yang dipecah per kelompok. Penggantian aktif yang tidak menempel
 * pada sesi mana pun tetap ditampilkan sebagai baris sendiri, supaya masih dapat diganti atau dibatalkan.
 */
export function susunPiket(dasbor) {
  const atas = (dasbor?.penggantian ?? []).filter((e) => e && typeof e === 'object');
  const tercakup = new Set();
  let tambahan = 0;
  const sesi = (dasbor?.sesi ?? []).flatMap((s) => {
    const kunci = s.kelompok_kunci ?? (s.jadwal_ids ?? []).join();
    const kebutuhan = s.kebutuhan ?? null;
    const sendiri = aktif(s.penggantian);
    const kelompok = atas.filter((e) => kelompokDalamSesi(s, e));
    const idKelompok = new Set(kelompok.map((e) => e.kelompok_id));
    if (kelompok.length > 1 && idKelompok.size === kelompok.length && (!sendiri || idKelompok.has(sendiri.kelompok_id))) {
      const pecah = pecahSesi(s, kelompok, kunci, kebutuhan);
      if (pecah) {
        kelompok.forEach((e) => tercakup.add(e.kelompok_id));
        tambahan += kelompok.length - (sendiri ? 1 : 0);
        return pecah;
      }
    }
    if (sendiri?.kelompok_id) tercakup.add(sendiri.kelompok_id);
    return [baris(s, sendiri, kunci, kebutuhan)];
  });
  const lain = atas
    .filter((p) => p.status === 'DIKONFIRMASI' && !tercakup.has(p.kelompok_id))
    .map((p) => baris(p, p, `ganti-${p.kelompok_id}`, null));
  return { baris: [...sesi, ...lain], tambahan };
}

export const susunBarisPiket = (dasbor) => susunPiket(dasbor).baris;

/** Angka ringkasan dari server; penugasan yang dihitung satu pada sesi terpecah ditambah menurut jumlah baris yang tampil. */
export function angkaRingkasan(dasbor, kunci, tambahan) {
  const nilai = dasbor?.ringkasan?.[kunci];
  if (!Number.isFinite(nilai)) return null;
  return kunci === 'sudah_ditugaskan' ? nilai + tambahan : nilai;
}

// `terisi` benar bila SEBAGIAN jam sudah diisi: sisanya masih dapat digantikan (server melewati yang terisi). Yang sudah
// terisi dan tidak disebut butuh apa pun tidak ditawarkan.
export const bolehTunjuk = (b) => !b.penggantian && b.jadwalIds.length > 0 && !(b.terisi && !b.kebutuhan);
export const bolehUbah = (b) => Boolean(b.penggantian) && b.penggantian.fase !== 'TERISI';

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

export function uraiGalatPiket(galat) {
  const respons = galat?.response;
  if (!respons) return { jenis: 'jaringan', kode: null, pesan: 'Koneksi terputus atau server tidak menjawab. Periksa koneksi lalu coba lagi.' };
  const { status } = respons;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : {};
  const kode = data.kode ?? null;
  const dariServer = teksServerAman(data.message ?? data.msg)?.replace(/\bsiswa\b/gi, 'murid');
  if (status === 429) return { jenis: 'sibuk', kode, pesan: dariServer ?? 'Server sedang sibuk. Coba lagi sebentar.' };
  if (status >= 500) {
    return { jenis: 'server', kode, pesan: 'Server sedang bermasalah. Coba lagi sebentar.' };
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
