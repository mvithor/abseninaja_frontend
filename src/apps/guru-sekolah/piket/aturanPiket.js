// Aturan murni layar Piket: susunan baris sesi, alasan, teks keadaan, dan galat. Data yang tidak ada ditulis "-".
import { adalahEndpointBelumAda, PESAN_LAYANAN_BELUM_TERSEDIA, teksServerAman } from '../../../utils/hasilTidakPasti.js';
import {
  bandingkanKelas, kelasBesertaJam, kelasPenggantian, lewatBatas, mapelPenggantian,
} from '../../admin-sekolah/guru-piket/aturan.js';
import { titikJam } from '../dasbor/presensiDasbor.js';
import { jamMenit } from '../isi-absensi/aturanRiwayat.js';

export const MIN_ALASAN = 5;
export const MAKS_ALASAN = 300;

export const jamTampil = (nilai) => titikJam(jamMenit(nilai)) ?? '-';
export const rentangJam = (baris) => `${jamTampil(baris.jamMulai)} sampai ${jamTampil(baris.jamSelesai)}`;

/** Sesi yang sedang digantikan. Ganti dan Batalkan berlaku untuk seluruh penunjukan, jadi semua kelasnya disebut. */
export function sesiGantiTeks(b) {
  const penunjukan = { jam: b.jamGanti, mata_pelajaran: b.mapel };
  const rinci = kelasBesertaJam(penunjukan, (j) => rentangJam({ jamMulai: j.jam_mulai, jamSelesai: j.jam_selesai }));
  return rinci ? `${mapelPenggantian(penunjukan)} · ${rinci}` : `${b.mapel} · ${b.kelas}, ${rentangJam(b)}`;
}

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
  IZIN: { nada: 'ms', ikon: 'alt', teks: 'Izin' }, // teksnya diganti `b.izin` (Izin, Sakit, atau tanpa izin)
  BELUM_ISI: { nada: 'ms', ikon: 'clk', teks: 'Belum diisi' },
});
export const TAG_FASE = Object.freeze({
  MENUNGGU_JAM: { nada: null, ikon: 'clk', teks: 'Menunggu jam' },
  BERJALAN: { nada: 'ms', ikon: 'clk', teks: 'Sedang berjalan' },
  TERISI: { nada: 'm', ikon: 'chk', teks: 'Terisi' },
  TIDAK_TERISI: { nada: 'ms', ikon: 'alt', teks: 'Tidak terisi' },
});
const PERAN_PEMILIH = { PIKET: 'guru piket', ADMIN: 'admin', WAKA: 'Waka Kurikulum' };
// Nilai yang tidak dikenal diperlakukan seperti ADMIN (kontrak); tanpa nilai tidak ada peran yang ditulis.
const peranPemilih = (nilai) => {
  if (!nilai) return undefined;
  return Object.hasOwn(PERAN_PEMILIH, nilai) ? PERAN_PEMILIH[nilai] : PERAN_PEMILIH.ADMIN;
};
export const dipilihOleh = (p) => {
  const peran = peranPemilih(p?.peran_pemilih);
  if (!p?.dipilih_oleh) return peran ? `Dipilih oleh ${peran}` : '';
  return `Dipilih oleh ${p.dipilih_oleh}${peran ? ` (${peran})` : ''}`;
};

const aktif = (p) => (p && p.status !== 'DIBATALKAN' ? p : null);
const terisiKelompok = (g) => Boolean(g.terisi ?? g.fase === 'TERISI');

export const TANPA_IZIN = 'Tanpa izin (mendadak)';
const jenisIzin = (nilai) => (nilai === 'Izin' || nilai === 'Sakit' ? nilai : null);

