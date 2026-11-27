// R-H2: nama berisi spasi saja ditolak sebelum kirim, dan kueri pemeriksa kunci selalu dapat dijalankan.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
let terkirim;

before(async () => {
  m = await muatModulUji({
    kunci: 'src/utils/hasilTidakPasti.js',
    tambahMurid: 'src/apps/admin-sekolah/data-siswa/Add/SiswaForm.jsx',
    tambahWali: 'src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaForm.jsx',
    ubahWali: 'src/views/apps/admin-sekolah/data-wali-siswa/WaliSiswaEdit.jsx',
    murid: 'src/apps/admin-sekolah/data-siswa/Add/tambahSiswaHelper.js',
    wali: 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false });',
      'usePotretFormEdit$': 'export default () => globalThis.__uji.potret;',
    },
  });
});

beforeEach(() => {
  terkirim = [];
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {}, getQueryData: () => undefined },
    useQuery: () => ({ data: [], status: 'success', isError: false }),
    useMutation: () => ({ mutate: (v) => terkirim.push(v), isPending: false }),
    params: { id: '33333333-4444-4555-8666-777777777777' },
    potret: {
      status: 'siap',
      potret: { id: 'x', versi: 1, data: { id: 'x', name: 'Ibu Ani', siswa_id: 'y' } },
    },
  };
});

const isi = (r, id, nilai) => cariSemua(r.render(), (el) => el.props.id === id)[0]
  .props.onChange({ target: { name: id, value: nilai } });
const kirim = (r) => cariSemua(r.render(), (el) => el.props.component === 'form')[0]
  .props.onSubmit({ preventDefault: () => {} });
const adaTeks = (r, teks) => cariSemua(r.render(), (el) => el.props.children === teks || [el.props.children].flat().includes(teks)).length > 0;

for (const [judul, ambil, pesan] of [
  ['tambah murid', () => m.tambahMurid.default, () => m.murid.PESAN_NAMA_MURID_KOSONG],
  ['tambah wali', () => m.tambahWali.default, () => m.wali.PESAN_NAMA_WALI_KOSONG],
]) {
  test(`${judul}: nama spasi saja tidak dikirim dan pesannya tampil; nama terisi dikirim terpangkas`, () => {
    const r = renderDangkal(ambil(), {});
    isi(r, 'name', '   ');
    kirim(r);
    assert.equal(terkirim.length, 0);
    assert.equal(adaTeks(r, pesan()), true);
    isi(r, 'name', '  Budi Santoso ');
    kirim(r);
    assert.equal(terkirim.length, 1);
    assert.equal(terkirim[0].name, 'Budi Santoso');
  });
}

test('ubah wali: nama spasi saja tidak dikirim (server lama akan diam-diam mempertahankan nama lama)', () => {
  const luar = renderDangkal(m.ubahWali.default, {});
  const isiForm = cariSemua(luar.render(), (_el, nama) => nama === 'IsiFormEditWali')[0];
  const r = renderDangkal(isiForm.type, isiForm.props);
  const form = () => cariSemua(r.render(), (_el, nama) => nama === 'WalisSiswaEditForm')[0];
  form().props.handleChange({ target: { name: 'name', value: '   ' } });
  form().props.handleSubmit({ preventDefault: () => {} });
  assert.equal(terkirim.length, 0);
  assert.equal(adaTeks(r, m.wali.PESAN_NAMA_WALI_KOSONG), true);
});

test('kueri pemeriksa selalu ada, juga untuk nama kosong atau spasi saja', () => {
  for (const nama of ['', '   ', undefined, null]) {
    assert.equal(
      m.murid.kueriPeriksaMuridTersimpan(nama).url,
      '/api/v1/admin-sekolah/siswa?page=1&limit=10&sort_by=created_at&sort_order=desc',
    );
    assert.equal(m.wali.kueriPeriksaWaliTersimpan(nama).url, '/api/v1/admin-sekolah/wali-siswa?page=1&limit=10');
  }
});

test('komponen pemeriksa pada panel menjalankan kueri walau nama yang tersimpan kosong', () => {
  for (const [Form, kunci, namaPemeriksa] of [
    [m.tambahMurid.default, m.murid.KUNCI_TAMBAH_MURID, 'PeriksaMuridTersimpan'],
    [m.tambahWali.default, m.wali.KUNCI_TAMBAH_WALI, 'PeriksaWaliTersimpan'],
  ]) {
    m.kunci.penyimpanKunciHasilTidakPasti.pasang(kunci, { pesan: 'x', konteks: { nama: '' } });
    const r = renderDangkal(Form, {});
    const pemeriksa = cariSemua(r.render(), (_el, nama) => nama === namaPemeriksa)[0];
    const opsi = [];
    globalThis.__uji.useQuery = (o) => { opsi.push(o); return { data: [], status: 'success' }; };
    renderDangkal(pemeriksa.type, pemeriksa.props);
    assert.notEqual(opsi[0].enabled, false, namaPemeriksa);
  }
});
