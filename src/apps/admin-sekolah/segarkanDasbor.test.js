// Sesudah Jadwal Mapel, Hari, atau data guru ditulis, Dasbor Admin dan Sesi Mengajar tidak boleh menampilkan data basi.
// Setiap jalur tulis dijalankan lewat komponennya sendiri; yang diperiksa kunci kueri yang ditandai basi.
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/query-core';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { muatUlangAngkaDasbor, muatUlangDasborGuru } from './kunciAngkaDasbor.js';

const ANGKA = [['dasbor', 'ringkasan'], ['dasbor', 'kehadiran'], ['dasbor', 'peta'], ['sesi-mengajar']];
const GURU = [...ANGKA, ['jumlahGuru']];

const VIEWS = 'src/views/apps/admin-sekolah';
const APPS = 'src/apps/admin-sekolah';

let mod;
before(async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  mod = await muatModulUji({
    jadwalTambah: `${APPS}/jadwal-mapel/Add/JadwalMapelForm.jsx`,
    jadwalUbah: `${VIEWS}/jadwal-mapel/JadwalMapelEdit.jsx`,
    jadwalDaftar: `${VIEWS}/jadwal-mapel/JadwalMapelList.jsx`,
    hariTambah: `${APPS}/Hari/Add/HariForm.jsx`,
    hariUbah: `${VIEWS}/hari/HariEdit.jsx`,
    hariDaftar: `${VIEWS}/hari/HariList.jsx`,
    guruTambah: `${APPS}/data-guru/Add/PegawaiGuruForm.jsx`,
    guruImpor: `${APPS}/data-guru/Add/PegawaiGuruImportForm.jsx`,
    guruUbah: `${VIEWS}/data-guru/PegawaiGuruEdit.jsx`,
    guruDaftar: `${VIEWS}/data-guru/PegawaiGuruList.jsx`,
    stafUbah: `${VIEWS}/data-staf/PegawaiStafEdit.jsx`,
    akunGuruDaftar: `${VIEWS}/user-guru/UserGuruList.jsx`,
    nonaktifDaftar: `${VIEWS}/pegawai-nonaktif/PegawaiNonaktifList.jsx`,
    nonaktifkan: 'src/apps/pegawai-status/useNonaktifkanPegawai.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: [] } }) };',
      'utils/unggah$': 'export const kirimUnggah = async () => globalThis.__jawabanImpor;',
    },
  });
});
after(() => mock.timers.reset());

