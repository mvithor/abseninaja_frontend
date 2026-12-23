/**
 * Alat uji layar BK untuk `node:test`: komponen dirender dangkal, `useQuery` memakai QueryObserver NYATA dengan urutan
 * yang sama seperti `useBaseQuery`, dan server ditiru lewat `env.jawab`. Hanya diimpor berkas `*.test.js`.
 */
import { QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query';
import { renderDangkal } from '../../utils/ujiKomponen.js';

export const jeda = (ms = 25) => new Promise((r) => { setTimeout(r, ms); });

export const TIRUAN_BK = {
  '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a) };',
  '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
};

export const ID_MURID = '11111111-1111-4111-8111-111111111111';
export const ID_JURNAL = '22222222-2222-4222-8222-222222222222';
export const MURID = { id: ID_MURID, nama: 'Murid Uji Akses', nis: '123', jenis_kelamin: 'L', kelas: { id: 7, nama: 'X-1' } };

export const catatan = (tambahan = {}) => ({
  id: ID_JURNAL, tanggal: '2026-12-01', jam_mulai: '08:00', jam_selesai: null, judul: 'Judul catatan uji',
  siswa: [MURID], jenis_layanan: { kode: 'konseling_individu', label: 'Konseling Individu' },
  kategori: { kode: 'pribadi', label: 'Pribadi' }, status: { kode: 'tindak_lanjut' }, bk: { id: 'bk1', nama: 'Guru Penulis' },
  uraian: 'ISI-URAIAN', tindakan: 'ISI-TINDAKAN', hasil: 'ISI-HASIL',
  tindak_lanjut: { rencana: 'ISI-RENCANA', tanggal: null },
  rahasia: true, terbatas: false, dibaca_dengan_izin: true, bisa_ubah: false,
  ...tambahan,
});

export const galat = (status) => Object.assign(new Error(status ? `HTTP ${status}` : 'Network Error'), status ? { response: { status, data: {} } } : {});

/** Tiga cara pemeriksaan akses tidak pernah berhasil. Dipasang sebelum layar dibuka; `env.tutup` memulihkan daring. */
export const GANGGUAN = {
  luring: () => onlineManager.setOnline(false),
  'galat jaringan': (env) => { env.jawab = () => { throw galat(); }; },
  'galat 500': (env) => { env.jawab = () => { throw galat(500); }; },
};

export function buatLingkungan() {
  const qc = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const pengamat = new Set();
  const env = { qc, panggilan: [], pindah: [], jawab: () => ({ data: null }) };

  globalThis.__klien = {
    get: async (url, opsi) => {
      env.panggilan.push({ url, params: opsi?.params });
      return { data: await env.jawab(url, opsi?.params) };
    },
  };

  const useQuery = (opsi) => {
    const ref = globalThis.__ujiKait.useRef(null);
    const o = qc.defaultQueryOptions(opsi);
    o._optimisticResults = 'optimistic';
    if (!ref.current) {
      ref.current = new QueryObserver(qc, o);
      pengamat.add(ref.current);
      ref.current.subscribe(() => {});
    }
    const hasil = ref.current.getOptimisticResult(o);
    ref.current.setOptions(o);
    return hasil;
  };

  env.pasang = (Komponen, props = {}, { params = {}, search = '', state } = {}) => {
    globalThis.__uji = {
      queryClient: qc, useQuery, params,
      useMutation: () => ({ mutate: () => {}, mutateAsync: async () => {}, isPending: false }),
      state: { user: { userId: 'u1', timezone_sekolah: 'Asia/Jakarta' } },
      navigate: (...a) => env.pindah.push(a),
      location: { pathname: '/', search, state },
      searchParams: [new URLSearchParams(search), () => {}],
    };
    const layar = renderDangkal(Komponen, props);
    return {
      render: (p) => layar.render(p),
      bongkar: layar.bongkar,
      tunggu: async () => { await jeda(); return layar.render(); },
    };
  };

  env.tutup = () => { onlineManager.setOnline(true); pengamat.forEach((p) => p.destroy()); qc.clear(); };
  /** Data semua kueri berawalan `awalan` (kunci privat memuat nomor pembukaan, jadi tidak dibaca dengan kunci persis). */
  env.dataCache = (awalan) => qc.getQueriesData({ queryKey: awalan }).map(([, data]) => data).filter((d) => d !== undefined);
  return env;
}