// Keadaan izin guru asal satu baris: 'Izin', 'Sakit', 'Tanpa izin (mendadak)', atau null. `jenis_izin` (izin pegawai)
// didahulukan; `rinci` = entri `penggantian[]` tingkat atas, pembawa `alasan_jenis` bagi penggantian yang menempel di sesi.
const izinBaris = (s, penggantian, rinci, kebutuhan) => {
  const jenis = jenisIzin(penggantian?.jenis_izin) ?? jenisIzin(rinci?.jenis_izin) ?? jenisIzin(s.jenis_izin);
  if (jenis) return jenis;
  const alasan = penggantian?.alasan_jenis ?? rinci?.alasan_jenis;
  if (alasan === 'BERHALANGAN') return TANPA_IZIN;
  return alasan === 'IZIN' || kebutuhan === 'IZIN' ? 'Izin' : null;
};

const baris = (s, penggantian, kunci, kebutuhan, rinci) => ({
  kunci,
  jadwalIds: s.jadwal_ids ?? [],
  kelas: s.kelas || '-',
  mapel: s.mata_pelajaran || '-',
  jamMulai: s.jam_mulai,
  jamSelesai: s.jam_selesai,
  guruAsal: s.guru_asal?.nama || '-',
  kebutuhan,
  izin: izinBaris(s, penggantian, rinci, kebutuhan),
  terisi: Boolean(s.terisi),
  penggantian,
  // Rincian per jam ada pada entri `penggantian[]` tingkat atas; yang menempel pada sesi tidak membawanya.
  ...(penggantian && Array.isArray((rinci ?? penggantian).jam) ? { jamGanti: (rinci ?? penggantian).jam } : {}),
});

const menit = (nilai) => {
  const cocok = /^(\d\d):(\d\d)/.exec(nilai ?? '');
  return cocok ? Number(cocok[1]) * 60 + Number(cocok[2]) : NaN;
};

// Entri `penggantian[]` tingkat atas yang menjadi bagian satu sesi (blok jam): semua `jadwal_ids`-nya termasuk jam sesi itu.
// Entri tanpa `jadwal_ids` tidak pernah dipakai untuk memecah sesi, karena barisnya tidak dapat memuat kandidat pengganti.
// Entri tanpa `status` dianggap aktif; yang DIBATALKAN dibuang.
const aktifAtas = (e) => e.status !== 'DIBATALKAN';
// Entri aktif tanpa `jadwal_ids` yang jamnya bersinggungan dengan sesi (atau jamnya tidak terbaca): tidak diketahui jam mana
// yang dipegangnya, jadi kelompok tunggal yang sebagian tidak dipecah (jam "sisa" bisa saja sebenarnya sudah dipegang entri itu).
const tanpaJadwalMenyentuh = (s, entri) => {
  if (!entri.kelompok_id || !aktifAtas(entri) || (Array.isArray(entri.jadwal_ids) && entri.jadwal_ids.length > 0)) return false;
  const [m, a, awal, akhir] = [menit(entri.jam_mulai), menit(entri.jam_selesai), menit(s.jam_mulai), menit(s.jam_selesai)];
  // Jam terbalik atau rentang tak sah (akhir tidak sesudah awal) juga dianggap menyentuh: lebih aman tidak memecah.
  return ![m, a, awal, akhir].every(Number.isFinite) || a <= m || akhir <= awal || (m < akhir && a > awal);
};
// Entri aktif (dengan kelompok_id) yang `jadwal_ids`-nya beririsan dengan jam sesi tetapi tidak seluruhnya termasuk sesi itu:
// ia memegang jam sesi yang tidak ikut dihitung sebagai kelompok, jadi jam "sisa" mungkin sebenarnya sudah dipegangnya.
const beririsanTakTercakup = (s, entri) => {
  if (!entri.kelompok_id || !aktifAtas(entri) || !Array.isArray(entri.jadwal_ids) || entri.jadwal_ids.length === 0) return false;
  const jamSesi = s.jadwal_ids ?? [];
  return entri.jadwal_ids.some((id) => jamSesi.includes(id)) && !kelompokDalamSesi(s, entri);
};
function kelompokDalamSesi(s, entri) {
  if (!entri.kelompok_id || !aktifAtas(entri)) return false;
  const jamSesi = s.jadwal_ids ?? [];
  return Array.isArray(entri.jadwal_ids) && entri.jadwal_ids.length > 0 && entri.jadwal_ids.every((id) => jamSesi.includes(id));
}

