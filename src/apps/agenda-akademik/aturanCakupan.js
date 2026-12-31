// Aturan murni cakupan agenda (seluruh sekolah, tingkat, kelas). Tanpa React dan axios.
// Kontrak: operasional.MD backend bagian 57. `sasaran` = { tingkat: [{ id, nama, kelas: [{ id, nama }] }] }.

import { geserHari } from './aturanAgenda.js';

export const SASARAN_KOSONG = Object.freeze({ tingkat: Object.freeze([]) });
/** Server menjawab 404: tingkat atau kelas yang dipilih sudah dihapus. */
export const PESAN_SASARAN_HILANG = 'Sasaran yang dipilih sudah tidak ada, pilih ulang.';
/** Batas server per larik `tingkat_ids` dan `kelas_ids`. */
export const PILIHAN_MAKS = 200;

export const MODE_CAKUPAN = Object.freeze([
  { nilai: 'semua', label: 'Semua sekolah' },
  { nilai: 'tingkat', label: 'Tingkat tertentu' },
  { nilai: 'kelas', label: 'Kelas tertentu' },
  { nilai: 'gabungan', label: 'Gabungan tingkat dan kelas' },
]);
export const pakaiTingkat = (mode) => mode === 'tingkat' || mode === 'gabungan';
export const pakaiKelas = (mode) => mode === 'kelas' || mode === 'gabungan';

const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
const urutAngka = (ids) => [...new Set(ids)].sort((a, b) => a - b);
const bandingNama = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });

const ROMAWI = { I: 1, V: 5, X: 10, L: 50 };
/** Nilai urut dari nama tingkat ("IX" 9, "10" 10); null bila bukan angka atau Romawi. */
export function nilaiTingkat(nama) {
  const teks = String(nama ?? '').trim().toUpperCase();
  if (/^\d+$/.test(teks)) return Number(teks);
  if (!/^[IVXL]+$/.test(teks)) return null;
  return [...teks].reduce((jumlah, huruf, i) => (
    ROMAWI[huruf] < (ROMAWI[teks[i + 1]] ?? 0) ? jumlah - ROMAWI[huruf] : jumlah + ROMAWI[huruf]
  ), 0);
}

// Urutan yang diatur sekolah dulu; tanpa itu menurut angka pada nama, lalu nama.
const bandingTingkat = (a, b) => (
  (a.urutan ?? Infinity) - (b.urutan ?? Infinity)
  || (nilaiTingkat(a.nama) ?? Infinity) - (nilaiTingkat(b.nama) ?? Infinity)
  || bandingNama(a.nama, b.nama)
) || 0;

/** Daftar tingkat (fase-tingkat) dan daftar kelas (wali-siswa/kelas) menjadi satu susunan berurutan. */
export function susunSasaran(barisTingkat, barisKelas) {
  const tingkat = larik(barisTingkat)
    .map((t) => ({ id: t.tingkat_id, nama: String(t.nama_tingkat ?? ''), urutan: t.urutan ?? null, kelas: [] }))
    .sort(bandingTingkat);
  const perId = new Map(tingkat.map((t) => [t.id, t]));
  const lain = [];
  for (const k of larik(barisKelas)) {
    const kelas = { id: k.kelas_id, nama: String(k.nama_kelas ?? '') };
    (perId.get(k.tingkat_id)?.kelas ?? lain).push(kelas);
  }
  if (lain.length > 0) tingkat.push({ id: null, nama: 'Lainnya', urutan: null, kelas: lain });
  for (const t of tingkat) t.kelas.sort((a, b) => bandingNama(a.nama, b.nama));
  return { tingkat };
}

const tingkatNyata = (sasaran) => larik(sasaran?.tingkat).filter((t) => t.id !== null);

/** id kelas -> id tingkatnya. */
export function petaTingkatKelas(sasaran) {
  return new Map(tingkatNyata(sasaran).flatMap((t) => t.kelas.map((k) => [k.id, t.id])));
}

