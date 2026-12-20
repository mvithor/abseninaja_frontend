// Susunan sidebar portal guru menurut rancangan (guru.html). Butirnya tetap dari menu tiap portal akun ini (sudah
// disaring gerbang persona dan fitur); di sini hanya urutan Arsip dan ikon. "Laporan Kalender" dan "Pengumuman" tidak
// ada di rancangan, tetapi menunya wajib tetap ada. Sidebar lama di halaman peran lain tidak berubah.
import { AKAR_GURU, AKAR_GURU_ARSIP, AKAR_GURU_LAD, AKAR_PRESENSI_PEGAWAI, RUTE_PIKET } from '../../theme/admin/rute.js';
import {
  IkonArsip, IkonDasbor, IkonKelasSaya, IkonPerangkatAjar, IkonPiket, IkonPresensiHariIni, IkonProfilLaporan,
} from './ikonMenu.jsx';

const RUTE_PERANGKAT = `${AKAR_GURU}/perangkat-ajar`;
const RUTE_ARSIP = `${AKAR_GURU}/arsip`;

const IKON = Object.freeze({
  [AKAR_GURU]: IkonDasbor,
  [RUTE_PERANGKAT]: IkonPerangkatAjar,
  [RUTE_ARSIP]: IkonArsip,
  [AKAR_GURU_ARSIP]: IkonArsip,
  [AKAR_GURU_LAD]: IkonKelasSaya,
  [`${AKAR_GURU_LAD}/profil`]: IkonProfilLaporan,
  [AKAR_PRESENSI_PEGAWAI]: IkonPresensiHariIni,
});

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

// Rancangan: satu menu "Presensi" memuat presensi hari ini dan riwayat. Alamat riwayat tetap ada dan menyorot menu ini.
const satuPresensi = (menu) => menu
  .filter((item) => item.href !== `${AKAR_PRESENSI_PEGAWAI}/riwayat`)
  .map((item) => (item.href === AKAR_PRESENSI_PEGAWAI ? { ...item, title: 'Presensi' } : item));

/** Menu menurut rancangan guru: Arsip sesudah Perangkat Ajar, satu Presensi, ikon rancangan pada butir yang ada di rancangan. */
export function susunMenuGuru(menu) {
  return satuPresensi(dalamKelompok(menu).flatMap(arsipSesudahPerangkat)).map((item) => (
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
