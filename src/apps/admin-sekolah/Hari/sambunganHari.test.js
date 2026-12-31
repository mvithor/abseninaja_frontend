// Sambungan layar menu Hari: isian yang tampil dan badan yang benar-benar terkirim.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      tambah: 'src/apps/admin-sekolah/Hari/Add/HariForm.jsx',
      isianUbah: 'src/apps/admin-sekolah/Hari/Edit/HariEditForm.jsx',
      ubah: 'src/views/apps/admin-sekolah/hari/HariEdit.jsx',
      daftar: 'src/views/apps/admin-sekolah/hari/HariList.jsx',
      tabel: 'src/apps/admin-sekolah/Hari/List/HariTable.jsx',
      pemberitahuan: 'src/apps/admin-sekolah/Hari/PemberitahuanAgenda.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

function pasang(komponen, props = {}, data = undefined) {
  const kiriman = [];
  globalThis.__uji = {
    queryClient: new QueryClient(),
    params: { id: '9' },
    useQuery: () => ({ data, isLoading: false, isError: false }),
    useMutation: () => ({ mutate: (isi) => kiriman.push(isi), isPending: false }),
  };
  const r = renderDangkal(komponen, props);
  return { kiriman, render: () => r.render() };
}

const bernama = (pohon, nama) => cariSemua(pohon, (el) => el.props?.name === nama || el.props?.id === nama)
  .filter((el) => el.type?.name !== 'CustomFormLabel');
const peristiwa = (name, value) => ({ target: { name, value } });
const kirimFormulir = (pohon) => cariSemua(pohon, (el) => el.props?.component === 'form')[0]
  .props.onSubmit({ preventDefault() {} });
const pilihan = (pohon, nama) => cariSemua(bernama(pohon, nama)[0], (el) => el.type?.name === 'MenuItem')
  .map((el) => el.props.value).filter(Boolean);

describe('tambah hari', () => {
  const pasangTambah = () => pasang(m.tambah.default, { setSuccess() {}, setError() {} });

  it('tanpa isian tanggal untuk kategori apa pun, dan tanpa tipe Libur Khusus', () => {
    const layar = pasangTambah();
    for (const kategori of ['KBM', 'Ekstrakurikuler', 'Libur', 'Pulang Cepat']) {
      bernama(layar.render(), 'kategori_hari')[0].props.onChange(peristiwa('kategori_hari', kategori));
      assert.equal(bernama(layar.render(), 'tanggal_khusus').length, 0, kategori);
      assert.equal(cariNama(layar.render(), 'PemilihTanggal'), null, kategori);
    }
    assert.deepEqual(pilihan(layar.render(), 'tipe_hari'), ['Reguler', 'Akhir Pekan']);
    assert.ok(cariNama(layar.render(), 'PemberitahuanAgenda'));
  });

  it('badan POST berisi pola mingguan saja', () => {
    const layar = pasangTambah();
    for (const [nama, nilai] of [['nama_hari', 'Jumat'], ['kategori_hari', 'Pulang Cepat'], ['tipe_hari', 'Reguler']]) {
      bernama(layar.render(), nama)[0].props.onChange(peristiwa(nama, nilai));
    }
    kirimFormulir(layar.render());
    assert.deepEqual(layar.kiriman, [{
      nama_hari: 'Jumat', kategori_hari: 'Pulang Cepat', tipe_hari: 'Reguler', deskripsi_hari: '', is_aktif: true,
    }]);
  });
});