/** Cakupan tersimpan sebuah agenda. Server lama (tanpa bidang cakupan) berarti seluruh sekolah. */
export function cakupanAgenda(agenda) {
  if (agenda?.semua_tingkat !== false) return { semua: true, tingkat: [], kelas: [] };
  return { semua: false, tingkat: larik(agenda.tingkat_ids), kelas: larik(agenda.kelas_ids) };
}

const tanpaSasaran = (c) => !c.semua && c.tingkat.length === 0 && c.kelas.length === 0;

/** Isian pemilih cakupan pada formulir. */
export function isianCakupan(agenda) {
  const { semua, tingkat, kelas } = cakupanAgenda(agenda);
  let mode = 'semua';
  if (!semua) mode = tingkat.length > 0 && kelas.length > 0 ? 'gabungan' : kelas.length > 0 ? 'kelas' : 'tingkat';
  return { mode, tingkat_ids: [...tingkat], kelas_ids: [...kelas] };
}

/**
 * Membuang id yang tidak ada lagi di daftar. Hanya untuk daftar yang baru dimuat sesudah server menolak sasaran:
 * membuang berdasar daftar lama bisa mempersempit agenda tanpa disadari.
 */
export function buangSasaranHilang(isian, sasaran) {
  const tingkat = new Set(tingkatNyata(sasaran).map((t) => t.id));
  const kelas = new Set(larik(sasaran?.tingkat).flatMap((t) => t.kelas.map((k) => k.id)));
  return {
    ...isian,
    tingkat_ids: isian.tingkat_ids.filter((id) => tingkat.has(id)),
    kelas_ids: isian.kelas_ids.filter((id) => kelas.has(id)),
  };
}

/** Yang benar-benar dipilih menurut mode; kelas yang tingkatnya sudah dipilih tidak diulang. */
function pilihan({ mode, tingkat_ids: tingkatIds, kelas_ids: kelasIds }, sasaran) {
  if (mode === 'semua') return { semua: true, tingkat: [], kelas: [] };
  const tingkat = pakaiTingkat(mode) ? urutAngka(tingkatIds) : [];
  const peta = petaTingkatKelas(sasaran);
  const kelas = pakaiKelas(mode) ? urutAngka(kelasIds).filter((id) => !tingkat.includes(peta.get(id))) : [];
  return { semua: false, tingkat, kelas };
}

/** Pilihan formulir sebagaimana akan disimpan server: seluruh tingkat tercentang = seluruh sekolah. */
export function cakupanIsian(isian, sasaran) {
  const hasil = pilihan(isian, sasaran);
  const semuaTingkat = tingkatNyata(sasaran);
  if (!hasil.semua && semuaTingkat.length > 0 && semuaTingkat.every((t) => hasil.tingkat.includes(t.id))) {
    return { semua: true, tingkat: [], kelas: [] };
  }
  return hasil;
}

const sidik = (c) => `${c.semua}|${c.tingkat.join(',')}|${c.kelas.join(',')}`;
/** Pengguna tidak mengubah cakupan agenda yang sedang diubah. */
export const cakupanTidakBerubah = (isian, agendaLama, sasaran) => (
  Boolean(agendaLama) && sidik(pilihan(isian, sasaran)) === sidik(pilihan(isianCakupan(agendaLama), sasaran))
);

/** @returns teks galat, atau null bila sah. */
export function validasiCakupan(isian, agendaLama, sasaran) {
  if (cakupanTidakBerubah(isian, agendaLama, sasaran)) return null;
  const c = cakupanIsian(isian, sasaran);
  if (tanpaSasaran(c)) {
    if (isian.mode === 'tingkat') return 'Pilih minimal satu tingkat.';
    if (isian.mode === 'kelas') return 'Pilih minimal satu kelas.';
    return 'Pilih minimal satu tingkat atau kelas.';
  }
  if (c.kelas.length > PILIHAN_MAKS) return `Paling banyak ${PILIHAN_MAKS} kelas. Pilih per tingkat.`;
  return null;
}

