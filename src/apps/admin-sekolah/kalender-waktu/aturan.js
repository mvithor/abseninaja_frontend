// Aturan murni halaman Kalender dan Waktu (Hari, Kategori Waktu, Tahun Ajaran dan Semester) menurut rancangan Waka.
// Angka yang datanya belum diketahui (permintaan gagal, server lama) bernilai null: ditulis "-", bukan nol.
import { bacaTanggal } from '../semester-ajaran/tanggalSemester.js';
import { periodeBaris, statusBarisSemester } from '../semester-ajaran/List/barisSemester.js';
import { petaNamaKelas, teksAlasanJadwal } from '../semester-ajaran/salin/salinSemester.js';

export const NAMA_HARI = Object.freeze(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']);
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const kecil = (teks) => String(teks ?? '').trim().toLowerCase();
const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);

// ---------------------------------------------------------------- jam pelajaran

/** "07:00" (atau "07:00:00") menjadi "07.00". */
export const jamTampil = (jam) => String(jam ?? '').slice(0, 5).replace(':', '.');
const menit = (jam) => {
  const [j, m] = String(jam ?? '').split(':').map(Number);
  return Number.isFinite(j) && Number.isFinite(m) ? j * 60 + m : 0;
};
const awal = (daftar) => daftar.reduce((a, w) => (menit(w.jam_mulai) < menit(a) ? w.jam_mulai : a), daftar[0].jam_mulai);
const akhir = (daftar) => daftar.reduce((a, w) => (menit(w.jam_selesai) > menit(a) ? w.jam_selesai : a), daftar[0].jam_selesai);
const rentangJam = (daftar) => `${jamTampil(awal(daftar))} - ${jamTampil(akhir(daftar))}`;

// ---------------------------------------------------------------- hari

/** Indeks hari (Senin = 0) dari tanggal 'YYYY-MM-DD'. */
export const indeksHari = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;

function satuHari({ kunci, nama, baris, waktu, kini }) {
  const ada = Boolean(baris);
  const aktif = ada && Boolean(baris.is_aktif);
  // Baris nonaktif tidak dibaca kalender, sama dengan hari yang belum diisi; tipe Akhir Pekan selalu libur.
  const belajar = aktif && baris.tipe_hari !== 'Akhir Pekan' && ['KBM', 'Pulang Cepat'].includes(baris.kategori_hari);
  const jam = waktu && belajar ? waktu.filter((w) => kecil(w.hari) === kecil(nama)) : null;
  let rentang = 'Tidak ada';
  if (belajar) {
    if (!waktu) rentang = '-';
    else rentang = jam.length ? rentangJam(jam) : 'Belum diatur';
  }
  let jumlahJam = 0;
  if (belajar) jumlahJam = jam ? jam.filter((w) => w.kategori_waktu === 'KBM').length : '-';
  return {
    kunci,
    nama,
    baris: baris ?? null,
    kini,
    aktif,
    kategori: ada ? baris.kategori_hari : 'Belum diatur',
    keterangan: aktif ? baris.deskripsi_hari || 'Tanpa keterangan' : `Dianggap ${kecil(nama) === 'minggu' ? 'libur' : 'tanpa KBM'}`,
    // Teks tersimpan hari nonaktif tetap terbaca di kartu, di bawah keterangan.
    catatan: ada && !aktif ? baris.deskripsi_hari || '' : '',
    rentang,
    jumlahJam,
    tipe: ada ? baris.tipe_hari || '-' : 'Tidak ada',
    status: !ada ? 'Belum diisi' : aktif ? 'Aktif' : 'Nonaktif',
  };
}

/**
 * Satu entri per nama hari Senin sampai Minggu; baris lain (nama di luar itu atau ganda dari data lama) tetap tampil
 * di akhir supaya tidak ada yang tersembunyi dari Admin. `waktu` null = jam pelajaran belum diketahui.
 */
export function susunHari(pola, waktu, hariIni) {
  const sisa = [...larik(pola)];
  const ambil = (nama) => {
    let i = sisa.findIndex((h) => kecil(h.nama_hari) === kecil(nama) && h.is_aktif);
    if (i < 0) i = sisa.findIndex((h) => kecil(h.nama_hari) === kecil(nama));
    return i < 0 ? null : sisa.splice(i, 1)[0];
  };
  const kini = hariIni ? indeksHari(hariIni) : -1;
  const utama = NAMA_HARI.map((nama, i) => satuHari({ kunci: nama, nama, baris: ambil(nama), waktu, kini: i === kini }));
  return [
    ...utama,
    ...sisa.map((baris) => satuHari({ kunci: `b-${baris.id}`, nama: baris.nama_hari, baris, waktu, kini: false })),
  ];
}

// ---------------------------------------------------------------- kategori waktu

export function teksLama(total) {
  const jam = Math.floor(total / 60);
  const sisa = total % 60;
  if (!total) return '0 menit';
  return [jam && `${jam} jam`, sisa && `${sisa} menit`].filter(Boolean).join(' ');
}

