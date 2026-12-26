// Isian Guru BK: catatan penanganan (`POST jurnal`) dan jadwal konseling baru (`POST jadwal`). Yang ikut berubah: daftar
// dan rincian jurnal, riwayat murid, daftar dan rincian jadwal, serta status pengaduan yang ditindaklanjuti. Daftar Murid
// Perlu Perhatian tidak berubah karena dihitung dari kehadiran, tugas, dan nilai.
import { badanJson, jawab, larik, rekamanDi, ubahRekaman } from './bantu.js';

const BK = '/api/v1/guru-bk';
const JURNAL = `${BK}/jurnal`;
const JADWAL = `${BK}/jadwal`;
const RIWAYAT = `${BK}/riwayat`;
const PENGADUAN = `${BK}/pengaduan`;
const AWALAN_ID = 'd3000000-0000-4000-8000-';
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_JAM = /^\d{2}:\d{2}$/;

// Salinan label layar: modul demo tidak mengimpor kode aplikasi. `bk.test.js` menjaga keduanya tetap sama.
export const PILIHAN_BK = {
  jenis: {
    konseling_individu: 'Konseling Individu', konseling_kelompok: 'Konseling Kelompok', panggilan_ortu: 'Panggilan Orang Tua',
    home_visit: 'Kunjungan Rumah', mediasi: 'Mediasi', konsultasi: 'Konsultasi Guru/Wali Kelas', referal: 'Alih Tangan Kasus',
  },
  kategori: {
    pribadi: 'Pribadi', sosial: 'Sosial', belajar: 'Belajar', karier: 'Karier', kedisiplinan: 'Kedisiplinan',
    kehadiran: 'Kehadiran', ekonomi: 'Ekonomi', kesehatan: 'Kesehatan', keluarga: 'Keluarga',
  },
  status: { selesai: 'Selesai', tindak_lanjut: 'Perlu Tindak Lanjut', dirujuk: 'Dirujuk' },
  jadwal: { terjadwal: 'Terjadwal', selesai: 'Selesai', tidak_hadir: 'Tidak Hadir', dibatalkan: 'Dibatalkan' },
};

const teks = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** `{ kode, label }` dari daftar pilihan layar, atau null bila kodenya tidak dikenal. */
const pilihan = (daftar, kode) => (Object.hasOwn(daftar, kode) ? { kode, label: daftar[kode] } : null);

