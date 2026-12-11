// Alat uji bagian "Perangkat ajar" Arsip guru (28.11). Hanya dipakai berkas `*.test.js`.
// Yang dipakai sungguhan: komponen, QueryObserver TanStack, pembantu unduh, dan penyimpan sesi.
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

export const URL_DAFTAR = '/api/v1/guru/perangkat-ajar/arsip';
export const TA_AKTIF = '1d2c3b4a-5555-4c88-9d99-000000000005';
export const TA_LALU = '2e3d4c5b-6666-4d99-8eaa-000000000006';
export const SEM_GANJIL = '3f4e5d6c-7777-4eaa-9fbb-000000000007';
export const SEM_GENAP = '3f4e5d6c-7777-4eaa-9fbb-000000000008';
export const DOK_KKTP = '6f0c0e0a-1111-4a22-9c33-000000000001';
export const DOK_PROTA = '6f0c0e0a-1111-4a22-9c33-000000000002';
export const DOK_MODUL = '6f0c0e0a-1111-4a22-9c33-000000000003';

export const TAHUN = [
  { id: TA_AKTIF, nama: '2026/2027', aktif: true, jumlah: 3 },
  { id: TA_LALU, nama: '2025/2026', aktif: false, jumlah: 30 },
];

export const dokumen = (id, lain = {}) => ({
  dokumen_id: id,
  semester: { id: SEM_GANJIL, label: 'Ganjil 2026/2027' },
  mapel: { id: 7, nama: 'Akidah Akhlak' },
  kelas: { id: 21, nama: 'VII A' },
  jenis: { kode: 'kktp', label: 'KKTP', label_singkat: 'KKTP' },
  status: 'disetujui',
  versi_terakhir: 2,
  diunggah_pada: '2026-12-22T09:00:00+07:00',
  pdf: { nama: 'kktp-akidah-vii.pdf', ukuran: 214302 },
  word: { nama: 'kktp-akidah-vii.docx', ukuran: 49302 },
  ...lain,
});

export const KKTP = dokumen(DOK_KKTP);
export const PROTA = dokumen(DOK_PROTA, {
  jenis: { kode: 'prota', label: 'Prota', label_singkat: 'Prota' },
  status: 'menunggu_validasi',
  versi_terakhir: 1,
  diunggah_pada: '2026-12-31T23:30:00+07:00',
  word: null,
});
export const MODUL = dokumen(DOK_MODUL, {
  semester: { id: SEM_GENAP, label: 'Genap 2026/2027' },
  mapel: { id: null, nama: '-' },
  kelas: null,
  jenis: { kode: 'modul_ajar', label: 'Modul ajar', label_singkat: 'Modul' },
  status: 'perlu_revisi',
  versi_terakhir: 3,
  pdf: { nama: 'modul.pdf', ukuran: 1048576 * 3 },
  word: { nama: 'modul.docx', ukuran: 900 },
});

export const daftar = (lain = {}) => ({
  data: { tahun_ajaran: TAHUN, dipilih: TA_AKTIF, dokumen: [KKTP, PROTA, MODUL], ...lain },
});

export const muatPerangkat = () => muatModulUji({
  perangkat: 'src/apps/guru-sekolah/arsip/PerangkatArsip.jsx',
  halaman: 'src/views/apps/guru-sekolah/arsip/ArsipGuru.jsx',
  sesi: 'src/utils/hasilTidakPasti.js',
}, {
  tiruan: {
    '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) };',
  },
});

// Komponen lokal tanpa hook diperluas supaya tombol di dalam kartu ikut terbaca.
const LOKAL = new Set(['KartuPerangkat', 'Kosong']);
const perluas = (nilai) => {
  if (Array.isArray(nilai)) return nilai.map(perluas);
  if (!nilai || typeof nilai !== 'object' || !nilai.$$typeof) return nilai;
  if (LOKAL.has(namaElemen(nilai))) return perluas(nilai.type(nilai.props));
  const props = Object.fromEntries(Object.entries(nilai.props ?? {}).map(([k, v]) => [k, perluas(v)]));
  return { ...nilai, props };
};

/** Merender bagian Perangkat ajar. `jawab(url, cfg, ke)` mengembalikan respons axios, galat (dilempar), atau janji. */
export function pasangPerangkat(m, jawab, { queryClient = new QueryClient(), userId = 'u-1' } = {}) {
  const permintaan = [];
  let pengamat = null;
  globalThis.__uji = {
    state: { user: { userId } },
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

  const dangkal = renderDangkal(m.perangkat.default);
  const pohon = () => perluas(dangkal.render());
  const semua = (nama) => cariSemua(pohon(), (_e, n) => n === nama);
  // Elemen tema (`theme-elements/Custom*`) ditiru lewat `styled`, jadi dikenali dari `type.name`.
  const semuaTema = (nama) => cariSemua(pohon(), (e) => e.type?.name === nama);
  const teks = () => {
    const kumpulan = [];
    cariSemua(pohon(), (el) => {
      const anak = [el.props.children, el.props.label].flat(3).filter((a) => typeof a === 'string' || typeof a === 'number');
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
    gantiAkun: (id) => { globalThis.__uji.state = { user: { userId: id } }; },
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
