// Aturan murni layar guru piket dan guru pengganti admin sekolah. Tanpa React dan tanpa jaringan.
// Tanggal berupa 'YYYY-MM-DD' (hari kalender sekolah), jam 'HH:mm:ss' dari server.
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';

export const RENTANG_MAKS_HARI = 31;
export const MAKS_HARI_TUNJUK = 14;
export const MAKS_SESI = 12;
export const MAKS_CATATAN = 200;
export const MAKS_ALASAN = 300;
export const MIN_ALASAN = 5;

export const HARI = Object.freeze({
  1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Minggu',
});

export const LABEL_STATUS = Object.freeze({ DIKONFIRMASI: 'Dikonfirmasi', DIBATALKAN: 'Dibatalkan' });
export const LABEL_SEBAB_BATAL = Object.freeze({
  PIKET: 'Dibatalkan guru piket',
  ADMIN: 'Dibatalkan admin sekolah',
  DIGANTI_PILIHAN: 'Diganti dengan pilihan lain',
  JADWAL_BERUBAH: 'Jadwal pelajaran berubah',
});
export const LABEL_FASE = Object.freeze({
  MENUNGGU_JAM: 'Menunggu jam pelajaran',
  BERJALAN: 'Jam pelajaran berlangsung',
  TERISI: 'Sudah diisi',
  TIDAK_TERISI: 'Tidak diisi',
});
export const LABEL_PERAN = Object.freeze({ PIKET: 'Guru piket', ADMIN: 'Admin sekolah' });
export const LABEL_ALASAN = Object.freeze({ IZIN: 'Izin', BERHALANGAN: 'Berhalangan' });

/** Label enum; nilai yang tidak dikenal tidak diterjemahkan sendiri. */
export const label = (peta, nilai) => (Object.hasOwn(peta, nilai ?? '') ? peta[nilai] : '-');

const POLA_YMD = /^\d{4}-\d{2}-\d{2}$/;
const SEHARI_MS = 86_400_000;
const keMs = (ymd) => Date.parse(`${ymd}T00:00:00Z`);

export const adalahYMD = (nilai) => (
  typeof nilai === 'string' && POLA_YMD.test(nilai) && !Number.isNaN(keMs(nilai))
  && new Date(keMs(nilai)).toISOString().startsWith(nilai)
);

export const tambahHari = (ymd, jumlah) => new Date(keMs(ymd) + jumlah * SEHARI_MS).toISOString().slice(0, 10);

/** 1 = Senin .. 7 = Minggu. */
export const hariIso = (ymd) => new Date(keMs(ymd)).getUTCDay() || 7;

/** Nama hari dari server ("Senin", "Jum'at", "Ahad") menjadi hari ISO; null bila tidak dikenal. */
export function hariDariNama(nama) {
  const rapi = String(nama ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (rapi === 'ahad') return 7;
  const cocok = Object.entries(HARI).find(([, teks]) => teks.toLowerCase() === rapi);
  return cocok ? Number(cocok[0]) : null;
}

/** '' bila rentang boleh dikirim; selain itu pesan untuk layar. Kedua ujung ikut dihitung. */
export function galatRentang(dari, sampai) {
  if (!adalahYMD(dari) || !adalahYMD(sampai)) return 'Isi tanggal awal dan tanggal akhir.';
  if (dari > sampai) return 'Tanggal awal tidak boleh sesudah tanggal akhir.';
  if (sampai > tambahHari(dari, RENTANG_MAKS_HARI - 1)) return `Rentang paling lama ${RENTANG_MAKS_HARI} hari.`;
  return '';
}

export const batasTunjuk = (hariIni) => ({ min: hariIni, max: tambahHari(hariIni, MAKS_HARI_TUNJUK) });

export function galatTanggalTunjuk(tanggal, hariIni) {
  if (!adalahYMD(tanggal)) return 'Pilih tanggal.';
  const { min, max } = batasTunjuk(hariIni);
  if (tanggal < min || tanggal > max) return `Pilih tanggal hari ini sampai ${MAKS_HARI_TUNJUK} hari ke depan.`;
  return '';
}

const bandingkanTeks = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'id');

/** Jam pelajaran KBM pada hari dari tanggal itu, urut jam. `baris` = jawaban jadwal mata pelajaran satu guru. */
export function sesiPadaTanggal(baris, tanggal) {
  if (!adalahYMD(tanggal)) return [];
  const hari = hariIso(tanggal);
  return (baris ?? [])
    .filter((b) => b?.id && b.kategori === 'KBM' && hariDariNama(b.hari) === hari)
    .sort((a, b) => bandingkanTeks(a.waktu, b.waktu));
}

/** Baris guru yang punya id pegawai sah (`id`, cadangan `pegawai_id`); tanpa id tidak dapat dipilih. */
export const guruBerId = (daftar) => (daftar ?? []).flatMap((g) => {
  const id = Number(g?.id ?? g?.pegawai_id);
  return Number.isInteger(id) && id > 0 ? [{ ...g, id }] : [];
});

/** Menutup kalimat dengan titik, kecuali teksnya sudah berakhir titik (nama bergelar, mis. "S.Pd."). */
export const denganTitik = (teks) => (String(teks).trimEnd().endsWith('.') ? String(teks) : `${teks}.`);

/** "07:00:00 - 07:40:00" dari jadwal pelajaran ditampilkan tanpa detik. */
export const waktuJadwal = (nilai) => (
  typeof nilai === 'string' && nilai ? nilai.replace(/(\d{2}:\d{2}):\d{2}/g, '$1') : '-'
);

