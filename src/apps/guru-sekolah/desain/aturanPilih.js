// Aturan murni menu kelas (di atas `Dropdown`) dan pencarian tujuan pembelajaran.
import { rapikanCari } from '../../admin-sekolah/dasbor/umum/opsiCari.js';

export const SEMUA_KELAS = '__semua';
export const SELESAI = '__selesai';

const daftarDipilih = (nilai) => (Array.isArray(nilai) ? nilai : [nilai]).filter((v) => v !== null && v !== undefined && v !== '').map(String);

/** Teks tombol: nama sampai tiga kelas, lebih dari itu jumlahnya. */
export function teksKelas(kelas, nilai, kosong = 'Pilih kelas') {
  const dipilih = daftarDipilih(nilai);
  const nama = kelas.filter((k) => dipilih.includes(String(k.id))).map((k) => k.teks);
  if (nama.length === 0) return kosong;
  return nama.length > 3 ? `${nama.length} kelas dipilih` : nama.join(', ');
}

export function opsiKelas(kelas, nilai, ganda = false) {
  const dipilih = daftarDipilih(nilai);
  const opsi = kelas.map((k) => ({
    nilai: String(k.id),
    teks: k.teks,
    ...(k.jumlah === null || k.jumlah === undefined ? {} : { kecil: `${k.jumlah} murid` }),
    dipilih: dipilih.includes(String(k.id)),
  }));
  if (!ganda || kelas.length === 0) return opsi;
  // Baris aksi tetap tampil selama pencarian masih cocok dengan satu kelas; `luas` = tidak disorot lebih dulu.
  const q = kelas.map((k) => k.teks).join(' | ');
  const semua = opsi.every((o) => o.dipilih);
  const jumlahDipilih = opsi.filter((o) => o.dipilih).length;
  return [
    { nilai: SEMUA_KELAS, teks: semua ? 'Hapus semua pilihan' : 'Pilih semua', kecil: `${kelas.length} kelas`, q, luas: true },
    ...opsi,
    { nilai: SELESAI, teks: 'Selesai', kecil: `${jumlahDipilih} dipilih`, q, luas: true },
  ];
}

/** Hasil ketuk satu butir menu: nilai baru (id asli, urut seperti daftar), atau `null` bila tidak mengubah apa pun. */
export function pilihKelas(kelas, nilai, butir, ganda = false) {
  if (butir === SELESAI) return null;
  const cari = (teks) => kelas.find((k) => String(k.id) === teks)?.id;
  if (!ganda) return cari(butir) ?? null;
  const dipilih = daftarDipilih(nilai);
  if (butir === SEMUA_KELAS) return kelas.every((k) => dipilih.includes(String(k.id))) ? [] : kelas.map((k) => k.id);
  const baru = dipilih.includes(butir) ? dipilih.filter((v) => v !== butir) : [...dipilih, butir];
  return kelas.filter((k) => baru.includes(String(k.id))).map((k) => k.id);
}

export const labelTp = (kode) => (/^tp/i.test(String(kode)) ? String(kode) : `TP ${kode}`);

/** Saring bab menurut kode, rumusan, atau nama bab; bab tanpa TP yang cocok tidak ditampilkan. */
export function saringTp(lm, kata) {
  const cari = rapikanCari(kata);
  if (!cari) return lm.filter((bab) => bab.tp?.length);
  return lm.flatMap((bab) => {
    const tp = (bab.tp ?? []).filter((t) => rapikanCari(`${labelTp(t.kode)} ${t.rumusan} ${bab.nama}`).includes(cari));
    return tp.length ? [{ ...bab, tp }] : [];
  });
}
