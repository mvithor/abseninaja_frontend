// Aturan murni halaman Tenggat (juga dipakai Permintaan Buka Kunci): teks tanggal, kalender bulanan, dan rupa tiap jenis.
// Tanggal berbentuk 'YYYY-MM-DD' dan jam 'HH:mm' selalu jam dinding sekolah.
import { isDeadlineLewat } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
export const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const SEHARI = 864e5;

const bagian = (ymd) => ymd.split('-').map(Number);
export const hariKe = (ymd) => { const [t, b, h] = bagian(ymd); return Date.UTC(t, b - 1, h) / SEHARI; };
export const tambahHari = (ymd, n) => new Date((hariKe(ymd) + n) * SEHARI).toISOString().slice(0, 10);
export const namaHari = (ymd) => HARI[new Date(hariKe(ymd) * SEHARI).getUTCDay()];
/** "20 Des" */
export const tglPendek = (ymd) => { const [, b, h] = bagian(ymd); return `${h} ${BULAN_PENDEK[b - 1]}`; };
/** "20 Des 2026" */
export const tglTampil = (ymd) => `${tglPendek(ymd)} ${bagian(ymd)[0]}`;
export const jamTitik = (hm) => String(hm ?? '').slice(0, 5).replace(':', '.');

export const geserBulan = (bulan, n) => {
  const [t, b] = bagian(bulan);
  return new Date(Date.UTC(t, b - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Sel satu bulan 'YYYY-MM', pekan mulai Senin: `kosong` = sel sebelum tanggal 1. */
export const selBulan = (bulan) => {
  const [t, b] = bagian(bulan);
  const jumlah = new Date(Date.UTC(t, b, 0)).getUTCDate();
  return {
    kosong: (new Date(Date.UTC(t, b - 1, 1)).getUTCDay() + 6) % 7,
    hari: Array.from({ length: jumlah }, (_, i) => `${bulan}-${String(i + 1).padStart(2, '0')}`),
  };
};

export const STATUS_TENGGAT = Object.freeze({ K: 'Terkunci', S: 'Segera', J: 'Berjalan', N: 'Belum diatur' });
export const HARI_SEGERA = 3;

const statusDan = (deadline, { hariIni, isArsip, sekarang }) => {
  if (!deadline) return { status: 'N', sisa: '' };
  const selisih = hariKe(deadline.tanggal_deadline) - hariKe(hariIni);
  const lewat = isDeadlineLewat(deadline.deadline, sekarang);
  if (isArsip) return { status: 'K', sisa: 'Semester selesai' };
  let sisa = 'Hari ini';
  if (selisih < 0) sisa = `Lewat ${-selisih} hari`;
  else if (selisih > 0) sisa = `${selisih} hari lagi`;
  if (lewat) return { status: 'K', sisa };
  return { status: selisih <= HARI_SEGERA ? 'S' : 'J', sisa };
};

/**
 * Satu baris per jenis: jenis aktif digabung dengan jenis yang punya tenggat (jenis yang sudah dinonaktifkan tetap tampil).
 * Urut tanggal; yang belum diatur di akhir.
 */
export const susunBaris = ({ jenisList = [], deadlineList = [], hariIni, isArsip = false, sekarang = new Date() }) => {
  const perKode = new Map(jenisList.map((j) => [j.kode, { jenis: j, deadline: null }]));
  deadlineList.forEach((d) => {
    const kode = d.jenis?.kode;
    if (perKode.has(kode)) perKode.get(kode).deadline = d;
    else perKode.set(kode, { jenis: d.jenis ?? { kode, label: '-' }, deadline: d });
  });
  return [...perKode.values()]
    .map(({ jenis, deadline }) => ({
      kode: jenis.kode,
      label: jenis.label || '-',
      singkat: jenis.label_singkat || jenis.label || '-',
      deadline,
      tanggal: deadline?.tanggal_deadline ?? '',
      ...statusDan(deadline, { hariIni, isArsip, sekarang }),
    }))
    .sort((a, b) => (a.tanggal || '9999').localeCompare(b.tanggal || '9999'));
};

/** Tanggal yang dibuka pertama: tenggat terdekat yang belum lewat; arsip membuka tenggat pertama. */
export const pilihanAwal = (baris, hariIni, isArsip) => {
  const bertanggal = baris.filter((b) => b.tanggal);
  const dipilih = isArsip
    ? bertanggal[0]
    : bertanggal.find((b) => b.tanggal >= hariIni) ?? bertanggal.at(-1);
  const tgl = dipilih?.tanggal ?? hariIni;
  return { tgl, bulan: tgl.slice(0, 7), kode: dipilih?.kode ?? null };
};

/** Isian cepat tanggal tenggat: [hari dari hari ini, label]. */
export const CEPAT_TENGGAT = [[7, '+1 minggu'], [14, '+2 minggu'], [30, '+1 bulan']];

/** Pencarian daftar tenggat: jenis atau keterangan. */
export const cocokJenis = (baris, kata) => {
  const cari = kata.trim().toLowerCase();
  return !cari || `${baris.label} ${baris.deadline?.keterangan ?? ''}`.toLowerCase().includes(cari);
};

/** Dari `per_jenis` ringkasan server: kode -> { ada, total, belum, persen }. */
export const unggahanPerJenis = (ringkasan) => new Map((ringkasan?.per_jenis ?? []).map(({ jenis, ringkasan: r }) => {
  const ada = r.total - r.belum_unggah;
  return [jenis.kode, { ada, total: r.total, belum: r.belum_unggah, persen: r.total ? Math.round((ada / r.total) * 100) : 0 }];
}));

/**
 * Server baru menyertakan angkanya di baris tenggat; itu menggantikan hitungan dari ringkasan dan antrean. Baris tanpa
 * kuncinya (server lama) membiarkan nilai yang sudah ada.
 */
export const lengkapiUnggahan = (peta, deadlineList) => deadlineList.reduce((hasil, d) => {
  if (d.total_dokumen === undefined) return hasil;
  const { total_dokumen: total, sudah_diunggah: ada } = d;
  return hasil.set(d.jenis?.kode, { ada, total, belum: total - ada, persen: total ? Math.round((ada / total) * 100) : 0 });
}, new Map(peta));

export const lengkapiMinta = (peta, deadlineList) => deadlineList.reduce(
  (hasil, d) => (d.permintaan_menunggu === undefined ? hasil : hasil.set(d.jenis?.kode, d.permintaan_menunggu)),
  new Map(peta),
);

/** Guru yang menunggu buka kunci per jenis. Antrean yang terpotong tidak dihitung: angkanya akan kurang. */
export const mintaPerJenis = (antrean) => {
  if (!antrean || antrean.total > antrean.list.length) return new Map();
  const guru = new Map();
  antrean.list.forEach((b) => {
    const kode = b.jenis?.kode;
    if (!guru.has(kode)) guru.set(kode, new Set());
    guru.get(kode).add(b.guru?.id);
  });
  return new Map([...guru].map(([kode, set]) => [kode, set.size]));
};

/** Kalimat di bawah isian batas tenggat. `sekarang` = jam dinding sekolah sebagai Date lokal. */
export const pratinjauTenggat = ({ tanggal, jam, hariIni, sekarang }) => {
  if (!tanggal || !jam) return null;
  const [t, b, h] = bagian(tanggal);
  const [jj, mm] = jam.split(':').map(Number);
  const selisih = hariKe(tanggal) - hariKe(hariIni);
  if (new Date(t, b - 1, h, jj, mm) <= sekarang) {
    return { awas: true, sebelum: `${selisih < 0 ? 'Tanggal' : 'Waktu'} ini sudah lewat, unggahan langsung terkunci.` };
  }
  return {
    awas: false,
    sebelum: 'Unggahan terkunci otomatis ',
    tebal: `${namaHari(tanggal)}, ${tglTampil(tanggal)} pukul ${jamTitik(jam)}`,
    sesudah: ` (${selisih === 0 ? 'hari ini' : `${selisih} hari lagi`}).`,
  };
};
