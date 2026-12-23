// Semester berikutnya: parameter hanya pada rute kontrak, dan simpanan kueri terpisah dari semester aktif.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      aturan: 'src/apps/waka-kurikulum/akses/semesterSusun.js',
      ruang: 'src/apps/waka-kurikulum/akses/RuangSemester.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `const daftar = new Map(); let n = 0;
          export default {
            get: async () => ({ data: { data: [] } }),
            interceptors: { request: { use: (fn) => { daftar.set(++n, fn); return n; }, eject: (k) => { daftar.delete(k); } } },
            jalankan: (config) => [...daftar.values()].reduce((c, fn) => fn(c), config),
            jumlah: () => daftar.size,
          };`,
        'utils/klienKueri\\.js$': 'export const buatKlienKueri = () => ({ sendiri: true });',
        'CustomTextField(\\.jsx)?$': 'export default function CustomTextField() { return null; }',
      },
    },
  );
});

describe('rute yang diberi semester_id', () => {
  const api = '/api/v1/admin-sekolah';
  it('sesuai daftar kontrak', () => {
    const ya = [
      ['get', `${api}/jadwal-mapel?page=1`], ['post', `${api}/jadwal-mapel`], ['delete', `${api}/jadwal-mapel/x`],
      ['get', `${api}/jadwal-mapel/terpakai?kelas_id=1`], ['get', `${api}/guru-mapel?page=1`], ['post', `${api}/guru-mapel`],
      ['put', `${api}/guru-mapel/x`], ['get', `${api}/mata-pelajaran`], ['get', `${api}/mata-pelajaran/2/detail`],
      ['put', `${api}/mata-pelajaran/2`], ['put', `${api}/mata-pelajaran/2/offering/9`], ['get', `${api}/dropdown/mapel`],
      ['get', `${api}/dropdown/offering?kelas_id=1`], ['get', `${api}/dropdown/guru-mapel`], ['get', `${api}/dropdown/hari/tersedia?kelas_id=1`],
    ];
    const tidak = [
      ['delete', `${api}/guru-mapel/x`], ['delete', `${api}/mata-pelajaran/2/offering/9`], ['get', `${api}/waktu`],
      ['get', `${api}/dropdown/guru`], ['get', `${api}/dropdown/hari`], ['get', `${api}/dropdown/kelas`],
      ['get', '/api/v1/waka-kurikulum/referensi/semester'], ['get', `${api}/agenda-akademik`],
    ];
    for (const [metode, alamat] of ya) assert.equal(m.aturan.memakaiSemester(metode, alamat), true, `${metode} ${alamat}`);
    for (const [metode, alamat] of tidak) assert.equal(m.aturan.memakaiSemester(metode, alamat), false, `${metode} ${alamat}`);
  });

  it('hanya semester sesudah yang aktif yang bisa dipilih', () => {
    const s = (id, mulai, aktif = false) => ({ id, label: id, is_aktif: aktif, tanggal_mulai: mulai });
    const hasil = m.aturan.semesterBerikutnya([s('lalu', '2025-07-14'), s('aktif', '2026-01-05', true), s('depan', '2026-07-13')]);
    assert.deepEqual(hasil.map((x) => x.id), ['depan']);
    assert.deepEqual(m.aturan.semesterBerikutnya(undefined), []);
  });
});

describe('RuangSemester', () => {
  const DAFTAR = [
    { id: 'a', label: 'Ganjil', is_aktif: true, tanggal_mulai: '2026-07-13' },
    { id: 'b', label: 'Genap', is_aktif: false, tanggal_mulai: '2027-01-04' },
  ];
  const utama = { utama: true };
  const pasang = (kunci) => {
    const tujuan = [];
    globalThis.__uji = {
      queryClient: utama,
      navigate: (jalur) => tujuan.push(jalur),
      useQuery: (opsi) => ({ data: opsi.enabled ? DAFTAR : undefined }),
    };
    let pohon;
    const r = renderDangkal(() => { pohon = m.ruang.default({ kunci, userId: 7, children: 'isi' }); return pohon; });
    const pilih = (nilai) => { cariNama(pohon, 'CustomTextField').props.onChange({ target: { value: nilai } }); r.render(); };
    return { pohon: () => pohon, pilih, tujuan, bongkar: r.bongkar };
  };

  it('layar tanpa semester: tidak ada pemilih, simpanan utama', () => {
    const layar = pasang('waktu');
    assert.equal(cariNama(layar.pohon(), 'CustomTextField'), null);
    assert.equal(cariNama(layar.pohon(), 'QueryClientProvider').props.client, utama);
  });

  it('memilih semester berikutnya: simpanan sendiri, kembali ke daftar; semester aktif memakai simpanan utama', () => {
    const layar = pasang('jadwal-mapel');
    layar.pilih('b');
    assert.deepEqual(layar.tujuan, ['/dashboard/waka-kurikulum/jadwal-mapel']);
    assert.notEqual(cariNama(layar.pohon(), 'QueryClientProvider').props.client, utama);
    layar.pilih('');
    assert.equal(cariNama(layar.pohon(), 'QueryClientProvider').props.client, utama);
  });

  it('pemasang parameter: dipasang dan bisa dilepas', () => {
    const daftar = [];
    const klien = { interceptors: { request: { use: (fn) => { daftar.push(fn); return 0; }, eject: () => { daftar.length = 0; } } } };
    const lepas = m.aturan.pasangSemester(klien, 'b');
    assert.deepEqual(daftar[0]({ method: 'get', url: '/api/v1/admin-sekolah/jadwal-mapel', params: { a: 1 } }).params, { a: 1, semester_id: 'b' });
    assert.equal(daftar[0]({ method: 'get', url: '/api/v1/admin-sekolah/waktu' }).params, undefined);
    lepas();
    assert.equal(daftar.length, 0);
  });
});
