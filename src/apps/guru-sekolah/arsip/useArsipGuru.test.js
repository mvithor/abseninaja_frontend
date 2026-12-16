// Hook data Arsip guru: tiga GET awal, satu pemilih tahun untuk tiga sumber berbentuk beda, jumlah permintaan tetap
// (tidak naik mengikuti jumlah baris), ekskul server lama disembunyikan, dan 403 menyegarkan persona.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { galatHttp, tunggu } from './ujiArsip.js';

const A = 'aaaaaaaa-0000-4000-8000-00000000000a';
const B = 'bbbbbbbb-0000-4000-8000-00000000000b';
const C = 'cccccccc-0000-4000-8000-00000000000c';
const U_REKAP = '/api/v1/guru/arsip/rekap';
const U_EKSKUL = '/api/v1/guru/arsip/ekskul';
const U_PERANGKAT = '/api/v1/guru/perangkat-ajar/arsip';

let m;
before(async () => {
  m = await muatModulUji({ hook: 'src/apps/guru-sekolah/arsip/useArsipGuru.js' }, {
    tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) };' },
  });
});
const dibuka = [];
after(() => dibuka.forEach((d) => d.bongkar()));

const TAHUN_REKAP = [{ id: A, nama: '2026/2027', is_aktif: true }, { id: B, nama: '2025/2026', is_aktif: false }];
const rekapBadan = (tahunDipilih = A, data = []) => ({ tahun_ajaran: TAHUN_REKAP, tahun_ajaran_dipilih: tahunDipilih, data });
const ekskulBadan = (data = []) => ({ tahun_ajaran: [TAHUN_REKAP[0]], tahun_ajaran_dipilih: A, data });
const perangkatBadan = (dipilih = A, dokumen = [], tahun = [{ id: A, nama: '2026/2027', aktif: true, jumlah: 1 }, { id: B, nama: '2025/2026', aktif: false, jumlah: 1 }]) => ({
  data: { tahun_ajaran: tahun, dipilih, dokumen },
});
const offering = (i) => ({
  offering_id: `o-${i}`, semester_ajaran_id: 's-1', semester: 'ganjil', nama_mapel: `Mapel ${i}`, nama_kelas: 'X-1',
  tersedia: { jurnal: true, absensi: true, nilai: true },
});

function pasang(jawab, { userId = 'u-1' } = {}) {
  const permintaan = [];
  const queryClient = new QueryClient();
  const invalidasi = [];
  queryClient.invalidateQueries = (opsi) => { invalidasi.push(opsi.queryKey); return Promise.resolve(); };
  const pengamat = [];
  let urut = 0;
  const state = { user: { userId } };
  globalThis.__uji = {
    state,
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
      permintaan.push([url, cfg.params?.tahun_ajaran_id ?? null]);
      const hasil = await jawab(url, cfg);
      if (hasil instanceof Error) throw hasil;
      return { data: hasil };
    },
  };
  let hasil;
  const dangkal = renderDangkal(() => { urut = 0; hasil = m.hook.default(); return hasil; });
  dibuka.push(dangkal);
  return {
    permintaan, invalidasi, state,
    sekarang: () => { dangkal.render(); return hasil; },
    selesai: async () => { await tunggu(); dangkal.render(); await tunggu(); return dangkal.render() && hasil; },
  };
}

const jawabanBawaan = (url, cfg) => {
  const tahun = cfg.params?.tahun_ajaran_id ?? null;
  if (url === U_REKAP) return rekapBadan(tahun ?? A);
  if (url === U_EKSKUL) return ekskulBadan();
  return perangkatBadan(tahun ?? A);
};

describe('useArsipGuru: permintaan', () => {
  it('memuat dulu; lalu tepat tiga GET tanpa parameter, satu per sumber', async () => {
    const h = pasang(jawabanBawaan);
    assert.equal(h.sekarang().memuat, true);
    const hasil = await h.selesai();
    assert.equal(hasil.memuat, false);
    assert.deepEqual(h.permintaan.map(([u]) => u).sort(), [U_EKSKUL, U_PERANGKAT, U_REKAP].sort());
    assert.ok(h.permintaan.every(([, t]) => t === null));
  });

  it('jumlah permintaan tidak naik mengikuti jumlah baris', async () => {
    const kecil = pasang((u, c) => (u === U_REKAP ? rekapBadan(A, [offering(1)]) : jawabanBawaan(u, c)));
    await kecil.selesai();
    const besar = pasang((u, c) => (u === U_REKAP ? rekapBadan(A, Array.from({ length: 60 }, (_, i) => offering(i))) : jawabanBawaan(u, c)));
    const hasil = await besar.selesai();
    assert.equal(besar.permintaan.length, kecil.permintaan.length);
    assert.equal(hasil.unit.length, 60 * 3);
  });

  it('tahun gabungan dari tiga sumber (is_aktif dan aktif) tanpa ganda; bawaan = tahun aktif sumber rekap', async () => {
    const h = pasang(jawabanBawaan);
    const hasil = await h.selesai();
    assert.deepEqual(hasil.tahun.map((t) => [t.id, t.aktif]), [[A, true], [B, false]]);
    assert.equal(hasil.tahunId, A);
    assert.equal(hasil.namaTahun, '2026/2027');
  });
});

