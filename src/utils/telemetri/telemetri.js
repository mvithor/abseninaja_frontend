// Muka telemetri yang dipakai aplikasi. Tanpa impor SDK: bila DSN kosong semuanya tidak berbuat apa-apa,
// dan bila terisi SDK dimuat terpisah sementara galat ditahan di antrean kecil.

import { adalahGalatDiharapkan, adalahGalatMuatPotongan } from './galat.js';
import { saringBreadcrumb, saringJalurApi } from './saring.js';

const ANTREAN_MAKS = 30;

const MATI = Object.freeze({
  aktif: false,
  mulai: () => {},
  siap: async () => {},
  tangkap: () => {},
  jejak: () => {},
  kosongkanJejak: () => {},
  setPengguna: () => {},
  pasangIzin: () => {},
  pasangPencocokRute: () => {},
  ruteDari: () => undefined,
});

const aman = (ambil) => {
  try {
    return ambil();
  } catch {
    return undefined;
  }
};

// Galat axios berjawaban dikirim sebagai laporan API (metode, pola jalur, status, kode), bukan objek axios
// yang memuat badan, header, dan jawaban.
const sebagaiLaporanApi = (galat) => {
  const status = galat?.response?.status;
  if (typeof status !== 'number') return null;
  const api = { metode: galat.config?.method, jalur: galat.config?.url, status, kode: galat.response.data?.kode };
  // Pesan harus berbeda per endpoint: integrasi dedupe membandingkan event SEBELUM penyaring menyusunnya.
  const laporan = new Error(`${api.metode} ${saringJalurApi(api.jalur)} ${status}`);
  laporan.name = 'GalatApi';
  laporan.stack = '';
  return { galat: laporan, api };
};

// Baris bingkai bentuk Chrome (V8). Firefox dan Safari menulis `fungsi@alamat:baris:kolom` tanpa kepala.
const BARIS_BINGKAI_V8 = /^\s+at /m;

// Chrome menyalin nama dan pesan ke kepala `stack`. Kepala itu dibuang sebelum SDK mengurainya, agar baris di dalam
// pesan tidak terbaca sebagai bingkai (angkanya akan menjadi nomor baris dan kolom). Bila `stack` Chrome tidak
// diawali tepat oleh nama dan pesan saat ini (diubah sesudah `stack` dibaca), isinya tidak dapat dipercaya: dibuang.
const tumpukanTanpaPesan = (galat, pesan) => {
  const tumpukan = typeof galat.stack === 'string' ? galat.stack : '';
  const nama = galat.name === undefined ? 'Error' : String(galat.name);
  const kepala = nama && pesan ? `${nama}: ${pesan}` : nama || pesan;
  const sisa = tumpukan.slice(kepala.length);
  if (tumpukan.startsWith(kepala) && (sisa === '' || sisa.startsWith('\n'))) return sisa;
  return BARIS_BINGKAI_V8.test(tumpukan) ? '' : tumpukan;
};

const tanpaPesanDiTumpukan = (galat) => {
  const pesan = String(galat.message ?? '');
  const salinan = new Error(pesan);
  salinan.name = String(galat.name);
  salinan.stack = tumpukanTanpaPesan(galat, pesan);
  return salinan;
};

