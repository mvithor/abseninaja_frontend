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
  setPengguna: () => {},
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

export function buatTelemetri({ konfigurasi, muatKlien, peramban = {} }) {
  if (!konfigurasi || !muatKlien) return MATI;

  const sudahDitangkap = new WeakSet();
  let antrean = [];
  let klien = null;
  let pemuatan = null;
  let pengguna = null;
  let cocokkanRute = () => undefined;

  const teruskan = (kerja) => {
    if (klien) aman(() => kerja(klien));
    else if (antrean && antrean.length < ANTREAN_MAKS) antrean.push(kerja);
  };

  const ruteDari = (jalur) => aman(() => cocokkanRute(jalur));

  return {
    aktif: true,
    mulai() {
      pemuatan ??= muatKlien()
        .then(({ pasangKlien }) => {
          klien = pasangKlien({ konfigurasi });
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
        const kirim = laporan?.galat ?? (galat instanceof Error ? galat : new Error('Penolakan tanpa objek galat'));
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
        const bersih = saringBreadcrumb(jejak);
        if (bersih) teruskan((k) => k.jejak(bersih));
      });
    },
    setPengguna(nilai) {
      pengguna = nilai;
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
export function sambungkanAplikasi({ telemetri, target, store, klienHttp, cocokkanRute, dekode }) {
  if (!telemetri.aktif) return;
  telemetri.pasangPencocokRute(cocokkanRute);

  let tokenTerakhir;
  const perbaruiPengguna = () => {
    const sesi = store.getState().user;
    if (sesi?.accessToken === tokenTerakhir) return;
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
