// Semester berikutnya: hanya bila server menandainya, parameter hanya pada rute kontrak, simpanan kueri terpisah dari
// semester aktif, dan tiap tulisan memakai semester layar yang memulainya.
import { setImmediate } from 'node:timers';
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

// Klien axios sungguhan (interceptor asli) dengan adapter pencatat: tidak ada permintaan jaringan.
const terkirim = [];
const klienAxios = axios.create({
  adapter: async (config) => {
    terkirim.push({ metode: config.method, url: config.url, params: config.params });
    return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config };
  },
});
const V = 'src/views/apps/admin-sekolah';
const AP = 'src/apps/admin-sekolah';

let m;
before(async () => {
  globalThis.__klienUji = klienAxios;
  m = await muatModulUji(
    {
      aturan: 'src/apps/waka-kurikulum/akses/semesterSusun.js',
      ruang: 'src/apps/waka-kurikulum/akses/RuangSemester.jsx',
      jadwalDaftar: `${V}/jadwal-mapel/JadwalMapelList.jsx`,
      jadwalTambah: `${AP}/jadwal-mapel/Add/JadwalMapelForm.jsx`,
      jadwalUbah: `${V}/jadwal-mapel/JadwalMapelEdit.jsx`,
      guruTambah: `${AP}/guru-mapel/Add/GuruMapelForm.jsx`,
      guruUbah: `${V}/guru-mapel/GuruMapelEdit.jsx`,
      mapelTambah: `${AP}/mata-pelajaran/Add/MataPelajaranForm.jsx`,
      mapelUbah: `${V}/mata-pelajaran/MataPelajaranEdit.jsx`,
      mapelRincian: `${V}/mata-pelajaran/MataPelajaranDetail.jsx`,
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default globalThis.__klienUji;',
        'CustomSelect(\\.jsx)?$': 'export default function CustomSelect() { return null; }',
        'utils/klienKueri\\.js$': `import { QueryClient } from '@tanstack/react-query';
          export const buatKlienKueri = () => new QueryClient();`,
      },
    },
  );
});

const terpasang = [];
afterEach(() => { terpasang.splice(0).forEach((layar) => layar.bongkar()); terkirim.length = 0; });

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

const DAFTAR = [
  { id: 'a', label: 'Ganjil', is_aktif: true, tanggal_mulai: '2026-07-13' },
  { id: 'b', label: 'Genap', is_aktif: false, tanggal_mulai: '2027-01-04' },
];

/** Memasang RuangSemester; `pindah(kunci)` = berpindah layar lewat menu, ruang tetap terpasang. */
const pasangRuang = (kunci, { didukung = true } = {}) => {
  const tujuan = [];
  const diminta = [];
  const utama = new QueryClient();
  const uji = {
    queryClient: utama,
    navigate: (jalur) => tujuan.push(jalur),
    useQuery: (opsi) => { if (opsi.enabled) diminta.push(opsi.queryKey[0]); return { data: opsi.enabled ? DAFTAR : undefined }; },
  };
  globalThis.__uji = uji;
  let pohon;
  let props = { kunci, userId: 7, semesterDidukung: didukung, children: 'isi' };
  const r = renderDangkal(() => { pohon = m.ruang.default(props); return pohon; });
  const ulang = () => { globalThis.__uji = uji; r.render(); };
  // Penyedia konteks tidak bernama: elemen tanpa nama yang membawa `value`.
  const konteks = () => cariSemua(pohon, (el, n) => n === '' && 'value' in el.props)[0].props;
  const layar = {
    utama,
    tujuan,
    diminta,
    bongkar: r.bongkar,
    ulang,
    pemilih: () => cariNama(pohon, 'CustomSelect'),
    pilih: (nilai) => { layar.pemilih().props.onChange({ target: { value: nilai } }); ulang(); },
    pindah: (tujuanLayar) => { props = { ...props, kunci: tujuanLayar }; ulang(); },
    klien: () => cariNama(pohon, 'QueryClientProvider').props.client,
    konfig: () => konteks()?.value,
  };
  terpasang.push(layar);
  return layar;
};