function teksHari(daftar) {
  if (!daftar.length) return 'Tidak ada';
  const urut = daftar.every((x, i) => !i || x === daftar[i - 1] + 1);
  if (urut && daftar.length > 2) return `${NAMA_HARI[daftar[0]]} sampai ${NAMA_HARI[daftar.at(-1)]}`;
  return daftar.map((x) => NAMA_HARI[x]).join(', ');
}

/** Satu entri per kategori: KBM lebih dulu, lalu yang waktunya paling banyak, yang belum dipakai di akhir. */
export function susunKategori(kategori, waktu) {
  return larik(kategori).map((k) => {
    const nama = k.nama_kategori;
    const bisaMapel = nama === 'KBM';
    if (!waktu) return { kategori: k, nama, bisaMapel, kali: null, menit: null, hari: '-', jam: '-' };
    const pakai = waktu.filter((w) => w.kategori_waktu === nama);
    const hari = [...new Set(pakai.map((w) => NAMA_HARI.findIndex((n) => kecil(n) === kecil(w.hari))).filter((i) => i >= 0))]
      .sort((a, b) => a - b);
    const pasangan = [...new Set(pakai.map((w) => `${jamTampil(w.jam_mulai)} - ${jamTampil(w.jam_selesai)}`))].sort();
    let jam = 'Tidak ada';
    if (pakai.length) jam = pasangan.length < 3 ? pasangan.join(', ') : `${jamTampil(awal(pakai))} sampai ${jamTampil(akhir(pakai))}`;
    return {
      kategori: k,
      nama,
      bisaMapel,
      kali: pakai.length,
      menit: pakai.reduce((a, w) => a + Math.max(0, menit(w.jam_selesai) - menit(w.jam_mulai)), 0),
      hari: teksHari(hari),
      jam,
    };
  }).sort((a, b) => Number(b.bisaMapel) - Number(a.bisaMapel) || (b.menit ?? 0) - (a.menit ?? 0)
    || String(a.nama).localeCompare(String(b.nama), 'id'));
}

// ---------------------------------------------------------------- tahun ajaran dan semester

const ganjilGenap = (semester) => (kecil(semester) === 'genap' ? 2 : 1);
export const namaSemester = (semester) => {
  const teks = String(semester ?? '').trim();
  return teks ? teks[0].toUpperCase() + teks.slice(1) : '-';
};
export const teksKunci = (terkunci) => (terkunci ? 'Terkunci' : 'Terbuka');
const tahunId = (s) => s.tahun_ajaran_id ?? s.TahunAjaran?.id;
const urutanSemester = (s) => `${s.TahunAjaran?.tahun_ajaran ?? ''}/${ganjilGenap(s.semester)}`;

export function tanggalPanjang(ymd) {
  const t = bacaTanggal(ymd);
  return t ? `${t.hari} ${NAMA_BULAN[t.bulan - 1]} ${t.tahun}` : '';
}

/** "13 Juli sampai 19 Desember 2026"; `perluDiisi` = semester aktif belum bertanggal. */
export function periodeSemester(item) {
  const { teks, perluDiisi } = periodeBaris(item);
  if (teks === '-') return { teks, perluDiisi };
  const a = bacaTanggal(item.tanggal_mulai);
  const b = bacaTanggal(item.tanggal_selesai);
  if (!a || !b) return { teks: 'Tanggal belum diisi', perluDiisi };
  const mulai = a.tahun === b.tahun ? `${a.hari} ${NAMA_BULAN[a.bulan - 1]}` : tanggalPanjang(item.tanggal_mulai);
  return { teks: `${mulai} sampai ${tanggalPanjang(item.tanggal_selesai)}`, perluDiisi };
}

/** "Aktif" dari server; "Belum mulai" dan "Selesai" disimpulkan dari tanggal; selain itu "Nonaktif". */
export function statusSemester(item, hariIni) {
  if (statusBarisSemester(item).aktif) return 'Aktif';
  if (bacaTanggal(item.tanggal_mulai) && item.tanggal_mulai > hariIni) return 'Belum mulai';
  if (bacaTanggal(item.tanggal_selesai) && item.tanggal_selesai < hariIni) return 'Selesai';
  return 'Nonaktif';
}

