// Susunan sidebar portal guru menurut rancangan (guru.html). Butirnya tetap dari menu tiap portal akun ini (sudah
// disaring gerbang persona dan fitur); di sini hanya urutan Arsip dan ikon. "Laporan Kalender" dan "Pengumuman" tidak
// ada di rancangan, tetapi menunya wajib tetap ada. Sidebar lama di halaman peran lain tidak berubah.
import {
  AKAR_GURU, AKAR_GURU_ARSIP, AKAR_GURU_LAD, AKAR_PRESENSI_PEGAWAI, RUTE_NILAI, RUTE_PENILAIAN, RUTE_PIKET, RUTE_TUGAS,
  RUTE_UNDUH_PRESENSI,
} from '../../theme/admin/rute.js';
import {
  IkonArsip, IkonDasbor, IkonKelasSaya, IkonNilai, IkonPenilaian, IkonPerangkatAjar, IkonPiket, IkonPresensiHariIni,
  IkonProfilLaporan, IkonTugas, IkonUnduh,
} from './ikonMenu.jsx';

const RUTE_PERANGKAT = `${AKAR_GURU}/perangkat-ajar`;
const RUTE_ARSIP = `${AKAR_GURU}/arsip`;

const IKON = Object.freeze({
  [AKAR_GURU]: IkonDasbor,
  [RUTE_PERANGKAT]: IkonPerangkatAjar,
  [RUTE_ARSIP]: IkonArsip,
  [RUTE_TUGAS]: IkonTugas,
  [RUTE_PENILAIAN]: IkonPenilaian,
  [RUTE_NILAI]: IkonNilai,
  [AKAR_GURU_ARSIP]: IkonArsip,
  [AKAR_GURU_LAD]: IkonKelasSaya,
  [`${AKAR_GURU_LAD}/profil`]: IkonProfilLaporan,
  [AKAR_PRESENSI_PEGAWAI]: IkonPresensiHariIni,
  [RUTE_UNDUH_PRESENSI]: IkonUnduh,
});

/** Ikon rancangan untuk butir Presensi dan Unduh saja, dipakai menu BK dan Waka; butir lain apa adanya. */
export const ikonPresensi = (menu) => menu.map((item) => (
  item.href === AKAR_PRESENSI_PEGAWAI || item.href === RUTE_UNDUH_PRESENSI ? { ...item, icon: IKON[item.href] } : item
));

const dalamKelompok = (menu) => {
  const kelompok = [];
  menu.forEach((item) => {
    if (item.subheader || kelompok.length === 0) kelompok.push([item]);
    else kelompok[kelompok.length - 1].push(item);
  });
  return kelompok;
};

// Rancangan menaruh Arsip tepat sesudah Perangkat Ajar; butir lain mempertahankan urutan menunya.
const arsipSesudahPerangkat = (butir) => {
  const arsip = butir.find((item) => item.href === RUTE_ARSIP);
  const perangkat = butir.findIndex((item) => item.href === RUTE_PERANGKAT);
  if (!arsip || perangkat < 0) return butir;
  const tanpaArsip = butir.filter((item) => item !== arsip);
  const sisip = tanpaArsip.findIndex((item) => item.href === RUTE_PERANGKAT) + 1;
  return [...tanpaArsip.slice(0, sisip), arsip, ...tanpaArsip.slice(sisip)];
};

/** Menu menurut rancangan guru: Arsip sesudah Perangkat Ajar, ikon rancangan pada butir yang ada di rancangan. */
export function susunMenuGuru(menu) {
  return dalamKelompok(menu).flatMap(arsipSesudahPerangkat).map((item) => (
    item.href && IKON[item.href] ? { ...item, icon: IKON[item.href] } : item
  ));
}

const BUTIR_PIKET = Object.freeze({ id: 'guru-piket', title: 'Piket', icon: IkonPiket, href: RUTE_PIKET });

/** Menu Piket, hanya untuk hari piket: tepat sesudah Dashboard karena berlaku hari itu saja. */
export function sisipkanPiket(menu, sedangPiket) {
  const posisi = menu.findIndex((item) => item.href === AKAR_GURU);
  if (!sedangPiket || posisi < 0) return menu;
  return [...menu.slice(0, posisi + 1), BUTIR_PIKET, ...menu.slice(posisi + 1)];
}
