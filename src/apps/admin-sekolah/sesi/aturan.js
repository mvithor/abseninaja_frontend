// Aturan murni halaman Sesi Mengajar (kontrak v1.2), tanpa React. Satu pintu impor: status, waktu, dan kelompok jam
// diekspor ulang dari sini.
import { adalahYMD } from '../../agenda-akademik/aturanAgenda.js';
import { angkaAtauNull, formatAngka } from '../dasbor/sumber/muat.js';
import { DAFTAR_STATUS, rupaStatus } from './status.js';
import { adalahHariIni, jamBerzona, zonaSah, labelZona } from './waktu.js';

export * from './status.js';
export * from './waktu.js';
export * from './kelompok.js';

export const KEADAAN = Object.freeze(['ada', 'libur', 'belum_ada_jadwal', 'tanpa_sesi']);

const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

// Penunjukan guru pengganti (operasional.MD 95.3); server lama dan sesi tanpa penunjukan tidak membawa kuncinya. Beda
// dengan `pengganti` di rincian: itu guru yang mengisi.
const petakanPenunjukan = (p) => {
  const pengganti = larik(p?.pengganti).filter(Boolean).map((g) => ({ pegawaiId: g.pegawai_id ?? null, nama: g.nama || '-' }));
  return pengganti.length ? { penggantian: { lengkap: p.lengkap === true, pengganti } } : {};
};

export function petakanSesi(b) {
  return {
    ...petakanPenunjukan(b.penggantian),
    ...(typeof b.menunggu_pengganti === 'boolean' && { menungguPengganti: b.menunggu_pengganti }),
    sesiId: String(b.sesi_id),
    jadwalIds: larik(b.jadwal_ids),
    jamMulai: b.jam_mulai ?? '',
    jamSelesai: b.jam_selesai ?? '',
    jamKeAwal: angkaAtauNull(b.jam_ke_awal),
    jamKeAkhir: angkaAtauNull(b.jam_ke_akhir),
    kelas: { id: b.kelas?.id ?? null, nama: b.kelas?.nama || '-', jurusan: b.kelas?.jurusan ?? null },
    mapel: { id: b.mapel?.id ?? null, nama: b.mapel?.nama || '-' },
    guru: b.guru ? { pegawaiId: b.guru.pegawai_id ?? null, nama: b.guru.nama || '-', alasan: b.guru.alasan ?? null } : null,
    status: String(b.status ?? ''),
    hadir: angkaAtauNull(b.hadir),
    total: angkaAtauNull(b.total),
    // null = server tidak menyatakannya; tanda "Jurnal belum" hanya untuk false (status.js).
    jurnalTerisi: typeof b.jurnal_terisi === 'boolean' ? b.jurnal_terisi : null,
    wajibIsi: b.wajib_isi !== false,
    diLuarKewajiban: b.di_luar_kewajiban === true,
    diingatkanPada: b.diingatkan_pada ?? null,
    bisaDiingatkan: b.bisa_diingatkan === true,
    bolehLagiPada: b.boleh_lagi_pada ?? null,
  };
}

/** null bila `meta` tidak sesuai kontrak. */
function petakanMeta(m) {
  if (!adalahYMD(m?.tanggal) || !adalahYMD(m.hari_ini) || !KEADAAN.includes(m.keadaan)) return null;
  const zona = zonaSah(m.zona);
  return {
    tanggal: m.tanggal,
    hariIni: m.hari_ini,
    zona,
    zonaLabel: m.zona_label || labelZona(zona),
    jamServer: m.jam_server ?? null,
    keadaan: m.keadaan,
    keteranganLibur: m.keterangan_libur ?? null,
    sumber: m.sumber ?? null,
    diperbaruiPada: m.diperbarui_pada ?? null,
    jeda: larik(m.jeda).map((j) => ({ nama: j.nama || 'Jeda', jamMulai: j.jam_mulai, jamSelesai: j.jam_selesai })),
    ...(Number.isInteger(m.menunggu_pengganti) && { menungguPengganti: m.menunggu_pengganti }),
  };
}

/** `{ daftar, meta }`, atau null bila jawabannya tidak dikenali. */
export function petakanDaftar(badan) {
  const meta = petakanMeta(badan?.meta);
  if (!meta || !Array.isArray(badan.data)) return null;
  return { daftar: meta.keadaan === 'ada' ? badan.data.filter((b) => b?.sesi_id).map(petakanSesi) : [], meta };
}

