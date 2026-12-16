// Aturan murni Laporan Kalender portal guru di atas aturan kepala sekolah: kelas wali, label yang menyebut nama kelas, dan bagian
// yang hanya berlaku bagi guru. Kontrak: operasional.MD backend bagian 73. Tanpa React dan axios.

import { LABEL_PENGGUNAAN } from '../../agenda-akademik/aturanLaporanKalender.js';
import {
  LAPISAN, RINCIAN, susunBarisKelas, susunBarisMurid, susunKalender, susunTileLapisan,
} from '../../kepala-sekolah/aturanLaporanKalender.js';

const adalahObjek = (n) => n !== null && typeof n === 'object' && !Array.isArray(n);
const angka = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);

export const RENTANG_KOSONG = Object.freeze({ dari: '', sampai: '' });

/** `kelas_wali` dari server; null berarti bukan wali pada tahun ajaran semester itu. */
const susunKelasWali = (k) => (adalahObjek(k)
  ? { nama: typeof k.nama_kelas === 'string' && k.nama_kelas.trim() ? k.nama_kelas : 'wali', tingkatId: angka(k.tingkat_id) }
  : null);

export function susunKalenderGuru(badan) {
  const kalender = susunKalender(badan);
  return kalender && { ...kalender, kelasWali: susunKelasWali(badan.kelas_wali) };
}

/** Lapisan kalender; tanpa kelas wali lapisan kehadiran tidak ada. */
export const lapisanGuru = (kelasWali) => LAPISAN
  .filter((l) => l.id !== 'hadir' || kelasWali)
  .map((l) => (l.id === 'hadir' ? { id: l.id, label: `Kehadiran ${kelasWali.nama}` } : l));

const RINCIAN_WALI = ['kelas', 'murid'];
export const adalahRincianWali = (id) => RINCIAN_WALI.includes(id);

/** Tab rincian: realisasi hanya milik sendiri; tab kehadiran hanya untuk wali kelas. */
export const rincianGuru = (kelasWali) => RINCIAN
  .filter((r) => !adalahRincianWali(r.id) || kelasWali)
  .map((r) => (r.id === 'meng' ? { id: r.id, label: 'Realisasi mengajar saya' } : r));

/** Empat tile; angka kehadiran disebut milik kelas wali, bukan tingkat. */
export function susunTileGuru(lapisan, data, kelasWali) {
  const daftar = susunTileLapisan(lapisan, data);
  if (lapisan !== 'hadir' || !kelasWali) return daftar;
  const bantu = { Murid: `murid kelas ${kelasWali.nama}`, Alpa: `jumlah hari, seluruh murid ${kelasWali.nama}` };
  return daftar.map((t) => (bantu[t.label] ? { ...t, bantu: bantu[t.label] } : t));
}

const tambahKolom = (susun) => (data) => {
  const mentah = (Array.isArray(data) ? data : []).filter(adalahObjek);
  return susun(mentah).map((b, i) => ({ ...b, lainnya: angka(mentah[i].lainnya), tanpaCatatan: angka(mentah[i].tanpa_catatan) }));
};
export const susunBarisKelasWali = tambahKolom(susunBarisKelas);
export const susunBarisMuridWali = tambahKolom(susunBarisMurid);

/** "Dipakai untuk: Ujian akhir 1 pekan."; hanya penggunaan yang dipakai, kosong bila tidak ada. */
export function catatanPenggunaan(penggunaan) {
  const bagian = Object.entries(penggunaan ?? {})
    .filter(([, jumlah]) => jumlah > 0)
    .map(([jenis, jumlah]) => `${LABEL_PENGGUNAAN[jenis] ?? jenis} ${jumlah} pekan`);
  return bagian.length ? `Dipakai untuk: ${bagian.join(', ')}.` : undefined;
}

/** Keterangan pengganti kalender kosong akibat saringan tingkat; null berarti keterangan bawaan. */
export function kalenderKosongGuru(lapisan, tingkatId, kelasWali) {
  if (tingkatId === null) return null;
  if (lapisan === 'hadir' && kelasWali && tingkatId !== kelasWali.tingkatId) {
    return {
      judul: `Tingkat ini tidak memuat kelas ${kelasWali.nama}`,
      pesan: `Kehadiran hanya dihitung untuk kelas wali. Pilih Semua tingkat untuk melihat kalender kehadiran kelas ${kelasWali.nama}.`,
    };
  }
  if (lapisan === 'meng') {
    return {
      judul: 'Belum ada realisasi mengajar saya pada tingkat ini',
      pesan: 'Hanya jam mengajar saya yang dihitung. Pilih Semua tingkat untuk melihat seluruhnya.',
    };
  }
  return null;
}