describe('ubah hari', () => {
  const dariServer = (ubah = {}) => ({
    id: 9, nama_hari: 'Kamis', kategori_hari: 'Libur', tipe_hari: 'Reguler', deskripsi_hari: null, is_aktif: false,
    tanggal_khusus: null, ...ubah,
  });
  const isian = (layar) => cariNama(layar.render(), 'HariEditForm').props;

  it('baris lama: kategori diubah, tanggal tersimpan terkirim utuh', () => {
    const tersimpan = '2026-11-11T17:00:00.000Z';
    const layar = pasang(m.ubah.default, {}, dariServer({ tanggal_khusus: tersimpan }));
    isian(layar).handleChange(peristiwa('kategori_hari', 'KBM'));
    isian(layar).handleSubmit({ preventDefault() {} });
    assert.deepEqual(layar.kiriman, [{
      nama_hari: 'Kamis', kategori_hari: 'KBM', tipe_hari: 'Reguler', deskripsi_hari: '', is_aktif: false,
      tanggal_khusus: tersimpan,
    }]);
  });

  it('baris pola mingguan: badan PUT tanpa tanggal_khusus', () => {
    const layar = pasang(m.ubah.default, {}, dariServer());
    isian(layar).handleSubmit({ preventDefault() {} });
    assert.equal(layar.kiriman.length, 1);
    assert.ok(!('tanggal_khusus' in layar.kiriman[0]));
  });

  const formulir = (hariData) => pasang(m.isianUbah.default, {
    hariData, handleChange() {}, handleSubmit() {}, handleCancel() {}, isLoading: false,
  }).render();

  it('baris lama menampilkan tanggal hanya-baca dengan keterangan data lama', () => {
    const pohon = formulir(dariServer({ tanggal_khusus: '2026-11-11T17:00:00.000Z' }));
    const [medan] = bernama(pohon, 'tanggal_khusus');
    assert.equal(medan.props.value, 'Kamis, 12 Nov 2026');
    assert.equal(medan.props.inputProps.readOnly, true);
    assert.equal(medan.props.onChange, undefined);
    assert.match(teksPohon(pohon), /Data lama, rapikan lewat Agenda Akademik/);
    assert.deepEqual(pilihan(pohon, 'tipe_hari'), ['Reguler', 'Akhir Pekan', 'Libur Khusus']);
  });

  it('baris pola mingguan tanpa isian tanggal', () => {
    const pohon = formulir(dariServer());
    assert.equal(bernama(pohon, 'tanggal_khusus').length, 0);
    assert.deepEqual(pilihan(pohon, 'tipe_hari'), ['Reguler', 'Akhir Pekan']);
  });
});

describe('daftar hari', () => {
  const hari = [
    { id: 1, nama_hari: 'Senin', tanggal_khusus: null },
    { id: 2, nama_hari: 'Kamis', tanggal_khusus: '2026-12-25T00:00:00.000Z' },
  ];
  const tabel = (pohon) => cariSemua(pohon, (_el, n) => n === 'HariTable').map((el) => el.props);
  const kartu = (pohon) => cariSemua(pohon, (_el, n) => n === 'HariKartu').map((el) => el.props);
  const hapus = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0]
    .props.onClick();

  it('pola mingguan jadi tujuh kartu; hanya data lama yang masuk tabel bertanggal', () => {
    const pohon = pasang(m.daftar.default, {}, hari).render();
    assert.deepEqual(kartu(pohon).map((k) => k.hari.nama), ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']);
    assert.deepEqual(kartu(pohon).filter((k) => k.hari.baris).map((k) => k.hari.baris.id), [1]);
    assert.equal(tabel(pohon).length, 1);
    assert.deepEqual(tabel(pohon)[0].hari.map((h) => h.id), [2]);
    assert.match(teksPohon(pohon), /Tanggal khusus lama/);
  });

  it('tanpa baris lama tidak ada bagian Tanggal khusus lama', () => {
    const pohon = pasang(m.daftar.default, {}, [hari[0]]).render();
    assert.equal(tabel(pohon).length, 0);
    assert.doesNotMatch(teksPohon(pohon), /Tanggal khusus lama/);
  });

  it('hapus baris lama dan baris pola lewat dialog yang sama', () => {
    const lama = pasang(m.daftar.default, {}, hari);
    tabel(lama.render())[0].handleDelete(2);
    hapus(lama);
    assert.deepEqual(lama.kiriman, [2]);
    const pola = pasang(m.daftar.default, {}, hari);
    kartu(pola.render())[0].onHapus(1);
    hapus(pola);
    assert.deepEqual(pola.kiriman, [1]);
  });

  it('kolom Tanggal memakai tanggal yang dibaca server', () => {
    const teks = teksPohon(pasang(m.tabel.default, { hari: [hari[1]], handleEdit() {}, handleDelete() {} }).render());
    assert.match(teks, /Tanggal.*25 Desember 2026/s);
    assert.doesNotMatch(teks, /24 Desember|26 Desember/);
  });
});

describe('pemberitahuan di formulir', () => {
  it('menunjuk Agenda Akademik untuk tanggal tertentu', () => {
    const pohon = pasang(m.pemberitahuan.default).render();
    assert.match(teksPohon(pohon), /Untuk tanggal tertentu \(.+\), gunakan Agenda Akademik/);
    const tautan = pohon.props.action;
    assert.equal(tautan.props.to, '/dashboard/admin-sekolah/agenda-akademik');
  });
});
