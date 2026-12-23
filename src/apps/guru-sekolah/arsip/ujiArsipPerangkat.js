// Alat uji perangkat ajar pada Arsip guru (28.11). Hanya dipakai berkas `*.test.js`.
// Yang dipakai sungguhan: halaman, hook data dan unduhan, QueryObserver TanStack, pembantu unduh, dan penyimpan sesi.
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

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

export const URL_REKAP = '/api/v1/guru/arsip/rekap';
export const URL_EKSKUL = '/api/v1/guru/arsip/ekskul';

export const muatPerangkat = () => muatModulUji({
  halaman: 'src/views/apps/guru-sekolah/arsip/ArsipGuru.jsx',
  sesi: 'src/utils/hasilTidakPasti.js',
}, {
  tiruan: {
    '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg), post: (url, badan, cfg) => globalThis.__uji.post(url, badan, cfg) };',
  },
});

const rekapKosong = { data: { tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] } };

/**
 * Merender halaman Arsip beserta kartu semester dan paketnya; semua paket dibuka. `jawab(url, cfg, ke)` hanya menjawab
 * rute perangkat ajar (daftar dan unduhan); rekap kelas dan ekskul dijawab `rekap` (bawaan: kosong) dan tidak dicatat
 * di `permintaan`, hanya di `semuaPermintaan`.
 */
export function pasangPerangkat(m, jawab, {
  queryClient = new QueryClient(), userId = 'u-1', rekap = () => rekapKosong, kirim,
} = {}) {
  const permintaan = [];
  const kiriman = [];
  const semuaPermintaan = [];
  const pengamat = [];
  let urut = 0;
  globalThis.__uji = {
    state: { user: { userId } },
    queryClient,
    useQuery: (opsi) => {
      const i = urut++;
      if (!pengamat[i]) {
        pengamat[i] = new QueryObserver(queryClient, opsi);
        pengamat[i].subscribe(() => {});
      } else {
        pengamat[i].setOptions(opsi);
      }
      return pengamat[i].getCurrentResult();
    },
    get: async (url, cfg) => {
      semuaPermintaan.push(url);
      if (url === URL_EKSKUL || url.startsWith(URL_REKAP)) {
        const balasan = await rekap(url, cfg);
        if (balasan instanceof Error) throw balasan;
        return balasan;
      }
      permintaan.push({ url, cfg });
      const hasil = await jawab(url, cfg, permintaan.length);
      if (hasil instanceof Error) throw hasil;
      return hasil;
    },
    post: async (url, badan, cfg) => {
      kiriman.push({ url, badan, cfg });
      const hasil = await kirim(url, badan, cfg, kiriman.length);
      if (hasil instanceof Error) throw hasil;
      return hasil;
    },
  };

  let isiHalaman;
  const halaman = renderDangkal(() => { urut = 0; isiHalaman = m.halaman.default(); return isiHalaman; });
  const pohon = () => { halaman.render(); return isiHalaman; };
  const cari = (akar, nama) => cariSemua(akar, (_e, n) => n === nama);

  // Anak dirender terpisah (masing-masing menyimpan keadaannya) dengan prop terbaru dari induknya.
  const anak = new Map();
  const perluas = (kunci, elemen) => {
    let ada = anak.get(kunci);
    if (!ada) {
      let hasil;
      const dangkal = renderDangkal((props) => { hasil = elemen.type(props); return hasil; }, elemen.props);
      ada = { dangkal, ambil: () => hasil };
      anak.set(kunci, ada);
    } else {
      ada.dangkal.render(elemen.props);
    }
    return ada.ambil();
  };

  const paket = () => cari(pohon(), 'KartuSemester').flatMap((k) => {
    const isiKartu = perluas(`kartu:${k.key}`, k);
    return cari(isiKartu, 'BarisPaket').map((p) => {
      const kunci = `paket:${p.key}`;
      let isi = perluas(kunci, p);
      const buka = cariSemua(isi, (e) => e.props['aria-expanded'] === false)[0];
      if (buka) { buka.props.onClick(); isi = perluas(kunci, p); }
      return isi;
    });
  });
  const dokumenTampil = () => cari(paket(), 'BarisDokumen').map((d) => d.type(d.props));
  const tombol = () => cariSemua(dokumenTampil(), (e) => Boolean(e.props['data-unduh']));
  // Tombol unduh baris rekap (kelas dan ekskul) pada kartu semester.
  const tombolRekap = () => cari(pohon(), 'KartuSemester').flatMap((k) => cari(perluas(`kartu:${k.key}`, k), 'BarisBerkas')
    .flatMap((b) => cariSemua(b.type(b.props), (e) => e.type === 'button')));
  const catatan = () => cariSemua(pohon(), (e) => typeof e.props.className === 'string'
    && e.props.className.split(' ').includes('gp-note'));

  return {
    permintaan,
    kiriman,
    semuaPermintaan,
    queryClient,
    pohon,
    paket,
    dokumenTampil,
    tombolUnduh: tombol,
    tombolRekap,
    catatan,
    tombolLihat: () => cariSemua(dokumenTampil(), (e) => e.props.title === 'Lihat PDF'),
    pratinjau: () => cari(pohon(), 'PdfPreviewDialog')[0].props,
    tahun: () => cari(pohon(), 'Dropdown')[0]?.props ?? null,
    catatanGalat: () => cariSemua(pohon(), (e) => e.props.role === 'alert' && e.props.className === 'gp-note'),
    gantiAkun: (id) => { globalThis.__uji.state = { user: { userId: id } }; },
    bongkar: () => { halaman.bongkar(); anak.forEach((a) => a.dangkal.bongkar()); },
  };
}
