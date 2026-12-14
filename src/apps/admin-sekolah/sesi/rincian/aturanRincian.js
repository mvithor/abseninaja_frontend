// Aturan isi panel rincian satu sesi (rancangan `rinci`, `dFoot`; data menurut kontrak v1.2). Tanpa React.
// Nama murid dan isi jurnal hanya diteruskan untuk ditampilkan.
import { formatAngka } from '../../dasbor/sumber/muat.js';
import { pesanGalatSesi } from '../api.js';
import {
  adalahHariIni, jamDiZona, jamTitik, keadaanIngatkan, labelTidakHadir, lewatMenit, namaTanpaGelar, teksLama,
} from '../aturan.js';

const tebal = (teks) => ({ tebal: teks });

/** 'izin', 'sakit', atau 'berhalangan' bila server tidak menyebut alasannya. */
export const alasanHalangan = (sesi) => (['izin', 'sakit'].includes(sesi.guru?.alasan) ? sesi.guru.alasan : 'berhalangan');

function diisi(sesi, zona) {
  const jam = jamDiZona(zona, sesi.diisiPada, '.');
  const oleh = sesi.diisiOleh ? ` oleh ${namaTanpaGelar(sesi.diisiOleh)}.` : '.';
  return jam ? ['Diisi pukul ', tebal(jam), oleh] : [`Absensi sudah diisi${oleh}`];
}

const KETERANGAN = Object.freeze({
  belum_diisi: (sesi, meta) => {
    // "sudah ... lalu" hanya untuk hari ini, menurut jam server.
    const lewat = lewatMenit(sesi, meta);
    return ['penanda', 'awas', [
      'Guru belum mengisi absensi. Sesi berakhir pukul ', tebal(jamTitik(sesi.jamSelesai)),
      lewat === null ? '.' : `, sudah ${teksLama(lewat)} lalu.`,
    ]];
  },
  berlangsung: (sesi) => ['lembut', 'putar', [
    'Sesi berlangsung sejak ', tebal(jamTitik(sesi.jamMulai)), ' dan berakhir pukul ', tebal(jamTitik(sesi.jamSelesai)),
    '. Absensi belum diisi.',
  ]],
  belum_mulai: (sesi) => ['lembut', 'jam', ['Sesi mulai pukul ', tebal(jamTitik(sesi.jamMulai)), '. Belum ada yang perlu diisi.']],
  guru_nonaktif: () => ['penanda', 'nonaktif', [
    'Guru ini nonaktif, jadi sesi menunggu pengganti. Ini bukan kelalaian guru. Pengingat tidak dikirim.',
  ]],
  // Tidak ada di rancangan: bentuknya mengikuti "guru nonaktif".
  guru_berhalangan: (sesi) => ['penanda', 'nonaktif', [
    `Guru sedang ${alasanHalangan(sesi)}, jadi absensi sesi ini tidak bisa diisi. Ini bukan kelalaian guru. Pengingat tidak dikirim.`,
  ]],
  sudah_diisi: (sesi, _meta, zona) => ['kabut', 'selesai', diisi(sesi, zona)],
});

/** `{ rupa, ikon, bagian }` kotak keterangan; `bagian` berisi teks dan `{ tebal }`. null untuk status tak dikenal. */
export function keteranganStatus(sesi, meta, zona) {
  if (!Object.hasOwn(KETERANGAN, sesi.status)) return null;
  const [rupa, ikon, bagian] = KETERANGAN[sesi.status](sesi, meta, zona);
  return { rupa, ikon, bagian };
}

const JENIS_MURID = Object.freeze({ sakit: 'sakit', izin: 'izin', tanpa_keterangan: 'alpa' });