/** Murid dari rekaman BK mana pun. null bila salah satunya tidak dikenal, jadi nama tidak pernah dikarang. */
function muridDari(toko, ids) {
  if (!Array.isArray(ids) || !ids.length) return null;
  const dicari = new Set(ids);
  const peta = new Map();
  const jelajah = (o) => {
    if (!o || typeof o !== 'object') return;
    const id = o.id ?? o.siswa_id;
    if (dicari.has(id) && o.nama && o.kelas && !peta.get(id)?.nis) {
      peta.set(id, { id, nama: o.nama, nis: o.nis ?? null, kelas: { id: o.kelas.id, nama: o.kelas.nama ?? o.kelas.nama_kelas } });
    }
    Object.values(o).forEach(jelajah);
  };
  toko.semua(`${BK}/`).forEach((r) => jelajah(r.data));
  if (peta.size !== dicari.size) return null;
  return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

/** Id karangan berurutan. Dihitung dari isi toko, sehingga sama ketika simulasi diulang untuk peran lain. */
const idBaru = (toko, awalan) => {
  const nomor = toko.semua(`${awalan}/`).filter((r) => r.jalur.startsWith(`${awalan}/${AWALAN_ID}`)).length + 1;
  return `${AWALAN_ID}${String(nomor).padStart(12, '0')}`;
};

const dalamRentang = (tanggal, p) => !(p.get('tanggal_mulai') && tanggal < p.get('tanggal_mulai'))
  && !(p.get('tanggal_selesai') && tanggal > p.get('tanggal_selesai'));

/* ---------- Catatan penanganan ---------- */

const urutJurnal = (a, b) => b.tanggal.localeCompare(a.tanggal) || b.jam_mulai.localeCompare(a.jam_mulai);
const urutTindakLanjut = (a, b) => (a.tindak_lanjut?.tanggal ?? '9999').localeCompare(b.tindak_lanjut?.tanggal ?? '9999')
  || urutJurnal(a, b);

function cocokJurnal(entri, p) {
  if (!dalamRentang(entri.tanggal, p)) return false;
  if (p.get('status') && p.get('status') !== entri.status.kode) return false;
  if (p.get('jenis_layanan') && p.get('jenis_layanan') !== entri.jenis_layanan.kode) return false;
  if (p.get('kategori') && p.get('kategori') !== entri.kategori.kode) return false;
  const q = p.get('q')?.trim().toLowerCase();
  return !q || [entri.judul, ...entri.siswa.flatMap((s) => [s.nama, s.nis])].some((v) => String(v ?? '').toLowerCase().includes(q));
}

// Penulis selalu melihat catatannya sendiri, jadi `lingkup` dan `penulis` tidak menyaring catatan baru.
function tambahKeDaftarJurnal(toko, entri) {
  ubahRekaman(toko, rekamanDi(toko, JURNAL), (isi, query) => {
    const p = new URLSearchParams(query);
    if (!Array.isArray(isi?.data) || !cocokJurnal(entri, p)) return undefined;
    const total = (isi.meta?.total ?? isi.data.length) + 1;
    const limit = Number(p.get('limit')) || total;
    const data = Number(p.get('page') ?? 1) > 1 ? isi.data
      : [entri, ...isi.data].sort(p.get('sort') === 'tindak_lanjut' ? urutTindakLanjut : urutJurnal).slice(0, limit);
    const lama = isi.meta?.ringkasan;
    // Jumlah murid unik hanya bisa dihitung ulang bila seluruh catatan rentang itu ada di halaman ini.
    const dikenal = new Set(isi.data.flatMap((e) => larik(e.siswa).map((s) => s.id)));
    const muridBaru = total - 1 <= isi.data.length ? entri.siswa.filter((s) => !dikenal.has(s.id)).length : 0;
    return {
      ...isi,
      data,
      meta: {
        ...isi.meta,
        total,
        limit: p.get('limit') ? isi.meta?.limit : total,
        ...(lama ? {
          ringkasan: {
            jumlah_penanganan: lama.jumlah_penanganan + 1,
            jumlah_siswa: lama.jumlah_siswa + muridBaru,
            tindak_lanjut: lama.tindak_lanjut + (entri.status.kode === 'tindak_lanjut' ? 1 : 0),
          },
        } : {}),
      },
    };
  });
}

const tambahHitungan = (daftar, { kode, label }) => (larik(daftar).some((x) => x.kode === kode)
  ? daftar.map((x) => (x.kode === kode ? { ...x, jumlah: x.jumlah + 1 } : x))
  : [...larik(daftar), { kode, label, jumlah: 1 }]);

/** Baris `GET riwayat` yang memuat murid itu; dipakai untuk tahu apakah murid sudah punya riwayat. */
const barisRiwayat = (toko, muridId) => rekamanDi(toko, RIWAYAT)
  .flatMap((r) => larik(r.data?.data))
  .find((b) => b.siswa?.id === muridId);

function tambahKeRiwayat(toko, entri, murid) {
  const barisLama = barisRiwayat(toko, murid.id);
  const jalur = `${RIWAYAT}/${murid.id}`;
  const rincian = toko.ambil(jalur);
  const lama = rincian?.data;
  const jumlahLama = lama?.ringkasan?.total ?? barisLama?.jumlah_penanganan ?? 0;
  // Rincian yang tidak terekam hanya dibuat bila murid itu memang belum punya riwayat.
  if (lama || !jumlahLama) {
    toko.ganti(jalur, '', {
      ...rincian,
      data: {
        siswa: lama?.siswa ?? toko.ambil(`${BK}/pemetaan/siswa/${murid.id}`)?.data ?? murid,
        ringkasan: {
          total: jumlahLama + 1,
          per_kategori: tambahHitungan(lama?.ringkasan?.per_kategori, entri.kategori),
          per_status: tambahHitungan(lama?.ringkasan?.per_status, entri.status),
        },
        penanganan: [entri, ...larik(lama?.penanganan)].sort(urutJurnal),
      },
    });
  }

  const terbuka = entri.status.kode === 'tindak_lanjut' ? 1 : 0;
  const terakhir = { tanggal: entri.tanggal, kategori: entri.kategori, status: entri.status };
  ubahRekaman(toko, rekamanDi(toko, RIWAYAT), (isi, query) => {
    const p = new URLSearchParams(query);
    if (!Array.isArray(isi?.data)) return undefined;
    if (isi.data.some((b) => b.siswa?.id === murid.id)) {
      return {
        ...isi,
        data: isi.data.map((b) => (b.siswa?.id !== murid.id ? b : {
          ...b,
          jumlah_penanganan: b.jumlah_penanganan + 1,
          tindak_lanjut_terbuka: b.tindak_lanjut_terbuka + terbuka,
          terakhir: b.terakhir?.tanggal > entri.tanggal ? b.terakhir : terakhir,
        })),
      };
    }
    const cocok = !jumlahLama && Number(p.get('page') ?? 1) === 1 && !p.get('q')
      && (!p.get('kelas_id') || p.get('kelas_id') === String(murid.kelas.id))
      && (!p.get('kategori') || p.get('kategori') === entri.kategori.kode);
    if (!cocok) return undefined;
    const baris = {
      siswa: murid, perhatian: [], jumlah_penanganan: 1, tindak_lanjut_terbuka: terbuka, terakhir, kategori_utama: entri.kategori,
    };
    return {
      ...isi,
      data: [baris, ...isi.data].slice(0, Number(p.get('limit')) || undefined),
      meta: { ...isi.meta, total: (isi.meta?.total ?? isi.data.length) + 1 },
    };
  });
}

/** Catatan yang dibuat dari jadwal menandai sesi itu "Selesai". */
function selesaikanJadwal(toko, jadwalId, jurnalId) {
  const selesai = (j) => ({ ...j, status: pilihan(PILIHAN_BK.jadwal, 'selesai'), alasan_batal: null, jurnal_id: jurnalId });
  const rincian = toko.ambil(`${JADWAL}/${jadwalId}`);
  if (rincian?.data) toko.ganti(`${JADWAL}/${jadwalId}`, '', { ...rincian, data: selesai(rincian.data) });
  ubahRekaman(toko, rekamanDi(toko, JADWAL), (isi, query) => {
    if (!larik(isi?.data).some((j) => j.id === jadwalId)) return undefined;
    const saring = new URLSearchParams(query).get('status');
    const data = isi.data.map((j) => (j.id === jadwalId ? selesai(j) : j)).filter((j) => !saring || j.status?.kode === saring);
    return { ...isi, data, meta: { ...isi.meta, total: data.length } };
  });
}

function tindaklanjutiPengaduan(toko, id) {
  const ubah = (a) => (a.id === id && ['baru', 'ditinjau'].includes(a.status?.kode)
    ? { ...a, status: { kode: 'ditindaklanjuti', label: 'Ditindaklanjuti' } } : a);
  const rincian = toko.ambil(`${PENGADUAN}/${id}`);
  if (rincian?.data) toko.ganti(`${PENGADUAN}/${id}`, '', { ...rincian, data: ubah(rincian.data) });
  ubahRekaman(toko, rekamanDi(toko, PENGADUAN), (isi) => (
    larik(isi?.data).some((a) => a.id === id) ? { ...isi, data: isi.data.map(ubah) } : undefined
  ));
}

function catatPenanganan(isian, bk, toko) {
  const siswa = muridDari(toko, isian.siswa_ids);
  const jenis = pilihan(PILIHAN_BK.jenis, isian.jenis_layanan);
  const kategori = pilihan(PILIHAN_BK.kategori, isian.kategori);
  const status = pilihan(PILIHAN_BK.status, isian.status);
  const judul = teks(isian.judul);
  if (!siswa || !jenis || !kategori || !status || !judul
    || !POLA_TANGGAL.test(isian.tanggal) || !POLA_JAM.test(isian.jam_mulai)) return null;

  const entri = {
    id: idBaru(toko, JURNAL),
    tanggal: isian.tanggal,
    jam_mulai: isian.jam_mulai,
    jam_selesai: teks(isian.jam_selesai),
    siswa,
    jenis_layanan: jenis,
    kategori,
    judul,
    uraian: teks(isian.uraian),
    tindakan: teks(isian.tindakan),
    hasil: teks(isian.hasil),
    status,
    tindak_lanjut: status.kode === 'selesai' ? null
      : { rencana: teks(isian.tindak_lanjut?.rencana), tanggal: teks(isian.tindak_lanjut?.tanggal) },
    rahasia: isian.rahasia === true,
    terbatas: false,
    akses_koordinator: null,
    dibaca_dengan_izin: false,
    bisa_ubah: true,
    bk,
    dibuat_pada: new Date().toISOString(),
    diubah_pada: null,
  };
  toko.ganti(`${JURNAL}/${entri.id}`, '', { data: entri });
  tambahKeDaftarJurnal(toko, entri);
  siswa.forEach((murid) => tambahKeRiwayat(toko, entri, murid));
  if (isian.jadwal_id) selesaikanJadwal(toko, isian.jadwal_id, entri.id);
  if (isian.pengaduan_id) tindaklanjutiPengaduan(toko, isian.pengaduan_id);
  return jawab(201, { msg: 'Catatan penanganan berhasil disimpan', data: entri });
}

/* ---------- Jadwal konseling ---------- */

const urutJadwal = (a, b) => a.tanggal.localeCompare(b.tanggal) || a.jam_mulai.localeCompare(b.jam_mulai);

const cocokJadwal = (sesi, p) => dalamRentang(sesi.tanggal, p)
  && (!p.get('status') || p.get('status') === sesi.status?.kode)
  && (!p.get('siswa_id') || larik(sesi.siswa).some((s) => s.id === p.get('siswa_id')));

const hari = (ymd, geser) => {
  const t = new Date(`${ymd}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + geser);
  return t.toISOString().slice(0, 10);
};

/** Pekan (Senin sampai Minggu) dan hari yang memuat `ymd`, sama dengan rentang yang diminta kalender. */
function rentangKalender(ymd) {
  const senin = hari(ymd, -((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7));
  return [[senin, hari(senin, 6)], [ymd, ymd]];
}

/**
 * Sesudah menyimpan, kalender berpindah ke tanggal sesi baru dan rincian harinya dibaca. Pekan dan hari yang belum
 * terekam dibuat dari semua sesi terekam pada rentang itu.
 */
function lengkapiRentang(toko, baru, koordinator) {
  const dikenal = new Map([...rekamanDi(toko, JADWAL).flatMap((r) => larik(r.data?.data)), baru].map((j) => [j.id, j]));
  rentangKalender(baru.tanggal).forEach(([dari, sampai]) => {
    (koordinator ? ['saya', 'semua'] : ['saya']).forEach((lingkup) => {
      const query = `lingkup=${lingkup}&tanggal_mulai=${dari}&tanggal_selesai=${sampai}`;
      if (toko.ambil(JADWAL, query)) return;
      const data = [...dikenal.values()]
        .filter((j) => j.tanggal >= dari && j.tanggal <= sampai && (lingkup === 'semua' || j.bisa_ubah !== false))
        .sort(urutJadwal);
      toko.ganti(JADWAL, query, { data, meta: { total: data.length } });
    });
  });
}

function jadwalkanKonseling(isian, bk, koordinator, toko) {
  const siswa = muridDari(toko, isian.siswa_ids);
  const jenis = pilihan(PILIHAN_BK.jenis, isian.jenis_layanan);
  const topik = teks(isian.topik);
  if (!siswa || !jenis || !topik || !POLA_TANGGAL.test(isian.tanggal)
    || !POLA_JAM.test(isian.jam_mulai) || !POLA_JAM.test(isian.jam_selesai)) return null;

  const sesi = {
    id: idBaru(toko, JADWAL),
    tanggal: isian.tanggal,
    jam_mulai: isian.jam_mulai,
    jam_selesai: isian.jam_selesai,
    siswa,
    jenis_layanan: jenis,
    topik,
    lokasi: teks(isian.lokasi),
    catatan: teks(isian.catatan),
    status: pilihan(PILIHAN_BK.jadwal, 'terjadwal'),
    alasan_batal: null,
    bk,
    bisa_ubah: true,
    jurnal_id: null,
  };
  toko.ganti(`${JADWAL}/${sesi.id}`, '', { data: sesi });
  ubahRekaman(toko, rekamanDi(toko, JADWAL), (isi, query) => {
    if (!Array.isArray(isi?.data) || !cocokJadwal(sesi, new URLSearchParams(query))) return undefined;
    const data = [...isi.data, sesi].sort(urutJadwal);
    return { ...isi, data, meta: { ...isi.meta, total: data.length } };
  });
  lengkapiRentang(toko, sesi, koordinator);
  return jawab(201, { msg: 'Jadwal konseling dibuat', data: sesi });
}

export function tanganiBk({ metode, jalur, badan, peran, toko }) {
  if (metode !== 'POST' || peran !== 'guru-bk' || (jalur !== JURNAL && jalur !== JADWAL)) return null;
  const isian = badanJson(badan);
  const konteks = toko.ambil(`${BK}/konteks`)?.data;
  if (!isian || !konteks?.id) return null;
  const bk = { id: konteks.id, nama: konteks.pegawai?.nama };
  return jalur === JURNAL
    ? catatPenanganan(isian, bk, toko)
    : jadwalkanKonseling(isian, bk, Boolean(konteks.is_koordinator), toko);
}
