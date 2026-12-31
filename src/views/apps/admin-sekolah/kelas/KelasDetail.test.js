// Detail kelas: kelas tanpa murid tidak membawa nama_kelas di respons; judul tidak boleh "Tidak Diketahui".
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { judulDetailKelas, tentukanNamaKelas } from './judulDetailKelas.js';

let m;

before(async () => {
  m = await muatModulUji(
    { detail: 'src/views/apps/admin-sekolah/kelas/KelasDetail.jsx' },
    { tiruan: { 'utils/axiosInstance$': 'export default { get: async () => ({ data: {} }) };' } },
  );
});

const judulHalaman = ({ dataRespons, cache }) => {
  const queryClient = new QueryClient();
  if (cache !== undefined) queryClient.setQueryData(['kelas'], cache);
  let permintaan = 0;
  globalThis.__uji = {
    params: { id: '7' },
    queryClient,
    useQuery: () => { permintaan += 1; return { data: dataRespons, isError: false, isLoading: false }; },
  };
  let pohon;
  renderDangkal(() => { pohon = m.detail.default(); return pohon; });
  return { judul: cariNama(pohon, 'ParentCard').props.title, permintaan };
};

describe('tentukanNamaKelas', () => {
  it('nama dari respons didahulukan', () => {
    assert.equal(tentukanNamaKelas({ namaDariRespons: 'X IPA 1', daftarKelas: [{ id: 7, nama_kelas: 'Lain' }], id: '7' }), 'X IPA 1');
  });

  it('tanpa nama di respons: diambil dari daftar kelas di cache menurut id (angka atau teks)', () => {
    const daftar = [{ id: 6, nama_kelas: 'X IPA 1' }, { id: 7, nama_kelas: 'XI IPS 2' }];
    assert.equal(tentukanNamaKelas({ daftarKelas: daftar, id: '7' }), 'XI IPS 2');
    assert.equal(tentukanNamaKelas({ namaDariRespons: '  ', daftarKelas: daftar, id: 6 }), 'X IPA 1');
  });

  it('tidak ada di respons dan cache: kosong, tanpa melempar', () => {
    assert.equal(tentukanNamaKelas({ daftarKelas: undefined, id: '7' }), '');
    assert.equal(tentukanNamaKelas({ daftarKelas: [{ id: 1, nama_kelas: 'A' }], id: '7' }), '');
    assert.equal(tentukanNamaKelas({ daftarKelas: 'bukan larik', id: '7' }), '');
  });
});

describe('judulDetailKelas', () => {
  it('berisi nama bila diketahui, netral bila tidak', () => {
    assert.equal(judulDetailKelas('X IPA 1'), 'Detail Kelas: X IPA 1');
    assert.equal(judulDetailKelas(''), 'Detail Kelas');
    assert.equal(judulDetailKelas(undefined), 'Detail Kelas');
  });
});

describe('KelasDetail', () => {
  it('kelas tanpa murid: nama dari daftar kelas di cache, bukan "Tidak Diketahui"', () => {
    const { judul } = judulHalaman({ dataRespons: { nama_kelas: undefined, siswa: [] }, cache: [{ id: 7, nama_kelas: 'XI IPS 2' }] });
    assert.equal(judul, 'Detail Kelas: XI IPS 2');
  });

  it('kelas tanpa murid dan tanpa cache: judul netral tanpa "Tidak Diketahui"', () => {
    const { judul } = judulHalaman({ dataRespons: { siswa: [] } });
    assert.equal(judul, 'Detail Kelas');
    assert.doesNotMatch(judul, /Tidak Diketahui/);
  });

  it('kelas bermurid: nama dari respons', () => {
    const { judul } = judulHalaman({ dataRespons: { nama_kelas: 'X IPA 1', siswa: [{ id: 1 }] }, cache: [{ id: 7, nama_kelas: 'Lain' }] });
    assert.equal(judul, 'Detail Kelas: X IPA 1');
  });

  it('tidak menambah permintaan: satu kueri halaman, cache hanya dibaca', () => {
    const { permintaan } = judulHalaman({ dataRespons: { siswa: [] }, cache: [{ id: 7, nama_kelas: 'XI IPS 2' }] });
    assert.equal(permintaan, 1);
  });
});