export function sisaHari(selesai, hariIni) {
  const n = Math.round((Date.parse(`${selesai}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) / 86_400_000);
  if (n > 0) return `Sisa ${n} hari`;
  return n === 0 ? 'Hari terakhir' : 'Lewat tanggal selesai';
}

/** Tahun ajaran terbaru lebih dulu. */
export const urutkanTahun = (daftar) => [...larik(daftar)]
  .sort((a, b) => String(b.tahun_ajaran).localeCompare(String(a.tahun_ajaran)));

/**
 * Semester dikelompokkan per tahun ajaran (terbaru lebih dulu, di dalamnya ganjil lalu genap). Tahun tanpa semester tetap
 * punya kelompok; semester yang tahunnya tidak ada di daftar tahun memakai `TahunAjaran` bawaannya.
 */
export function susunAjaran(tahun, semester) {
  const peta = new Map(larik(tahun).map((t) => [String(t.id), { ...t, semester: [] }]));
  larik(semester).forEach((s) => {
    const kunci = String(tahunId(s));
    if (!peta.has(kunci)) peta.set(kunci, { ...s.TahunAjaran, id: tahunId(s), semester: [] });
    peta.get(kunci).semester.push(s);
  });
  const hasil = urutkanTahun([...peta.values()]);
  hasil.forEach((t) => t.semester.sort((a, b) => ganjilGenap(a.semester) - ganjilGenap(b.semester)));
  return hasil;
}

/** Tiga kartu angka: tahun ajaran aktif, semester berjalan, jumlah tahun ajaran. Daftar `null` = belum diketahui. */
export function ringkasanAjaran(tahun, semester, hariIni) {
  const aktif = larik(tahun).find((t) => t.is_aktif === true);
  const jalan = larik(semester).find((s) => s.is_aktif === true);
  const terkunci = larik(tahun).filter((t) => t.is_locked === true).length;

  let ketAktif = 'Data tahun ajaran belum dapat dimuat';
  let ketJumlah = ketAktif;
  if (tahun) {
    ketAktif = 'Belum ada tahun ajaran yang aktif';
    if (aktif) ketAktif = aktif.is_locked ? 'Terkunci, tidak bisa diubah' : 'Terbuka, masih bisa diubah';
    ketJumlah = terkunci ? `${terkunci} sudah terkunci` : 'Belum ada yang terkunci';
  }

  let ketJalan = 'Data semester belum dapat dimuat';
  if (semester) {
    ketJalan = 'Belum ada semester yang aktif';
    if (jalan) {
      ketJalan = bacaTanggal(jalan.tanggal_selesai)
        ? `${sisaHari(jalan.tanggal_selesai, hariIni)}, sampai ${tanggalPanjang(jalan.tanggal_selesai)}`
        : 'Tanggal belum diisi';
    }
  }

  return [
    { label: 'Tahun ajaran aktif', angka: aktif?.tahun_ajaran ?? '-', keterangan: ketAktif },
    { label: 'Semester berjalan', angka: jalan ? namaSemester(jalan.semester) : '-', keterangan: ketJalan },
    { label: 'Jumlah tahun ajaran', angka: tahun ? tahun.length : '-', keterangan: ketJumlah },
  ];
}

// ---------------------------------------------------------------- pratinjau salin

/** Semester selain tujuan, yang paling baru lebih dulu. */
export const sumberPratinjau = (daftar, target) => larik(daftar)
  .filter((s) => s?.id && s.id !== target.id)
  .sort((a, b) => urutanSemester(b).localeCompare(urutanSemester(a)));

/** Bawaan: semester tepat sebelum tujuan; bila tidak ada, yang paling baru. */
export const sumberBawaan = (sumber, target) => (
  sumber.find((s) => urutanSemester(s) < urutanSemester(target)) ?? sumber[0] ?? null
);

const jumlah = (nilai) => (Number.isFinite(nilai) ? nilai : null);

export function angkaPratinjau(pratinjau) {
  const kelas = larik(pratinjau?.kelas);
  const r = pratinjau?.ringkasan ?? {};
  return [
    ['Kelas', Array.isArray(pratinjau?.kelas) ? kelas.length : null],
    ['Murid aktif', kelas.every((k) => Number.isFinite(k.murid_aktif)) ? kelas.reduce((a, k) => a + k.murid_aktif, 0) : null],
    ['Mata pelajaran', jumlah(r.offering?.dibuat)],
    ['Guru pengampu', jumlah(r.pengampu?.dibuat)],
    ['Jadwal disalin', jumlah(r.jadwal?.dibuat)],
    ['Jadwal ditolak', jumlah(r.jadwal?.ditolak)],
  ];
}

/** Baris jadwal yang akan ditolak beserta kalimat alasannya. `selebihnya` = yang tidak dikirim (batas 200 baris). */
export function jadwalDitolak(pratinjau) {
  const nama = petaNamaKelas(pratinjau?.kelas);
  const baris = larik(pratinjau?.jadwal_ditolak).map((d, i) => {
    const mapel = d.nama_mapel || (d.offering_sumber_id == null ? 'Kegiatan non-KBM' : 'Mata pelajaran');
    const kelas = d.kelas_id == null ? null : nama.get(Number(d.kelas_id));
    return { kunci: `${d.jadwal_sumber_id ?? 'x'}-${i}`, judul: kelas ? `${kelas}, ${mapel}` : mapel, alasan: teksAlasanJadwal(d.kode) };
  });
  const total = jumlah(pratinjau?.ringkasan?.jadwal?.ditolak) ?? baris.length;
  return {
    baris,
    selebihnya: Math.max(0, total - baris.length),
    terpotong: pratinjau?.jadwal_ditolak_terpotong === true,
  };
}