/**
 * Bidang cakupan pada badan POST dan PUT. Tambah: seluruh sekolah tidak mengirim apa pun. Ubah: tidak diubah = tidak
 * dikirim (server mempertahankan); melebarkan menjadi seluruh sekolah HARUS mengirim dua larik kosong.
 */
export function bidangCakupan(isian, agendaLama, sasaran) {
  if (cakupanTidakBerubah(isian, agendaLama, sasaran)) return {};
  const c = cakupanIsian(isian, sasaran);
  if (c.semua && (!agendaLama || cakupanAgenda(agendaLama).semua)) return {};
  return { tingkat_ids: c.tingkat, kelas_ids: c.kelas };
}

/** Nama sasaran menurut urutan sekolah: tingkat dulu, lalu kelas. `takDikenal` = id yang tidak ada di daftar. */
function namaSasaran({ tingkat, kelas }, sasaran) {
  const nama = [];
  const kelasNama = [];
  let dikenal = 0;
  const pilihTingkat = new Set(tingkat);
  const pilihKelas = new Set(kelas);
  for (const t of larik(sasaran?.tingkat)) {
    if (t.id !== null && pilihTingkat.has(t.id)) { nama.push(t.nama); dikenal += 1; }
    for (const k of t.kelas) {
      if (pilihKelas.has(k.id)) { kelasNama.push(k.nama); dikenal += 1; }
    }
  }
  return { nama: [...nama, ...kelasNama], takDikenal: tingkat.length + kelas.length - dikenal };
}

const NAMA_TAMPIL_MAKS = 3;

/** Teks lencana cakupan: `pendek` untuk ruang sempit, `lengkap` untuk dibacakan atau ditunjuk. */
export function labelCakupan(agenda, sasaran) {
  const c = cakupanAgenda(agenda);
  if (c.semua) return { pendek: 'Semua', lengkap: 'Semua' };
  if (tanpaSasaran(c)) return { pendek: 'Tanpa sasaran', lengkap: 'Tanpa sasaran' };
  const { nama, takDikenal } = namaSasaran(c, sasaran);
  // Daftar belum termuat: jangan menebak nama.
  if (takDikenal > 0) return { pendek: 'Sebagian', lengkap: 'Sebagian tingkat atau kelas' };
  const sisa = nama.length - NAMA_TAMPIL_MAKS;
  return {
    pendek: sisa > 0 ? `${nama.slice(0, NAMA_TAMPIL_MAKS).join(', ')} +${sisa}` : nama.join(', '),
    lengkap: nama.join(', '),
  };
}

/** Kalimat pendek di bawah pemilih cakupan. */
export function ringkasanPilihan(isian, sasaran) {
  if (isian.mode === 'semua') return 'Berlaku untuk semua tingkat dan kelas.';
  const dipilih = pilihan(isian, sasaran);
  const efektif = cakupanIsian(isian, sasaran);
  if (efektif.semua) return 'Semua tingkat tercentang, jadi dihitung sebagai semua sekolah.';
  if (tanpaSasaran(dipilih)) return 'Belum ada yang dipilih.';
  const { nama, takDikenal } = namaSasaran(dipilih, sasaran);
  // Daftar belum termuat atau ada id tak dikenal: menyebut sebagian nama saja akan menyesatkan.
  if (takDikenal > 0) return 'Sasaran tertentu';
  const sisa = nama.length - 8;
  return `Hanya untuk ${nama.slice(0, 8).join(', ')}${sisa > 0 ? ` dan ${sisa} lagi` : ''}.`;
}

