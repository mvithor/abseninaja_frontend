// Satu butir riwayat jurnal (satu blok pada satu tanggal) menjadi sesi layar Isi absensi. Hanya untuk mengubah yang
// tersimpan: server menerima isian baru hanya pada hari dan jamnya.
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { NAMA_BULAN } from '../../agenda-akademik/aturanAgenda.js';

// Saringan daftar riwayat, seperti ponsel: "hari ini, minggu ini, bulan ini", tanggal, dan bulan saling menggantikan;
// semester berpasangan dengan salah satunya. Semuanya disaring server. `cari` (materi) tidak didukung server, jadi hanya
// menyaring jurnal yang sudah dimuat, sama dengan ponsel.
export const PILIHAN_WAKTU = Object.freeze([['today', 'Hari ini'], ['this_week', 'Minggu ini'], ['this_month', 'Bulan ini']]);
export const PILIHAN_SEMESTER = Object.freeze([['1', 'Semester I'], ['2', 'Semester II']]);
export const SARINGAN_SERVER_KOSONG = Object.freeze({ waktu: '', tanggal: '', bulan: '', semester: '' });

const POLA_BULAN = /^20\d\d-(0[1-9]|1[0-2])$/;
/** Isian tanggal yang diketik melewati tahun 0002, 0020, 0202 sebelum lengkap; hanya abad ini yang dikirim. */
export const tanggalSaringan = (nilai) => (/^20\d\d-/.test(nilai ?? '') && ymdKeTanggal(nilai) ? nilai : '');

/**
 * Rentang yang sedang berlaku bagi saringan relatif, menurut tanggal sekolah. Ikut kunci kueri: kursor halaman dari
 * rentang yang sudah berganti tidak boleh dipakai lagi.
 */
export function periodeSaringan(waktu, hariIni) {
  if (waktu === 'today') return hariIni;
  if (waktu === 'this_month') return hariIni.slice(0, 7);
  if (waktu !== 'this_week') return '';
  const senin = new Date(`${hariIni}T00:00:00Z`);
  senin.setUTCDate(senin.getUTCDate() - ((senin.getUTCDay() + 6) % 7));
  return senin.toISOString().slice(0, 10);
}

export function terapkanSaringan(saringan, perubahan) {
  const baru = { ...saringan, ...perubahan };
  if (perubahan.waktu) Object.assign(baru, { tanggal: '', bulan: '' });
  if (perubahan.tanggal) Object.assign(baru, { waktu: '', bulan: '' });
  if (perubahan.bulan) Object.assign(baru, { waktu: '', tanggal: '' });
  return baru;
}

/** Saringan dari alamat halaman; nilai yang tidak sah diabaikan. */
export function bacaSaringan(search, hariIni = '') {
  const p = new URLSearchParams(search);
  const sah = (nama, pilihan) => (pilihan.some(([k]) => k === p.get(nama)) ? p.get(nama) : '');
  const diminta = tanggalSaringan(p.get('tanggal'));
  const tanggal = hariIni && diminta > hariIni ? '' : diminta;
  const bulan = !tanggal && POLA_BULAN.test(p.get('bulan') ?? '') ? p.get('bulan') : '';
  return {
    waktu: tanggal || bulan ? '' : sah('waktu', PILIHAN_WAKTU),
    tanggal,
    bulan,
    semester: sah('semester', PILIHAN_SEMESTER),
    cari: p.get('cari') ?? '',
  };
}

export function tulisSaringan(saringan) {
  const p = new URLSearchParams(['waktu', 'tanggal', 'bulan', 'semester', 'cari'].filter((k) => saringan[k]).map((k) => [k, saringan[k]]));
  return p.size ? `?${p}` : '';
}

/** Parameter `GET jurnal-harian/history`. */
export function paramsSaringan({ waktu, tanggal, bulan, semester }) {
  const [tahun, ke] = bulan.split('-').map(Number);
  return {
    ...(waktu ? { highlight: waktu } : {}),
    ...(tanggal ? { date: tanggal } : {}),
    ...(bulan ? { month: ke, year: tahun } : {}),
    ...(semester ? { semester } : {}),
  };
}