describe('useArsipGuru: ganti tahun', () => {
  it('tahun yang dimiliki sumber diminta berparameter; sumber yang tidak memilikinya tidak diminta (tanpa 404)', async () => {
    const h = pasang(jawabanBawaan);
    const awal = await h.selesai();
    awal.pilihTahun(B);
    const hasil = await h.selesai();
    assert.equal(hasil.tahunId, B);
    const berparam = h.permintaan.filter(([, t]) => t === B).map(([u]) => u).sort();
    assert.deepEqual(berparam, [U_PERANGKAT, U_REKAP].sort());
    assert.equal(h.permintaan.length, 5);
    assert.equal(hasil.sumber.ekskul.status, 'siap');
    assert.equal(hasil.sumber.ekskul.isi.butir.length, 0);
  });

  it('tahun di luar semua daftar diabaikan: kembali ke bawaan', async () => {
    const h = pasang(jawabanBawaan);
    const awal = await h.selesai();
    awal.pilihTahun(C);
    const hasil = await h.selesai();
    assert.equal(hasil.tahunId, A);
    assert.equal(h.permintaan.length, 3);
  });

  it('bawaan sumber yang berbeda dari tahun gabungan: sumber itu meminta tahun gabungan sekali', async () => {
    const h = pasang((u, c) => {
      const t = c.params?.tahun_ajaran_id ?? null;
      return u === U_PERANGKAT ? perangkatBadan(t ?? B) : jawabanBawaan(u, c);
    });
    const hasil = await h.selesai();
    assert.equal(hasil.tahunId, A);
    assert.deepEqual(h.permintaan.filter(([u]) => u === U_PERANGKAT).map(([, t]) => t), [null, A]);
  });

  it('pilihan milik akun: ganti akun mengembalikan ke tahun bawaan', async () => {
    const h = pasang(jawabanBawaan);
    const awal = await h.selesai();
    awal.pilihTahun(B);
    assert.equal((await h.selesai()).tahunId, B);
    h.state.user.userId = 'u-2';
    // Data akun lama tidak dipakai: akun baru memuat sendiri dan mulai dari tahun bawaannya.
    assert.equal(h.sekarang().memuat, true);
    assert.equal((await h.selesai()).tahunId, A);
  });
});

describe('useArsipGuru: galat', () => {
  it('ekskul server lama (404 tanpa kode): bagian itu kosong diam-diam, rekap dan perangkat utuh', async () => {
    const h = pasang((u, c) => (u === U_EKSKUL ? galatHttp(404, {}) : jawabanBawaan(u, c)));
    const hasil = await h.selesai();
    assert.equal(hasil.sumber.ekskul.status, 'siap');
    assert.equal(hasil.sumber.rekap.status, 'siap');
    assert.equal(hasil.ditolak, false);
  });

  it('satu sumber gagal 503: sumber lain tetap; galatnya membawa detik dari Retry-After', async () => {
    const h = pasang((u, c) => (u === U_PERANGKAT ? galatHttp(503, {}, { 'retry-after': '20' }) : jawabanBawaan(u, c)));
    const hasil = await h.selesai();
    assert.equal(hasil.sumber.perangkat.status, 'galat');
    assert.equal(hasil.sumber.perangkat.galat.jenis, 'sibuk');
    assert.equal(hasil.sumber.perangkat.galat.detik, 20);
    assert.equal(hasil.sumber.rekap.status, 'siap');
    assert.equal(hasil.memuat, false);
  });

  it('403: ditolak dan persona (konteks) disegarkan', async () => {
    const h = pasang((u, c) => (u === U_REKAP ? galatHttp(403, { message: 'Akses dicabut.' }) : jawabanBawaan(u, c)));
    const hasil = await h.selesai();
    assert.equal(hasil.ditolak, true);
    assert.deepEqual(h.invalidasi[0], ['konteks']);
  });

  it('akun tanpa penugasan (guru.arsip): rekap kosong tetapi perangkat ada, bukan galat', async () => {
    const dok = {
      dokumen_id: 'd1', semester: { id: 's-1', label: 'Ganjil 2026/2027' }, mapel: { nama: 'IPA' }, kelas: { nama: 'X-1' },
      jenis: { label: 'Silabus' }, status: 'disetujui', versi_terakhir: 1, diunggah_pada: '2026-12-11T11:40:47+07:00',
      pdf: { nama: 's.pdf', ukuran: 10 }, word: null,
    };
    const h = pasang((u, c) => {
      if (u === U_REKAP) return { tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] };
      if (u === U_EKSKUL) return { tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] };
      return perangkatBadan(A, [dok], [{ id: A, nama: '2026/2027', aktif: true, jumlah: 1 }], c);
    });
    const hasil = await h.selesai();
    assert.equal(hasil.sumber.rekap.status, 'siap');
    assert.deepEqual(hasil.tahun.map((t) => t.id), [A]);
    assert.equal(hasil.tahunId, A);
    assert.equal(hasil.unit.length, 1);
    assert.equal(hasil.unit[0].g, 'pa');
  });
});
