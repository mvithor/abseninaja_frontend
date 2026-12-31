// R-L3: petunjuk "percobaan sebelumnya" tidak terbawa ke entri wali berikutnya.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let opsiMutasi;

before(async () => {
  m = await muatModulUji({
    kunci: 'src/utils/hasilTidakPasti.js',
    form: 'src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaForm.jsx',
    wali: 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default {};',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false });',
    },
  });
});

test('petunjuk tampil sesudah hasil belum pasti, hilang untuk wali berikutnya', () => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data: [] }),
    useMutation: (opsi) => { opsiMutasi = opsi; return { mutate: () => {}, isPending: false }; },
  };
  const r = renderDangkal(m.form.default, {});
  const adaPetunjuk = () => cariSemua(r.render(), (el) => teksPohon(el).includes('Percobaan sebelumnya')).length > 0;
  const emailTerpakai = () => opsiMutasi.onError(
    { response: { status: 400, data: { msg: 'Surel ini sudah terdaftar.', code: 'EMAIL_SUDAH_DIGUNAKAN' } } }, { name: 'Ani' }, opsiMutasi.onMutate(),
  );

  opsiMutasi.onError(new Error('Network Error'), { name: 'Ani' }, opsiMutasi.onMutate());
  r.render();
  m.kunci.penyimpanKunciHasilTidakPasti.lepas(m.wali.KUNCI_TAMBAH_WALI);
  r.render();
  emailTerpakai();
  assert.equal(adaPetunjuk(), true);

  r.render();
  opsiMutasi.onSuccess({ msg: 'ok', data: { link_aktivasi: 'https://contoh.test/a' } }, {}, opsiMutasi.onMutate());
  const tambahLain = cariSemua(r.render(), (el) => el.props.children === 'Tambah Wali Lain')[0];
  tambahLain.props.onClick();
  r.render();
  emailTerpakai();
  assert.equal(adaPetunjuk(), false);
});
