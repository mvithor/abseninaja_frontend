// Kalender dan ringkasan halaman Izin & Sakit. Tanggal diolah sebagai tanggal murni (UTC), tanpa React supaya bisa
// dites dengan `node --test`. Hari libur sekolah tidak ada datanya, jadi "hari" selalu berarti hari kalender.

import { formatTanggal, geserBulan, NAMA_BULAN, nadaKehadiran, urai } from '../../../components/wali-mobile/mobileConfig.js';

const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const keUTC = (iso) => {
  const t = urai(iso);
  return t ? new Date(Date.UTC(t.y, t.m - 1, t.d)) : null;
};
const isoDari = (d) => d.toISOString().slice(0, 10);
const bulanPendek = (t) => NAMA_BULAN[t.m - 1].slice(0, 3);

export const tambahHari = (iso, n) => {
  const d = keUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDari(d);
};

/** Tanggal `YYYY-MM-DD` yang benar-benar ada (isian dari alamat); selain itu null. */
export const tanggalSah = (teks) => (/^\d{4}-\d{2}-\d{2}$/.test(teks || '') && tambahHari(teks, 0) === teks ? teks : null);

/** 0 = Minggu. */
export const hariKe = (iso) => keUTC(iso).getUTCDay();

/** Senin sampai Jumat berikutnya; pilihan cepat di formulir. */
export const hariKerjaBerikut = (iso) => {
  let d = tambahHari(iso, 1);
  while (hariKe(d) % 6 === 0) d = tambahHari(d, 1);
  return d;
};

export const jumlahHari = (mulai, selesai) => {
  const a = keUTC(mulai);
  const b = keUTC(selesai || mulai);
  return a && b && b >= a ? Math.round((b - a) / 86_400_000) + 1 : 0;
};

export const tanggalSingkat = (iso) => {
  const t = urai(iso);
  return t ? `${HARI_PENDEK[hariKe(iso)]}, ${t.d} ${bulanPendek(t)}` : '-';
};

/** "Sen, 22 Des", "18–19 Agu", atau "30 Nov – 2 Des". */
export const rentangPendek = (mulai, selesai) => {
  const a = urai(mulai);
  const b = urai(selesai);
  if (!a || !b || String(selesai).slice(0, 10) === String(mulai).slice(0, 10)) return tanggalSingkat(mulai);
  if (a.m === b.m && a.y === b.y) return `${a.d}–${b.d} ${bulanPendek(b)}`;
  return `${a.d} ${bulanPendek(a)} – ${b.d} ${bulanPendek(b)}`;
};

export const tanggalPanjang = (iso) => formatTanggal(iso, { hari: true });

const awalIzin = (z) => String(z.mulai || '').slice(0, 10);
const akhirIzin = (z) => String(z.selesai || z.mulai || '').slice(0, 10);
export const meliputi = (z, iso) => Boolean(awalIzin(z)) && awalIzin(z) <= iso && iso <= akhirIzin(z);

/** Pengajuan pada satu tanggal; yang tidak ditolak didahulukan. */
export const izinPadaTanggal = (daftar, iso) => {
  const cocok = daftar.filter((z) => meliputi(z, iso));
  return cocok.find((z) => z.status !== 'Ditolak') || cocok[0] || null;
};

/** Pengajuan (selain yang ditolak) yang bertumpang tindih dengan rentang itu. */
export const bentrokIzin = (daftar, mulai, selesai) =>
  daftar.find((z) => z.status !== 'Ditolak' && awalIzin(z) && awalIzin(z) <= selesai && mulai <= akhirIzin(z)) || null;

/** Tanggal berstatus tanpa keterangan dari riwayat kehadiran harian. */
export const tanggalTanpaKeterangan = (riwayat) =>
  (Array.isArray(riwayat) ? riwayat : [])
    .filter((r) => nadaKehadiran(r.status) === 'galat')
    .map((r) => String(r.tanggal).slice(0, 10));

