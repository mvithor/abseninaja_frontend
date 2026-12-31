// Agenda terdekat pada Dashboard guru. SATU fungsi pembaca yang toleran terhadap pembungkus respons dan kunci tambahan
// (jam_pulang, cakupan) yang menyusul dari backend; kunci yang tidak ada tidak dibutuhkan.
import {
  adalahYMD, agendaTerdekat, formatRentang, jarakWaktu, judulAgendaTampil, labelSifatHari,
} from '../../agenda-akademik/aturanAgenda.js';
import { titikJam } from './presensiDasbor.js';
import { tanggalSingkat } from './ringkasDasbor.js';

const cariLarik = (jawaban) => [jawaban, jawaban?.data, jawaban?.data?.data, jawaban?.agenda]
  .find((kandidat) => Array.isArray(kandidat)) ?? [];

// `cakupan` menyusul dari backend; tanpa bidang itu tidak ada tag cakupan.
const teksCakupan = (c) => {
  if (!c || typeof c !== 'object') return null;
  if (c.semua_tingkat === true) return 'Seluruh sekolah';
  if (c.tanpa_sasaran) return 'Tanpa sasaran';
  return typeof c.keterangan === 'string' && c.keterangan.trim() ? c.keterangan.trim() : null;
};

export const petakanAgenda = (jawaban) => cariLarik(jawaban)
  .filter((a) => a && adalahYMD(a.tanggal_mulai))
  .map((a) => ({
    id: a.id ?? `${a.tanggal_mulai}-${a.judul ?? ''}`,
    sumber: a.sumber ?? 'AGENDA',
    judul: a.judul,
    tanggal_mulai: a.tanggal_mulai,
    tanggal_selesai: adalahYMD(a.tanggal_selesai) ? a.tanggal_selesai : a.tanggal_mulai,
    sifat_hari: a.sifat_hari,
    jamPulang: typeof a.jam_pulang === 'string' && a.jam_pulang ? titikJam(a.jam_pulang) : null,
    cakupan: teksCakupan(a.cakupan),
  }));

const TAG = { LIBUR: { nada: null, ikon: 'cal' }, MASUK_KBM: { nada: 'm', ikon: 'book' } };

export const susunAgendaDasbor = (daftar, hariIni, batas = 5) => agendaTerdekat(daftar, hariIni, batas).map((a) => ({
  id: `${a.sumber}-${a.id}`,
  judul: judulAgendaTampil(a.judul),
  sub: a.tanggal_mulai === a.tanggal_selesai
    ? `${tanggalSingkat(a.tanggal_mulai)}, ${jarakWaktu(a, hariIni).toLowerCase()}`
    : `${formatRentang(a.tanggal_mulai, a.tanggal_selesai)}, ${jarakWaktu(a, hariIni).toLowerCase()}`,
  tag: { ...(TAG[a.sifat_hari] ?? { nada: null, ikon: 'users' }), teks: labelSifatHari(a.sifat_hari, a.jamPulang) },
  cakupan: a.cakupan,
}));