/** Peta id jadwal -> nama pengganti, untuk penggantian aktif pada tanggal itu. */
export function penggantiPerSesi(daftar, tanggal) {
  const peta = new Map();
  (daftar ?? []).forEach((p) => {
    if (p?.status !== 'DIKONFIRMASI' || p.tanggal !== tanggal) return;
    (p.jadwal_ids ?? []).forEach((id) => peta.set(id, p.pengganti?.nama ?? '-'));
  });
  return peta;
}

export function galatAlasan(jenis, alasan) {
  const teks = String(alasan ?? '').trim();
  if (teks.length > MAKS_ALASAN) return `Alasan paling banyak ${MAKS_ALASAN} karakter.`;
  if (jenis === 'BERHALANGAN' && teks.length < MIN_ALASAN) {
    return `Alasan wajib diisi, ${MIN_ALASAN} sampai ${MAKS_ALASAN} karakter.`;
  }
  return '';
}

const hanyaGalat = (galat) => Object.fromEntries(Object.entries(galat).filter(([, pesan]) => pesan));

export const validasiTunjuk = (isian, hariIni) => hanyaGalat({
  tanggal: galatTanggalTunjuk(isian.tanggal, hariIni),
  guru: isian.guruId ? '' : 'Pilih guru yang digantikan.',
  sesi: (isian.sesi.length === 0 && 'Pilih minimal satu jam pelajaran.')
    || (isian.sesi.length > MAKS_SESI && `Paling banyak ${MAKS_SESI} jam pelajaran.`) || '',
  pengganti: isian.penggantiId ? '' : 'Pilih guru pengganti.',
  jenis: isian.jenis ? '' : 'Pilih jenis alasan.',
  alasan: galatAlasan(isian.jenis, isian.alasan),
});

/** Badan POST penggantian. Server menolak kunci tak dikenal, jadi `alasan` kosong tidak ikut. */
export function badanTunjuk(isian) {
  const alasan = isian.alasan.trim();
  return {
    tanggal: isian.tanggal,
    jadwal_pelajaran_ids: [...isian.sesi],
    pengganti_pegawai_id: Number(isian.penggantiId),
    alasan_jenis: isian.jenis,
    ...(alasan && { alasan }),
  };
}

export const validasiPiket = (isian, hariIni) => hanyaGalat({
  pegawai: isian.pegawaiId ? '' : 'Pilih guru.',
  hari: isian.jenis === 'mingguan' && !isian.hari ? 'Pilih hari.' : '',
  tanggal: (isian.jenis === 'tanggal' && !adalahYMD(isian.tanggal) && 'Pilih tanggal.')
    || (isian.jenis === 'tanggal' && isian.tanggal < hariIni && 'Tanggal sudah lewat.') || '',
  catatan: isian.catatan.trim().length > MAKS_CATATAN ? `Catatan paling banyak ${MAKS_CATATAN} karakter.` : '',
});

/** Tepat satu dari `hari_iso` atau `tanggal`. */
export function badanPiket(isian) {
  const catatan = isian.catatan.trim();
  return {
    pegawai_id: Number(isian.pegawaiId),
    ...(isian.jenis === 'mingguan' ? { hari_iso: Number(isian.hari) } : { tanggal: isian.tanggal }),
    ...(catatan && { catatan }),
  };
}

export const teksJadwalPiket = (item) => {
  if (item?.tanggal) return formatTanggal(item.tanggal);
  const hari = HARI[item?.hari_iso];
  return hari ? `Setiap ${hari}` : '-';
};

/** Jadwal mingguan dulu (Senin sampai Minggu), lalu jadwal satu tanggal; dalam kelompok sama menurut nama. */
export const urutkanPiket = (daftar) => [...daftar].sort((a, b) => (
  Number(Boolean(a.tanggal)) - Number(Boolean(b.tanggal))
  || (a.tanggal ? bandingkanTeks(a.tanggal, b.tanggal) : (a.hari_iso ?? 0) - (b.hari_iso ?? 0))
  || bandingkanTeks(a.nama, b.nama)
));

export const urutkanPenggantian = (daftar) => [...daftar].sort((a, b) => (
  bandingkanTeks(a.tanggal, b.tanggal) || bandingkanTeks(a.jam_mulai, b.jam_mulai) || bandingkanTeks(a.kelas, b.kelas)
));

export const jam = (nilai) => (typeof nilai === 'string' && nilai.length >= 5 ? nilai.slice(0, 5) : '-');
export const rentangJam = (p) => `${jam(p?.jam_mulai)} sampai ${jam(p?.jam_selesai)}`;

/** Ganti dan batalkan hanya ditawarkan selagi penggantian aktif, belum diisi, dan waktunya belum lewat. */
export const bisaDiubah = (p, hariIni) => (
  p?.status === 'DIKONFIRMASI' && !p.terisi && p.fase !== 'TERISI' && p.fase !== 'TIDAK_TERISI' && p.tanggal >= hariIni
);

const bilangan = (nilai) => typeof nilai === 'number' && Number.isFinite(nilai);

/** Keterangan di bawah nama kandidat; angka yang tidak dikirim server tidak ditampilkan. */
export const keteranganKandidat = (k) => [
  bilangan(k?.jam_hari_ini) && `Jam mengajar: ${k.jam_hari_ini}`,
  bilangan(k?.beban_penggantian) && `Penggantian: ${k.beban_penggantian}`,
  k?.sama_mapel === true && 'Mapel sama',
].filter(Boolean).join(' · ');
