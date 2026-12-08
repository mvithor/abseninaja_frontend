// Alat uji sambungan halaman Arsip. Hanya dipakai berkas `*.test.js`.
// Yang dipakai sungguhan: komponen, QueryObserver TanStack, pembantu unduh, pembatas unduh, dan penyimpan sesi.
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

export const TA_AKTIF = '11111111-1111-4111-8111-111111111111';
export const TA_LALU = '22222222-2222-4222-8222-222222222222';
export const TAHUN = [
  { id: TA_AKTIF, nama: '2026/2027', is_aktif: true },
  { id: TA_LALU, nama: '2025/2026', is_aktif: false },
];

export const offering = (id, semester, namaMapel, namaKelas, lain = {}) => ({
  offering_id: id,
  semester_ajaran_id: `sem-${semester}`,
  semester,
  nama_mapel: namaMapel,
  nama_kelas: namaKelas,
  kode_offering: null,
  tersedia: { jurnal: true, absensi: true, nilai: true },
  ...lain,
});

export const OFFERING_MTK = offering('aaaaaaaa-0000-4000-8000-000000000001', 'ganjil', 'Matematika', 'XI-1', {
  kode_offering: 'MTK-XI1',
  tersedia: { jurnal: true, absensi: true, nilai: false },
});
export const OFFERING_FIS = offering('aaaaaaaa-0000-4000-8000-000000000002', 'genap', 'Fisika', 'XI-2');

export const daftar = (lain = {}) => ({
  tahun_ajaran: TAHUN, tahun_ajaran_dipilih: TA_AKTIF, data: [OFFERING_MTK, OFFERING_FIS], ...lain,
});

export const galatHttp = (status, data, headers = {}) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status, data, headers },
});

export const pdf = (disposition) => ({
  data: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
  headers: disposition ? { 'content-disposition': disposition } : {},
});

/** `document` minimum untuk `picuUnduhBlob`; mengembalikan daftar nama berkas yang terunduh. */
export function pasangDokumenTiruan() {
  const terunduh = [];
  globalThis.document = {
    createElement: () => {
      const tautan = { style: {}, remove: () => {}, click: () => terunduh.push(tautan.download) };
      return tautan;
    },
    body: { appendChild: () => {} },
  };
  return terunduh;
}

export const tertunda = () => {
  let selesai;
  let gagal;
  const janji = new Promise((a, b) => { selesai = a; gagal = b; });
  return { janji, selesai, gagal };
};

export const muatArsip = () => muatModulUji({
  rekap: 'src/apps/guru-sekolah/arsip/RekapArsip.jsx',
  sesi: 'src/utils/hasilTidakPasti.js',
  pembatas: 'src/apps/guru-sekolah/arsip/pembatasUnduhArsip.js',
  unduh: 'src/apps/guru-sekolah/arsip/useUnduhArsip.js',
}, {
  tiruan: {
    '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) };',
  },
});

export const ekskul = (id, semester, nama, lain = {}) => ({
  ekskul_id: id,
  semester_ajaran_id: `sem-${semester}`,
  semester,
  nama_ekskul: nama,
  tersedia: { jurnal: true, absensi: true },
  ...lain,
});

export const EKSKUL_PRAMUKA = ekskul('bbbbbbbb-0000-4000-8000-000000000001', 'ganjil', 'Pramuka', {
  tersedia: { jurnal: true, absensi: false },
});
export const EKSKUL_PMR = ekskul('bbbbbbbb-0000-4000-8000-000000000002', 'genap', 'PMR');

export const daftarEkskul = (lain = {}) => ({
  tahun_ajaran: TAHUN, tahun_ajaran_dipilih: TA_AKTIF, data: [EKSKUL_PRAMUKA, EKSKUL_PMR], ...lain,
});

export const muatArsipEkskul = () => muatModulUji({
  rekap: 'src/apps/guru-sekolah/arsip/RekapArsip.jsx',
  sumber: 'src/apps/guru-sekolah/arsip/arsipEkskul.js',
  halaman: 'src/views/apps/guru-sekolah/arsip/ArsipGuru.jsx',
  sesi: 'src/utils/hasilTidakPasti.js',
  pembatas: 'src/apps/guru-sekolah/arsip/pembatasUnduhArsip.js',
}, {
  tiruan: {
    '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) };',
  },
});

export const tunggu = async () => {
  for (let i = 0; i < 12; i += 1) await giliranBerikut();
};

// Komponen lokal tanpa hook diperluas supaya tombol di dalam kartu ikut terbaca.
const LOKAL = new Set(['KartuRekap', 'Kosong']);
const perluas = (nilai) => {
  if (Array.isArray(nilai)) return nilai.map(perluas);
  if (!nilai || typeof nilai !== 'object' || !nilai.$$typeof) return nilai;
  if (LOKAL.has(namaElemen(nilai))) return perluas(nilai.type(nilai.props));
  const props = Object.fromEntries(Object.entries(nilai.props ?? {}).map(([k, v]) => [k, perluas(v)]));
  return { ...nilai, props };
};

/**
 * Merender bagian Rekap. `jawab(url, cfg, ke)` mengembalikan respons axios, galat (dilempar), atau janji.
 */
export function pasang(m, jawab, { queryClient = new QueryClient(), props } = {}) {
  const permintaan = [];
  let pengamat = null;
  globalThis.__uji = {
    state: { user: { userId: 'u-1' } },
    queryClient,
    useQuery: (opsi) => {
      if (!pengamat) {
        pengamat = new QueryObserver(queryClient, opsi);
        pengamat.subscribe(() => {});
      } else {
        pengamat.setOptions(opsi);
      }
      return pengamat.getCurrentResult();
    },
    get: async (url, cfg) => {
      permintaan.push({ url, cfg });
      const hasil = await jawab(url, cfg, permintaan.length);
      if (hasil instanceof Error) throw hasil;
      return hasil;
    },
  };

  const dangkal = renderDangkal(m.rekap.default, props);
  const pohon = () => perluas(dangkal.render());
  const semua = (nama) => cariSemua(pohon(), (_e, n) => n === nama);
  // Elemen tema (`theme-elements/Custom*`) ditiru lewat `styled`, jadi dikenali dari `type.name`.
  const semuaTema = (nama) => cariSemua(pohon(), (e) => e.type?.name === nama);
  const teks = () => {
    const kumpulan = [];
    cariSemua(pohon(), (el) => {
      const anak = [el.props.children].flat(3).filter((a) => typeof a === 'string' || typeof a === 'number');
      if (anak.length) kumpulan.push(anak.join(''));
      return false;
    });
    return kumpulan.join(' | ');
  };

  return {
    permintaan,
    queryClient,
    pohon,
    semua,
    teks,
    teksTombol: (el) => teksPohon(el),
    tombolUnduh: () => semua('Button').filter((b) => b.props['data-unduh']),
    tombol: (label) => semua('Button').find((b) => teksPohon(b) === label) ?? null,
    pilihanTahun: () => semuaTema('CustomSelect')[0] ?? null,
    // Nama aksesibel pemilih: label yang `htmlFor`-nya id pemilih dan `id`-nya `labelId` pemilih.
    labelTahun: () => {
      const pilih = semuaTema('CustomSelect')[0];
      const label = semuaTema('CustomFormLabel')
        .find((l) => Boolean(pilih?.props?.id && pilih?.props?.labelId)
          && l.props.htmlFor === pilih.props.id && l.props.id === pilih.props.labelId);
      return label ? teksPohon(label) : null;
    },
    bongkar: dangkal.bongkar,
  };
}
