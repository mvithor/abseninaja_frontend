// Form unggah admin sekolah: berkas yang ditolak validasi klien tidak boleh tertinggal di <input type="file">
// (files.length tetap 1 dan memilih berkas yang sama lagi tidak memicu onChange).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji(
    {
      ekskul: 'src/apps/admin-sekolah/ekskul/Add/EkskulForm.jsx',
      prestasiSiswa: 'src/apps/admin-sekolah/prestasi-siswa/Add/PrestasiSiswaForm.jsx',
      prestasiMadrasah: 'src/apps/admin-sekolah/prestasi-madrasah/Add/PrestasiMadrasahForm.jsx',
      editSiswa: 'src/apps/admin-sekolah/prestasi-siswa/Edit/PrestasiSiswaEditForm.jsx',
      editMadrasah: 'src/apps/admin-sekolah/prestasi-madrasah/Edit/PrestasiMadrasahEditForm.jsx',
      impor: 'src/apps/admin-sekolah/data-siswa/Add/SiswaImportForm.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }) };' } },
  );
});

const berkas = (nama, type, size) => ({ name: nama, type, size });
const inputTiruan = (file) => ({ value: `C:\\fakepath\\${file.name}`, files: [file], name: undefined });

const pasang = (Komponen, props) => {
  globalThis.__uji = {
    queryClient: new QueryClient(),
    navigate: () => {},
    params: {},
    useQuery: () => ({ data: [], isError: false, isLoading: false }),
    useMutation: () => ({ mutate: () => {}, isPending: false, isError: false, isSuccess: false, status: 'idle', reset: () => {} }),
  };
  let pohon;
  const r = renderDangkal(() => { pohon = Komponen(props); return pohon; });
  return { pohon, r };
};

const inputBerkas = (pohon) => cariSemua(pohon, (el) => el.props?.type === 'file');

describe('Form tambah ekskul (logo)', () => {
  it('logo terlalu besar atau tipe salah: input dikosongkan setelah pesan galat tampil', () => {
    let galat = '';
    const { pohon } = pasang(m.ekskul.default, { setSuccess: () => {}, setError: (p) => { galat = p; } });
    const [input] = inputBerkas(pohon);
    for (const salah of [
      berkas('besar.png', 'image/png', 50 * 1024 * 1024),
      berkas('dokumen.pdf', 'application/pdf', 1024),
    ]) {
      galat = '';
      const target = inputTiruan(salah);
      input.props.onChange({ target });
      assert.notEqual(galat, '', `pesan galat untuk ${salah.name}`);
      assert.equal(target.value, '', `input dikosongkan untuk ${salah.name}`);
    }
  });

  it('logo sah: input dibiarkan terisi, tanpa pesan galat', () => {
    let galat = 'lama';
    const { pohon } = pasang(m.ekskul.default, { setSuccess: () => {}, setError: (p) => { galat = p; } });
    const [input] = inputBerkas(pohon);
    const target = inputTiruan(berkas('logo.png', 'image/png', 1024));
    input.props.onChange({ target });
    assert.equal(galat, '');
    assert.notEqual(target.value, '');
  });
});

describe('Form tambah prestasi murid (sertifikat dan foto kegiatan)', () => {
  const props = { setSuccess: () => {}, setError: () => {} };

  it('sertifikat bertipe salah dan foto terlalu besar: kedua input dikosongkan', () => {
    const galat = [];
    const { pohon } = pasang(m.prestasiSiswa.default, { ...props, setError: (p) => galat.push(p) });
    const [sertifikat, foto] = inputBerkas(pohon);
    const tSertifikat = inputTiruan(berkas('data.exe', 'application/x-msdownload', 1024));
    const tFoto = inputTiruan(berkas('besar.jpg', 'image/jpeg', 50 * 1024 * 1024));
    sertifikat.props.onChange({ target: tSertifikat });
    foto.props.onChange({ target: tFoto });
    assert.equal(tSertifikat.value, '');
    assert.equal(tFoto.value, '');
    assert.ok(galat.some((p) => p));
  });

  it('berkas sah tidak dikosongkan', () => {
    const { pohon } = pasang(m.prestasiSiswa.default, props);
    const [sertifikat, foto] = inputBerkas(pohon);
    const tSertifikat = inputTiruan(berkas('sertifikat.pdf', 'application/pdf', 1024));
    const tFoto = inputTiruan(berkas('foto.jpg', 'image/jpeg', 1024));
    sertifikat.props.onChange({ target: tSertifikat });
    foto.props.onChange({ target: tFoto });
    assert.notEqual(tSertifikat.value, '');
    assert.notEqual(tFoto.value, '');
  });
});

