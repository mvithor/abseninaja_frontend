// Aturan murni alur berkas RDM: pemilihan berkas, pilihan murid, persetujuan, dan pesan penolakan. Tanpa React.
import { pesanDariRespons } from '../galat.js';
import { teksServerAman } from '../../../utils/hasilTidakPasti.js';

export const MAKS_BYTE_BERKAS = 2 * 1024 * 1024;
export const MAKS_BERKAS = 2;
export const NAMA_JENIS = { SUMATIF: 'Sumatif', SAS: 'SAS' };

/**
 * Tambahkan pilihan baru pada berkas yang sudah ada (nama sama menggantikan yang lama). Pemeriksaan isi tetap tugas
 * server. Bila ditolak, daftar lama tidak berubah.
 */
export function tambahBerkas(lama, baru) {
  const tambahan = [...(baru ?? [])];
  if (tambahan.length === 0) return { valid: true, daftar: lama };
  if (tambahan.some((f) => !/\.xlsx$/i.test(f.name))) return { valid: false, pesan: 'Berkas ini bukan Excel (.xlsx).' };
  if (tambahan.some((f) => f.size > MAKS_BYTE_BERKAS)) return { valid: false, pesan: 'Berkas terlalu besar (paling besar 2 MB).' };
  const nama = new Set(tambahan.map((f) => f.name));
  const daftar = [...lama.filter((f) => !nama.has(f.name)), ...tambahan];
  if (daftar.length > MAKS_BERKAS) return { valid: false, pesan: 'Paling banyak 2 berkas: satu Sumatif dan satu SAS.' };
  return { valid: true, daftar };
}

// ---- pilihan murid: { [kunci]: siswa_id | null }. null berarti baris itu dilewati.

export const susunKonfirmasi = (pilihan) => Object.keys(pilihan).sort().map((kunci) => ({ kunci, siswa_id: pilihan[kunci] }));
export const tandaPilihan = (pilihan) => JSON.stringify(susunKonfirmasi(pilihan));

/** Baris ini masih menunggu keputusan guru dan belum dipilih. */
export const perluDipilih = (baris, pilihan) => !(baris.kunci in pilihan)
  && ['PERLU_KONFIRMASI', 'TIDAK_ADA', 'BERTENTANGAN'].includes(baris.keadaan);

/**
 * Tindakan yang ditawarkan untuk satu baris, menurut jawaban server saja. `setuju`: ID usulan yang bisa disetujui;
 * `daftar`: ID murid lain yang boleh dipilih. Murid yang sudah dipilih di baris lain tidak ditawarkan lagi.
 */
export function tindakanBaris(baris, belumBerpasangan, pilihan) {
  const kosong = { setuju: null, daftar: [], lewati: false };
  if (baris.kunci in pilihan || baris.keadaan === 'COCOK') return kosong;
  const terpakai = new Set(Object.values(pilihan));
  const usulan = baris.keadaan === 'PERLU_KONFIRMASI' && !terpakai.has(baris.siswa_id) ? baris.siswa_id : null;
  const bolehLain = baris.boleh_pilih_lain === true && ['PERLU_KONFIRMASI', 'TIDAK_ADA'].includes(baris.keadaan);
  return {
    setuju: usulan,
    daftar: bolehLain
      ? (belumBerpasangan ?? []).map((m) => m.siswa_id).filter((id) => id !== baris.siswa_id && !terpakai.has(id))
      : [],
    lewati: ['PERLU_KONFIRMASI', 'TIDAK_ADA', 'BERTENTANGAN'].includes(baris.keadaan),
  };
}

export const KEADAAN = {
  COCOK: { label: 'Cocok', warna: 'success' },
  PERLU_KONFIRMASI: { label: 'Perlu dipastikan', warna: 'warning' },
  TIDAK_ADA: { label: 'Tidak ditemukan', warna: 'warning' },
  BERTENTANGAN: { label: 'Bertentangan', warna: 'error' },
  DIKONFIRMASI: { label: 'Dipastikan', warna: 'success' },
  DILEWATI: { label: 'Dilewati', warna: 'default' },
};

export const ALASAN = {
  NAMA_BERBEDA: 'NISN sama, tetapi namanya berbeda.',
  NAMA_KEMBAR: 'Ada murid lain dengan nama yang mirip.',
  NISN_BERBEDA: 'Nama sama, tetapi NISN berbeda.',
  NISN_KOSONG: 'Nama sama, tetapi NISN kosong di salah satu sisi.',
  TIDAK_DITEMUKAN: 'Tidak ada murid dengan NISN atau nama ini.',
  NISN_MURID_LAIN: 'NISN menunjuk satu murid, nama menunjuk murid lain. Betulkan NISN di data murid lebih dulu.',
};