describe('jalur tulis menyegarkan dasbor dan sesi', () => {
  let dibatalkan;
  let mutasi;
  beforeEach(() => {
    dibatalkan = [];
    mutasi = [];
    globalThis.__uji = {
      state: { user: { userId: 'u1', sekolahId: 's1' }, customizer: {} },
      params: { id: '1' },
      queryClient: {
        invalidateQueries: ({ queryKey }) => { dibatalkan.push(queryKey); return Promise.resolve(); },
        removeQueries() {},
      },
      useQuery: () => ({ data: undefined, isLoading: false, isFetching: false, isError: false }),
      useMutation: (opsi) => { mutasi.push(opsi); return { mutate() {}, isPending: false }; },
    };
  });

  const kena = (kunci) => dibatalkan.some((k) => JSON.stringify(k) === JSON.stringify(kunci));
  const pastikan = (daftar) => { for (const kunci of daftar) assert.ok(kena(kunci), `${JSON.stringify(kunci)} tidak disegarkan`); };
  const PROP = { setSuccess() {}, setError() {} };
  const JAWABAN = { msg: 'ok', data: { msg: 'ok' } };

  /** Gambar komponennya, lalu jalankan `onSuccess` mutasi ke-`urut`. */
  const berhasil = (komponen, urut = 0) => {
    renderDangkal(komponen, PROP).render();
    mutasi[urut].onSuccess(JAWABAN, { id: '1', nama: 'x' });
  };

  for (const [judul, nama] of [
    ['tambah jadwal mapel', 'jadwalTambah'], ['ubah jadwal mapel', 'jadwalUbah'], ['hapus jadwal mapel', 'jadwalDaftar'],
    ['tambah hari', 'hariTambah'], ['ubah hari', 'hariUbah'], ['hapus hari', 'hariDaftar'],
  ]) {
    it(judul, () => {
      berhasil(mod[nama].default);
      pastikan(ANGKA);
    });
  }

  for (const [judul, nama] of [
    ['tambah guru', 'guruTambah'], ['ubah guru', 'guruUbah'], ['hapus guru', 'guruDaftar'], ['hapus akun guru', 'akunGuruDaftar'],
    ['aktifkan pegawai', 'nonaktifDaftar'],
  ]) {
    it(judul, () => {
      berhasil(mod[nama].default);
      pastikan(GURU);
    });
  }

  it('nonaktifkan pegawai (daftar guru dan staf)', () => {
    const hook = mod.nonaktifkan.default;
    renderDangkal(function Pemakai() { hook({ onHasil() {} }); return null; }).render();
    mutasi[0].onSuccess({ msg: 'ok', data: {} });
    pastikan(GURU);
  });

  it('cabut sesi pegawai yang sudah nonaktif tidak mengubah data, jadi tidak menyegarkan apa pun', () => {
    berhasil(mod.nonaktifDaftar.default, 1);
    assert.deepEqual(dibatalkan, []);
  });

  // Kategori pegawai dapat diubah di sini, jadi jumlah guru ikut berubah.
  it('ubah pegawai staf', () => {
    renderDangkal(mod.stafUbah.default, PROP).render();
    mutasi[0].onSuccess({ data: { msg: 'ok', data: {} } });
    pastikan(GURU);
  });

  // Hasil unggah tidak pasti: datanya mungkin sudah tersimpan di server.
  for (const [judul, tombol] of [['Periksa Daftar', 'onPeriksaDaftar'], ['Muat Ulang', 'onMuatUlang']]) {
    it(`impor guru hasil tidak pasti: ${judul}`, async () => {
      Object.assign(globalThis.__uji.queryClient, { getQueryCache: () => ({ findAll: () => [] }), refetchQueries: async () => {} });
      const pohon = renderDangkal(mod.guruImpor.default, PROP).render();
      const [status] = cariSemua(pohon, (_el, n) => n === 'AlertStatusUnggah');
      // "Muat Ulang" tetap menolak karena daftarnya tidak sedang tampil; itu perilaku lama.
      await Promise.resolve(status.props[tombol]()).catch(() => {});
      pastikan(GURU);
    });
  }

  it('impor guru', async () => {
    globalThis.__jawabanImpor = { data: { berhasil: 2, gagal: 0 } };
    const layar = renderDangkal(mod.guruImpor.default, PROP);
    const masukan = cariSemua(layar.render(), (el) => el.props.type === 'file')[0];
    masukan.props.onChange({ target: { files: [{ name: 'guru.xlsx', size: 1000, type: '' }], value: '' } });
    const kirim = cariSemua(layar.render(), (el) => typeof el.props.onClick === 'function' && /Import/.test(teksPohon(el)));
    await kirim.at(-1).props.onClick({ preventDefault() {} });
    pastikan(GURU);
  });
});

describe('helper penyegaran dasbor', () => {
  it('menandai basi tanpa meminta ulang kueri yang tidak sedang dipakai', async () => {
    const klien = new QueryClient();
    const diminta = [];
    const daftarKunci = [
      ['dasbor', 'ringkasan', 'h'], ['dasbor', 'kehadiran', 'h'], ['dasbor', 'peta', 'h'], ['jumlahGuru'],
      ['sesi-mengajar', 'u1', 's1', 'daftar', 'kini:h'],
    ];
    for (const queryKey of daftarKunci) klien.setQueryData(queryKey, 1);
    const aktif = ['dasbor', 'ringkasan', 'h'];
    for (const queryKey of daftarKunci) {
      klien.setQueryDefaults(queryKey, { queryFn: async () => { diminta.push(queryKey[0] + (queryKey[1] ?? '')); return 2; } });
    }
    const lepas = new QueryObserver(klien, { queryKey: aktif, staleTime: Infinity }).subscribe(() => {});

    muatUlangDasborGuru(klien);
    await Promise.resolve();

    for (const queryKey of daftarKunci.slice(1)) assert.equal(klien.getQueryState(queryKey).isInvalidated, true, String(queryKey));
    assert.deepEqual(diminta, ['dasborringkasan']);
    lepas();
    klien.clear();
  });

  it('perubahan jadwal dan hari tidak menyentuh hitungan guru', () => {
    const kunci = [];
    muatUlangAngkaDasbor({ invalidateQueries: ({ queryKey }) => kunci.push(queryKey) });
    assert.deepEqual(kunci, ANGKA);
  });
});
