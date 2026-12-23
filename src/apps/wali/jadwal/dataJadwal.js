// Pembentukan data halaman Jadwal Orang Tua. Tanpa React dan tanpa permintaan, supaya bisa dites dengan `node --test`.
// Bentuk respons: /api/v1/mobile/wali-siswa (jadwal-mapel-anak, jadwal-lengkap/all-jadwal?date=, ekskul-anak).
import { NAMA_BULAN } from '../../../components/wali-mobile/mobileConfig.js';
import { jamTitik } from '../dasbor/dataBeranda.js';
import { hariKe, kodeStatus, NAMA_HARI, tambahHari } from '../kehadiran/dataKehadiran.js';

const daftar = (nilai) => (Array.isArray(nilai) ? nilai : []);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() && nilai.trim() !== '-' ? nilai.trim() : null);

const menit = (jam) => {
  const t = jamTitik(jam);
  return t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null;
};
const jamDari = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;

const bentuk = (id, mulai, selesai, isi) => (mulai === null || selesai === null ? null
  : { id, mulai, selesai, rentang: `${jamDari(mulai)} – ${jamDari(selesai)}`, ...isi });

/** Pelajaran dan jeda hari ini satu anak dari butir `anak[]` pada `jadwal-mapel-anak`. */
export const pelajaranHariIni = (entri) => daftar(entri?.jadwal).map((j, i) => {
  const kbm = String(j.kategori || 'KBM').toUpperCase() === 'KBM';
  const guru = kbm ? teks(j.nama_guru) : null;
  return bentuk(j.id ?? i, menit(j.jam_mulai), menit(j.jam_selesai), {
    kbm,
    mapel: teks(j.mata_pelajaran) || teks(j.kategori) || 'Pelajaran',
    guru: guru && j.block_size > 1 ? `${guru} · ${j.block_size} jam pelajaran` : guru,
    status: kbm && j.status_kehadiran_source === 'MAPEL' ? teks(j.status_kehadiran_siswa) : null,
    badge: kbm ? j.badge?.code || null : null,
    halangan: j.blocked_by_perizinan ? teks(j.blocked_reason) || 'Guru berhalangan hadir' : null,
  });
}).filter(Boolean).sort((a, b) => a.mulai - b.mulai);

/** Pelajaran satu tanggal dari `jadwal-lengkap/all-jadwal?date=` (tanpa status kehadiran). */
export const pelajaranTanggal = (respons) => daftar(respons?.data).map((j, i) => {
  const kbm = String(j.kategori_nama || 'KBM').toUpperCase() === 'KBM';
  return bentuk(j.id ?? i, menit(j.jam_mulai), menit(j.jam_selesai), {
    kbm, mapel: teks(j.nama_mapel) || teks(j.kategori_nama) || 'Pelajaran', guru: kbm ? teks(j.nama_guru) : null,
    status: null, badge: null, halangan: null,
  });
}).filter(Boolean).sort((a, b) => a.mulai - b.mulai);

/** Absensi harian anak yang ikut pada jadwal hari ini (`absensi_global`): kode warna dan teks "Masuk 06.48". */
export const absensiHariIni = (entri) => {
  const g = daftar(entri?.jadwal).find((j) => j.absensi_global)?.absensi_global;
  const label = teks(g?.label);
  if (!label || label === 'Belum Absen') return null;
  const jam = jamTitik(label === 'Pulang' ? g.jam_pulang : g.jam_masuk);
  const kode = label === 'Pulang' ? 'hadir' : kodeStatus(label) || 'lain';
  return { kode, teks: jam && (kode === 'hadir' || kode === 'telat') ? `${label} ${jam}` : label };
};

/** Jenis hari selain hari belajar biasa ("Libur", kegiatan); null bila reguler. */
export const hariKhusus = (tipeHari) => (teks(tipeHari) && teks(tipeHari).toLowerCase() !== 'reguler' ? teks(tipeHari) : null);

// ─── Pekan ───────────────────────────────────────────────────────────────────

const GESER = Object.freeze({ Senin: 0, Selasa: 1, Rabu: 2, Kamis: 3, Jumat: 4, Sabtu: 5, Minggu: 6 });
const HARI_BIASA = Object.freeze(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);

/**
 * Pekan yang ditampilkan: pekan berjalan, atau pekan depan bila semua hari belajar pekan ini sudah lewat. `hariAktif`:
 * nama hari belajar sekolah; kosong berarti belum diketahui (dipakai Senin sampai Jumat).
 */
export const susunPekan = (hariIni, hariAktif) => {
  const nama = daftar(hariAktif).filter((h) => h in GESER);
  const aktif = nama.length ? nama : HARI_BIASA;
  let senin = tambahHari(hariIni, -((hariKe(hariIni) + 6) % 7));
  const depan = aktif.every((h) => tambahHari(senin, GESER[h]) < hariIni);
  if (depan) senin = tambahHari(senin, 7);
  return { depan, hari: aktif.map((h) => ({ nama: h, iso: tambahHari(senin, GESER[h]) })).sort((a, b) => a.iso.localeCompare(b.iso)) };
};

