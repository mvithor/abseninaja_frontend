// Aturan murni daftar Izin Pegawai. Server mengirim tanggal sebagai teks "dd-MM-yyyy s.d dd-MM-yyyy".
import { BULAN_PANJANG } from '../../../components/forms/pemilih/aturanPemilih.js';
import { tanggalDiSekolah } from '../../../utils/waktuSekolah.js';

const keYmd = (teks) => {
  const cocok = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(teks ?? '').trim());
  return cocok ? `${cocok[3]}-${cocok[2]}-${cocok[1]}` : '';
};

/** Rentang tanggal izin; kosong bila teks server tidak terbaca (ditampilkan apa adanya). */
export function uraiRentang(teks) {
  const [a, b] = String(teks ?? '').split(' s.d ');
  const mulai = keYmd(a);
  const selesai = keYmd(b) || mulai;
  return { mulai, selesai };
}

/** Satu baris server menjadi baris layar. */
export function susunBaris(baris, zona) {
  const { mulai, selesai } = uraiRentang(baris.tanggal_izin);
  const sub = baris.sub_kategori && baris.sub_kategori !== '-' ? baris.sub_kategori : '';
  const kategori = baris.kategori && baris.kategori !== '-' ? baris.kategori : '';
  return {
    asli: baris,
    id: baris.id,
    nama: baris.nama_pegawai || '-',
    kategori,
    jabatan: sub || kategori || '-',
    jenis: baris.jenis_izin || '-',
    status: baris.status || '-',
    mulai,
    selesai,
    tanggalTeks: baris.tanggal_izin || '-',
    diajukan: tanggalDiSekolah(baris.diajukan_at, zona) || keYmd(baris.createdAt),
  };
}

const bagian = (ymd) => ({ hari: Number(ymd.slice(8, 10)), bulan: BULAN_PANJANG[Number(ymd.slice(5, 7)) - 1], tahun: ymd.slice(0, 4) });

/** `tahun`: 'tidak', 'lain' (hanya bila bukan tahun berjalan), atau 'selalu'. */
export function teksHari(ymd, hariIni, tahun = 'lain') {
  if (!ymd) return '-';
  const b = bagian(ymd);
  const pakai = tahun === 'selalu' || (tahun === 'lain' && b.tahun !== hariIni.slice(0, 4));
  return `${b.hari} ${b.bulan}${pakai ? ` ${b.tahun}` : ''}`;
}

/** Sehari ditulis sekali; rentang sebulan menyebut bulan sekali. */
export function teksRentang(baris, hariIni, tahun = 'lain') {
  const { mulai, selesai } = baris;
  if (!mulai) return baris.tanggalTeks;
  if (mulai === selesai) return teksHari(mulai, hariIni, tahun);
  if (mulai.slice(0, 7) === selesai.slice(0, 7)) return `${bagian(mulai).hari} sampai ${teksHari(selesai, hariIni, tahun)}`;
  return `${teksHari(mulai, hariIni, mulai.slice(0, 4) === selesai.slice(0, 4) ? 'tidak' : tahun)} sampai ${teksHari(selesai, hariIni, tahun)}`;
}

/** Hari kalender, termasuk ujungnya; null bila tanggal tidak terbaca. */
export const lamaHari = ({ mulai, selesai }) => (
  mulai ? Math.round((Date.parse(selesai) - Date.parse(mulai)) / 86_400_000) + 1 : null
);
export const teksLama = (baris) => { const n = lamaHari(baris); return n === null ? '-' : `${n} hari`; };

export const padaTanggal = (baris, ymd) => Boolean(baris.mulai) && baris.mulai <= ymd && baris.selesai >= ymd;
/** `ym` kosong = semua bulan; izin dua bulan tampil di keduanya. */
export const padaBulan = (baris, ym) => !ym || (Boolean(baris.mulai) && baris.mulai.slice(0, 7) <= ym && baris.selesai.slice(0, 7) >= ym);

/** Saringan selain bulan; dipakai juga untuk jumlah per bulan. */
export function cocok(baris, { status = '', q = '', jenis = '', kategori = '' }) {
  const kata = q.trim().toLowerCase();
  return (!status || baris.status === status) && (!jenis || baris.jenis === jenis) && (!kategori || baris.kategori === kategori)
    && (!kata || baris.nama.toLowerCase().includes(kata));
}

/** Tanggal izin terbaru lebih dulu; yang tidak terbaca di akhir. */
export const urutkanIzin = (daftar) => [...daftar].sort((a, b) => b.mulai.localeCompare(a.mulai) || a.nama.localeCompare(b.nama, 'id'));

export function batasBulan(daftar) {
  const bulan = daftar.flatMap((b) => (b.mulai ? [b.mulai.slice(0, 4), b.selesai.slice(0, 4)] : [])).sort();
  return bulan.length ? { min: `${bulan[0]}-01`, max: `${bulan.at(-1)}-12` } : {};
}

export function ringkasan(daftar, hariIni) {
  const hadirTidak = daftar.filter((b) => b.status !== 'Ditolak' && padaTanggal(b, hariIni));
  const perKategori = new Map();
  hadirTidak.forEach((b) => {
    const k = (b.kategori || 'pegawai').toLowerCase();
    perKategori.set(k, (perKategori.get(k) ?? 0) + 1);
  });
  const disetujui = daftar.filter((b) => b.status === 'Disetujui' && b.mulai);
  return {
    hariIni: hadirTidak.length,
    ketHariIni: [...perKategori].map(([k, n]) => `${n} ${k}`).join(', ') || 'Tidak ada yang izin',
    menunggu: daftar.filter((b) => b.status === 'Menunggu').length,
    akanDatang: disetujui.filter((b) => b.mulai > hariIni).length,
    bulanIni: disetujui.filter((b) => b.mulai.slice(0, 7) === hariIni.slice(0, 7)).length,
  };
}

/**
 * Jam guru itu hari ini yang belum berpengganti, dari baris "perlu pengganti" (server hanya mengirim yang belum tertutup).
 * null bila tidak ada barisnya: tidak diketahui apakah ia tidak mengajar atau sudah diganti semua.
 */
export function jamHariIni(baris, pegawaiId, hariIni) {
  const milik = (baris ?? []).filter((b) => b.tanggal === hariIni && String(b.guru_asal?.pegawai_id) === String(pegawaiId));
  return milik.length ? milik.reduce((n, b) => n + (b.jumlah_jam ?? b.jadwal_ids?.length ?? 1), 0) : null;
}