/** Tulisan yang belum selesai pada sebuah simpanan; `selesaikan()` menuntaskannya. */
const tulisTertunda = (klien) => {
  let tuntas;
  const mutasi = klien.getMutationCache().build(klien, { mutationFn: () => new Promise((selesai) => { tuntas = selesai; }) });
  const janji = mutasi.execute();
  return { selesaikan: async () => { await new Promise((r) => { setImmediate(r); }); tuntas(); await janji; } };
};

describe('RuangSemester', () => {
  it('tanpa penanda server: tidak ada pemilih, tidak ada permintaan semester, tidak ada semester_id', async () => {
    const layar = pasangRuang('jadwal-mapel', { didukung: false });
    assert.equal(layar.pemilih(), null);
    assert.deepEqual(layar.diminta, []);
    assert.equal(layar.klien(), layar.utama);
    assert.equal(layar.konfig(), null);
    await klienAxios.get('/api/v1/admin-sekolah/jadwal-mapel');
    await klienAxios.post('/api/v1/admin-sekolah/jadwal-mapel', {});
    assert.deepEqual(terkirim.map((p) => p.params), [undefined, undefined]);
  });

  it('layar tanpa semester: tidak ada pemilih, simpanan utama', () => {
    const layar = pasangRuang('waktu');
    assert.equal(layar.pemilih(), null);
    assert.equal(layar.klien(), layar.utama);
  });

  it('memilih semester berikutnya: simpanan sendiri, kembali ke daftar; semester aktif memakai simpanan utama', async () => {
    const layar = pasangRuang('jadwal-mapel');
    layar.pilih('b');
    assert.deepEqual(layar.tujuan, ['/dashboard/waka-kurikulum/jadwal-mapel']);
    assert.notEqual(layar.klien(), layar.utama);
    await klienAxios.get('/api/v1/admin-sekolah/jadwal-mapel');
    assert.deepEqual(terkirim.at(-1).params, { semester_id: 'b' });
    layar.pilih('');
    assert.equal(layar.klien(), layar.utama);
    await klienAxios.get('/api/v1/admin-sekolah/jadwal-mapel');
    assert.equal(terkirim.at(-1).params, undefined);
  });

  for (const semester of ['', 'b']) {
    it(`tulisan tertunda di semester ${semester || 'aktif'}: pilihan terkunci sampai selesai`, async () => {
      const layar = pasangRuang('jadwal-mapel');
      if (semester) layar.pilih(semester);
      const lain = semester ? '' : 'b';
      const tulisan = tulisTertunda(layar.klien());
      const sebelum = layar.tujuan.length;
      // Sebelum tampilan sempat terkunci pun pilihan sudah ditolak.
      layar.pilih(lain);
      assert.equal(layar.pemilih().props.value, semester);
      assert.equal(layar.pemilih().props.disabled, true);
      assert.equal(layar.tujuan.length, sebelum);
      await tulisan.selesaikan();
      layar.ulang();
      assert.equal(layar.pemilih().props.disabled, false);
      layar.pilih(lain);
      assert.equal(layar.pemilih().props.value, lain);
    });
  }

  it('pindah layar lalu kembali: simpanan semester yang sama, tulisannya masih mengunci pilihan', async () => {
    const layar = pasangRuang('jadwal-mapel');
    layar.pilih('b');
    const klienSemester = layar.klien();
    const tulisan = tulisTertunda(klienSemester);
    layar.pindah('waktu');
    assert.equal(layar.klien(), layar.utama);
    layar.pindah('jadwal-mapel');
    assert.equal(layar.klien(), klienSemester);
    assert.equal(layar.pemilih().props.disabled, true);
    await tulisan.selesaikan();
    layar.ulang();
    assert.equal(layar.pemilih().props.disabled, false);
  });

  it('tulisan tanpa identitas semester ditolak, bukan masuk semester aktif', async () => {
    const layar = pasangRuang('jadwal-mapel');
    layar.pilih('b');
    await assert.rejects(klienAxios.post('/api/v1/admin-sekolah/jadwal-mapel', {}), /identitas semester/);
    assert.deepEqual(terkirim, []);
  });
});

