// Aturan isi panel rincian satu sesi (rancangan `rinci`, `dFoot`; data menurut kontrak v1.2). Tanpa React.
// Nama murid dan isi jurnal hanya diteruskan untuk ditampilkan.
import { formatAngka } from '../../dasbor/sumber/muat.js';
import { menitDariJam, tanggalDiZona, tanggalPendek } from '../../dasbor/aturan/waktu.js';
import { pesanGalatSesi } from '../api.js';
import {
  adalahHariIni, jamDiZona, jamTitik, keadaanIngatkan, labelTidakHadir, lewatMenit, namaTanpaGelar, teksLama,
} from '../aturan.js';

const tebal = (teks) => ({ tebal: teks });

// `diisiPada` adalah waktu kiriman pertama absensi, bukan waktu guru masuk kelas. Selisih dari jam mulai hanya disebut
// bila dikirim pada tanggal sesinya (`meta.tanggal`).
function diisi(sesi, meta, zona) {
  const nama = sesi.diisiOleh ? ` oleh ${namaTanpaGelar(sesi.diisiOleh)}` : '';
  const jam = jamDiZona(zona, sesi.diisiPada, '.');
  if (!jam) return [`Absensi sudah diisi${nama}.`];
  const hari = tanggalDiZona(zona, new Date(sesi.diisiPada));
  if (meta?.tanggal && hari !== meta.tanggal) {
    return [`Diisi pada ${tanggalPendek(hari)} ${hari.slice(0, 4)} pukul `, tebal(jam), `${nama}.`];
  }
  const mulai = menitDariJam(sesi.jamMulai);
  const selisih = meta?.tanggal && mulai !== null ? menitDariJam(jamDiZona(zona, sesi.diisiPada)) - mulai : 0;
  const sesudah = selisih > 0 ? `, ${teksLama(selisih)} sesudah jam mulai` : '';
  return ['Diisi pukul ', tebal(jam), `${nama}${sesudah}.`];
}

const menungguAtauDitunjuk = (awal, sesi) => {
  let tengah = 'jadi sesi menunggu pengganti';
  if (sesi.penggantian) tengah = sesi.penggantian.lengkap ? 'penggantinya sudah ditunjuk' : 'sebagian jam masih menunggu pengganti';
  return `${awal}${sesi.penggantian ? ' dan' : ','} ${tengah}. Ini bukan kelalaian guru. Pengingat tidak dikirim.`;
};

const KETERANGAN = Object.freeze({
  belum_diisi: (sesi, meta) => {
    // "sudah ... lalu" hanya untuk hari ini, menurut jam server.
    const lewat = lewatMenit(sesi, meta);
    return ['penanda', 'awas', [
      sesi.penggantian ? 'Absensi belum diisi. Sesi berakhir pukul ' : 'Guru belum mengisi absensi. Sesi berakhir pukul ', tebal(jamTitik(sesi.jamSelesai)),
      lewat === null ? '.' : `, sudah ${teksLama(lewat)} lalu.`,
    ]];
  },
  berlangsung: (sesi) => ['lembut', 'putar', [
    'Sesi berlangsung sejak ', tebal(jamTitik(sesi.jamMulai)), ' dan berakhir pukul ', tebal(jamTitik(sesi.jamSelesai)),
    '. Absensi belum diisi.',
  ]],
  belum_mulai: (sesi) => ['lembut', 'jam', ['Sesi mulai pukul ', tebal(jamTitik(sesi.jamMulai)), '. Belum ada yang perlu diisi.']],
  guru_nonaktif: (sesi) => ['penanda', 'nonaktif', [menungguAtauDitunjuk('Guru ini nonaktif', sesi)]],
  guru_berhalangan: (sesi) => ['penanda', 'berhalangan', [menungguAtauDitunjuk('Guru sedang izin atau sakit', sesi)]],
  sudah_diisi: (sesi, meta, zona) => ['kabut', 'selesai', diisi(sesi, meta, zona)],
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
  guru_berhalangan: 'Tidak ada pengingat untuk guru izin atau sakit.',
});

// Jam catatan antrean boleh beda sedikit dari jam kirim; jarak dua pengingat satu sesi sedikitnya 30 menit.
const SELISIH_CATAT_MS = 5 * 60_000;

/**
 * Pengingat yang sudah dijawab "diantrekan" tetapi belum ada di riwayat server, tanpa nama pengirim; null bila tidak
 * ada. Harus pada tanggal sesinya: id sesi berulang tiap minggu.
 */
function belumTercatat({ pengingatAntre, pengingat }, meta, zona) {
  if (!pengingatAntre || !meta) return null;
  const kirim = Date.parse(pengingatAntre.pada ?? '');
  if (Number.isNaN(kirim)) {
    return !pengingat.length && adalahHariIni(meta) ? { jam: '', teks: 'Pengingat diantrekan.' } : null;
  }
  if (tanggalDiZona(zona, new Date(kirim)) !== meta.tanggal) return null;
  if (pengingat.some((p) => Date.parse(p.pada) >= kirim - SELISIH_CATAT_MS)) return null;
  return { jam: jamDiZona(zona, pengingatAntre.pada, '.'), teks: 'pengingat diantrekan' };
}

/** `{ butir, kosong }`, atau null bila bagian riwayat tidak ditampilkan. */
export function riwayatPengingat(sesi, meta, zona) {
  const butir = sesi.pengingat.map((p) => ({
    jam: jamDiZona(zona, p.pada, '.'),
    teks: p.oleh ? `diingatkan oleh ${p.oleh}` : 'diingatkan',
  }));
  const antre = belumTercatat(sesi, meta, zona);
  if (antre) butir.push(antre);
  if (!butir.length && !BUTUH_PENGINGAT.has(sesi.status)) return null;
  const belum = meta && adalahHariIni(meta) ? 'Belum pernah diingatkan hari ini.' : 'Belum pernah diingatkan.';
  return { butir, kosong: TANPA_RIWAYAT[sesi.status] ?? belum };
}

/** Kalimat di atas tombol kaki; '' bila tidak ada. */
export function petunjukKaki(sesi, zona, sekarangMs) {
  if (sesi.status === 'guru_nonaktif') return 'Pengingat tidak tersedia untuk guru nonaktif.';
  if (sesi.status === 'guru_berhalangan') return 'Pengingat tidak tersedia untuk guru izin atau sakit.';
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
  // 422 (`ISIAN_TIDAK_SAH`): sesi atau tanggalnya tidak sah, jadi data lama dan tombol pengingat tidak dipakai lagi.
  return { judul, pesan, bisaUlang, buang: status === 403 || status === 404 || status === 422 };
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
  delete ringkas.penggantian;
  // Tombol hanya perlu tahu bloknya sebagian digantikan (keadaanIngatkan), tanpa nama pengganti.
  if (sesi.penggantian?.lengkap === false) ringkas.penggantian = { lengkap: false, pengganti: [] };
  return ringkas;
}
