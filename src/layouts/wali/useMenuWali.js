// Menu samping portal orang tua: butirnya dari navWali, pengelompokannya dari rancangan. Lencana hanya membaca cache yang
// diisi Beranda, sehingga berpindah halaman tidak menambah permintaan.
import {
  IconCalendarCheck, IconChartBar, IconClipboardList, IconClock, IconFileText, IconHome, IconPencil, IconSpeakerphone,
  IconTrophy, IconUserCircle, IconUsers,
} from '@tabler/icons-react';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { MENU_WALI, URL_DATA_ANAK, URL_WALI } from 'src/apps/wali/navWali';
import { ringkasData, susunAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { useIsianBeranda, useTugasIzin } from 'src/apps/wali/dasbor/useBeranda';

const KELOMPOK = [
  ['Pantau anak', ['beranda', 'kehadiran', 'jadwal', 'tugas', 'nilai']],
  ['Layanan', ['izin', 'pengumuman']],
  ['Tentang anak', ['prestasi', 'ekskul', 'guru', 'data-anak']],
];
const IKON = {
  beranda: IconHome, kehadiran: IconCalendarCheck, jadwal: IconClock, tugas: IconClipboardList, nilai: IconChartBar,
  izin: IconFileText, pengumuman: IconSpeakerphone, prestasi: IconTrophy, ekskul: IconUsers, guru: IconUserCircle,
  'data-anak': IconPencil,
};
const LABEL = { guru: 'Guru & Staf' };

// Formulir isian beralamat /isi/..., di luar alamat menunya.
const AWALAN = { 'data-anak': [`${URL_WALI}/isi`] };

const butir = (m) => ({ id: `wali-${m.kode}`, title: LABEL[m.kode] || m.label, icon: IKON[m.kode] || m.ikon, href: m.path, awalan: AWALAN[m.kode] });

const MENU = KELOMPOK.flatMap(([judul, kode], i) => {
  const isi = kode.map((k) => MENU_WALI.find((m) => m.kode === k)).filter(Boolean);
  // Butir baru di navWali yang belum punya kelompok tetap tampil.
  const sisa = i === KELOMPOK.length - 1 ? MENU_WALI.filter((m) => !KELOMPOK.some(([, k]) => k.includes(m.kode))) : [];
  return [{ subheader: judul }, ...[...isi, ...sisa].map(butir)];
});

export const useMenuWali = () => MENU;

export const useHitunganWali = () => {
  const nama = useNamaAnakBeranda({ enabled: false });
  const isian = useIsianBeranda({ ambil: false });
  const anak = susunAnak(nama.data);
  const sumber = useTugasIzin({ nama, anak, isian, ambil: false });
  const hitungan = {};
  if (anak.length && anak.every((a) => sumber.perAnak[a.id])) {
    hitungan[`${URL_WALI}/tugas`] = anak.reduce((n, a) => n + sumber.perAnak[a.id].tertunda, 0);
  }
  if (sumber.izin) hitungan[`${URL_WALI}/izin`] = sumber.izin;
  const data = ringkasData(isian.anak);
  if (data) hitungan[URL_DATA_ANAK] = { teks: `${data.lengkap}/${data.total}`, label: `${data.lengkap} dari ${data.total} bagian lengkap` };
  return hitungan;
};