const API = '/api/v1/admin-sekolah';
// Layar juga membaca dropdownnya sendiri: yang diperiksa hanya permintaan tulis.
const tulisanTerkirim = () => terkirim.filter((p) => p.metode !== 'get');
const TULISAN = [
  { nama: 'hapus jadwal', modul: 'jadwalDaftar', isi: 'j1', metode: 'delete', url: `${API}/jadwal-mapel/j1` },
  { nama: 'tambah jadwal', modul: 'jadwalTambah', isi: { jadwal: [] }, metode: 'post', url: `${API}/jadwal-mapel` },
  { nama: 'ubah jadwal', modul: 'jadwalUbah', isi: { body: {} }, metode: 'put', url: `${API}/jadwal-mapel/x1` },
  { nama: 'tambah guru mapel', modul: 'guruTambah', isi: {}, metode: 'post', url: `${API}/guru-mapel` },
  { nama: 'ubah guru mapel', modul: 'guruUbah', isi: {}, metode: 'put', url: `${API}/guru-mapel/x1` },
  { nama: 'tambah mata pelajaran', modul: 'mapelTambah', isi: {}, metode: 'post', url: `${API}/mata-pelajaran` },
  { nama: 'ubah mata pelajaran', modul: 'mapelUbah', isi: {}, metode: 'put', url: `${API}/mata-pelajaran/x1` },
  {
    nama: 'ubah kelas pengampu', modul: 'mapelRincian', ke: 1, isi: { mapelId: 'x1', offeringId: 'o1', kelas_id: 3 },
    metode: 'put', url: `${API}/mata-pelajaran/x1/offering/o1`,
  },
];

/** Memasang layar di bawah ruang semester `konfig`; mengembalikan mutationFn yang dibawa layar itu. */
const mulaiTindakan = ({ modul, ke = 0 }, konfig) => {
  const mutasi = [];
  globalThis.__uji = {
    konteks: konfig,
    params: { id: 'x1' },
    state: { user: { userId: 7 }, customizer: {} },
    queryClient: new QueryClient(),
    useQuery: () => ({ data: undefined, isError: false, refetch: () => {} }),
    useMutation: (opsi) => { mutasi.push(opsi); return { mutate: () => {}, isPending: false }; },
  };
  terpasang.push(renderDangkal(m[modul].default, { setSuccess: () => {}, setError: () => {} }));
  return mutasi[ke].mutationFn;
};

describe('operasi tertunda lalu pilihan berubah: semester tetap yang dipilih saat tindakan dimulai', () => {
  for (const tulisan of TULISAN) {
    it(tulisan.nama, async () => {
      for (const [awal, sesudah, harap] of [['b', '', { semester_id: 'b' }], ['', 'b', undefined]]) {
        const ruang = pasangRuang('jadwal-mapel');
        if (awal) ruang.pilih(awal);
        const kirim = mulaiTindakan(tulisan, ruang.konfig());
        // Permintaan belum diproses (mis. luring); pilihan di ruang sudah berbeda.
        if (awal) ruang.pindah('waktu');
        else ruang.pilih(sesudah);
        terkirim.length = 0;
        await kirim(tulisan.isi);
        const [dikirim, ...lebih] = tulisanTerkirim();
        assert.deepEqual(lebih, []);
        assert.equal(dikirim.metode, tulisan.metode);
        assert.equal(dikirim.url, tulisan.url);
        assert.deepEqual(dikirim.params, harap, `dimulai di "${awal || 'aktif'}"`);
        ruang.bongkar();
      }
    });
  }

  it('admin (di luar ruang semester): permintaan tanpa parameter tambahan', async () => {
    for (const tulisan of TULISAN) {
      terkirim.length = 0;
      await mulaiTindakan(tulisan, undefined)(tulisan.isi);
      assert.equal(tulisanTerkirim()[0].params, undefined, tulisan.nama);
    }
  });
});
