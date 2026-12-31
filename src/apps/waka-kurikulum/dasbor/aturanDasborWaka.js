// Aturan murni dasbor Waka Kurikulum: alamat tujuan, tanggal dalam zona sekolah, tenggat per jenis, ukuran grafik kolom,
// dan rangkuman baris antrean. Semua angka berasal dari server; di sini hanya disusun.

export const URL_WAKA = '/dashboard/waka-kurikulum';
export const URL_DAFTAR_GURU = `${URL_WAKA}/perangkat-ajar`;

/** Baris yang diminta per tab antrean; sisanya lewat tautan ke halaman daftar. */
export const BATAS_BARIS = 20;

/** Tinggi satu dokumen pada grafik kolom rancangan, dan tinggi plot paling besar sebelum diperkecil. */
export const TINGGI_DOKUMEN = 14;
export const TINGGI_PLOT_MAKS = 252;

// Urutan legenda rancangan. `kelas` = kelas warna isi di waka.css (.sD, .sM, .sR, .sB).
export const SEGMEN = Object.freeze([
  Object.freeze({ kode: 'disetujui', label: 'Disetujui', kelas: 'sD' }),
  Object.freeze({ kode: 'menunggu_validasi', label: 'Menunggu validasi', kelas: 'sM' }),
  Object.freeze({ kode: 'perlu_revisi', label: 'Perlu revisi', kelas: 'sR' }),
  Object.freeze({ kode: 'belum_unggah', label: 'Belum diunggah', kelas: 'sB' }),
]);

export const TAB_KERJA = Object.freeze([
  Object.freeze({ kode: 'M', label: 'Menunggu validasi' }),
  Object.freeze({ kode: 'K', label: 'Buka kunci' }),
  Object.freeze({ kode: 'L', label: 'Lewat tenggat' }),
  Object.freeze({ kode: 'R', label: 'Perlu revisi' }),
]);

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const urlDaftarGuru = ({ semesterId, status, jenis } = {}) => {
  const params = [
    semesterId ? `semester=${semesterId}` : '',
    status ? `status=${status}` : '',
    jenis ? `jenis=${encodeURIComponent(jenis)}` : '',
  ].filter(Boolean).join('&');
  return params ? `${URL_DAFTAR_GURU}?${params}` : URL_DAFTAR_GURU;
};

export const terunggah = (r) => (r?.total || 0) - (r?.belum_unggah || 0);
export const persen = (bagian, total) => (total ? Math.round((bagian / total) * 100) : 0);

/** Tanggal "YYYY-MM-DD" menurut zona sekolah. */
export const hariSekolah = (zona, kini = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(kini);

const keNomorHari = (ymd) => {
  const [t, b, h] = ymd.split('-').map(Number);
  return Date.UTC(t, b - 1, h) / 86_400_000;
};

/** Banyak hari kalender dari `dari` ke `sampai` (keduanya "YYYY-MM-DD"). */
export const selisihHari = (dari, sampai) => keNomorHari(sampai) - keNomorHari(dari);

/** "22 Des 2026" dari "YYYY-MM-DD". */
export const tanggalPendek = (ymd) => {
  const [t, b, h] = ymd.split('-').map(Number);
  return `${h} ${BULAN[b - 1]} ${t}`;
};

/** "Minggu, 20 Desember 2026" menurut zona sekolah. */
export const tanggalPanjang = (zona, kini = new Date()) => new Intl.DateTimeFormat('id-ID', {
  timeZone: zona, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
}).format(kini);

/** Waktu data diambil: "Hari ini, 15.40". */
export const waktuDiperbarui = (ms, zona, kini = new Date()) => {
  if (!ms) return undefined;
  const saat = new Date(ms);
  const jam = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hour12: false })
    .format(saat).replace(':', '.');
  const hari = hariSekolah(zona, saat);
  return `${hari === hariSekolah(zona, kini) ? 'Hari ini' : tanggalPendek(hari)}, ${jam}`;
};

/**
 * Gabungan `per_jenis` ringkasan dengan daftar tenggat semester. `deadline` yang belum ada (belum dimuat) membuat
 * `tenggat` bernilai undefined, berbeda dengan null (memang belum diatur).
 */
