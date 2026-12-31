// LOW-B2: layar ubah tahun ajaran tidak menampilkan pesan teknis saat detail gagal dimuat.
import { Buffer } from 'node:buffer';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import {
  PESAN_MUAT_TAHUN_AJARAN,
  PESAN_MUAT_TAHUN_AJARAN_JARINGAN,
  pesanGalatMuatTahunAjaran,
} from '../Add/kirimTahunAjaran.js';

const galatHttp = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });

describe('pesanGalatMuatTahunAjaran', () => {
  it('5xx, rute tidak ada, dan pesan teknis memakai pesan bawaan', () => {
    assert.equal(pesanGalatMuatTahunAjaran(galatHttp(500, { msg: 'Internal Server Error' })), PESAN_MUAT_TAHUN_AJARAN);
    assert.equal(pesanGalatMuatTahunAjaran(galatHttp(502, '<html>')), PESAN_MUAT_TAHUN_AJARAN);
    assert.equal(pesanGalatMuatTahunAjaran(galatHttp(404, { error: 'Endpoint not found' })), PESAN_MUAT_TAHUN_AJARAN);
  });
  it('tanpa jawaban: pesan koneksi, bukan "hasil penyimpanan belum pasti"', () => {
    assert.equal(pesanGalatMuatTahunAjaran(new Error('Network Error')), PESAN_MUAT_TAHUN_AJARAN_JARINGAN);
    assert.doesNotMatch(PESAN_MUAT_TAHUN_AJARAN_JARINGAN, /penyimpanan|server|Anda/i);
  });
  it('4xx: msg lalu message dari backend', () => {
    assert.equal(pesanGalatMuatTahunAjaran(galatHttp(404, { msg: 'Data tidak ditemukan' })), 'Data tidak ditemukan');
    assert.equal(pesanGalatMuatTahunAjaran(galatHttp(403, { message: 'Akses ditolak' })), 'Akses ditolak');
  });
});

describe('TahunAjaranEdit menampilkan galat muat yang menetap', () => {
  let m;
  before(async () => {
    globalThis.Buffer ??= Buffer;
    m = await muatModulUji(
      { layar: 'src/views/apps/admin-sekolah/tahun-ajaran/TahunAjaranEdit.jsx' },
      {
        tiruan: {
          '(^|/)axiosInstance$': 'export default {};',
          '(^|/)Alerts$': 'export default function Alerts() { return null; }',
        },
      },
    );
  });

  it('GET 500: teks ramah di Alert tetap, tanpa "Request failed with status code"', () => {
    globalThis.__uji = {
      params: { id: 'ta-1' },
      queryClient: {},
      useQuery: () => ({ data: undefined, isLoading: false, isError: true, error: galatHttp(500, { msg: 'Internal Server Error' }) }),
      useMutation: () => ({ isPending: false, mutate: () => {} }),
    };
    const pohon = renderDangkal(m.layar.default).render();
    const alert = cariSemua(pohon, (el, nama) => nama === 'Alert' && el.props.severity === 'error');
    assert.equal(alert.length, 1);
    assert.equal(teksPohon(alert[0]), PESAN_MUAT_TAHUN_AJARAN);
    const semua = cariSemua(pohon, () => true).map((el) => `${teksPohon(el)} ${el.props.error ?? ''}`).join(' ');
    assert.doesNotMatch(semua, /Request failed|Internal Server Error/);
  });
});
