// R-M2: tombol terkunci tanpa putaran pemuatan; sesudah muat ulang terlihat apakah perubahan tersimpan,
// tanpa menimpa isian. Juga menjaga bahwa muat ulang memakai kueri detail yang aktif (mutan N6).
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const ID = '33333333-4444-4555-8666-777777777777';
const SISWA = '11111111-2222-4333-8444-555555555555';
const POTRET = Object.freeze({
  id: ID, name: 'Ibu Ani', siswa_id: SISWA, nama_siswa: 'Budi', hubungan: 'Ibu', pekerjaan: 'Guru',
  nomor_telepon: '081200000001', alamat: 'Jalan Lama', is_wali_utama: false,
});

let m;
let queryClient;
let opsiMutasi;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    halaman: 'src/views/apps/admin-sekolah/data-wali-siswa/WaliSiswaEdit.jsx',
    form: 'src/apps/admin-sekolah/data-wali-siswa/Edit/WaliSiswaEditForm.jsx',
    wali: 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
      'usePotretFormEdit$': 'export default () => globalThis.__uji.potret;',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  queryClient = new m.rq.QueryClient();
  globalThis.__uji = {
    queryClient,
    params: { id: ID },
    potret: { status: 'siap', potret: { id: ID, versi: 1, data: POTRET } },
    useQuery: () => ({ data: [], isLoading: false }),
    useMutation: (opsi) => { opsiMutasi = opsi; return { mutate: () => {}, isPending: false }; },
  };
});

const pasangHalaman = () => {
  const luar = renderDangkal(m.halaman.default, {});
  const isi = cariSemua(luar.render(), (_el, n) => n === 'IsiFormEditWali')[0];
  const r = renderDangkal(isi.type, isi.props);
  const ambil = (nama) => cariSemua(r.render(), (_el, n) => n === nama)[0];
  return { r, ambil, form: () => ambil('WalisSiswaEditForm') };
};

const gagalBelumPasti = (dikirim) => opsiMutasi.onError(
  { response: { status: 500, data: {} } }, dikirim, opsiMutasi.onMutate(),
);

const jalankanMuatUlang = async (dataServer) => {
  const pengamat = new m.rq.QueryObserver(queryClient, {
    queryKey: ['wali-siswa', ID], queryFn: async () => dataServer, retry: false,
  });
  const berhenti = pengamat.subscribe(() => {});
  await new Promise((selesai) => { setTimeout(selesai, 5); });
  return berhenti;
};

for (const [judul, dataServer, harapan] of [
  ['sudah tersimpan', { ...POTRET, nomor_telepon: '081299999999' }, /sudah tersimpan/],
  ['belum tersimpan', POTRET, /berbeda dari isian/],
]) {
  test(`muat ulang lewat kueri detail: ${judul}, isian tidak berubah`, async () => {
    const { ambil, form } = pasangHalaman();
    form().props.handleChange({ target: { name: 'nomor_telepon', value: '081299999999' } });
    const dikirim = m.wali.bangunPayloadUbahWali(form().props.waliSiswaData);
    gagalBelumPasti(dikirim);
    assert.equal(form().props.terkunciHasil, true);
    assert.equal(form().props.isSubmitting, false);

    const berhenti = await jalankanMuatUlang(dataServer);
    await ambil('PanelHasilTidakPasti').props.onMuatUlang();
    assert.equal(ambil('PanelHasilTidakPasti').props.entri, null, 'kunci terbuka lewat kueri detail aktif');
    assert.equal(form().props.terkunciHasil, false);
    assert.equal(form().props.waliSiswaData.nomor_telepon, '081299999999');

    const catatan = ambil('CatatanSesudahMuatUlang');
    const teks = cariSemua(catatan.props.children, (el) => el.props.variant === 'body2')
      .map((el) => el.props.children).join(' ');
    assert.match(teks, harapan);
    if (judul === 'belum tersimpan') assert.match(teks, /Nomor Telepon: di server 081200000001, dikirim 081299999999\./);

    // Menyimpan lagi menghapus keterangan.
    form().props.handleSubmit({ preventDefault: () => {} });
    assert.equal(ambil('CatatanSesudahMuatUlang').props.catatan, null);
    berhenti();
    queryClient.clear();
  });
}

const tombol = (props) => {
  globalThis.__uji.useQuery = () => ({ data: [], isLoading: false });
  const r = renderDangkal(m.form.default, {
    waliSiswaData: POTRET, handleChange: () => {}, handleSubmit: () => {}, handleCancel: () => {},
    setWaliSiswaData: () => {}, ...props,
  });
  const pohon = r.render();
  return {
    kirim: cariSemua(pohon, (_el, n) => n === 'SubmitButton')[0],
    diam: cariSemua(pohon, (el, n) => n === 'Button' && el.props.disabled)[0],
    nama: cariSemua(pohon, (el) => el.props.id === 'name')[0],
  };
};

test('tombol Simpan: terkunci hasil belum pasti tanpa putaran; sedang mengirim berputar', () => {
  const terkunci = tombol({ terkunciHasil: true });
  assert.equal(terkunci.kirim, undefined);
  assert.ok(terkunci.diam);
  assert.equal(terkunci.nama.props.disabled, true);
  const kirim = tombol({ isSubmitting: true });
  assert.equal(kirim.kirim.props.isLoading, true);
  const biasa = tombol({});
  assert.equal(biasa.kirim.props.isLoading, false);
  assert.equal(biasa.nama.props.disabled, false);
});

test('bandingkanUbahWali: 62 sama dengan 0, bidang tidak dikirim diabaikan, pengosongan diterangkan', () => {
  const { bandingkanUbahWali, teksPerbandinganUbahWali } = m.wali;
  assert.equal(bandingkanUbahWali({ nomor_telepon: '6281200000001', name: 'Ibu Ani' }, POTRET).sama, true);
  assert.equal(bandingkanUbahWali({ is_wali_utama: false }, POTRET).sama, true);
  const kosong = bandingkanUbahWali({ alamat: null, hubungan: 'wali_lainnya', siswa_id: 'z' }, POTRET);
  assert.deepEqual(kosong.beda.map((b) => b.label), ['Nama Murid', 'Hubungan Keluarga', 'Alamat']);
  const rincian = teksPerbandinganUbahWali(kosong).rincian.join(' ');
  assert.match(rincian, /Hubungan Keluarga: di server Ibu, dikirim Wali Lainnya\./);
  assert.match(rincian, /Alamat: di server Jalan Lama, dikirim \(kosong\)\. Server tidak mengosongkan isian ini\./);
  assert.match(rincian, /Nama Murid: di server Budi, dikirim murid lain/);
  assert.equal(bandingkanUbahWali(undefined, POTRET), null);
  assert.match(teksPerbandinganUbahWali(null).ringkasan, /tidak dapat dibandingkan/);
});
