// Mock portal Orang Tua / Wali. Kontrak: docunentation/dashboard wali/PRD-Backend-Portal-Orang-Tua-Wali.md.
//
// Isian wali TERHUBUNG ke data pemetaan BK: setiap bagian yang disimpan menimpa dimensi yang sama pada
// siswa di bkDummy.js (ekonomi, geografis, kesehatan, kendaraan), sedangkan bagian yang belum diisi dianggap
// "Belum diisi" di dashboard BK. Jadi alurnya bisa dicoba ujung ke ujung dengan dua akun di browser yang sama
// (wali@ mengisi, lalu bk@ melihat hasilnya). Hanya isian wali yang disimpan di localStorage.

import { BAGIAN_KODE, BANTUAN, bersihkanBagian, statusBagian, validasiBagian, WALI_API } from 'src/components/wali-data/waliConfig';
import { KELAS, SISWA } from './bkDummy';
import { gagal, ok } from './dokumenDummy';

const STORAGE_KEY = 'abseninaja_dummy_wali_v1';
const JUMLAH_BAGIAN = BAGIAN_KODE.length;
const BATAS_BODY = 8 * 1024;
const URUTAN_BANTUAN = BANTUAN.map((b) => b.kode);

// Pembersihan tambahan yang dilakukan backend asli (PRD Frontend Integrasi §6): bantuan diurutkan
// KIP → PKH → KKS, jarak dibulatkan 1 desimal.
const rapikanSepertiServer = (kode, v) => {
  if (kode === 'ekonomi') return { ...v, bantuan: [...v.bantuan].sort((a, b) => URUTAN_BANTUAN.indexOf(a) - URUTAN_BANTUAN.indexOf(b)) };
  if (kode === 'geografis') return { ...v, jarak_km: Math.round(v.jarak_km * 10) / 10 };
  return v;
};

// Dua anak wali dummy: kelas X TKJ 1 dan XI RPL 1. Id kelas = 700 + indeks (lihat KELAS di bkDummy.js).
const KELAS_ANAK = [700, 705];
export const ID_ANAK_DUMMY = KELAS_ANAK.map((k) => SISWA.find((s) => s.kelas_id === k)?.id).filter(Boolean);

// Salinan data BK asli kedua anak SEBELUM ditimpa isian wali, untuk membuat isian awal yang konsisten.
const ASLI = Object.fromEntries(ID_ANAK_DUMMY.map((id) => [id, structuredClone(SISWA.find((s) => s.id === id))]));

const namaKelas = (kelasId) => KELAS.find((k) => k.id === kelasId)?.nama;
const sekarang = () => new Date().toISOString();

/** Isian awal: anak pertama sudah mengisi Ekonomi & Alamat (dari data BK), anak kedua belum mengisi apa pun. */
const seed = () => {
  const [pertama] = ID_ANAK_DUMMY;
  const s = ASLI[pertama];
  const data = Object.fromEntries(ID_ANAK_DUMMY.map((id) => [id, { bagian: {}, diperbarui_pada: null }]));
  if (s && s.ekonomi.kategori !== 'belum_diisi') {
    data[pertama].bagian.ekonomi = {
      penghasilan_rentang: s.ekonomi.kategori,
      bantuan: [...s.ekonomi.bantuan],
      tanggungan: s.ekonomi.tanggungan ?? 4,
      pekerjaan_ayah: s.ekonomi.pekerjaan_ayah || 'Petani',
      pekerjaan_ibu: s.ekonomi.pekerjaan_ibu || 'Ibu rumah tangga',
    };
  }
  if (s && s.geografis.kategori !== 'belum_diisi') {
    data[pertama].bagian.geografis = {
      kecamatan: s.geografis.kecamatan,
      desa: s.geografis.desa,
      jarak_km: s.geografis.jarak_km,
      waktu_tempuh_menit: s.geografis.waktu_tempuh_menit,
    };
  }
  data[pertama].diperbarui_pada = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  return data;
};

let cache = null;
const ambil = () => {
  if (cache) return cache;
  try {
    const simpanan = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (simpanan && ID_ANAK_DUMMY.every((id) => simpanan[id])) {
      cache = simpanan;
      return cache;
    }
  } catch {
    // data rusak: seed ulang
  }
  cache = seed();
  simpan();
  return cache;
};
const simpan = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));

const kategoriJarak = (km) => (km <= 3 ? 'dekat' : km <= 10 ? 'sedang' : 'jauh');

/** Timpa dimensi pada siswa BK dengan isian wali; bagian yang belum diisi menjadi "Belum diisi". */
const terapkanKeSiswa = (siswaId) => {
  const s = SISWA.find((x) => x.id === siswaId);
  if (!s) return;
  const b = ambil()[siswaId].bagian;
  const { ekonomi: e, geografis: g, kesehatan: k, kendaraan: v } = b;

  s.ekonomi = e
    ? { kategori: e.penghasilan_rentang, bantuan: [...e.bantuan], tanggungan: e.tanggungan, pekerjaan_ayah: e.pekerjaan_ayah, pekerjaan_ibu: e.pekerjaan_ibu }
    : { kategori: 'belum_diisi', bantuan: [], tanggungan: null, pekerjaan_ayah: null, pekerjaan_ibu: null };
  s.geografis = g
    ? { kategori: kategoriJarak(g.jarak_km), kecamatan: g.kecamatan, desa: g.desa, jarak_km: g.jarak_km, waktu_tempuh_menit: g.waktu_tempuh_menit }
    : { kategori: 'belum_diisi', kecamatan: null, desa: null, jarak_km: null, waktu_tempuh_menit: null };
  s.kesehatan = k
    ? { kategori: k.status, kondisi: [...k.kondisi], golongan_darah: k.golongan_darah === 'tidak_tahu' ? null : k.golongan_darah, alergi: k.alergi }
    : { kategori: 'belum_diisi', kondisi: [], golongan_darah: null, alergi: null };
  s.kendaraan = v
    ? { kategori: v.moda === 'motor' ? (v.punya_sim ? 'motor_sim' : 'motor_tanpa_sim') : v.moda, punya_sim: v.moda === 'motor' ? v.punya_sim : false }
    : { kategori: 'belum_diisi', punya_sim: null };
};

