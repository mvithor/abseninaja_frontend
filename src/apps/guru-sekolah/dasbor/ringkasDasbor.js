// Ringkasan perangkat ajar untuk Dashboard guru. Murni. Semua angka berasal dari daftar GET /guru/perangkat-ajar dan
// memakai kelompok status server yang sama dengan hitunganPerangkat (terkunci, kunci dibuka, dan draf ikut Belum diunggah).
import { tanggalDiZona } from '../../presensi-pegawai/aturanPresensi.js';
import { hariIniDiZona, selisihHari } from '../../agenda-akademik/aturanAgenda.js';
import { tenggatTerdekat } from '../../../components/perangkat-ajar/hitunganPerangkat.js';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const bagian = (ymd) => {
  const [tahun, bulan, hari] = String(ymd).split('-').map(Number);
  const hariPekan = new Date(Date.UTC(tahun, bulan - 1, hari)).getUTCDay();
  return { tahun, bulan: bulan - 1, hari, hariPekan };
};

/** 'Senin, 25 Januari 2027' */
export const tanggalPanjang = (ymd) => {
  const b = bagian(ymd);
  return `${HARI[b.hariPekan]}, ${b.hari} ${BULAN[b.bulan]} ${b.tahun}`;
};
/** 'Sen, 25 Jan' */
export const tanggalSingkat = (ymd) => {
  const b = bagian(ymd);
  return `${HARI[b.hariPekan].slice(0, 3)}, ${b.hari} ${BULAN[b.bulan].slice(0, 3)}`;
};
/** '25 Jan' */
export const tanggalTerpendek = (ymd) => {
  const b = bagian(ymd);
  return `${b.hari} ${BULAN[b.bulan].slice(0, 3)}`;
};

const URUTAN = { per: 0, bel: 1, men: 2, dis: 3 };
const ADA_TENGGAT = (dokumen) => (dokumen.deadline ? new Date(dokumen.deadline).getTime() : Number.POSITIVE_INFINITY);

/** Kelompok status server: dis, men, per, atau bel (belum unggah, terkunci, kunci dibuka, dan draf belum dikirim). */
export const kelompokDokumen = (dokumen) => {
  if (dokumen?.status === 'disetujui') return 'dis';
  if (dokumen?.status === 'menunggu_validasi') return 'men';
  if (dokumen?.status === 'perlu_revisi') return 'per';
  return 'bel';
};

const semua = (penugasanList) => penugasanList.flatMap(
  (penugasan) => (penugasan.dokumen || []).map((dokumen) => ({ penugasan, dokumen })),
);

export const hitungKelompok = (penugasanList) => {
  const c = { dis: 0, men: 0, per: 0, bel: 0 };
  semua(penugasanList).forEach(({ dokumen }) => { c[kelompokDokumen(dokumen)] += 1; });
  return { ...c, tindak: c.per + c.bel };
};

/** Daftar "Perlu ditindaklanjuti": revisi lebih dulu, lalu belum diunggah, menunggu, disetujui; sama kelompok menurut tenggat. */
export const daftarTindak = (penugasanList, penyaring = 'tindak') => semua(penugasanList)
  .map((butir) => ({ ...butir, kelompok: kelompokDokumen(butir.dokumen) }))
  .filter((b) => (URUTAN[penyaring] === undefined ? (b.kelompok === 'per' || b.kelompok === 'bel') : b.kelompok === penyaring))
  .sort((a, b) => URUTAN[a.kelompok] - URUTAN[b.kelompok] || ADA_TENGGAT(a.dokumen) - ADA_TENGGAT(b.dokumen));

/** Satu baris per jenis dokumen (bukan per penugasan): tenggat paling awal dan satu segmen per dokumen. */
export const ringkasPerJenis = (penugasanList) => {
  const peta = new Map();
  semua(penugasanList).forEach(({ dokumen }) => {
    const kode = dokumen.jenis?.kode ?? dokumen.jenis?.label ?? '-';
    const baris = peta.get(kode) ?? {
      kode, label: dokumen.jenis?.label ?? kode, tenggat: null, total: 0, disetujui: 0, segmen: [],
    };
    baris.total += 1;
    const kelompok = kelompokDokumen(dokumen);
    if (kelompok === 'dis') baris.disetujui += 1;
    baris.segmen.push(kelompok);
    if (dokumen.deadline && (!baris.tenggat || new Date(dokumen.deadline) < new Date(baris.tenggat))) baris.tenggat = dokumen.deadline;
    peta.set(kode, baris);
  });
  return [...peta.values()].map((b) => ({ ...b, segmen: [...b.segmen].sort((x, y) => (
    { dis: 0, men: 1, per: 2, bel: 3 }[x] - { dis: 0, men: 1, per: 2, bel: 3 }[y]
  )) }));
};

/** Kartu Tenggat mendatang: jenis dengan tenggat terdekat yang belum lewat (satu sumber dengan hitunganPerangkat). */
export const kartuTenggat = (penugasanList, zona, now = new Date()) => {
  const terdekat = tenggatTerdekat(penugasanList, now);
  if (!terdekat) return null;
  const kode = terdekat.dokumen.jenis?.kode;
  const sejenis = semua(penugasanList).filter(({ dokumen }) => dokumen.jenis?.kode === kode);
  const terunggah = sejenis.filter(({ dokumen }) => dokumen.status !== 'belum_unggah').length;
  const tanggal = tanggalDiZona(terdekat.dokumen.deadline, zona);
  return {
    label: terdekat.dokumen.jenis?.label ?? kode,
    waktu: terdekat.dokumen.deadline,
    tanggal,
    hariLagi: Math.max(0, selisihHari(hariIniDiZona(zona, now), tanggal)),
    terunggah,
    total: sejenis.length,
    persen: sejenis.length ? Math.round((terunggah / sejenis.length) * 100) : 0,
  };
};

/** 'lewat 3 hari', 'hari ini', 'besok', atau '11 hari lagi' untuk tanggal sasaran terhadap hari ini (zona sekolah). */
export const relatifHari = (sasaran, hariIni) => {
  const n = selisihHari(hariIni, sasaran);
  if (n < 0) return `lewat ${-n} hari`;
  if (n === 0) return 'hari ini';
  return n === 1 ? 'besok' : `${n} hari lagi`;
};