// Sesi dua jam atau lebih yang dipegang beberapa kelompok pengganti, atau satu kelompok yang hanya memegang sebagian jam,
// dipecah satu baris per kelompok, urut menurut jam, dengan jam dan nama pengganti masing-masing. Jam yang belum punya
// pengganti menjadi satu baris sendiri per deret jam berurutan. Null bila tidak dapat
// dipecah dengan pasti (jam tumpang tindih, tidak terbaca, atau di luar batas sesi; id jam ganda atau dipegang dua kelompok;
// jam kelompok tidak berurutan; sisa jamnya ambigu; atau entri lain yang beririsan memegang jam sesi).
// `ragu` benar bila ada entri aktif lain yang beririsan dengan jam sesi tetapi tidak tercakup sebagai kelompok.
function pecahSesi(s, kelompok, kunci, kebutuhan, ragu = false) {
  const terurut = [...kelompok].sort((x, y) => menit(x.jam_mulai) - menit(y.jam_mulai));
  const rentang = terurut.map((g) => [menit(g.jam_mulai), menit(g.jam_selesai)]);
  const awal = menit(s.jam_mulai);
  const akhir = menit(s.jam_selesai);
  if (![awal, akhir, ...rentang.flat()].every(Number.isFinite)) return null;
  if (rentang.some(([m, a], i) => a <= m || (i > 0 && m < rentang[i - 1][1]))) return null;
  // Jam kelompok harus berada di dalam jam sesi; kalau tidak, baris sisa akan memuat rentang waktu yang salah.
  if (rentang.some(([m, a]) => m < awal || a > akhir)) return null;
  const jamSesi = s.jadwal_ids ?? [];
  if (new Set(jamSesi).size !== jamSesi.length) return null;
  // Asumsi: urutan `jadwal_ids` sesi sama dengan urutan jam (kontrak tidak membawa jam per id, jadi tidak dapat diperiksa
  // di klien). Pemeriksaan di bawah hanya menangkap pembalikan yang terlihat dari urutan kelompok dan celahnya.
  const letak = (id) => jamSesi.indexOf(id);
  const posisi = terurut.map((g) => g.jadwal_ids.map(letak));
  // Setiap kelompok menempati jam yang berurutan tanpa celah di `jadwal_ids` sesi.
  if (posisi.some((ps) => ps.some((n) => n < 0) || Math.max(...ps) - Math.min(...ps) + 1 !== ps.length)) return null;
  const dipegang = new Set(terurut.flatMap((g) => g.jadwal_ids));
  if (dipegang.size !== terurut.reduce((n, g) => n + g.jadwal_ids.length, 0)) return null;
  const hasil = terurut.map((g) => baris(
    { ...s, jadwal_ids: g.jadwal_ids, jam_mulai: g.jam_mulai, jam_selesai: g.jam_selesai, terisi: terisiKelompok(g) },
    g, `${kunci}#${g.kelompok_id}`, kebutuhan,
  ));
  const celah = [];
  let kursor = awal;
  rentang.forEach(([m, a]) => {
    if (m > kursor) celah.push([kursor, m]);
    kursor = Math.max(kursor, a);
  });
  if (kursor < akhir) celah.push([kursor, akhir]);
  const sisaIds = jamSesi.filter((id) => !dipegang.has(id));
  if (sisaIds.length > 0 && ragu) return null;
  // Jam sisa tanpa celah waktu, atau celah waktu tanpa jam sisa yang jelas, tidak dapat dipetakan: biarkan perilaku lama.
  if (celah.length === 0) return sisaIds.length === 0 ? hasil : null;
  if (sisaIds.length === 0) return celah.length > 1 ? null : hasil;
  // Jam sisa dikelompokkan menjadi deret berurutan menurut urutan `jadwal_ids` sesi (urutan jam). Satu deret untuk satu celah
  // waktu; deret dan celah harus berselang-seling dengan kelompok pada urutan yang sama, kalau tidak dianggap ambigu.
  const deret = [];
  jamSesi.forEach((id, i) => {
    if (dipegang.has(id)) return;
    if (i > 0 && deret.length > 0 && !dipegang.has(jamSesi[i - 1])) deret[deret.length - 1].push(id);
    else deret.push([id]);
  });
  if (deret.length !== celah.length) return null;
  // Urutan dibandingkan dengan identitas kelompok (indeks di `terurut`), bukan hanya jenis, supaya dua kelompok yang
  // tertukar letaknya terdeteksi.
  const urutan = (butir) => butir.sort((x, y) => x[1] - y[1]).map((x) => x[0]).join(',');
  const menurutJam = urutan([...rentang.map(([m], i) => [`g${i}`, m]), ...celah.map(([m]) => ['c', m])]);
  const menurutUrutan = urutan([
    ...posisi.map((ps, i) => [`g${i}`, Math.min(...ps)]),
    ...deret.map((d) => ['c', letak(d[0])]),
  ]);
  if (menurutJam !== menurutUrutan) return null;
  const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}:00`;
  // Jam sisa dianggap terisi hanya bila sesi punya jam terisi, tidak ada kelompok yang diketahui terisi (jam terisi itu
  // pasti di sisa), dan sisanya satu baris saja. Selain itu tidak diketahui, dan tombol Pilih pengganti tetap tampil: server
  // melewati jam yang terisi, jadi tombol yang tampil keliru tidak berbahaya, sedangkan tombol yang hilang keliru menutup
  // penggantian yang sah.
  const terisiSisa = deret.length === 1 && Boolean(s.terisi) && !terurut.some(terisiKelompok);
  const sisa = deret.map((ids, i) => baris(
    { ...s, jadwal_ids: ids, jam_mulai: hhmm(celah[i][0]), jam_selesai: hhmm(celah[i][1]), terisi: terisiSisa },
    null, deret.length === 1 ? `${kunci}#sisa` : `${kunci}#sisa-${i + 1}`, kebutuhan,
  ));
  return [...hasil, ...sisa].sort((x, y) => menit(x.jamMulai) - menit(y.jamMulai));
}

