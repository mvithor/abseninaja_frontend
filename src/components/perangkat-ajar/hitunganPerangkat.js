// Satu sumber hitungan Perangkat Ajar guru, dipakai halaman Perangkat Ajar dan Dashboard. Murni: menerima daftar
// penugasan dari GET /guru/perangkat-ajar. Dokumen terkunci dihitung Belum Unggah, mengikuti Waka.

import { isDeadlineLewat, statusUnggah, STATUS_PERANGKAT } from './perangkatAjarConfig.js';
import { KATEGORI, kategoriDokumen } from './statusGuru.js';

export const pecahan = (pembilang, penyebut) => `${pembilang}/${penyebut}`;

const semuaDokumen = (penugasanList) => penugasanList.flatMap(
  (penugasan) => (penugasan.dokumen || []).map((dokumen) => ({ penugasan, dokumen })),
);

const batasWaktu = (dokumen, now) => {
  const kategori = kategoriDokumen(dokumen, now);
  const iso = kategori === KATEGORI.KUNCI_DIBUKA ? dokumen.kunci_dibuka.sampai : dokumen.deadline;
  return iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY;
};

const PRIORITAS = Object.freeze({
  [KATEGORI.PERLU_REVISI]: 0, [KATEGORI.DRAF_PERBAIKAN]: 0, [KATEGORI.KUNCI_DIBUKA]: 1, [KATEGORI.BELUM_UNGGAH]: 2,
  [KATEGORI.DRAF_BELUM_DIKIRIM]: 2,
});

/** Dokumen yang masih menunggu tindakan guru: revisi, kunci dibuka Waka, belum unggah. Terkunci dan disetujui tidak ikut. */
export const perluDitindaklanjuti = (penugasanList, now = new Date()) => semuaDokumen(penugasanList)
  .filter(({ dokumen }) => PRIORITAS[kategoriDokumen(dokumen, now)] !== undefined
    && (statusUnggah(dokumen, now).bisaUnggah || dokumen.draf))
  .map((butir) => ({ ...butir, kategori: kategoriDokumen(butir.dokumen, now) }))
  .sort((a, b) => PRIORITAS[a.kategori] - PRIORITAS[b.kategori] || batasWaktu(a.dokumen, now) - batasWaktu(b.dokumen, now));

/** Tenggat terdekat yang belum lewat di antara dokumen yang masih bisa diunggah. */
export const tenggatTerdekat = (penugasanList, now = new Date()) => {
  let terbaik = null;
  semuaDokumen(penugasanList).forEach(({ penugasan, dokumen }) => {
    if (!dokumen.deadline || isDeadlineLewat(dokumen.deadline, now) || !statusUnggah(dokumen, now).bisaUnggah) return;
    const waktu = new Date(dokumen.deadline).getTime();
    if (!terbaik || waktu < terbaik.waktu) terbaik = { penugasan, dokumen, waktu };
  });
  return terbaik;
};

export const hitungPerangkat = (penugasanList, now = new Date()) => {
  const jumlah = {
    total: 0, disetujui: 0, menunggu_validasi: 0, perlu_revisi: 0, belum_unggah: 0, terkunci: 0, kunci_dibuka: 0, draf: 0,
  };
  semuaDokumen(penugasanList).forEach(({ dokumen }) => {
    const kategori = kategoriDokumen(dokumen, now);
    jumlah.total += 1;
    const status = dokumen.status || STATUS_PERANGKAT.BELUM_UNGGAH;
    if (status in jumlah) jumlah[status] += 1;
    if (statusUnggah(dokumen, now).terkunci || kategori === KATEGORI.TERKUNCI) jumlah.terkunci += 1;
    if (kategori === KATEGORI.KUNCI_DIBUKA) jumlah.kunci_dibuka += 1;
    if (dokumen.draf) jumlah.draf += 1;
  });
  const terunggah = jumlah.total - jumlah.belum_unggah;
  return {
    jumlah,
    terunggah,
    pecahanTerunggah: pecahan(terunggah, jumlah.total),
    persenDisetujui: jumlah.total ? Math.round((jumlah.disetujui / jumlah.total) * 100) : 0,
    perluDitindaklanjuti: perluDitindaklanjuti(penugasanList, now),
    tenggatTerdekat: tenggatTerdekat(penugasanList, now),
  };
};

/** Angka pada segmen status halaman Perangkat Ajar: Belum diunggah tidak memuat dokumen terkunci. */
export const hitungPenyaring = (penugasanList, now = new Date()) => {
  const c = { semua: 0, belum_unggah: 0, terkunci: 0, perlu_revisi: 0, menunggu_validasi: 0, disetujui: 0 };
  semuaDokumen(penugasanList).forEach(({ dokumen }) => {
    c.semua += 1;
    const kategori = kategoriDokumen(dokumen, now);
    if (kategori === KATEGORI.TERKUNCI) c.terkunci += 1;
    else if (kategori === KATEGORI.DISETUJUI) c.disetujui += 1;
    else if (kategori === KATEGORI.MENUNGGU) c.menunggu_validasi += 1;
    else if (kategori === KATEGORI.PERLU_REVISI || kategori === KATEGORI.DRAF_PERBAIKAN) c.perlu_revisi += 1;
    else c.belum_unggah += 1;
  });
  return c;
};
