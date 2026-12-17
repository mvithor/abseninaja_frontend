// Tanggal lahir staf dikirim sebagai tanggal kalender ('YYYY-MM-DD'). Objek Date dari pemilih, bila dikirim apa adanya,
// menjadi '...T17:00:00.000Z' hari sebelumnya di WIB, dan kolom server (DATEONLY) bisa menyimpan hari yang salah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

process.env.TZ = 'Asia/Jakarta';

let m;
before(async () => {
  m = await muatModulUji({
    ubah: 'src/views/apps/admin-sekolah/data-staf/PegawaiStafEdit.jsx',
    tambah: 'src/apps/admin-sekolah/data-staf/Add/PegawaiStafForm.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default {};',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
    },
  });
});

/** Isi badan permintaan seperti yang sampai di server. */
const diKabel = (nilai) => JSON.parse(JSON.stringify(nilai));

const pasangUji = (useQuery) => {
  const terkirim = [];
  globalThis.__uji = {
    params: { id: '9' },
    queryClient: { invalidateQueries: () => {} },
    useQuery,
    useMutation: () => ({ mutate: (isi) => terkirim.push(diKabel(isi)), isPending: false }),
  };
  return terkirim;
};

const ubahStaf = (tersimpan, pilih) => {
  const data = { id: 9, user_id: 3, sekolah_id: 1, name: 'Staf', email: 'staf@uji.test', tanggal_lahir: tersimpan };
  const terkirim = pasangUji(() => ({ data, isLoading: false, isError: false }));
  const layar = renderDangkal(m.ubah.default);
  const form = () => cariNama(layar.render(), 'PegawaiStafEditForm').props;
  if (pilih !== undefined) form().handleChange({ target: { name: 'tanggal_lahir', value: pilih } });
  form().handleSubmit({ preventDefault: () => {} });
  return terkirim[0].data.tanggal_lahir;
};

const kirimStaf = (pilihan = [], isian = {}) => {
  const terkirim = pasangUji(() => ({ data: [], isError: false, refetch: () => {} }));
  const layar = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: () => {} });
  Object.entries(isian).forEach(([name, value]) => {
    cariSemua(layar.render(), (el) => el.props.name === name)[0].props.onChange({ target: { name, value } });
  });
  pilihan.forEach((pilih) => cariNama(layar.render(), 'PemilihTanggal').props.onChange(pilih));
  cariSemua(layar.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  return terkirim[0];
};

const tambahStaf = (...pilihan) => kirimStaf(pilihan).tanggal_lahir;

describe('tanggal lahir staf di WIB', () => {
  it('ubah: tanggal pilihan admin dikirim tanpa bergeser', () => {
    assert.equal(ubahStaf('1990-01-01', new Date(1990, 4, 5)), '1990-05-05');
  });

  it('ubah: tanggal yang tidak diubah admin tetap sama', () => {
    assert.equal(ubahStaf('1990-01-01'), '1990-01-01');
    assert.equal(ubahStaf(null), null);
  });

  it('ubah: tanggal yang dikosongkan atau belum lengkap dikirim kosong', () => {
    assert.equal(ubahStaf('1990-01-01', null), null);
    assert.equal(ubahStaf('1990-01-01', new Date(NaN)), null);
  });

  it('tambah: tanggal pilihan admin dikirim tanpa bergeser', () => {
    assert.equal(tambahStaf(new Date(1990, 4, 5)), '1990-05-05');
  });

  it('tambah: tanpa memilih tanggal, atau dikosongkan lagi, dikirim null (skema server menolak teks kosong)', () => {
    assert.equal(tambahStaf(), null);
    assert.equal(tambahStaf(new Date(1990, 4, 5), null), null);
    assert.equal(tambahStaf(new Date(NaN)), null);
  });
});

describe('subkategori staf baru', () => {
  it('tidak dipilih dikirim null (skema server menolak teks kosong)', () => {
    assert.equal(kirimStaf().subkategori_pegawai_id, null);
    assert.equal(kirimStaf([], { kategori_pegawai_id: 2 }).subkategori_pegawai_id, null);
  });

  it('yang dipilih dikirim apa adanya', () => {
    assert.equal(kirimStaf([], { kategori_pegawai_id: 2, subkategori_pegawai_id: 7 }).subkategori_pegawai_id, 7);
  });
});