/** `{ rincian, meta }` (meta boleh null), atau null bila jawabannya tidak dikenali. */
export function petakanRincian(badan) {
  const d = badan?.data;
  if (!adalahObjek(d) || !d.sesi_id) return null;
  return {
    meta: petakanMeta(badan.meta),
    rincian: {
      ...petakanSesi(d),
      diisiPada: d.diisi_pada ?? null,
      diisiOleh: d.diisi_oleh ?? null,
      terlambat: angkaAtauNull(d.terlambat),
      tidakHadir: larik(d.tidak_hadir).map((m) => ({ nama: m.nama || '-', status: m.status, keterangan: m.keterangan ?? null })),
      jurnal: d.jurnal ? { materi: d.jurnal.materi ?? '', catatan: d.jurnal.catatan ?? '' } : null,
      pengingat: larik(d.pengingat).map((p) => ({ pada: p.pada, oleh: p.oleh ?? null })),
    },
  };
}

const LABEL_TIDAK_HADIR = Object.freeze({ sakit: 'Sakit', izin: 'Izin', tanpa_keterangan: 'Tanpa keterangan' });
/** Status buatan sekolah (`lainnya`) tampil dengan nama statusnya. */
export const labelTidakHadir = (murid) => LABEL_TIDAK_HADIR[murid.status] ?? (murid.keterangan || 'Lainnya');

/** `{ dikirimPada, bolehLagiPada }`; null bila server tidak memastikan pengingat diantrekan. */
export function petakanIngatkan(badan) {
  const data = badan?.data ?? badan;
  if (data?.diantrekan !== true) return null;
  return { dikirimPada: data.dikirim_pada ?? null, bolehLagiPada: data.boleh_lagi_pada ?? null };
}

/** Jumlah per status dan `total`. */
export function hitungStatus(daftar) {
  const hasil = Object.fromEntries(DAFTAR_STATUS.map((s) => [s, 0]));
  daftar.forEach((s) => { if (Object.hasOwn(hasil, s.status)) hasil[s.status] += 1; });
  return { ...hasil, total: daftar.length };
}

/** Status yang menunggu guru pengganti, sekaligus saringan "Menunggu pengganti". */
const MENUNGGU_PENGGANTI = new Set(['guru_nonaktif', 'guru_berhalangan']);

/** Server lama belum mengirim penanda per sesi. */
const menungguPengganti = (s) => s.menungguPengganti ?? (MENUNGGU_PENGGANTI.has(s.status) && s.penggantian?.lengkap !== true);

/** '' bila tidak ada penunjukan. */
export function teksPengganti({ penggantian, status }) {
  if (!penggantian) return '';
  if (status === 'belum_diisi') return penggantian.lengkap ? '' : 'Sebagian jam belum berpengganti';
  const nama = penggantian.pengganti.map((p) => p.nama).join(', ');
  return `Pengganti: ${nama}${penggantian.lengkap ? '' : ' (sebagian jam belum berpengganti)'}`;
}

/**
 * Untuk spanduk dan kartu: `{ jumlah, nonaktif: { sesi, guru }, berhalangan: { sesi, guru } }`; `guru` = banyaknya guru
 * berbeda. `jumlahServer` (`meta.menunggu_pengganti`) hanya diberikan bila `daftar` seluruh sesi hari itu.
 */
export function ringkasPengganti(daftar, jumlahServer) {
  const ringkas = (status) => {
    const baris = daftar.filter((s) => s.status === status && menungguPengganti(s));
    const guru = new Set(baris.map((s) => s.guru?.pegawaiId ?? s.guru?.nama).filter((v) => v != null));
    return { sesi: baris.length, guru: guru.size };
  };
  const nonaktif = ringkas('guru_nonaktif');
  const berhalangan = ringkas('guru_berhalangan');
  const jumlah = jumlahServer ?? daftar.filter(menungguPengganti).length;
  return { jumlah, nonaktif, berhalangan, ...(jumlah > nonaktif.sesi + berhalangan.sesi && { sebabTidakDiketahui: true }) };
}

/** "Semua sesi sudah diisi" (kontrak): ada sesi, tanpa yang belum diisi atau berlangsung. */
export const semuaSudahDiisi = (daftar) => (
  daftar.length > 0 && !daftar.some((s) => s.status === 'belum_diisi' || s.status === 'berlangsung')
);

export const SARINGAN_AWAL = Object.freeze({ kelasId: '', guruId: '', mapelId: '', status: 'butuh' });

const STATUS_BUTUH = new Set(['belum_diisi', 'berlangsung', 'guru_nonaktif', 'guru_berhalangan']);

export const OPSI_STATUS = Object.freeze([
  { nilai: 'butuh', teks: 'Belum diisi dan berlangsung' },
  { nilai: 'semua', teks: 'Semua status' },
  ...['belum_diisi', 'berlangsung', 'sudah_diisi', 'belum_mulai'].map((nilai) => ({ nilai, teks: rupaStatus(nilai).label })),
  { nilai: 'menunggu_pengganti', teks: 'Menunggu pengganti' },
  ...[...MENUNGGU_PENGGANTI].map((nilai) => ({ nilai, teks: rupaStatus(nilai).label })),
]);