export function buatTelemetri({ konfigurasi, muatKlien, muatPelacakan, peramban = {} }) {
  if (!konfigurasi || !muatKlien) return MATI;

  const sudahDitangkap = new WeakSet();
  let antrean = [];
  let klien = null;
  let pemuatan = null;
  let pengguna = null;
  let cocokkanRute = () => undefined;
  // Daftar tertutup dari aplikasi (pola rute, berkas bundel). Selama kosong, medan itu tidak dikirim.
  let izin = {};

  const teruskan = (kerja) => {
    if (klien) aman(() => kerja(klien));
    else if (antrean && antrean.length < ANTREAN_MAKS) antrean.push(kerja);
  };

  const ruteDari = (jalur) => aman(() => cocokkanRute(jalur));

  return {
    aktif: true,
    mulai() {
      // Potongan pelacakan yang gagal dimuat tidak boleh ikut mematikan pencatatan galat.
      const lacak = konfigurasi.lajuLacak > 0 && muatPelacakan
        ? muatPelacakan().catch(() => undefined)
        : undefined;
      pemuatan ??= Promise.all([muatKlien(), lacak])
        .then(([{ pasangKlien }, pelacakan]) => {
          klien = pasangKlien({
            konfigurasi,
            izin,
            ...(pelacakan && { pelacakan, ruteSekarang: (jalur) => ruteDari(jalur ?? aman(peramban.alamat)) }),
          });
          antrean.forEach(teruskan);
          antrean = null;
        })
        // SDK gagal dimuat (luring, potongan hilang): pencatatan dilewati untuk kunjungan ini.
        .catch(() => { antrean = null; });
    },
    async siap() {
      await pemuatan;
    },
    tangkap(galat, { mekanisme = 'generic', ditangani = true } = {}) {
      aman(() => {
        if (adalahGalatDiharapkan(galat)) return;
        if (adalahGalatMuatPotongan(galat) && aman(peramban.daring) === false) return;
        if (galat !== null && typeof galat === 'object') {
          if (sudahDitangkap.has(galat)) return;
          sudahDitangkap.add(galat);
        }
        const laporan = sebagaiLaporanApi(galat);
        // Nilai yang bukan Error (objek, teks) akan diserialkan SDK; yang diserahkan hanya pengganti tetap.
        const kirim = laporan?.galat
          ?? (galat instanceof Error ? tanpaPesanDiTumpukan(galat) : new Error('Penolakan tanpa objek galat'));
        const petunjuk = {
          mekanisme,
          ditangani,
          api: laporan?.api,
          // Konteks dipotret saat galat terjadi, bukan saat dikirim.
          konteks: { pengguna, rute: ruteDari(aman(peramban.alamat)) },
        };
        teruskan((k) => k.kirim(kirim, petunjuk));
      });
    },
    jejak(jejak) {
      aman(() => {
        const bersih = saringBreadcrumb(jejak, izin);
        if (bersih) teruskan((k) => k.jejak(bersih));
      });
    },
    kosongkanJejak() {
      const kerja = (k) => k.kosongkanJejak();
      if (klien) aman(() => kerja(klien));
      // Di luar batas antrean: pengosongan tidak boleh terbuang hanya karena antrean penuh.
      else antrean?.push(kerja);
    },
    setPengguna(nilai) {
      pengguna = nilai;
    },
    pasangIzin(nilai) {
      izin = nilai;
    },
    pasangPencocokRute(fn) {
      cocokkanRute = fn;
    },
    ruteDari,
  };
}

/** Hanya id, peran, dan sekolah_id (klaim `sekolahId` pada token akses). */
export function penggunaDariSesi(sesi, dekode) {
  if (!sesi?.isLoggedIn || !sesi.userId) return null;
  return {
    id: sesi.userId,
    peran: sesi.role,
    sekolah_id: aman(() => dekode(sesi.accessToken)?.sekolahId),
  };
}

const jejakApi = (config, status) => ({
  category: 'api',
  data: { method: config?.method, path: config?.url, status_code: status },
});

/** Memasang pendengar galat global, pencatat API, dan sumber pengguna. Tidak berbuat apa-apa bila mati. */
export function sambungkanAplikasi({
  telemetri, target, store, klienHttp, cocokkanRute, daftarRute, berkas, dekode,
}) {
  if (!telemetri.aktif) return;
  telemetri.pasangPencocokRute(cocokkanRute);
  telemetri.pasangIzin({ rute: daftarRute, berkas });

  let pemilikTerakhir;
  let tokenTerakhir;
  const perbaruiPengguna = () => {
    const sesi = store.getState().user;
    const pemilik = sesi?.isLoggedIn ? `${sesi.userId}|${sesi.role}` : '';
    if (pemilik === pemilikTerakhir && sesi?.accessToken === tokenTerakhir) return;
    // Jejak milik satu sesi: keluar atau berganti akun mengosongkannya.
    if (pemilikTerakhir !== undefined && pemilik !== pemilikTerakhir) telemetri.kosongkanJejak();
    pemilikTerakhir = pemilik;
    tokenTerakhir = sesi?.accessToken;
    telemetri.setPengguna(penggunaDariSesi(sesi, dekode));
  };
  perbaruiPengguna();
  store.subscribe(perbaruiPengguna);

  // Galat sumber daya (gambar, skrip pihak lain) tidak membawa objek galat dan diabaikan.
  target.addEventListener('error', (peristiwa) => {
    if (peristiwa.error) telemetri.tangkap(peristiwa.error, { mekanisme: 'onerror', ditangani: false });
  });
  target.addEventListener('unhandledrejection', (peristiwa) => {
    telemetri.tangkap(peristiwa.reason, { mekanisme: 'onunhandledrejection', ditangani: false });
  });

  klienHttp.interceptors.response.use(
    (jawaban) => {
      telemetri.jejak(jejakApi(jawaban.config, jawaban.status));
      return jawaban;
    },
    (galat) => {
      telemetri.jejak(jejakApi(galat?.config, galat?.response?.status));
      telemetri.tangkap(galat, { mekanisme: 'axios' });
      return Promise.reject(galat);
    },
  );

  telemetri.mulai();
}