describe('Form tambah prestasi institusi (sertifikat dan foto kegiatan)', () => {
  it('berkas ditolak dikosongkan, berkas sah dibiarkan', () => {
    const { pohon } = pasang(m.prestasiMadrasah.default, { setSuccess: () => {}, setError: () => {} });
    const [sertifikat, foto] = inputBerkas(pohon);
    const tolak = inputTiruan(berkas('data.exe', 'application/x-msdownload', 1024));
    const tolakFoto = inputTiruan(berkas('besar.png', 'image/png', 50 * 1024 * 1024));
    const sah = inputTiruan(berkas('sertifikat.pdf', 'application/pdf', 1024));
    sertifikat.props.onChange({ target: tolak });
    foto.props.onChange({ target: tolakFoto });
    sertifikat.props.onChange({ target: sah });
    assert.equal(tolak.value, '');
    assert.equal(tolakFoto.value, '');
    assert.notEqual(sah.value, '');
  });
});

describe('Form ubah prestasi (murid dan institusi): penangan induk menentukan penolakan', () => {
  const propsUbah = (handleFileChange) => ({
    prestasiData: { siswa_ids: [] },
    handleChange: () => {},
    handleSubmit: () => {},
    handleCancel: () => {},
    handleDateChange: () => {},
    handleFileChange,
    filesState: { bukti_sertifikat: null, foto_kegiatan: null },
    isLoading: false,
  });

  for (const [nama, kunci] of [['murid', 'editSiswa'], ['institusi', 'editMadrasah']]) {
    it(`${nama}: input dikosongkan hanya bila penangan menolak berkas`, () => {
      let hasil = { valid: false, pesan: 'Terlalu besar.' };
      const { pohon } = pasang(m[kunci].default, propsUbah(() => hasil));
      const [sertifikat, foto] = inputBerkas(pohon);
      const ditolak = [inputTiruan(berkas('besar.pdf', 'application/pdf', 99999999)), inputTiruan(berkas('besar.jpg', 'image/jpeg', 99999999))];
      sertifikat.props.onChange({ target: ditolak[0] });
      foto.props.onChange({ target: ditolak[1] });
      assert.deepEqual(ditolak.map((t) => t.value), ['', '']);

      hasil = { valid: true, file: {} };
      const sah = [inputTiruan(berkas('ok.pdf', 'application/pdf', 10)), inputTiruan(berkas('ok.jpg', 'image/jpeg', 10))];
      sertifikat.props.onChange({ target: sah[0] });
      foto.props.onChange({ target: sah[1] });
      assert.ok(sah.every((t) => t.value !== ''));

      hasil = undefined; // isian terkunci: penangan tidak memutuskan apa pun
      const terkunci = inputTiruan(berkas('x.pdf', 'application/pdf', 10));
      sertifikat.props.onChange({ target: terkunci });
      assert.notEqual(terkunci.value, '');
    });
  }
});

describe('Form impor murid (xlsx)', () => {
  it('berkas bukan Excel ditolak dan input dikosongkan; xlsx sah dibiarkan', () => {
    let galat = '';
    const { pohon } = pasang(m.impor.default, { setSuccess: () => {}, setError: (p) => { galat = p; } });
    const [input] = inputBerkas(pohon);
    const salah = inputTiruan(berkas('data.pdf', 'application/pdf', 1024));
    input.props.onChange({ target: salah });
    assert.notEqual(galat, '');
    assert.equal(salah.value, '');

    galat = '';
    const sah = inputTiruan(berkas('murid.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 1024));
    input.props.onChange({ target: sah });
    assert.equal(galat, '');
    assert.notEqual(sah.value, '');
  });
});