/**
 * Baris daftar sesi. Sesi diurutkan menurut jam, lalu kelas (tingkat, rombel); server mengurutkan jam yang sama menurut id jadwal. Penggantian aktif yang tidak menempel pada sesi mana pun tetap ditampilkan sebagai baris sendiri,
 * supaya masih dapat diganti atau dibatalkan. Angka ringkasan tidak dihitung ulang di sini: sumbernya satu, yaitu server.
 */
export function susunBarisPiket(dasbor) {
  const atas = (dasbor?.penggantian ?? []).filter((e) => e && typeof e === 'object');
  const tercakup = new Set();
  const perKelompok = new Map(atas.filter((e) => e.kelompok_id && aktifAtas(e)).map((e) => [e.kelompok_id, e]));
  const terurut = [...(dasbor?.sesi ?? [])]
    .sort((x, y) => String(x.jam_mulai).localeCompare(String(y.jam_mulai)) || bandingkanKelas(x.kelas, y.kelas));
  const sesi = terurut.flatMap((s) => {
    const kunci = s.kelompok_kunci ?? (s.jadwal_ids ?? []).join();
    const kebutuhan = s.kebutuhan ?? null;
    const sendiri = aktif(s.penggantian);
    const kelompok = atas.filter((e) => kelompokDalamSesi(s, e));
    const idKelompok = new Set(kelompok.map((e) => e.kelompok_id));
    // Satu kelompok yang hanya memegang sebagian jam blok juga dipecah, supaya jam yang kosong tetap punya baris sendiri.
    const sebagian = kelompok.length === 1 && new Set(kelompok[0].jadwal_ids).size < new Set(s.jadwal_ids).size
      && !atas.some((e) => tanpaJadwalMenyentuh(s, e));
    if ((kelompok.length > 1 || sebagian) && idKelompok.size === kelompok.length && (!sendiri || idKelompok.has(sendiri.kelompok_id))) {
      const pecah = pecahSesi(s, kelompok, kunci, kebutuhan, atas.some((e) => beririsanTakTercakup(s, e)));
      if (pecah) {
        kelompok.forEach((e) => tercakup.add(e.kelompok_id));
        return pecah;
      }
    }
    if (sendiri?.kelompok_id) tercakup.add(sendiri.kelompok_id);
    return [baris(s, sendiri, kunci, kebutuhan, perKelompok.get(sendiri?.kelompok_id))];
  });
  const lain = atas
    .filter((p) => p.kelompok_id && aktifAtas(p) && !tercakup.has(p.kelompok_id))
    .map((p) => baris({ ...p, kelas: kelasPenggantian(p), mata_pelajaran: mapelPenggantian(p) }, p, `ganti-${p.kelompok_id}`, null));
  return [...sesi, ...lain];
}