export function ringkasKehadiran(sesi) {
  const { hadir, total, tidakHadir } = sesi;
  const berangka = hadir !== null && total !== null;
  return {
    hadir,
    total,
    teksHadir: berangka ? formatAngka(hadir) : '',
    teksTotal: berangka ? formatAngka(total) : '',
    murid: tidakHadir.map((m) => ({ nama: m.nama, jenis: JENIS_MURID[m.status] ?? 'lain', label: labelTidakHadir(m) })),
    semuaHadir: berangka && tidakHadir.length === 0 && hadir === total,
  };
}

/** null = jurnal belum ditulis. */
export function isiJurnal({ jurnal }) {
  const materi = String(jurnal?.materi ?? '').trim();
  const catatan = String(jurnal?.catatan ?? '').trim();
  return materi || catatan ? { materi: materi || '-', catatan: catatan || '-' } : null;
}

const BUTUH_PENGINGAT = new Set(['belum_diisi', 'berlangsung', 'guru_nonaktif', 'guru_berhalangan']);
const TANPA_RIWAYAT = Object.freeze({
  guru_nonaktif: 'Tidak ada pengingat untuk guru nonaktif.',
  guru_berhalangan: 'Tidak ada pengingat untuk guru yang berhalangan.',
});

/** `{ butir, kosong }`, atau null bila bagian riwayat tidak ditampilkan. */
export function riwayatPengingat(sesi, meta, zona) {
  const butir = sesi.pengingat.map((p) => ({
    jam: jamDiZona(zona, p.pada, '.'),
    teks: p.oleh ? `diingatkan oleh ${p.oleh}` : 'diingatkan',
  }));
  if (!butir.length && !BUTUH_PENGINGAT.has(sesi.status)) return null;
  const belum = meta && adalahHariIni(meta) ? 'Belum pernah diingatkan hari ini.' : 'Belum pernah diingatkan.';
  return { butir, kosong: TANPA_RIWAYAT[sesi.status] ?? belum };
}

/** Kalimat di atas tombol kaki; '' bila tidak ada. */
export function petunjukKaki(sesi, zona, sekarangMs) {
  if (sesi.status === 'guru_nonaktif') return 'Pengingat tidak tersedia untuk guru nonaktif.';
  if (sesi.status === 'guru_berhalangan') return `Pengingat tidak tersedia karena guru sedang ${alasanHalangan(sesi)}.`;
  const keadaan = keadaanIngatkan(sesi, sekarangMs);
  if (keadaan.jenis === 'tunggu') {
    return `Bisa diingatkan lagi pukul ${jamDiZona(zona, keadaan.bolehLagiPada)}. Batas: sekali tiap 30 menit.`;
  }
  const terakhir = keadaan.jenis === 'boleh' ? jamDiZona(zona, keadaan.diingatkanPada) : '';
  return terakhir ? `Terakhir diingatkan pukul ${terakhir}.` : '';
}

/** `{ judul, pesan, bisaUlang, buang }`; `buang` = data sesi yang sudah ada tidak boleh ditampilkan lagi. */
export function galatRincian(galat) {
  const { pesan, status, bisaUlang, belumTersedia } = pesanGalatSesi(galat);
  let judul = 'Rincian belum bisa dimuat';
  if (belumTersedia) judul = 'Rincian belum tersedia';
  else if (status === 404) judul = 'Sesi tidak ditemukan';
  return { judul, pesan, bisaUlang, buang: status === 404 || status === 403 };
}

/** Dari hasil `useQuery`. */
export const dataGagal = (kueri) => (kueri.isError ? galatRincian(kueri.error) : null);

/**
 * Sesi untuk tombol pengingat: tanpa nama murid, jurnal, dan nama lain dari rincian, karena variabel mutasi disimpan
 * TanStack Query di luar panel.
 */
export function tanpaDataPribadi(sesi) {
  const ringkas = { ...sesi };
  delete ringkas.tidakHadir;
  delete ringkas.jurnal;
  delete ringkas.pengingat;
  delete ringkas.diisiOleh;
  return ringkas;
}