const bagian = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, bulan: NAMA_BULAN[m - 1].slice(0, 3), d };
};
/** "14 – 18 Des 2026" atau "28 Des – 2 Jan 2027". */
export const rentangTanggal = (awal, akhir) => {
  const a = bagian(awal);
  const b = bagian(akhir);
  return `${a.d}${a.bulan === b.bulan ? '' : ` ${a.bulan}`} – ${b.d} ${b.bulan} ${b.y}`;
};
export const tanggalPendek = (iso) => {
  const { d, bulan } = bagian(iso);
  return `${d} ${bulan}`;
};

/** Tanggal terdekat (mulai `dari`) yang jatuh pada hari `nama`; null bila namanya tidak dikenal. */
export const tanggalBerikutnya = (nama, dari) => {
  const ke = NAMA_HARI.indexOf(nama);
  return ke < 0 ? null : tambahHari(dari, (ke - hariKe(dari) + 7) % 7);
};

// ─── Grid sepekan ────────────────────────────────────────────────────────────

const tumpang = (a, mulai, selesai) => a.mulai < selesai && a.selesai > mulai;

/** Pelajaran yang jamnya bertumpuk (kelas dibagi) digabung menjadi satu sel. */
const gabung = (urut) => urut.reduce((hasil, p) => {
  const akhir = hasil.at(-1);
  if (akhir && p.mulai < akhir.selesai) {
    akhir.isi.push(p);
    akhir.selesai = Math.max(akhir.selesai, p.selesai);
  } else hasil.push({ mulai: p.mulai, selesai: p.selesai, isi: [p] });
  return hasil;
}, []);

/**
 * Susunan grid: satu baris per jam mulai, satu kolom per hari; sel yang lebih panjang membentang beberapa baris. Jeda hanya
 * diketahui dari jadwal hari ini: dibentang selebar grid bila tidak bertumpuk dengan pelajaran hari mana pun, selain itu
 * tetap di kolomnya.
 * @param {Array<{iso:string, pelajaran:Array}>} hari
 */
export const susunGrid = (hari) => {
  const semua = hari.flatMap((h) => h.pelajaran);
  const belajar = semua.filter((p) => p.kbm);
  const lebar = new Map();
  semua.filter((p) => !p.kbm && !belajar.some((b) => tumpang(b, p.mulai, p.selesai))).forEach((p) => lebar.set(p.mulai, p));
  const kolom = hari.map((h) => gabung(h.pelajaran.filter((p) => p.kbm || !lebar.has(p.mulai))));
  const titik = [...new Set([...kolom.flat().map((s) => s.mulai), ...lebar.keys()])].sort((a, b) => a - b);

  const baris = titik.map((mulai) => {
    const jeda = lebar.get(mulai);
    if (jeda) return { mulai, jeda: `${jeda.mapel}, ${jeda.rentang}`, label: jeda.rentang };
    const akhir = new Set(kolom.flat().filter((s) => s.mulai === mulai).map((s) => s.selesai));
    return { mulai, jeda: null, label: akhir.size === 1 ? `${jamDari(mulai)} – ${jamDari([...akhir][0])}` : jamDari(mulai) };
  });

  const sel = kolom.map((isiHari) => {
    const terisi = new Set();
    const butir = isiHari.map((s) => {
      const mulai = titik.indexOf(s.mulai);
      let rentang = 1;
      while (mulai + rentang < titik.length && titik[mulai + rentang] < s.selesai && !lebar.has(titik[mulai + rentang])) rentang += 1;
      for (let i = 0; i < rentang; i += 1) terisi.add(mulai + i);
      return { baris: mulai, rentang, isi: s.isi };
    });
    const kosong = baris.flatMap((b, i) => (b.jeda || terisi.has(i) ? [] : [{ baris: i, rentang: 1, isi: [] }]));
    return [...butir, ...kosong].sort((a, b) => a.baris - b.baris);
  });

  return { baris, sel };
};

// ─── Ekskul ──────────────────────────────────────────────────────────────────

/** Ekskul anak terpilih dari `ekskul-anak`; null bila jawaban tidak memuat anak itu. */
export const ekskulAnak = (respons, siswaId, hariIni) => {
  const entri = daftar(respons?.anak).find((a) => a?.siswa?.id === siswaId);
  if (!entri) return null;
  if (!entri.terdaftar || !entri.ekskul) return { ikut: false };
  const jadwal = daftar(entri.jadwal).map((j) => ({
    hari: teks(j.hari),
    jam: jamTitik(j.jam_mulai) && jamTitik(j.jam_selesai) ? `${jamTitik(j.jam_mulai)} – ${jamTitik(j.jam_selesai)}` : null,
    tanggal: tanggalBerikutnya(j.hari, hariIni),
  }));
  return {
    ikut: true,
    id: entri.ekskul.id,
    nama: entri.ekskul.nama_ekskul,
    menunggu: entri.is_approved === false,
    jadwal,
    berikutnya: jadwal.map((j) => j.tanggal).filter(Boolean).sort()[0] || null,
    pembina: daftar(entri.pembina).map((p) => teks(p)).filter(Boolean),
  };
};