const terapkanSemua = () => ID_ANAK_DUMMY.forEach(terapkanKeSiswa);
terapkanSemua();

export const resetWali = () => {
  localStorage.removeItem(STORAGE_KEY);
  cache = null;
  terapkanSemua();
};

// ─── Bentuk respons ──────────────────────────────────────────────────────────

const statusSemua = (siswaId) => Object.fromEntries(BAGIAN_KODE.map((k) => [k, statusBagian(k, ambil()[siswaId].bagian[k])]));
const jumlahLengkap = (status) => Object.values(status).filter((x) => x === 'lengkap').length;

const bentukAnak = (siswaId) => {
  const s = SISWA.find((x) => x.id === siswaId);
  const status = statusSemua(siswaId);
  return {
    id: s.id,
    nama: s.nama,
    nis: s.nis,
    jenis_kelamin: s.jenis_kelamin,
    kelas: { id: s.kelas_id, nama: namaKelas(s.kelas_id) },
    bagian_lengkap: jumlahLengkap(status),
    total_bagian: JUMLAH_BAGIAN,
    diperbarui_pada: ambil()[siswaId].diperbarui_pada,
  };
};

const bentukData = (siswaId) => {
  const s = SISWA.find((x) => x.id === siswaId);
  const status = statusSemua(siswaId);
  const bagian = ambil()[siswaId].bagian;
  return {
    siswa: bentukAnak(siswaId),
    data: Object.fromEntries(BAGIAN_KODE.map((k) => [k, bagian[k] ?? null])),
    status,
    bagian_lengkap: jumlahLengkap(status),
    total_bagian: JUMLAH_BAGIAN,
    // Ekskul tidak diisi wali: diambil dari keanggotaan ekskul di data sekolah.
    ekskul: { daftar: [...s.ekskul.daftar] },
    diperbarui_pada: ambil()[siswaId].diperbarui_pada,
  };
};

const PESAN_SIMPAN = {
  ekonomi: 'Data ekonomi keluarga disimpan',
  geografis: 'Data alamat dan jarak disimpan',
  kesehatan: 'Data kesehatan anak disimpan',
  kendaraan: 'Data transportasi disimpan',
};

const TIDAK_BERHAK = gagal(403, 'Anda tidak memiliki akses ke fitur ini');
// Wali dummy berbagi anak yang sama; `jumlahAnak` membatasi (mis. wali2 hanya punya anak pertama).
const anakDariAkun = (akun) => (akun?.role === 'wali siswa' ? ID_ANAK_DUMMY.slice(0, akun.jumlahAnak || ID_ANAK_DUMMY.length) : null);

// ─── Handler ─────────────────────────────────────────────────────────────────

export const handlerWali = [
  ['GET', new RegExp(`^${WALI_API}/anak$`), ({ akun }) => {
    const anak = anakDariAkun(akun);
    return anak ? ok({ data: anak.map(bentukAnak) }) : TIDAK_BERHAK;
  }],

  ['GET', new RegExp(`^${WALI_API}/anak/([^/]+)/data$`), ({ akun, match }) => {
    const anak = anakDariAkun(akun);
    if (!anak) return TIDAK_BERHAK;
    // Anak milik wali lain dijawab 404 (tidak membocorkan keberadaannya).
    if (!anak.includes(match[1])) return gagal(404, 'Data anak tidak ditemukan');
    return ok({ data: bentukData(match[1]) });
  }],

  ['PUT', new RegExp(`^${WALI_API}/anak/([^/]+)/data/([^/]+)$`), ({ akun, match, body }) => {
    const anak = anakDariAkun(akun);
    if (!anak) return TIDAK_BERHAK;
    if (JSON.stringify(body ?? {}).length > BATAS_BODY) return gagal(413, 'Data yang dikirim terlalu besar');
    const [, siswaId, kode] = match;
    if (!anak.includes(siswaId)) return gagal(404, 'Data anak tidak ditemukan');
    if (!BAGIAN_KODE.includes(kode)) return gagal(404, 'Bagian data tidak ditemukan');

    const errors = validasiBagian(kode, body || {});
    const pertama = Object.values(errors)[0];
    if (pertama) return { status: 422, data: { msg: pertama, errors } };

    ambil()[siswaId].bagian[kode] = rapikanSepertiServer(kode, bersihkanBagian(kode, body));
    ambil()[siswaId].diperbarui_pada = sekarang();
    simpan();
    terapkanKeSiswa(siswaId);
    return ok({ msg: PESAN_SIMPAN[kode], data: bentukData(siswaId) });
  }],
];