/** Benar bila dua cakupan mengenai setidaknya satu tingkat atau kelas yang sama. */
export function bersinggungan(a, b, tingkatKelas) {
  if (tanpaSasaran(a) || tanpaSasaran(b)) return false;
  if (a.semua || b.semua) return true;
  return a.tingkat.some((id) => b.tingkat.includes(id))
    || a.kelas.some((id) => b.kelas.includes(id) || b.tingkat.includes(tingkatKelas.get(id)))
    || b.kelas.some((id) => a.tingkat.includes(tingkatKelas.get(id)));
}

/** Agenda lain yang tanggalnya tumpang tindih dan sasarannya bersinggungan. */
export function cariBentrok(daftar, { mulai, selesai, cakupan, idSendiri = null }, sasaran) {
  const peta = petaTingkatKelas(sasaran);
  return larik(daftar)
    .filter((a) => a.id !== idSendiri && a.tanggal_mulai <= selesai && a.tanggal_selesai >= mulai
      && bersinggungan(cakupan, cakupanAgenda(a), peta))
    .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai));
}

export const SARINGAN_SEMUA = Object.freeze({ kunci: 'semua', jenis: null, id: null, label: 'Semua', grup: 'Seluruh sekolah' });

/** Pilihan "Tampilkan untuk": Semua, tiap tingkat, lalu kelas dikelompokkan menurut tingkat. */
export function opsiSaringan(sasaran) {
  return [
    SARINGAN_SEMUA,
    ...tingkatNyata(sasaran).map((t) => ({ kunci: `t:${t.id}`, jenis: 'tingkat', id: t.id, label: t.nama, grup: 'Tingkat' })),
    ...larik(sasaran?.tingkat).flatMap((t) => t.kelas.map((k) => ({
      kunci: `k:${k.id}`, jenis: 'kelas', id: k.id, label: k.nama, grup: `Kelas ${t.nama}`,
    }))),
  ];
}

/** Parameter baca server; tanpa saringan tidak menambah apa pun. */
export function paramsSaringan(saringan) {
  if (saringan?.jenis === 'tingkat') return { tingkat_id: saringan.id };
  if (saringan?.jenis === 'kelas') return { kelas_id: saringan.id };
  return {};
}

/** Meniru saringan server, untuk tahu apakah agenda yang baru disimpan masih akan terlihat. */
export function cocokSaringan(agenda, saringan, sasaran) {
  const c = cakupanAgenda(agenda);
  if (!saringan?.jenis || c.semua) return true;
  if (saringan.jenis === 'tingkat') return c.tingkat.includes(saringan.id);
  return c.kelas.includes(saringan.id) || c.tingkat.includes(petaTingkatKelas(sasaran).get(saringan.id));
}

/** Menambah penanda `khusus` pada sel yang memuat agenda yang tidak berlaku bagi seluruh sekolah. */
export function tandaiHariKhusus(sel, daftar, { dari, sampai }) {
  const sempit = larik(daftar).filter((a) => {
    const c = cakupanAgenda(a);
    return !c.semua && !tanpaSasaran(c);
  });
  if (sempit.length === 0) return sel;
  const hasil = { ...sel };
  for (const a of sempit) {
    const akhir = a.tanggal_selesai < sampai ? a.tanggal_selesai : sampai;
    for (let ymd = a.tanggal_mulai > dari ? a.tanggal_mulai : dari; ymd <= akhir; ymd = geserHari(ymd, 1)) {
      hasil[ymd] = { ...hasil[ymd], khusus: true };
    }
  }
  return hasil;
}

/**
 * Kelompok kelas menurut kata cari: nama tingkat yang memuatnya meloloskan seluruh kelasnya, selain itu kelas yang
 * namanya memuatnya. Kata kosong: semua kelompok yang berkelas.
 */
export function cariKelas(sasaran, kata) {
  const cari = String(kata ?? '').trim().toLowerCase();
  return larik(sasaran?.tingkat)
    .map((t) => (!cari || t.nama.toLowerCase().includes(cari)
      ? t
      : { ...t, kelas: t.kelas.filter((k) => k.nama.toLowerCase().includes(cari)) }))
    .filter((t) => t.kelas.length > 0);
}
