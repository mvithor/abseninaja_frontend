// R-M1: hasil pemeriksaan dan langkah pemulihan tetap terbaca sesudah muat ulang berhasil.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
let queryClient;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    catatan: 'src/components/alerts/CatatanSesudahMuatUlang.jsx',
    tambahMurid: 'src/apps/admin-sekolah/data-siswa/Add/SiswaForm.jsx',
    tambahWali: 'src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaForm.jsx',
    murid: 'src/apps/admin-sekolah/data-siswa/Add/tambahSiswaHelper.js',
    wali: 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false });',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  queryClient = new m.rq.QueryClient();
  globalThis.__uji = {
    queryClient,
    useQuery: () => ({ data: [], status: 'success', isError: false }),
    useMutation: (opsi) => {
      globalThis.__uji.opsiMutasi = opsi;
      return { mutate: () => {}, isPending: false };
    },
  };
});

const cari = (r, nama) => cariSemua(r.render(), (_el, n) => n === nama);

const KASUS = [
  {
    judul: 'tambah murid',
    form: () => m.tambahMurid.default,
    kunci: () => m.murid.KUNCI_TAMBAH_MURID,
    awalan: () => m.murid.AWALAN_KUERI_PERIKSA_MURID,
    kueri: (n) => m.murid.kueriPeriksaMuridTersimpan(n),
    pemeriksa: 'PeriksaMuridTersimpan',
    langkah: false,
  },
  {
    judul: 'tambah wali',
    form: () => m.tambahWali.default,
    kunci: () => m.wali.KUNCI_TAMBAH_WALI,
    awalan: () => m.wali.AWALAN_KUERI_PERIKSA_WALI,
    kueri: (n) => m.wali.kueriPeriksaWaliTersimpan(n),
    pemeriksa: 'PeriksaWaliTersimpan',
    langkah: true,
  },
];

for (const kasus of KASUS) {
  test(`${kasus.judul}: sesudah muat ulang berhasil, pemeriksaan tetap tampil sampai ditutup atau menyimpan lagi`, async () => {
    const penyimpan = m.kunci.penyimpanKunciHasilTidakPasti;
    penyimpan.pasang(kasus.kunci(), { pesan: 'belum pasti', konteks: { nama: 'Sinta' } });
    // Server masih gangguan pada pengambilan pertama, pulih saat tombol muat ulang ditekan.
    let pulih = false;
    const pengamat = new m.rq.QueryObserver(queryClient, {
      queryKey: kasus.kueri('Sinta').queryKey,
      queryFn: async () => { if (!pulih) throw new Error('500'); return []; },
      retry: false,
    });
    const berhenti = pengamat.subscribe(() => {});
    await new Promise((selesai) => { setTimeout(selesai, 10); });
    assert.equal(pengamat.getCurrentResult().isError, true);
    const r = renderDangkal(kasus.form(), {});
    assert.equal(cari(r, 'CatatanSesudahMuatUlang')[0].props.catatan, null);

    pulih = true;
    await cari(r, 'PanelHasilTidakPasti')[0].props.onMuatUlang();
    assert.equal(cari(r, 'PanelHasilTidakPasti')[0].props.entri, null);

    const catatan = () => cari(r, 'CatatanSesudahMuatUlang')[0];
    assert.deepEqual(catatan().props.catatan.konteks, { nama: 'Sinta' });
    const isiCatatan = cariSemua(catatan().props.children, () => true);
    const namaIsi = isiCatatan.map((el) => el.type.name);
    assert.ok(namaIsi.includes(kasus.pemeriksa));
    assert.equal(isiCatatan.find((el) => el.type.name === kasus.pemeriksa).props.nama, 'Sinta');
    assert.equal(namaIsi.includes('DaftarLangkah'), kasus.langkah);
    // Komponen catatan benar-benar merender isinya selama catatan ada.
    assert.notEqual(m.catatan.default(catatan().props), null);

    // Ditutup admin.
    catatan().props.onTutup();
    assert.equal(catatan().props.catatan, null);
    assert.equal(m.catatan.default(catatan().props), null);

    // Menyimpan lagi juga menghapusnya.
    penyimpan.pasangCatatan(kasus.kunci(), { konteks: { nama: 'Sinta' } });
    cariSemua(r.render(), (el) => el.props.id === 'name')[0].props.onChange({ target: { name: 'name', value: 'Sinta' } });
    cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
    assert.equal(catatan().props.catatan, null);
    berhenti();
    queryClient.clear();
  });
}

test('muat ulang gagal tidak membuat catatan; hasil belum pasti baru menggantikan catatan lama', async () => {
  const { buatPenyimpanKunci, muatUlangLaluBukaKunci, catatHasilMutasiPadaKunci } = m.kunci;
  const p = buatPenyimpanKunci();
  p.pasang('wali:tambah', { pesan: 'x', konteks: { nama: 'A' } });
  await muatUlangLaluBukaKunci({ penyimpan: p, kunci: 'wali:tambah', muatUlang: async () => { throw new Error('x'); } });
  assert.equal(p.ambilCatatan('wali:tambah'), null);
  await muatUlangLaluBukaKunci({ penyimpan: p, kunci: 'wali:tambah', muatUlang: async () => {} });
  assert.deepEqual(p.ambilCatatan('wali:tambah'), { konteks: { nama: 'A' } });
  catatHasilMutasiPadaKunci({ penyimpan: p, kunci: 'wali:tambah', hasilTidakPasti: true, pesan: 'y' });
  assert.equal(p.ambilCatatan('wali:tambah'), null);
  p.pasangCatatan('wali:tambah', {});
  catatHasilMutasiPadaKunci({ penyimpan: p, kunci: 'wali:tambah', hasilTidakPasti: false });
  assert.equal(p.ambilCatatan('wali:tambah'), null);
  p.pasangCatatan('wali:tambah', {});
  p.bersihkan();
  assert.equal(p.ambilCatatan('wali:tambah'), null);
});
