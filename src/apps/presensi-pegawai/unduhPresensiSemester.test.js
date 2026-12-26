// Rekap per semester (guru mapel): bulan dimuat berurutan, bulan sebelum presensi dicatat tidak diminta, dan PDF semester
// baru aktif sesudah semua bulannya termuat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ semester: 'src/apps/presensi-pegawai/unduhPresensiSemester.jsx' }, {
    tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
  });
});

const SEMESTER = [{ is_aktif: true, tahun_ajaran: { nama: '2026/2027' } }];
const hari = (bulan) => ({ tanggal: `${bulan}-01`, status: 'HADIR', masuk_at: `${bulan}-01T00:00:00Z` });

/** `ada`: bulan yang sudah terjawab. Mengembalikan pohon dan daftar bulan yang diminta (enabled). */
const pasang = ({ ada = [], presensiMulai = '2026-09-01', isi = hari, rusak = null, luring = false } = {}) => {
  const diminta = new Set();
  const termuat = new Set(ada);
  globalThis.__uji = {
    state: { user: { name: 'Sari', sekolahNama: 'SMK' } },
    useQueries: (queries) => queries.map((q) => {
      const bulan = q.queryKey.at(-1);
      if (q.enabled) diminta.add(bulan);
      if (bulan === rusak) return { data: undefined, isError: true, error: { status: 500 }, refetch() {} };
      return termuat.has(bulan)
        ? { data: { zona: 'Asia/Jakarta', daftar: isi(bulan) ? [isi(bulan)] : [], presensi_mulai: presensiMulai }, refetch() {} }
        : { data: undefined, isError: false, fetchStatus: luring ? 'paused' : 'fetching', refetch() {} };
    }),
  };
  const layar = renderDangkal(m.semester.default, { userId: 7, tanggal: '2026-12-16', zonaToken: 'Asia/Jakarta', semester: SEMESTER });
  layar.render();
  const pohon = layar.render();
  return { pohon, diminta: [...diminta].sort().reverse(), layar };
};
const tombolSemester = (pohon) => cariSemua(pohon, (e) => e.type === 'button' && e.props['aria-label'] === 'Unduh PDF Semester Ganjil 2026/2027')[0];
const barisBulan = (pohon) => cariSemua(pohon, (_e, nama) => nama === 'BarisBulan').map((e) => e.props.bulan);

describe('rekap per semester', () => {
  it('awalnya hanya bulan berjalan yang diminta', () => {
    assert.deepEqual(pasang().diminta, ['2026-12']);
  });

  it('bulan berikutnya diminta sesudah yang sebelumnya terjawab; PDF semester menunggu semuanya', () => {
    const s = pasang({ ada: ['2026-12', '2026-11'] });
    assert.deepEqual(s.diminta, ['2026-12', '2026-11', '2026-10']);
    assert.deepEqual(barisBulan(s.pohon), ['2026-12', '2026-11']);
    assert.equal(tombolSemester(s.pohon).props.disabled, true);
    assert.match(teksPohon(s.pohon), /Oktober 2026Memuat/);
  });

  it('bulan sebelum presensi dicatat tidak diminta dan tidak tampil', () => {
    const s = pasang({ ada: ['2026-12', '2026-11', '2026-10', '2026-09'] });
    assert.deepEqual(s.diminta, ['2026-12', '2026-11', '2026-10', '2026-09']);
    assert.deepEqual(barisBulan(s.pohon), ['2026-12', '2026-11', '2026-10', '2026-09']);
    assert.equal(tombolSemester(s.pohon).props.disabled, false);
  });

  it('bulan lampau tanpa catatan tidak tampil; bulan berjalan tetap ada', () => {
    const s = pasang({ ada: ['2026-12', '2026-11', '2026-10', '2026-09'], isi: (b) => (b === '2026-10' ? hari(b) : null) });
    assert.deepEqual(barisBulan(s.pohon), ['2026-12', '2026-10']);
  });

  it('satu bulan gagal: rantai berhenti, galatnya tampil, dan PDF semester tertahan', () => {
    const s = pasang({ ada: ['2026-12'], rusak: '2026-11' });
    assert.deepEqual(s.diminta, ['2026-12', '2026-11']);
    assert.match(teksPohon(s.pohon), /November 2026Gagal dimuat/);
    assert.match(teksPohon(s.pohon), /ada bulan yang gagal dimuat/);
    assert.equal(cariSemua(s.pohon, (_e, nama) => nama === 'GalatPresensi').length, 1);
    assert.equal(tombolSemester(s.pohon).props.disabled, true);
  });

  it('luring saat sebagian bulan belum termuat: diberi tahu, bukan "Memuat..."', () => {
    const s = pasang({ ada: ['2026-12'], luring: true });
    assert.equal(cariSemua(s.pohon, (_e, nama) => nama === 'LuringPresensi').length, 1);
    assert.doesNotMatch(teksPohon(s.pohon), /Memuat/);
    assert.match(teksPohon(s.pohon), /November 2026Menunggu sambungan/);
    assert.match(teksPohon(s.pohon), /Belum lengkap: perangkat sedang luring/);
  });

  it('pemilih tahun ajaran tetap ada saat tahun lain gagal dimuat', () => {
    // Presensi dicatat sejak tahun ajaran sebelumnya, sehingga bulannya diminta saat tahun itu dipilih.
    const s = pasang({ ada: ['2026-12'], presensiMulai: '2025-08-01', rusak: '2026-06' });
    const pemilih = () => cariSemua(s.layar.render(), (_e, nama) => nama === 'Kepala')[0].props.aksi;
    pemilih().props.onPilih('2025/2026');
    s.layar.render();
    assert.equal(cariSemua(s.layar.render(), (_e, nama) => nama === 'GalatPresensi').length, 1);
    assert.ok(pemilih(), 'pemilih hilang');
  });

  it('sekolah belum pernah mencatat presensi: tidak meminta bulan lain', () => {
    const s = pasang({ ada: ['2026-12'], presensiMulai: null, isi: () => null });
    assert.deepEqual(s.diminta, ['2026-12']);
    assert.match(teksPohon(s.pohon), /Belum ada catatan presensi/);
    assert.match(teksPohon(s.pohon), /Belum ada presensi pegawai yang tercatat di sekolah ini/);
  });
});