export const susunJenis = ({ perJenis = [], deadline, zona, kini = new Date() }) => {
  const peta = deadline ? new Map(deadline.map((d) => [d.jenis?.kode, d])) : null;
  const hariIni = hariSekolah(zona, kini);
  return perJenis.map(({ jenis, ringkasan }) => {
    let tenggat;
    if (peta) {
      const d = peta.get(jenis.kode);
      tenggat = d
        ? {
          waktu: new Date(d.deadline).getTime(),
          tanggal: d.tanggal_deadline,
          jam: String(d.jam_deadline ?? '').replace(':', '.'),
          lewat: new Date(d.deadline).getTime() < kini.getTime(),
          sisaHari: selisihHari(hariIni, d.tanggal_deadline),
          // Hanya server dengan pengingat yang mengirim hitungan ini.
          ...(d.guru_belum_diingatkan === undefined ? {} : { belumDiingatkan: d.guru_belum_diingatkan }),
        }
        : null;
    }
    return { kode: jenis.kode, label: jenis.label, singkat: jenis.label_singkat || jenis.label, x: ringkasan, tenggat };
  });
};

const sisaTeks = (hari) => (hari <= 0 ? 'hari ini' : `${hari} hari lagi`);

/** Keterangan di bawah judul rincian satu jenis. Kosong selama tenggat belum diketahui. */
export const teksTenggat = (q, { arsip = false } = {}) => {
  if (arsip) return 'Semester arsip';
  const belum = q.x.belum_unggah || 0;
  if (q.tenggat === undefined) return belum ? undefined : 'Lengkap';
  if (!belum) return 'Lengkap';
  if (!q.tenggat) return 'Belum ada tenggat';
  const tanggal = tanggalPendek(q.tenggat.tanggal);
  if (q.tenggat.lewat) return `Tenggat lewat, ${tanggal}`;
  return `Tenggat ${tanggal}, ${sisaTeks(q.tenggat.sisaHari)}`;
};

/** Batas unggah paling dekat yang belum lewat dan dokumennya belum lengkap. */
export const tenggatTerdekat = (daftar) => daftar
  .filter((q) => q.tenggat && !q.tenggat.lewat && (q.x.belum_unggah || 0) > 0)
  .reduce((dekat, q) => (!dekat || q.tenggat.waktu < dekat.tenggat.waktu ? q : dekat), null);

/** Jenis yang disorot sebelum pengguna memilih: yang paling banyak belum diunggah. */
export const jenisBawaan = (daftar) => daftar
  .reduce((a, b) => (!a || (b.x.belum_unggah || 0) > (a.x.belum_unggah || 0) ? b : a), null)?.kode ?? '';

/**
 * Ukuran grafik kolom. `unit` = tinggi satu dokumen: 14 px seperti rancangan, diperkecil bila dokumennya banyak
 * supaya plot tidak melewati TINGGI_PLOT_MAKS.
 */
export const ukuranKolom = (daftar) => {
  const atas = Math.max(1, ...daftar.map((q) => terunggah(q.x)));
  const bawah = Math.max(0, ...daftar.map((q) => q.x.belum_unggah || 0));
  return { atas, bawah, unit: Math.min(TINGGI_DOKUMEN, TINGGI_PLOT_MAKS / (atas + bawah)) };
};

export const tinggiSegmen = (jumlah, unit) => Math.max(3, jumlah * unit - 3);

export const ringkasKolom = (q) => `${q.label}: ${SEGMEN.map((s) => `${q.x[s.kode] || 0} ${s.label.toLowerCase()}`).join(', ')}`;

/** Jenis yang dokumennya berstatus `kunci` pada satu guru (baris daftar guru), mis. "CP (2), TP (1)". */
export const jenisGuru = (guru, daftar, kunci) => daftar
  .map((q) => [q.singkat, guru.ringkasan_jenis?.[q.kode]?.[kunci] || 0])
  .filter(([, n]) => n > 0)
  .map(([singkat, n]) => `${singkat} (${n})`)
  .join(', ');

/**
 * Dokumen lewat tenggat satu guru. `terlambat` server = belum diunggah sesudah tenggat, atau diunggah sesudah tenggat;
 * pada jenis yang tenggatnya sudah lewat, semua yang belum diunggah termasuk yang pertama. `belum` null bila daftar
 * tenggat belum diketahui (pembagiannya tidak bisa dihitung).
 */
export const rincianTerlambat = (guru, daftar) => {
  let total = 0;
  let belum = 0;
  let diketahui = true;
  daftar.forEach((q) => {
    const r = guru.ringkasan_jenis?.[q.kode];
    const n = r?.terlambat || 0;
    if (!n) return;
    total += n;
    if (!q.tenggat) diketahui = false;
    else if (q.tenggat.lewat) belum += Math.min(n, r.belum_unggah || 0);
  });
  return {
    jenis: jenisGuru(guru, daftar, 'terlambat'),
    total,
    belum: diketahui ? belum : null,
    diunggahTerlambat: diketahui ? total - belum : null,
  };
};

export const jumlahGuru = (guru, kunci) => Object.values(guru.ringkasan_jenis ?? {})
  .reduce((n, r) => n + (r?.[kunci] || 0), 0);
