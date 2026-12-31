// Aturan murni halaman Data Sekolah (Kelas, Tingkat, Jurusan, Wali Kelas). Angka yang tidak dikirim server (server lama)
// bernilai null: ditulis "-", bukan nol.

export const teksAngka = (n) => (n === null || n === undefined ? '-' : n.toLocaleString('id-ID'));

/** Tingkat kelas dari server; server lama: kata pertama nama kelas. */
export const tingkatKelas = (kelas) => kelas.tingkat?.nama ?? (String(kelas.nama_kelas ?? '').trim().split(/\s+/)[0] || '');

export const muridKelas = (kelas) => (Number.isFinite(kelas.jumlah_murid_aktif) ? kelas.jumlah_murid_aktif : null);

/** Jumlah murid seluruh kelas; null bila ada satu saja yang tidak diketahui. */
export const totalMurid = (daftar) => daftar.reduce((jumlah, kelas) => {
  const murid = muridKelas(kelas);
  return jumlah === null || murid === null ? null : jumlah + murid;
}, 0);

const ROMAWI = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const nilaiRomawi = (teks) => [...teks].reduce((jumlah, huruf, i, semua) => (
  jumlah + ((ROMAWI[semua[i + 1]] ?? 0) > (ROMAWI[huruf] ?? 0) ? -(ROMAWI[huruf] ?? 0) : (ROMAWI[huruf] ?? 0))
), 0);
const rapiNama = (nama) => String(nama ?? '').toUpperCase().replace(/\s+/g, ' ').replace(/(\d+)([A-Z]+)/, '$1 $2').trim();

/** Urutan kelas seperti daftar lama: angka Romawi di awal nama, lalu nama. */
export const urutkanKelas = (daftar) => daftar
  .map((kelas) => ({ kelas, nama: rapiNama(kelas.nama_kelas) }))
  .sort((a, b) => (nilaiRomawi(a.nama.split(' ')[0]) - nilaiRomawi(b.nama.split(' ')[0])) || a.nama.localeCompare(b.nama))
  .map((x) => x.kelas);

export const unik = (daftar) => [...new Set(daftar)];

/** Peta `kelas_id` (server lama: nama kelas) ke baris wali kelas tahun ajaran aktif. */
export function petaWali(daftarWali) {
  const peta = new Map();
  daftarWali.forEach((wali) => {
    const kunci = wali.kelas_id ?? wali.nama_kelas;
    peta.set(kunci, [...(peta.get(kunci) ?? []), wali]);
  });
  return peta;
}

export const waliDari = (peta, kelas) => peta.get(kelas.id) ?? peta.get(kelas.nama_kelas) ?? [];

/** `peta` null = daftar wali belum diketahui. */
export const namaWali = (peta, kelas) => (peta ? waliDari(peta, kelas).map((w) => w.nama_wali_kelas).join(', ') : null);

export function ringkasanKelas(daftar, peta) {
  const jumlah = daftar.length;
  const total = totalMurid(daftar);
  const murid = daftar.map(muridKelas);
  return {
    jumlah,
    tingkat: unik(daftar.map(tingkatKelas)).filter(Boolean).length,
    jurusan: unik(daftar.map((k) => k.Jurusan?.id).filter(Boolean)).length,
    total,
    rata: total === null || !jumlah ? null : Math.round(total / jumlah),
    terkecil: total === null || !jumlah ? null : Math.min(...murid),
    terbesar: total === null || !jumlah ? null : Math.max(...murid),
    tanpaWali: peta ? daftar.filter((k) => waliDari(peta, k).length === 0).map((k) => k.nama_kelas) : null,
  };
}

/** `q` mencocokkan nama kelas atau nama wali; `tingkat` dan `jurusanId` kosong = semua. */
export function saringKelas(daftar, { q = '', tingkat = '', jurusanId = '' }, peta) {
  const kata = q.trim().toLowerCase();
  return daftar.filter((kelas) => (
    (!tingkat || tingkatKelas(kelas) === tingkat)
    && (!jurusanId || String(kelas.Jurusan?.id ?? kelas.jurusan_id ?? '') === String(jurusanId))
    && (!kata || String(kelas.nama_kelas).toLowerCase().includes(kata)
      || Boolean(namaWali(peta, kelas)?.toLowerCase().includes(kata)))
  ));
}

export const pilihanJurusan = (daftarKelas) => [...new Map(
  daftarKelas.filter((k) => k.Jurusan).map((k) => [String(k.Jurusan.id), k.Jurusan.nama]),
)].sort((a, b) => a[1].localeCompare(b[1], 'id'));

/** Kelas milik satu tingkat (baris GET /tingkat). */
export const kelasSetingkat = (daftarKelas, tingkat) => daftarKelas.filter((k) => (
  k.tingkat?.id != null ? k.tingkat.id === tingkat.id : tingkatKelas(k) === tingkat.nama_tingkat
));

export const judulTingkat = (nama) => (/^kelas\b/i.test(nama) ? nama : `Kelas ${nama}`);

/** Yang aktif lebih dulu, lalu menurut nama. */
export const urutkanJurusan = (daftar) => [...daftar].sort((a, b) => (
  Number(Boolean(b.is_aktif)) - Number(Boolean(a.is_aktif)) || String(a.nama).localeCompare(String(b.nama), 'id')
));

/** Paling banyak lima baris per kartu: bila lebih, empat kelas lalu sisanya. */
export const ringkasDaftar = (daftar, batas = 5) => {
  const tampil = daftar.length > batas ? daftar.slice(0, batas - 1) : daftar;
  return { tampil, sisa: daftar.length - tampil.length };
};

/**
 * Satu entri per kelas dan walinya; kelas tanpa wali tetap tampil (`wali` null). Baris wali yang kelasnya tidak ada di
 * daftar kelas ditaruh di akhir supaya tidak hilang.
 */
export function susunWaliKelas(daftarKelas, daftarWali) {
  const peta = petaWali(daftarWali);
  const terpakai = new Set();
  const perKelas = urutkanKelas(daftarKelas).flatMap((kelas) => {
    const baris = waliDari(peta, kelas);
    baris.forEach((w) => terpakai.add(w));
    return baris.length ? baris.map((wali) => ({ kunci: `w-${wali.id}`, kelas, wali })) : [{ kunci: `k-${kelas.id}`, kelas, wali: null }];
  });
  const lepas = daftarWali.filter((w) => !terpakai.has(w))
    .map((wali) => ({ kunci: `w-${wali.id}`, kelas: { id: wali.kelas_id, nama_kelas: wali.nama_kelas }, wali }));
  return [...perKelas, ...lepas];
}

export function pisahGelar(nama) {
  const teks = String(nama ?? '');
  const koma = teks.indexOf(',');
  return koma < 0 ? [teks, ''] : [teks.slice(0, koma + 1), teks.slice(koma + 1).trim()];
}