const cocok = (pilihan, id) => !pilihan || String(id) === String(pilihan);

/** Saringan kelas, guru, dan mapel saja (dasar hitungan kartu dan "Menampilkan n dari m"). */
export const saringLingkup = (daftar, saringan) => daftar.filter((s) => (
  cocok(saringan.kelasId, s.kelas.id) && cocok(saringan.guruId, s.guru?.pegawaiId) && cocok(saringan.mapelId, s.mapel.id)
));

export const cocokStatus = (sesi, pilihan) => {
  if (pilihan === 'semua') return true;
  if (pilihan === 'menunggu_pengganti') return menungguPengganti(sesi);
  return pilihan === 'butuh' ? STATUS_BUTUH.has(sesi.status) : sesi.status === pilihan;
};

export const saringSesi = (daftar, saringan) => saringLingkup(daftar, saringan).filter((s) => cocokStatus(s, saringan.status));

export const jumlahSaringanAktif = (saringan) => Object.keys(SARINGAN_AWAL).filter((k) => saringan[k] !== SARINGAN_AWAL[k]).length;

const urutNama = (a, b) => a.teks.localeCompare(b.teks, 'id', { numeric: true });

/** Opsi unik menurut id; `nilai` berupa teks. */
function opsiUnik(daftar, ambil) {
  const peta = new Map();
  daftar.forEach((s) => {
    const opsi = ambil(s);
    if (opsi && !peta.has(opsi.nilai)) peta.set(opsi.nilai, opsi);
  });
  return [...peta.values()];
}

/** Terurut menurut jurusan (tanpa jurusan di akhir) lalu nama, siap diberi judul kelompok. */
export const opsiKelas = (daftar) => opsiUnik(daftar, (s) => (
  s.kelas.id === null ? null : { nilai: String(s.kelas.id), teks: s.kelas.nama, jurusan: s.kelas.jurusan }
)).sort((a, b) => Number(!a.jurusan) - Number(!b.jurusan) || String(a.jurusan).localeCompare(String(b.jurusan), 'id') || urutNama(a, b));

export function opsiGuru(daftar) {
  const nonaktif = new Set(daftar.filter((s) => s.status === 'guru_nonaktif').map((s) => s.guru?.pegawaiId));
  return opsiUnik(daftar, (s) => (
    s.guru?.pegawaiId == null ? null : {
      nilai: String(s.guru.pegawaiId), teks: s.guru.nama, sub: nonaktif.has(s.guru.pegawaiId) ? 'nonaktif' : s.mapel.nama,
    }
  )).sort(urutNama);
}

export const opsiMapel = (daftar) => opsiUnik(daftar, (s) => (
  s.mapel.id === null ? null : { nilai: String(s.mapel.id), teks: s.mapel.nama }
)).sort(urutNama);

/** 'Sri Wahyuni, S.Pd.' menjadi 'Sri Wahyuni'. */
export const namaTanpaGelar = (nama) => String(nama ?? '').split(',')[0].trim();

/** Dua huruf pertama dari dua kata pertama, tanpa gelar. */
export const inisialNama = (nama) => namaTanpaGelar(nama).split(/\s+/).slice(0, 2).map((kata) => kata.charAt(0)).join('').toUpperCase();

const SUBJUDUL_KEADAAN = Object.freeze({
  libur: 'Hari libur', belum_ada_jadwal: 'Jadwal pelajaran belum disusun', tanpa_sesi: 'Tidak ada sesi',
});

/** 'Nama sekolah · n kelas · n sesi · Diperbarui HH.MM WIB' menurut keadaan. */
export function subjudulSesi({ namaSekolah, meta, daftar = [], galat = false }) {
  let bagian;
  if (!meta) bagian = [galat ? 'Sesi belum bisa dimuat' : 'Memuat sesi'];
  else if (meta.keadaan !== 'ada') bagian = [SUBJUDUL_KEADAAN[meta.keadaan]];
  else {
    const kelas = new Set(daftar.map((s) => s.kelas.id ?? s.kelas.nama)).size;
    const diperbarui = adalahHariIni(meta) ? jamBerzona(meta.zona, meta.diperbaruiPada) : '';
    bagian = [`${formatAngka(kelas)} kelas`, `${formatAngka(daftar.length)} sesi`, diperbarui && `Diperbarui ${diperbarui}`];
  }
  return [namaSekolah, ...bagian].filter(Boolean).join(' · ');
}