/** Tanpa keterangan dalam 14 hari terakhir yang belum punya pengajuan, terlama dulu. */
export const belumBerketerangan = (tk, daftar, hariIni) => {
  const batas = tambahHari(hariIni, -14);
  return [...new Set(tk)].filter((t) => t >= batas && t <= hariIni && !bentrokIzin(daftar, t, t)).sort();
};

export const jenisSel = (z) => {
  if (z.status === 'Menunggu') return 'tunggu';
  if (z.status === 'Ditolak') return 'tolak';
  return /sakit/i.test(z.jenis) ? 'sakit' : 'izin';
};

export const geserBulanIso = (bulan, n) => {
  const [year, month] = bulan.split('-').map(Number);
  const hasil = geserBulan({ year, month }, n);
  return `${hasil.year}-${String(hasil.month).padStart(2, '0')}`;
};

export const namaBulan = (bulan) => NAMA_BULAN[Number(bulan.slice(5, 7)) - 1];

/** Tanggal yang terpilih saat berpindah bulan: hari ini di bulan berjalan, selain itu hari kerja pertama. */
export const tanggalUntukBulan = (bulan, hariIni) => {
  if (hariIni.startsWith(bulan)) return hariIni;
  let d = `${bulan}-01`;
  while (hariKe(d) % 6 === 0) d = tambahHari(d, 1);
  return d;
};

/** Sel satu bulan (minggu dimulai Senin) beserta jumlah hari per jenis. */
export const selBulan = ({ bulan, daftar, tk, hariIni }) => {
  const awal = `${bulan}-01`;
  const [year, month] = bulan.split('-').map(Number);
  const banyak = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const tanpa = new Set(tk);
  const jumlah = { izin: 0, sakit: 0, tunggu: 0, tolak: 0, tk: 0 };
  const sel = Array.from({ length: banyak }, (_, i) => {
    const iso = tambahHari(awal, i);
    const izin = izinPadaTanggal(daftar, iso);
    let jenis = '';
    if (izin) jenis = jenisSel(izin);
    else if (tanpa.has(iso)) jenis = 'tk';
    if (jenis) jumlah[jenis] += 1;
    return { iso, tgl: i + 1, izin, jenis, minggu: hariKe(iso) === 0, hariIni: iso === hariIni };
  });
  return { kosongAwal: (hariKe(awal) + 6) % 7, sel, jumlah };
};

/** Pengajuan yang menyentuh bulan itu, tanggal terbaru dulu. */
export const izinBulan = (daftar, bulan) =>
  daftar
    .filter((z) => awalIzin(z).slice(0, 7) <= bulan && akhirIzin(z).slice(0, 7) >= bulan)
    .sort((a, b) => awalIzin(b).localeCompare(awalIzin(a)));

/**
 * Angka ringkasan satu anak dari `/perizinan/profil-perizinan`. Server menghitung BANYAK PENGAJUAN yang disetujui,
 * bukan jumlah hari.
 */
export const ringkasRekap = (a) => {
  const izin = a?.rekap_perizinan?.izin;
  const rinci = [['Keluarga', izin?.urusan_keluarga], ['Dispensasi', izin?.dispensasi], ['Lainnya', izin?.lainnya]]
    .filter(([, n]) => n > 0)
    .map(([nama, n]) => `${nama} ${n}`)
    .join(', ');
  return { sakit: a?.rekap_perizinan?.sakit ?? 0, izin: izin?.total ?? 0, rinci };
};

/**
 * Bulan pertama dan terakhir yang bisa dibuka di kalender: rentang semester aktif, diperlebar sampai bulan ini dan bulan
 * pengajuan yang ada supaya tidak ada yang tersembunyi. null (tanpa batas) bila server tidak mengirim tanggal semester.
 */
export const batasBulan = (semester, daftar, hariIni) => {
  const mulai = tanggalSah(semester?.tanggal_mulai);
  const selesai = tanggalSah(semester?.tanggal_selesai);
  if (!mulai || !selesai) return null;
  const bulan = [mulai, selesai, hariIni, ...daftar.flatMap((z) => [z.mulai, z.selesai])]
    .filter(Boolean).map((t) => String(t).slice(0, 7)).sort();
  return { awal: bulan[0], akhir: bulan[bulan.length - 1] };
};