/** Peta murid ditambah yang baru dikenal pratinjau, mis. murid yang masuk kelas sesudah keadaan rapor dibaca. */
export function lengkapiPeta(peta, pratinjau) {
  const baru = [...(pratinjau?.murid_belum_berpasangan ?? []), ...(pratinjau?.murid ?? [])]
    .filter((m) => m.siswa_id && m.nama && !peta.has(m.siswa_id));
  if (baru.length === 0) return peta;
  return new Map([...peta, ...baru.map((m) => [m.siswa_id, { siswa_id: m.siswa_id, nama: m.nama, nisn: m.nisn }])]);
}

// ---- persetujuan

/** Butir yang harus dicentang. Kuncinya ikut isi masalah, jadi centang lama gugur bila jumlah atau muridnya berubah. */
export function butirSetuju(pratinjau) {
  return (pratinjau?.perlu_setuju ?? []).map((kode) => {
    const masalah = (pratinjau.masalah ?? []).filter((m) => m.kode === kode);
    return {
      kode,
      kunci: JSON.stringify([kode, masalah.map((m) => [m.pesan, m.siswa_ids ?? [], m.lembar ?? []])]),
      pesan: masalah.map((m) => m.pesan).join(' ') || kode,
      siswaIds: [...new Set(masalah.flatMap((m) => m.siswa_ids ?? []))],
    };
  });
}

/** Alasan tombol unduh belum bisa ditekan; string kosong berarti boleh. `gagal`: pemeriksaan terakhir ditolak. */
export function halanganUnduh({
  pratinjau, usang, adaDraf, centang, gagal,
}) {
  if (usang && gagal) return 'Pemeriksaan terakhir gagal, jadi berkas belum dapat diunduh. Tekan Periksa lagi.';
  if (usang || !pratinjau) return 'Tunggu pemeriksaan templat selesai.';
  if (adaDraf) return 'Simpan atau batalkan dulu isian yang belum disimpan.';
  if ((pratinjau.masalah ?? []).some((m) => m.tingkat === 'menghalangi')) return 'Lengkapi dulu yang masih menghalangi.';
  if ((pratinjau.murid ?? []).some((b) => ['PERLU_KONFIRMASI', 'TIDAK_ADA', 'BERTENTANGAN'].includes(b.keadaan))) {
    return 'Pilih atau lewati dulu semua baris yang belum pasti.';
  }
  if (pratinjau.boleh_diisi === false) return 'Templat ini belum boleh diisi. Periksa catatan di langkah 3.';
  if (butirSetuju(pratinjau).some((b) => !centang.has(b.kunci))) return 'Centang dulu semua persetujuan.';
  return '';
}

// ---- perbandingan

/**
 * Kalimat utama hasil "Bandingkan". Yang dinilai server hanya jenis berkas yang diunggah, jadi jenis lain disebut belum
 * dibandingkan. `sama` adalah banyak murid tanpa satu pun perbedaan, bukan banyak nilai.
 */
export function ringkasBanding(hasil) {
  const diunggah = new Set((hasil.berkas ?? []).map((b) => b.jenis));
  const nama = (ada) => Object.keys(NAMA_JENIS).filter((j) => diunggah.has(j) === ada).map((j) => NAMA_JENIS[j]).join(' dan ');
  const dibandingkan = nama(true);
  const belum = diunggah.size > 0 ? nama(false) : '';
  const murid = `${hasil.sama} murid tanpa perbedaan`;
  const utama = hasil.sesuai
    ? `Nilai ${dibandingkan || 'di RDM'} sama: ${murid}.`
    : `${murid}. Ada yang perlu diperiksa.`;
  return belum ? `${utama} ${belum} belum dibandingkan.` : utama;
}

// ---- penolakan

/**
 * Pesan untuk guru dari penolakan rute berkas. `nama`: nama berkas seurut kiriman; `indeks` dari server menunjuk berkas
 * yang bermasalah, dan namanya disebut.
 */
export function pesanBerkas(error, cadangan, nama = []) {
  const data = error?.response?.data;
  if (data?.galat) return pesanDariRespons(data, cadangan);
  const pesan = teksServerAman(data?.msg) ?? error?.infoUnggah?.pesan ?? cadangan;
  const berkas = Number.isInteger(data?.indeks) ? nama[data.indeks] : null;
  return berkas ? `${berkas}: ${pesan}` : pesan;
}
