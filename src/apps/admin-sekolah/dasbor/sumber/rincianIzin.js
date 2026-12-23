// Teks dialog rincian izin. Hanya menyatakan yang ada di data; yang tidak ada dikosongkan supaya barisnya disembunyikan.
import { NAMA_BULAN, adalahYMD, geserHari, selisihHari } from '../../../agenda-akademik/aturanAgenda.js';
import { jamBerzona, namaHari, tanggalDiZona } from '../aturan/waktu.js';

/** 'yyyy-mm-dd' atau 'dd-mm-yyyy' menjadi 'yyyy-mm-dd'; '' bila bukan tanggal. */
function keYMD(nilai) {
  const teks = String(nilai ?? '').trim();
  const balik = /^(\d{2})-(\d{2})-(\d{4})$/.exec(teks);
  const ymd = balik ? `${balik[3]}-${balik[2]}-${balik[1]}` : teks.slice(0, 10);
  return adalahYMD(ymd) ? ymd : '';
}

const POLA = '(\\d{4}-\\d{2}-\\d{2}|\\d{2}-\\d{2}-\\d{4})';
const SATU = new RegExp(`^${POLA}$`);
const DUA = new RegExp(`^${POLA}\\s*(?:s\\/d|sampai|hingga|-|–)\\s*${POLA}$`, 'i');

/** Rentang dari `tanggal_mulai`/`tanggal_selesai`, atau dari `tanggal_izin` yang bentuknya dikenali; selain itu null. */
export function rentangIzin(rincian) {
  let mulai = keYMD(rincian?.tanggal_mulai);
  let selesai = keYMD(rincian?.tanggal_selesai);
  if (!mulai || !selesai) {
    const teks = String(rincian?.tanggal_izin ?? '').trim();
    const dua = DUA.exec(teks);
    const satu = SATU.exec(teks);
    mulai = keYMD(dua?.[1] ?? satu?.[1]);
    selesai = keYMD(dua?.[2] ?? satu?.[1]);
  }
  return mulai && selesai && mulai <= selesai ? { mulai, selesai } : null;
}

const bagian = (ymd) => {
  const [tahun, bulan, hari] = ymd.split('-').map(Number);
  return { tahun, bulan: NAMA_BULAN[bulan - 1].slice(0, 3), hari };
};
const pendek = (ymd) => {
  const b = bagian(ymd);
  return `${b.hari} ${b.bulan} ${b.tahun}`;
};

const rentangTeks = ({ mulai, selesai }) => {
  if (mulai === selesai) return pendek(mulai);
  const a = bagian(mulai);
  const b = bagian(selesai);
  let awal = pendek(mulai);
  if (a.tahun === b.tahun) awal = a.bulan === b.bulan ? String(a.hari) : `${a.hari} ${a.bulan}`;
  return `${awal} sampai ${pendek(selesai)}`;
};

/** '25 sampai 26 Jan 2027 (2 hari)'; bentuk yang tidak dikenali ditampilkan apa adanya. */
export function teksTanggalIzin(rincian) {
  const rentang = rentangIzin(rincian);
  if (!rentang) return String(rincian?.tanggal_izin ?? '').trim();
  return `${rentangTeks(rentang)} (${selisihHari(rentang.mulai, rentang.selesai) + 1} hari)`;
}

/** 'Senin, 25 Jan 2027, 09.30' dari `diajukan_at`; tanpa itu tanggal yang dikirim server lama. */
export function teksWaktuAjuan(rincian, zona) {
  for (const nilai of [rincian?.diajukan_at, rincian?.diajukan, rincian?.createdAt]) {
    const teks = String(nilai ?? '').trim();
    if (!teks) continue;
    if (/^\d{4}-\d{2}-\d{2}T/.test(teks) && !Number.isNaN(Date.parse(teks))) {
      const ymd = tanggalDiZona(zona, new Date(teks));
      return `${namaHari(ymd)}, ${pendek(ymd)}, ${jamBerzona(zona, teks).split(' ')[0]}`;
    }
    const ymd = keYMD(teks);
    return ymd && teks.length === 10 ? `${namaHari(ymd)}, ${pendek(ymd)}` : teks;
  }
  return '';
}

/**
 * Catatan akibat persetujuan. Hanya untuk izin murid yang masih menunggu: server menulis absensi murid pada setiap
 * tanggal izin. Izin pegawai hanya mengubah jam mengajar yang cocok, jadi tidak diberi janji.
 */
export function catatanSetuju({ jenis, nama, jenisIzin, rincian, hariIni }) {
  if (jenis !== 'murid' || (rincian?.status && rincian.status !== 'Menunggu')) return '';
  const tercatat = ['Izin', 'Sakit'].includes(jenisIzin) ? `tercatat ${jenisIzin} pada absensi` : 'tercatat sesuai jenis izinnya pada absensi';
  const rentang = rentangIzin(rincian);
  if (!rentang) return `Bila disetujui, ${nama} ${tercatat} sesuai tanggal izin.`;
  const berlaku = rentang.mulai <= hariIni && hariIni <= rentang.selesai;
  let kapan = rentangTeks(rentang);
  if (rentang.mulai === hariIni && rentang.selesai === hariIni) kapan = 'hari ini';
  else if (rentang.mulai === hariIni && rentang.selesai === geserHari(hariIni, 1)) kapan = 'hari ini dan besok';
  return `${berlaku ? 'Izin berlaku hari ini. ' : ''}Bila disetujui, ${nama} ${tercatat} ${kapan}.`;
}