/** Angka ringkasan apa adanya dari server; null (ditulis "-") bila tidak ada. */
export function angkaRingkasan(dasbor, kunci) {
  const nilai = dasbor?.ringkasan?.[kunci];
  return Number.isFinite(nilai) ? nilai : null;
}

// `terisi` benar bila SEBAGIAN jam sudah diisi: sisanya masih dapat digantikan (server melewati yang terisi). Yang sudah
// terisi dan tidak disebut butuh apa pun tidak ditawarkan.
export const bolehTunjuk = (b) => !b.penggantian && b.jadwalIds.length > 0 && !(b.terisi && !b.kebutuhan);
export const bolehUbah = (b) => Boolean(b.penggantian) && b.penggantian.fase !== 'TERISI';
// Mengganti memuat kandidat menurut jam baris; tanpa jam tombol Ganti tidak ditawarkan (Batalkan hanya butuh kelompok).
export const bolehGanti = (b) => bolehUbah(b) && b.jadwalIds.length > 0;

/** Jam server saat ini: `meta.server_time` ditambah lamanya data dipegang; tanpa itu jam perangkat. */
export function jamServer(dasbor, diterimaPada, jamPerangkat = Date.now()) {
  const server = Date.parse(dasbor?.meta?.server_time);
  return new Date(Number.isFinite(server) && diterimaPada ? server + (jamPerangkat - diterimaPada) : jamPerangkat);
}

/** Baris yang batas menunjuk dan menggantinya sudah lewat (`lewatBatas`, sama dengan layar admin). */
export const lewatBatasTunjuk = (b, { tanggal, zona, sekarang }) => lewatBatas(tanggal, b.jamSelesai, zona, sekarang);

/** `guru_asal` dari jawaban kandidat menentukan; server lama tidak mengirimnya, jadi dipakai kebutuhan baris. */
export const guruBerizin = (b, guruAsal) => (typeof guruAsal?.berizin === 'boolean' ? guruAsal.berizin : b.kebutuhan === 'IZIN');

/** '' = sah. Guru berizin boleh tanpa alasan; alasan yang diisi, dan wajib bagi guru tanpa izin, 5 sampai 300 karakter. */
export function periksaAlasan(berizin, teks) {
  const n = teks.trim().length;
  if (n > MAKS_ALASAN) return `Alasan paling banyak ${MAKS_ALASAN} karakter.`;
  if (n >= MIN_ALASAN) return '';
  if (!berizin) return `Alasan wajib diisi, ${MIN_ALASAN} sampai ${MAKS_ALASAN} karakter.`;
  return n ? `Alasan paling sedikit ${MIN_ALASAN} karakter, atau dikosongkan.` : '';
}

// `alasan_jenis` tidak dikirim: server menentukannya dari izin guru asal.
export function badanTunjuk(b, penggantiId, teks) {
  const alasan = teks.trim();
  return {
    jadwal_pelajaran_ids: b.jadwalIds,
    pengganti_pegawai_id: penggantiId,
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
