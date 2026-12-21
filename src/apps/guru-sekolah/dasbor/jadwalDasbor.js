// Jadwal mengajar hari ini pada Dashboard guru. Keadaan sesi HANYA dari bidang `keadaan` server (jam peramban tidak
// dipakai). Kontrak: operasional.MD backend bagian 69.
import { adalahYMD } from '../../agenda-akademik/aturanAgenda.js';
import { jamBlok } from '../isi-absensi/aturanJam.js';
import { bisaIsiJam, blokJamSah, digantikan, gantiBlok, jamSahBlok, ringkasGanti } from '../piket/keteranganGanti.js';
import { titikJam } from './presensiDasbor.js';
import { tanggalPanjang, tanggalSingkat } from './ringkasDasbor.js';

const JALUR = '/api/v1/guru/jadwal-hari-ini';
// Satu-satunya 404 yang berarti "kosong"; 404 lain berarti server belum punya rute ini.
const PESAN_TANPA_HARI = 'Hari tidak ditemukan';

export const kunciJadwalHariIni = (userId, hariIni) => ['guru-jadwal-hari-ini', userId, hariIni];

/** `null` = server belum mendukung atau akun tanpa akses: kartu disembunyikan. */
export async function ambilJadwalHariIni(klien) {
  try {
    const isi = (await klien.get(JALUR))?.data;
    return Array.isArray(isi?.data) ? isi : null;
  } catch (galat) {
    const status = galat?.response?.status;
    if (status === 404) {
      const pesan = String(galat.response.data?.msg ?? '');
      return pesan.startsWith(PESAN_TANPA_HARI) ? { data: [], hari: null, meta: null } : null;
    }
    if (status === 403) return null;
    throw galat;
  }
}

export const ulangiJadwal = (jumlahGagal, galat) => {
  const status = galat?.response?.status;
  return !(status >= 400 && status < 500) && jumlahGagal < 2;
};

const TAG = {
  akan_datang: { nada: null, ikon: 'cal', teks: 'Akan datang' },
  dapat_diisi: { nada: 'ms', ikon: 'clk', teks: 'Sedang berlangsung' },
  terlewat_boleh_dilengkapi: { nada: 'ms', ikon: 'alt', teks: 'Perlu dilengkapi' },
  selesai: { nada: null, ikon: 'chk', teks: 'Selesai' },
  tertutup: { nada: null, ikon: 'lock', teks: 'Tertutup' },
};
const KEADAAN_BISA_ISI = ['dapat_diisi', 'terlewat_boleh_dilengkapi'];
export const RUTE_ISI_ABSENSI = '/dashboard/guru-sekolah/isi-absensi';
/** Hanya id sesi di alamat, tanpa nama. */
export const tujuanIsiAbsensi = (id) => `${RUTE_ISI_ABSENSI}?sesi=${encodeURIComponent(id)}`;
const TAG_DIGANTIKAN = Object.freeze({ nada: null, ikon: 'users', teks: 'Digantikan' });

/** Server yang punya rute isian (bagian 71) juga mengirim `jadwal_ids` pada tiap blok. */
export const bolehIsiBlok = (b) => KEADAAN_BISA_ISI.includes(b?.keadaan) && !b.izin_guru;

const adaIsian = (b) => Boolean(b.absensi_sudah_diisi || b.jurnal_sudah_diisi || jamBlok(b)?.some((j) => j.absensi || j.jurnalId));

/** Teks tombol blok yang tidak digantikan (atau yang sudah dipersempit ke jam sah); `null` = tanpa tombol. */
const aksiBiasa = (b) => {
  // Tanda terisi blok bernilai benar bila satu jam saja berisi; jam yang kosong tidak boleh tersembunyi di baliknya.
  const jam = b.izin_guru ? null : jamBlok(b);
  if (jam?.some((j) => j.absensi) && jam.some((j) => !j.absensi && j.bisaAbsensi)) return 'Lengkapi absensi';
  if (jam?.some((j) => j.jurnalId) && jam.some((j) => !j.jurnalId && j.bisaJurnal)) return 'Lengkapi jurnal';
  if (bolehIsiBlok(b) && !b.absensi_sudah_diisi) return 'Isi absensi';
  if (bolehIsiBlok(b) && !b.jurnal_sudah_diisi) return 'Isi jurnal';
  if (b.keadaan === 'akan_datang' || (!b.absensi_sudah_diisi && !b.jurnal_sudah_diisi)) return null;
  // Yang tersimpan tetap dapat diubah sesudah sesi tertutup, sama dengan aplikasi ponsel.
  return 'Ubah isian';
};

