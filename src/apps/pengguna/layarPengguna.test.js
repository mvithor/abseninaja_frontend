// Lima daftar menu Pengguna: tombol Edit dan "Atur ulang sandi" di tabel membuka dialog yang benar untuk akun baris itu.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const VIEWS = 'src/views/apps/admin-sekolah';
const TABEL = 'src/apps/admin-sekolah';

const AKUN = { userId: 17, name: 'Budi Santoso', email: 'budi@sekolah.sch.id' };
const BARIS_PEGAWAI = { AkunPegawai: { id: 17, name: AKUN.name, email: AKUN.email } };
const BARIS_DATAR = { user_id: 17, name: AKUN.name, email: AKUN.email };

const LAYAR = {
  guru: { layar: `${VIEWS}/user-guru/UserGuruList.jsx`, tabel: `${TABEL}/user-guru/list/UserGuruTable.jsx`, nama: 'UserGuruTable', prop: 'userGuru', baris: BARIS_PEGAWAI, kunci: 'userGuru' },
  staf: { layar: `${VIEWS}/user-staf/UserStafList.jsx`, tabel: `${TABEL}/user-staf/List/UserStafTable.jsx`, nama: 'UserStafTable', prop: 'userStaf', baris: BARIS_PEGAWAI, kunci: 'userStaf' },
  siswa: { layar: `${VIEWS}/user-siswa/UserSiswaList.jsx`, tabel: `${TABEL}/user-siswa/list/UserSiswaTable.jsx`, nama: 'UserSiswaTable', prop: 'userSiswa', baris: BARIS_DATAR, kunci: 'userSiswa' },
  wali: { layar: `${VIEWS}/user-wali-siswa/UserWaliSiswaList.jsx`, tabel: `${TABEL}/user-wali-siswa/list/UserWaliSiswaTable.jsx`, nama: 'UserWaliSiswaTable', prop: 'userWaliSiswa', baris: BARIS_DATAR, kunci: 'userWaliSiswa' },
  admin: { layar: `${VIEWS}/user-admin/UserAdminList.jsx`, tabel: `${TABEL}/user-admin/List/UserAdminTable.jsx`, nama: 'UserAdminTable', prop: 'userAdmin', baris: BARIS_DATAR, kunci: 'userAdmin' },
};

let m;
before(async () => {
  m = await muatModulUji(
    Object.fromEntries(Object.entries(LAYAR).flatMap(([jenis, l]) => [[`${jenis}Layar`, l.layar], [`${jenis}Tabel`, l.tabel]])),
    { tiruan: { 'utils/axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }) };' } },
  );
});

for (const [jenis, l] of Object.entries(LAYAR)) {
  describe(`menu Pengguna ${jenis}`, () => {
    it('tombol Edit dan Atur ulang sandi di baris tabel membawa akun baris itu', () => {
      globalThis.__uji = {};
      const dipanggil = [];
      const pohon = renderDangkal(m[`${jenis}Tabel`].default, {
        [l.prop]: [l.baris], page: 0, rowsPerPage: 5, totalCount: 1,
        handleEdit: (a) => dipanggil.push(['ubah', a]),
        handleAturSandi: (a) => dipanggil.push(['sandi', a]),
        handleDelete: () => {}, handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
        isLoading: false, isError: false,
      }).render();
      const tombol = (pola) => cariSemua(pohon, (el, n) => n === 'IconButton' && pola.test(el.props['aria-label'] ?? ''));
      const [ubah] = tombol(/^Edit /);
      const [sandi] = tombol(/^Atur ulang sandi /);
      assert.ok(ubah && sandi, 'kedua tombol harus ada');
      ubah.props.onClick();
      sandi.props.onClick();
      assert.deepEqual(dipanggil, [['ubah', AKUN], ['sandi', AKUN]]);
    });

    it('layar membuka dialog yang diminta, menutupnya, dan menyegarkan data sesudah ubah', () => {
      const dibuang = [];
      const disegarkan = [];
      globalThis.__uji = {
        useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
        useMutation: () => ({ mutate: () => {}, isPending: false }),
        queryClient: {
          invalidateQueries: ({ queryKey }) => disegarkan.push(queryKey[0]),
          removeQueries: ({ queryKey }) => dibuang.push(queryKey[0]),
        },
      };
      const layar = renderDangkal(m[`${jenis}Layar`].default);
      const tabel = () => cariNama(layar.render(), l.nama).props;
      const dialog = () => cariNama(layar.render(), 'DialogAksiPengguna').props;

      assert.equal(dialog().aksi, null);
      tabel().handleEdit(AKUN);
      assert.deepEqual(dialog().aksi, { jenis: 'ubah', akun: AKUN });
      dialog().onTutup();
      assert.equal(dialog().aksi, null);
      tabel().handleAturSandi(AKUN);
      assert.deepEqual(dialog().aksi, { jenis: 'sandi', akun: AKUN });

      dialog().onBerhasil('Sandi diatur ulang.', 'sandi');
      assert.equal(cariNama(layar.render(), 'Alerts').props.success, 'Sandi diatur ulang.');
      assert.deepEqual(disegarkan, []);

      dialog().onBerhasil('Pengguna diperbarui.', 'ubah');
      assert.ok(disegarkan.includes(l.kunci), `daftar ${l.kunci} disegarkan`);
      // Form ubah pegawai, murid, dan wali mengirim email: salinan lama tidak boleh tersisa di cache.
      for (const kunci of ['PegawaiGuru', 'PegawaiStaf', 'siswa', 'wali-siswa']) assert.ok(dibuang.includes(kunci), kunci);
    });
  });
}
