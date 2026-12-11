// Pada semester baru dan saat libur semester detail ekskul datang tanpa pembina (kontrak backend 32.5): formulir
// ubah tetap jalan, menjelaskan bahwa pembina perlu dipilih lagi, dan tidak mengirim daftar kosong.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    layar: 'src/views/apps/admin-sekolah/ekskul/EkskulEdit.jsx',
    form: 'src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default {};',
      '(^|/)usePotretFormEdit$': 'export default () => globalThis.__uji.potret;',
    },
  });
});

const TANPA_PEMBINA = {
  id: 'e-1', nama_ekskul: 'Pramuka', deskripsi: 'Kepramukaan', logo_url: '', pembina_ids: [], pembinaTerpilih: [],
};

function bukaLayar(detail = TANPA_PEMBINA) {
  const kirim = [];
  globalThis.__uji = {
    state: { user: {} },
    params: { id: detail.id },
    queryClient: {},
    potret: { potret: { id: detail.id, versi: 1, data: detail } },
    useQuery: () => ({ data: [{ id: 7, nama: 'Bu Ani' }], isLoading: false, isError: false }),
    useMutation: () => ({ mutate: (isi) => kirim.push(isi), isPending: false, isSuccess: false }),
  };
  const isi = cariNama(renderDangkal(m.layar.default).render(), 'IsiEkskulEdit');
  const layar = renderDangkal(isi.type, isi.props);
  const form = () => cariNama(layar.render(), 'EkskulEditForm');
  return { kirim, form, simpan: () => form().props.handleSubmit({ preventDefault: () => {} }) };
}

const keterangan = (props) => {
  const pohon = renderDangkal(m.form.default, {
    handleChange: () => {}, handleSubmit: () => {}, handleCancel: () => {}, isLoading: false,
    onPembinaChange: () => {}, onLogoChange: () => {}, ...props,
  }).render();
  return cariSemua(pohon, (_e, n) => n === 'Alert').map((a) => [a.props.severity, teksPohon(a)]);
};

describe('formulir ubah ekskul tanpa pembina semester aktif', () => {
  it('menampilkan keterangan menetap bahwa pembina semester aktif perlu dipilih lagi', () => {
    const [[jenis, teks]] = keterangan({ ekskulData: { ...TANPA_PEMBINA } });
    assert.equal(jenis, 'info');
    assert.match(teks, /Belum ada pembina untuk semester aktif/);
    assert.match(teks, /perlu dipilih lagi/);
    assert.match(teks, /semester sebelumnya tetap tersimpan/);
    assert.doesNotMatch(teks, /\banda\b/i);
  });

  it('tanpa keterangan bila pembina sudah ada', () => {
    assert.deepEqual(keterangan({ ekskulData: { pembinaTerpilih: [{ id: 7, nama: 'Bu Ani' }] } }), []);
  });

  it('Simpan tanpa pembina tidak mengirim apa pun dan keterangannya menjadi galat', () => {
    const l = bukaLayar();
    assert.deepEqual(l.form().props.ekskulData.pembinaTerpilih, []);
    assert.equal(l.form().props.pembinaWajib, false);
    l.simpan();
    assert.deepEqual(l.kirim, []);
    assert.equal(l.form().props.pembinaWajib, true);
    assert.equal(keterangan({ ekskulData: TANPA_PEMBINA, pembinaWajib: true })[0][0], 'error');
  });

  it('sesudah pembina dipilih lagi, kiriman hanya berisi pembina terpilih', () => {
    const l = bukaLayar();
    l.simpan();
    l.form().props.onPembinaChange([{ id: 7, nama: 'Bu Ani' }]);
    l.simpan();
    assert.equal(l.kirim.length, 1);
    assert.deepEqual(l.kirim[0].pembina_ids, [7]);
  });

  it('detail libur semester tanpa bidang pembina tidak melempar galat', () => {
    const l = bukaLayar({ id: 'e-2', nama_ekskul: 'PMR' });
    assert.deepEqual(l.form().props.ekskulData.pembinaTerpilih, []);
    assert.doesNotThrow(() => l.simpan());
    assert.deepEqual(l.kirim, []);
  });
});