// Keadaan blok yang dipersempit ke jam sah mengikuti `jam[]` jam sah: blok yang keadaannya ditentukan jam yang digantikan
// tidak boleh membuka tombol bagi jam sah yang tidak dapat diisi, dan sebaliknya jam sah yang boleh diisi tidak tertutup
// oleh keadaan "selesai" atau "tertutup" milik blok penuh.
const keadaanJamSah = (b) => {
  if (b.izin_guru) return b.keadaan;
  if (b.jam.some(bisaIsiJam)) return ['selesai', 'tertutup'].includes(b.keadaan) ? 'dapat_diisi' : b.keadaan;
  return KEADAAN_BISA_ISI.includes(b.keadaan) ? 'tertutup' : b.keadaan;
};

/**
 * Blok yang dipakai layar isi dan tombol dasbor. Blok sebagian jam digantikan dipersempit ke jam sah bila masih ada yang
 * dapat dikerjakan (isi, lengkapi, atau ubah); selain itu, dan pada blok yang seluruhnya digantikan atau datanya
 * meragukan, blok apa adanya: seluruh blok hanya baca.
 */
export const blokSesi = (b) => {
  const sempit = blokJamSah(b);
  if (sempit === b) return b;
  const kini = { ...sempit, keadaan: keadaanJamSah(sempit) };
  return aksiBiasa(kini) ? kini : b;
};

/** Teks tombol menurut 71.4; `null` = tanpa tombol. Keadaan hanya dari server. */
const aksiBlok = (b) => {
  const s = blokSesi(b);
  if (s !== b) return aksiBiasa(s);
  // Guru yang digantikan hanya melihat yang sudah tersimpan.
  if (digantikan(b.penggantian)) return adaIsian(b) ? 'Lihat isian' : null;
  return aksiBiasa(b);
};

export const susunJadwal = (isi, hariIni) => {
  const baris = (isi?.data ?? []).map((b) => ({
    id: b.id,
    mulai: titikJam(b.jam_mulai) ?? '-',
    selesai: titikJam(b.jam_selesai) ?? '-',
    judul: `${b.mapel || '-'} · ${b.kelas || '-'}`,
    absensi: jamBlok(b)?.some((j) => j.absensi) && jamBlok(b).some((j) => !j.absensi)
      ? 'Absensi kelas baru sebagian diisi'
      : `Absensi kelas ${b.absensi_sudah_diisi ? 'sudah' : 'belum'} diisi`,
    tag: digantikan(b.penggantian) && !jamSahBlok(b).sebagian ? TAG_DIGANTIKAN : TAG[b.keadaan] ?? null,
    ...(b.penggantian ? { ganti: ringkasGanti(gantiBlok(b), b.jadwal_ids) } : {}),
    // Server lama (tanpa rute isian): tombol tetap ada dan hanya memunculkan keterangan.
    ...(Array.isArray(b.jadwal_ids)
      ? { aksi: aksiBlok(b), tujuan: tujuanIsiAbsensi(b.id) }
      : { aksi: bolehIsiBlok(b) && !b.absensi_sudah_diisi ? 'Isi absensi' : null, tujuan: null }),
  }));
  const berikut = isi?.berikutnya?.tanggal;
  const libur = adalahYMD(berikut) ? `Hari ini libur. Jadwal berikutnya ${tanggalPanjang(berikut)}.` : 'Hari ini libur.';
  const tanggal = adalahYMD(isi?.meta?.tanggal) ? isi.meta.tanggal : hariIni;
  return {
    sub: baris.length ? `${baris.length} sesi, ${tanggalSingkat(tanggal)}` : tanggalPanjang(tanggal),
    kosong: isi?.hari?.libur ? libur : 'Tidak ada jadwal mengajar hari ini.',
    baris,
  };
};
