// Menu samping portal orang tua: butirnya dari navWali, pengelompokannya dari rancangan. Lencana hanya membaca cache yang
// diisi halaman, sehingga lencana tidak menambah permintaan.
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  IconCalendarCheck, IconChartBar, IconClipboardList, IconClock, IconFileText, IconHome, IconPencil, IconSpeakerphone,
  IconToolsKitchen2, IconTrophy, IconUserCircle, IconUsers,
} from '@tabler/icons-react';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { MENU_WALI, URL_DATA_ANAK, URL_WALI } from 'src/apps/wali/navWali';
import { rapikanJalur } from 'src/theme/admin/rute';
import { ringkasData, susunAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { useIsianBeranda, useTugasIzin } from 'src/apps/wali/dasbor/useBeranda';
import { fiturJadwal } from 'src/apps/wali/jadwal/dataUjianPiket';
import { adaAnakBerkantin } from 'src/apps/kantin-gerbang/aturanKantin';

const KELOMPOK = [
  ['Pantau anak', ['beranda', 'kehadiran', 'jadwal', 'tugas', 'nilai']],
  ['Layanan', ['izin', 'kantin', 'pengumuman']],
  ['Tentang anak', ['prestasi', 'ekskul', 'guru', 'data-anak']],
];
const IKON = {
  beranda: IconHome, kehadiran: IconCalendarCheck, jadwal: IconClock, tugas: IconClipboardList, nilai: IconChartBar,
  izin: IconFileText, kantin: IconToolsKitchen2, pengumuman: IconSpeakerphone, prestasi: IconTrophy, ekskul: IconUsers, guru: IconUserCircle,
  'data-anak': IconPencil,
};
// Formulir isian beralamat /isi/..., di luar alamat menunya.
const AWALAN = { 'data-anak': [`${URL_WALI}/isi`] };

// Submenu menurut rancangan: tab halaman Jadwal. Tab yang bukan bawaan dibedakan lewat `?tab=` (lihat `jalurMenuWali`).
const URL_JADWAL = `${URL_WALI}/jadwal`;
// Ujian dan Piket hanya ada bila server menyatakannya (`meta.fitur`).
const TAB_LAIN = ['ekskul', 'ujian', 'piket'];
const anakMenu = (fitur) => ({
  jadwal: [
    { id: 'wali-jadwal-pelajaran', title: 'Pelajaran', href: URL_JADWAL },
    { id: 'wali-jadwal-ekskul', title: 'Ekskul', href: `${URL_JADWAL}?tab=ekskul` },
    ...(fitur.ujian ? [{ id: 'wali-jadwal-ujian', title: 'Ujian', href: `${URL_JADWAL}?tab=ujian` }] : []),
    ...(fitur.piket ? [{ id: 'wali-jadwal-piket', title: 'Piket', href: `${URL_JADWAL}?tab=piket` }] : []),
  ],
});

/** Alamat yang dicocokkan dengan menu samping: `?tab=` hanya berarti di halaman Jadwal. */
export const jalurMenuWali = ({ pathname, search }) => {
  const jalur = rapikanJalur(pathname);
  const tab = new URLSearchParams(search).get('tab');
  return jalur === URL_JADWAL && TAB_LAIN.includes(tab) ? `${jalur}?tab=${tab}` : jalur;
};

const butir = (m, anak) => ({
  id: `wali-${m.kode}`, title: m.label, icon: IKON[m.kode] || m.ikon,
  ...(anak[m.kode] ? { children: anak[m.kode] } : { href: m.path, awalan: AWALAN[m.kode] }),
});

const susunMenu = (anak, kantin) => KELOMPOK.flatMap(([judul, kode], i) => {
  const butirWali = MENU_WALI.filter((m) => kantin || m.kode !== 'kantin');
  const isi = kode.map((k) => butirWali.find((m) => m.kode === k)).filter(Boolean);
  // Butir baru di navWali yang belum punya kelompok tetap tampil.
  const sisa = i === KELOMPOK.length - 1 ? butirWali.filter((m) => !KELOMPOK.some(([, k]) => k.includes(m.kode))) : [];
  return [{ subheader: judul }, ...[...isi, ...sisa].map((m) => butir(m, anak))];
});

const MENU_TERBATAS_REFUND = Object.freeze([
  { subheader: 'Pengembalian Saldo' },
  { id: 'wali-kantin', title: 'Pengembalian Saldo Kantin', icon: IconToolsKitchen2, href: `${URL_WALI}/kantin` },
]);

// Daftar anak dengan kunci cache bersama halaman: di halaman yang sudah memintanya tidak ada permintaan tambahan, dan di
// halaman lain (mis. Isi Data Anak atau Notifikasi) satu permintaan supaya submenu Ujian dan Piket tetap muncul.
// Web #1: untuk akun wali alumni mode akses terbatas refund, tutup seluruh menu lain dan hanya tampilkan menu pengembalian saldo.
export const useMenuWali = () => {
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const namaAnak = useNamaAnakBeranda({ enabled: !terbatasRefund }).data;
  const { ujian, piket } = fiturJadwal(namaAnak);
  // Kantin hanya bila ada anak yang sekolahnya menyalakannya; sebelum jawaban tiba butirnya belum tampil.
  const kantin = adaAnakBerkantin(namaAnak);
  return useMemo(
    () => (terbatasRefund ? MENU_TERBATAS_REFUND : susunMenu(anakMenu({ ujian, piket }), kantin)),
    [terbatasRefund, ujian, piket, kantin],
  );
};

export const useHitunganWali = () => {
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const nama = useNamaAnakBeranda({ enabled: false });
  const isian = useIsianBeranda({ ambil: false });
  const anak = terbatasRefund ? [] : susunAnak(nama.data);
  const sumber = useTugasIzin({ nama, anak, isian, ambil: false });
  if (terbatasRefund) return {};
  const hitungan = {};
  if (anak.length && anak.every((a) => sumber.perAnak[a.id])) {
    hitungan[`${URL_WALI}/tugas`] = anak.reduce((n, a) => n + sumber.perAnak[a.id].tertunda, 0);
  }
  if (sumber.izin) hitungan[`${URL_WALI}/izin`] = sumber.izin;
  const data = ringkasData(isian.anak);
  if (data) hitungan[URL_DATA_ANAK] = { teks: `${data.lengkap}/${data.total}`, label: `${data.lengkap} dari ${data.total} bagian lengkap` };
  return hitungan;
};
