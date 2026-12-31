// Agenda bersyarat: hanya agenda yang MENGUBAH absensi, dalam tiga hari ke depan. Memakai API agenda akademik yang ada.
import { cakupanAgenda, labelCakupan } from '../../../agenda-akademik/aturanCakupan.js';
import { adalahYMD, geserHari, judulAgendaTampil } from '../../../agenda-akademik/aturanAgenda.js';
import { namaHari, tanggalPendek } from '../aturan/waktu.js';

export const HARI_KE_DEPAN = 3;
const SIFAT_MENGUBAH = Object.freeze(['LIBUR', 'MASUK_NON_KBM', 'PULANG_CEPAT']);

export const jendelaAgenda = (hariIni) => ({ dari: hariIni, sampai: geserHari(hariIni, HARI_KE_DEPAN) });

/**
 * "Tetap masuk pada hari libur" juga mengubah absensi walaupun sifatnya masuk biasa. Agenda yang sasarannya sudah
 * terhapus (`tanpa_sasaran`) tidak berlaku bagi siapa pun.
 */
export const mengubahAbsensi = (agenda) => (
  !agenda?.tanpa_sasaran && (agenda?.jenis === 'TETAP_MASUK' || SIFAT_MENGUBAH.includes(agenda?.sifat_hari))
);

/** Yang paling dekat lebih dulu; agenda yang sedang berjalan dihitung mulai hari ini. */
export function agendaMendatang(daftar, hariIni) {
  const { dari, sampai } = jendelaAgenda(hariIni);
  const awal = (a) => (a.tanggal_mulai < dari ? dari : a.tanggal_mulai);
  return (Array.isArray(daftar) ? daftar : [])
    .filter((a) => mengubahAbsensi(a) && adalahYMD(a.tanggal_mulai) && a.tanggal_mulai <= sampai && a.tanggal_selesai >= dari)
    .sort((a, b) => awal(a).localeCompare(awal(b)) || a.tanggal_mulai.localeCompare(b.tanggal_mulai));
}

const hariTanggal = (ymd) => `${namaHari(ymd)}, ${tanggalPendek(ymd)}`;

/** Nama sasaran dan jumlah kelasnya. `sasaran` boleh belum termuat (null). */
function bacaSasaran(agenda, sasaran) {
  const cakupan = cakupanAgenda(agenda);
  if (cakupan.semua) return { nama: '', jumlahKelas: null };
  const label = labelCakupan(agenda, sasaran);
  if (label.lengkap.startsWith('Sebagian')) return { nama: 'sebagian kelas', jumlahKelas: null };
  const idKelas = new Set(cakupan.kelas);
  for (const t of sasaran?.tingkat ?? []) {
    if (cakupan.tingkat.includes(t.id)) for (const k of t.kelas) idKelas.add(k.id);
  }
  const hanyaTingkat = cakupan.tingkat.length > 0 && cakupan.kelas.length === 0;
  return { nama: hanyaTingkat ? `kelas ${label.pendek}` : label.pendek, jumlahKelas: idKelas.size || null };
}

const besarAwal = (teks) => teks.charAt(0).toUpperCase() + teks.slice(1);

export function teksAgenda(agenda, sasaran) {
  const { nama, jumlahKelas } = bacaSasaran(agenda, sasaran);
  const tanggal = agenda.tanggal_selesai && agenda.tanggal_selesai !== agenda.tanggal_mulai
    ? `${hariTanggal(agenda.tanggal_mulai)} sampai ${hariTanggal(agenda.tanggal_selesai)}.`
    : `${hariTanggal(agenda.tanggal_mulai)}.`;
  const kepala = `${judulAgendaTampil(agenda.judul)}${jumlahKelas ? ` (${jumlahKelas} kelas)` : ''}.`;
  const pukul = agenda.jam_pulang ? ` pukul ${agenda.jam_pulang}` : '';
  let akibat;
  if (agenda.jenis === 'TETAP_MASUK') {
    akibat = `${besarAwal(nama || 'sekolah')} tetap masuk${agenda.sifat_hari === 'PULANG_CEPAT' ? `, pulang cepat${pukul}` : ''}.`;
  } else if (agenda.sifat_hari === 'LIBUR') akibat = `${besarAwal(nama || 'sekolah')} libur.`;
  else if (agenda.sifat_hari === 'MASUK_NON_KBM') akibat = nama ? `Sesi reguler ${nama} ditiadakan.` : 'Semua sesi reguler ditiadakan.';
  else akibat = `${besarAwal(nama || 'semua kelas')} pulang cepat${pukul}.`;
  return { tanggal, isi: `${kepala} ${akibat}` };
}
