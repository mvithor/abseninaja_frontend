// Pembentukan data halaman Kehadiran Orang Tua. Tanpa React dan tanpa permintaan, supaya bisa dites dengan `node --test`.
// Bentuk respons: /api/v1/mobile/wali-siswa (insight-kehadiran-anak, /status, /riwayat, history/kehadiran-dan-mapel).
import { formatJam, urai } from '../../../components/wali-mobile/mobileConfig.js';
import { panggilanAnak } from '../dasbor/dataBeranda.js';

const daftar = (nilai) => (Array.isArray(nilai) ? nilai : []);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() && nilai.trim() !== '-' ? nilai.trim() : null);
const dua = (n) => String(n).padStart(2, '0');

// ─── Tanggal ─────────────────────────────────────────────────────────────────

/** `YYYY-MM-DD`, `DD-MM-YYYY`, atau `DD/MM/YYYY` → `YYYY-MM-DD`; null bila tidak terbaca. */
export const isoDari = (nilai) => {
  const t = urai(nilai);
  return t ? `${t.y}-${dua(t.m)}-${dua(t.d)}` : null;
};

const utc = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
/** 0 = Minggu. */
export const hariKe = (iso) => utc(iso).getUTCDay();
export const tambahHari = (iso, n) => {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const bulanDari = (iso) => {
  const [year, month] = String(iso).split('-').map(Number);
  return { year, month };
};
export const urutanBulan = ({ year, month }) => year * 12 + month;

// ─── Status ──────────────────────────────────────────────────────────────────

export const NAMA_STATUS = Object.freeze({
  hadir: 'Hadir', telat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', tk: 'Tanpa keterangan', lain: 'Lainnya', libur: 'Libur',
});
export const KEPALA_HARI = Object.freeze(['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']);
export const NAMA_HARI = Object.freeze(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']);

/** Golongan status dari namanya; nama buatan sekolah menjadi 'lain', tanpa nama menjadi null. */
export const kodeStatus = (nama) => {
  const s = String(nama ?? '').trim().toLowerCase().replace(/_/g, ' ');
  if (!s) return null;
  if (s === 'hadir' || s === 'masuk') return 'hadir';
  if (s === 'terlambat') return 'telat';
  if (s === 'izin') return 'izin';
  if (s === 'sakit') return 'sakit';
  if (s === 'tanpa keterangan' || s === 'alpa' || s === 'alpha') return 'tk';
  return 'lain';
};

/** Alamat "Beri keterangan": formulir izin terbuka dengan anak dan tanggal ini sudah terisi. */
export const kueriKeterangan = (siswaId, tanggal) => `?${new URLSearchParams({ anak: siswaId, tanggal })}`;

// ─── Anak ────────────────────────────────────────────────────────────────────

const KODE_HARI_INI = Object.freeze({ H: 'hadir', T: 'telat', I: 'izin', S: 'sakit', TK: 'tk' });

const kodeHariIni = (r) => {
  if (r.label === 'Libur') return 'libur';
  if (KODE_HARI_INI[r.code]) return KODE_HARI_INI[r.code];
  if (r.label === 'Belum Absen') return null;
  return kodeStatus(r.label);
};

/**
 * Daftar anak dari `/profile/nama-anak`, dilengkapi kelas dan status hari ini dari `insight-kehadiran-anak/status`.
 * Status boleh belum ada (masih dimuat, gagal, atau server lama hanya memuat anak di sekolah akun).
 */
export const daftarAnak = (namaAnak, statusHari) => {
  const status = new Map();
  daftar(statusHari?.anak).forEach((r) => r?.siswa_id && !status.has(r.siswa_id) && status.set(r.siswa_id, r));
  const sumber = daftar(namaAnak?.data).filter((a) => a?.siswa_id);
  const panggil = panggilanAnak(sumber.map((a) => teks(a.nama_siswa)));
  return sumber.map((a, i) => {
    const r = status.get(a.siswa_id);
    return {
      id: a.siswa_id,
      nama: teks(a.nama_siswa) || 'Ananda',
      panggil: panggil[i],
      sekolah: teks(a.nama_sekolah),
      // "Hari ini" mengikuti zona sekolah anak, yang bisa berbeda dari sekolah akun.
      zona: teks(a.timezone_sekolah),
      kelas: teks(r?.kelas),
      tanpaKelas: Boolean(r) && !teks(r.kelas),
      masuk: teks(r?.jam_masuk),
      pulang: teks(r?.jam_pulang),
      kode: r ? kodeHariIni(r) : null,
      status: teks(r?.label),
      tanggal: r ? isoDari(r.tanggal) : null,
    };
  });
};

// ─── Rekap semester ──────────────────────────────────────────────────────────

/**
 * Angka rekap. Server baru menandai `hadir_termasuk_terlambat`: `data.Hadir` sudah memuat Terlambat, jadi tidak boleh
 * dijumlahkan lagi. Server lama mengirim keduanya terpisah. `hadir` di sini selalu yang tepat waktu.
 */
export const ringkasRekap = (respons) => {
  const d = respons?.data || {};
  const n = (k) => Number(d[k]) || 0;
  const telat = n('Terlambat');
  const hadir = respons?.hadir_termasuk_terlambat ? Math.max(0, n('Hadir') - telat) : n('Hadir');
  const angka = { hadir, telat, izin: n('Izin'), sakit: n('Sakit'), tk: n('Tanpa Keterangan'), lain: n('Lainnya') };
  const total = Object.values(angka).reduce((a, b) => a + b, 0);
  return { ...angka, total, persen: total ? Math.round(((hadir + telat) / total) * 100) : null };
};

/** "Semester ganjil 2026/2027"; server tidak selalu mengirim tahun ajaran. null bila semester tidak diketahui. */
export const teksSemester = (s) => (s?.semester
  ? ['Semester', String(s.semester).toLowerCase(), s.tahun_ajaran].filter(Boolean).join(' ')
  : null);

// ─── Riwayat ─────────────────────────────────────────────────────────────────

/** Tanggal → catatan hari itu. `jam` hanya ada untuk Terlambat, `catatan` hanya untuk Izin dan Sakit. */
export const petaRiwayat = (data) => new Map(daftar(data).flatMap((r) => {
  const iso = isoDari(r?.tanggal);
  const kode = kodeStatus(r?.kategori ?? r?.status);
  if (!iso || !kode) return [];
  return [[iso, {
    kode,
    label: kode === 'lain' ? teks(r.status) || NAMA_STATUS.lain : NAMA_STATUS[kode],
    jam: kode === 'telat' ? formatJam(r.keterangan) || null : null,
    catatan: kode === 'izin' || kode === 'sakit' ? teks(r.keterangan) : null,
  }]];
}));

/** Butir kartu "Perlu perhatian" dari catatan satu semester. */
export const perhatian = (peta, formatTgl, hariIni) => {
  // Hari libur bukan hari sekolah: tidak memutus deret hadir.
  const urut = [...peta.entries()].filter(([, c]) => c.kode !== 'libur').sort(([a], [b]) => a.localeCompare(b));
  if (!urut.length) return [];
  const tk = urut.filter(([, c]) => c.kode === 'tk');
  const telat = urut.filter(([, c]) => c.kode === 'telat');
  const hasil = [];
  if (tk.length) {
    const [iso] = tk.at(-1);
    hasil.push({ id: 'tk', ikon: 'tk', buruk: true, judul: `${tk.length} hari tanpa keterangan`, rinci: `Terakhir ${formatTgl(iso)}`, hari: iso });
  }
  if (!tk.length && !telat.length) {
    return [{ id: 'aman', ikon: 'hadir', judul: 'Tidak ada hari yang perlu perhatian', rinci: 'Tidak ada keterlambatan atau hari tanpa keterangan' }];
  }
  if (telat.length) {
    const perHari = new Map();
    telat.forEach(([iso]) => perHari.set(NAMA_HARI[hariKe(iso)], (perHari.get(NAMA_HARI[hariKe(iso)]) || 0) + 1));
    const [hari, n] = [...perHari].sort((a, b) => b[1] - a[1])[0];
    hasil.push({ id: 'telat', ikon: 'telat', judul: `Terlambat ${telat.length} kali`, rinci: `Paling sering hari ${hari} (${n} kali)` });
  }
  let kini = 0;
  let terpanjang = 0;
  urut.forEach(([, c]) => {
    kini = c.kode === 'hadir' ? kini + 1 : 0;
    terpanjang = Math.max(terpanjang, kini);
  });
  if (kini) {
    hasil.push({ id: 'beruntun', ikon: 'hadir', judul: `${kini} hari hadir tepat waktu berturut-turut`, rinci: `Terpanjang semester ini ${terpanjang} hari` });
  } else if (terpanjang) {
    const [iso, akhir] = urut.at(-1);
    let judul = `Catatan terakhir: ${akhir.label}`;
    if (iso === hariIni && akhir.kode === 'telat') judul = 'Hari ini terlambat';
    if (iso === hariIni && ['tk', 'izin', 'sakit'].includes(akhir.kode)) judul = 'Hari ini tidak masuk';
    hasil.push({ id: 'beruntun', ikon: 'telat', judul, rinci: `Hadir tepat waktu terpanjang semester ini ${terpanjang} hari` });
  }
  return hasil;
};

/**
 * Sel kalender satu bulan (Senin kolom pertama). `jenis`: kode kehadiran bila ada catatan, 'akhirpekan', 'depan', atau
 * 'kosong' (hari tanpa catatan). Hari sebelum semester dimulai juga 'kosong'.
 */
export const susunKalender = ({ year, month }, peta, hariIni) => {
  const awal = `${year}-${dua(month)}-01`;
  const jumlah = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    geser: (hariKe(awal) + 6) % 7,
    sel: Array.from({ length: jumlah }, (_, i) => {
      const iso = `${year}-${dua(month)}-${dua(i + 1)}`;
      const catatan = peta.get(iso) || null;
      const akhirPekan = hariKe(iso) === 0 || hariKe(iso) === 6;
      let jenis = catatan?.kode;
      if (!jenis) jenis = (iso > hariIni && 'depan') || (akhirPekan && 'akhirpekan') || 'kosong';
      return { iso, tanggal: i + 1, jenis, catatan };
    }),
  };
};

// ─── Mata pelajaran ──────────────────────────────────────────────────────────

/** Absensi mata pelajaran satu tanggal dari `history/kehadiran-dan-mapel`. */
export const mapelTanggal = (history, iso) => daftar(history?.mapel)
  .filter((g) => isoDari(g?.tanggal) === iso)
  .flatMap((g) => daftar(g.items))
  .map((it) => ({ id: it.id, mapel: teks(it.mapel) || 'Pelajaran', kode: kodeStatus(it.status), label: teks(it.status), catatan: teks(it.catatan) }));

/** Ringkasan per mata pelajaran pada bulan yang diambil, dari persentase paling rendah. */
export const ringkasMapel = (history) => {
  const peta = new Map();
  daftar(history?.mapel).forEach((g) => daftar(g.items).forEach((it) => {
    const nama = teks(it.mapel) || 'Pelajaran';
    const r = peta.get(nama) || { mapel: nama, hadir: 0, total: 0 };
    const kode = kodeStatus(it.status);
    r.total += 1;
    if (kode === 'hadir' || kode === 'telat') r.hadir += 1;
    peta.set(nama, r);
  }));
  return [...peta.values()]
    .map((r) => ({ ...r, persen: Math.round((r.hadir / r.total) * 100) }))
    .sort((a, b) => a.persen - b.persen || a.mapel.localeCompare(b.mapel));
};