/** Dua belas bulan terakhir, terbaru dulu: memuat bulan tahun lalu yang masih tahun ajaran ini. */
export function opsiBulan(hariIni) {
  const [tahun, bulan] = hariIni.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const urut = tahun * 12 + bulan - 1 - i;
    const [t, b] = [Math.floor(urut / 12), urut % 12];
    return [`${t}-${String(b + 1).padStart(2, '0')}`, `${NAMA_BULAN[b]} ${t}`];
  });
}

export function cariMateri(baris, cari) {
  const teks = cari.trim().toLowerCase();
  return teks ? baris.filter((b) => (b.materi ?? '').toLowerCase().includes(teks)) : baris;
}

const jamUrut = (a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai));

/** Rute riwayat dan detail jurnal mengirim `HH:MM:SS`; layar menulis jam tanpa detik seperti jadwal. */
export const jamMenit = (nilai) => (/^\d\d:\d\d/.test(nilai ?? '') ? nilai.slice(0, 5) : null);

/**
 * Butir semua halaman riwayat: jadwal yang dipindah di antara dua permintaan dapat muncul lagi sesudah kursor. Butir yang
 * seluruh id jurnalnya sudah tampil dibuang. Butir yang masih membawa id baru dibiarkan utuh, supaya ringkasan materinya
 * cocok dengan jurnal yang dibuka.
 */
export function gabungButir(halaman) {
  const sudah = new Set();
  return halaman.flatMap((h) => h?.data ?? []).filter((butir) => {
    const adaBaru = butir.jurnal_ids.some((id) => !sudah.has(id));
    butir.jurnal_ids.forEach((id) => sudah.add(id));
    return adaBaru;
  });
}

/**
 * `rinci`: detail jurnal tiap jam butir itu. `roster`: `meta` daftar murid, yaitu jam blok menurut jadwal sekarang, supaya
 * jam yang berabsensi tanpa jurnal ikut terbaca; dipakai hanya bila memuat semua jam berjurnal (susunan jadwal dapat sudah
 * berubah). Jam di kepala layar ikut blok itu, sama dengan baris riwayatnya.
 */
export function blokRiwayat(rinci, roster) {
  const urut = [...rinci].sort(jamUrut);
  const berjurnal = urut.map((r) => r.jadwal_pelajaran_id);
  const blockIds = roster?.block_ids;
  const sesuai = Boolean(blockIds?.length) && berjurnal.every((id) => blockIds.includes(id));
  const jadwalIds = sesuai ? blockIds : berjurnal;
  const jamBlokIni = (bidang, cadangan) => (sesuai ? jamMenit(roster[bidang]) : null) ?? jamMenit(cadangan);
  const jurnalJam = (id) => urut.find((r) => r.jadwal_pelajaran_id === id)?.id ?? null;
  // Hak tulis menurut semester; server yang tidak mengirim bidangnya dianggap membolehkan.
  const boleh = (bidang) => urut.every((r) => r[bidang] !== false);
  const jam = jadwalIds.map((id, i) => ({
    jadwal_id: id, jam_ke: i + 1, jurnal_id: jurnalJam(id),
    absensi_sudah_diisi: true, bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false,
  }));
  return {
    tanggal: urut[0].tanggal,
    blok: {
      riwayat: true, id: jadwalIds[0], jadwal_ids: jadwalIds, jam,
      mapel: urut[0].mapel, kelas: urut[0].kelas,
      jam_mulai: jamBlokIni('jam_mulai', urut[0].jam_mulai), jam_selesai: jamBlokIni('jam_selesai', urut[urut.length - 1].jam_selesai),
      keadaan: 'tertutup', izin_guru: false, absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: jurnalJam(jadwalIds[0]),
      dapat_ubah_absensi: boleh('dapat_ubah_absensi'), dapat_ubah_jurnal: boleh('dapat_ubah_jurnal'),
    },
  };
}
