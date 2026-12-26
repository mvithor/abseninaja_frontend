// Penanda dukungan server dan pembungkus rute Waka.
import { Buffer } from 'node:buffer';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { FITUR_AKSES_WAKA, FITUR_SEMESTER_WAKA, JALUR_AKSES_WAKA, opsiAksesWaka } from './aksesWaka.js';
import { PESAN_BELUM_DIDUKUNG, PESAN_GAGAL_MEMERIKSA, berdesain } from './aturanPortalWaka.js';

const TOKEN = `x.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.y`;
const WAKA = {
  role: 'pegawai', userId: 7, sekolahId: 's-1', accessToken: TOKEN, daftarPersona: [{ kode: 'waka_kurikulum' }],
};

let m;
before(async () => {
  m = await muatModulUji(
    { portal: 'src/apps/waka-kurikulum/akses/PortalWaka.jsx', akses: 'src/apps/waka-kurikulum/akses/useAksesWaka.js' },
    { tiruan: { '^(\\.\\./)+utils/axiosInstance\\.js$': 'export default { get: async () => ({ data: {} }) };' } },
  );
});

const jawab = (nilai) => ({ get: async (jalur) => { if (nilai instanceof Error) throw nilai; return { data: nilai, jalur }; } });
const galatHttp = (status) => Object.assign(new Error(String(status)), { response: { status } });

describe('penanda dukungan server', () => {
  it('didukung hanya bila fiturnya disebut', async () => {
    const jalankan = (nilai) => opsiAksesWaka(jawab(nilai), 7).queryFn();
    assert.deepEqual(await jalankan({ data: { fitur: [FITUR_AKSES_WAKA] } }), [FITUR_AKSES_WAKA]);
    assert.deepEqual(await jalankan({ data: { fitur: [] } }), []);
    assert.deepEqual(await jalankan({}), []);
    assert.deepEqual(await jalankan(galatHttp(403)), []);
    assert.deepEqual(await jalankan(galatHttp(404)), []);
    await assert.rejects(jalankan(galatHttp(500)));
  });

  it('jalur penanda dan kunci per akun', () => {
    assert.equal(JALUR_AKSES_WAKA, '/api/v1/waka-kurikulum/akses');
    assert.deepEqual(opsiAksesWaka(jawab({}), 7).queryKey, ['waka-akses', 7]);
  });
});

const render = ({ user = WAKA, akses, pathname = '/dashboard/waka-kurikulum/waktu' }) => {
  const diminta = [];
  globalThis.__uji = {
    state: { user, customizer: {} },
    location: { pathname },
    useQueries: (queries) => queries.map((q) => {
      diminta.push(q.queryKey[0]);
      return q.queryKey[0] === 'waka-akses' ? akses : { data: { enabled: false } };
    }),
  };
  let pohon;
  renderDangkal(() => { pohon = m.portal.default({}); return pohon; });
  return { pohon, diminta };
};

describe('useAksesWaka luring', () => {
  const hasil = (akses) => {
    render({ akses: { data: [] } });
    globalThis.__uji.useQueries = (queries) => queries.map((q) => (q.queryKey[0] === 'waka-akses' ? akses : { data: { enabled: false } }));
    let nilai;
    renderDangkal(() => { nilai = m.akses.default(); return null; });
    return nilai;
  };

  it('pemeriksaan yang ditahan tanpa jaringan ditandai; yang sudah punya jawaban tidak', () => {
    assert.equal(hasil({ isPending: true, fetchStatus: 'paused' }).luring, true);
    assert.equal(hasil({ data: [FITUR_AKSES_WAKA], fetchStatus: 'paused' }).luring, false);
    assert.equal(hasil({ isPending: true, fetchStatus: 'fetching' }).luring, false);
  });
});

describe('PortalWaka', () => {
  it('memeriksa: penanda muat, layar belum dipasang', () => {
    const { pohon } = render({ akses: { isPending: true } });
    assert.ok(cariNama(pohon, 'CircularProgress'));
    assert.equal(cariNama(pohon, 'Outlet'), null);
  });

  it('gagal memeriksa: pesan dan Coba lagi', () => {
    let diulang = 0;
    const { pohon } = render({ akses: { isError: true, refetch: () => { diulang += 1; } } });
    assert.match(teksPohon(pohon), new RegExp(PESAN_GAGAL_MEMERIKSA));
    cariNama(pohon, 'Alert').props.action.props.onClick();
    assert.equal(diulang, 1);
  });

  it('server belum mendukung: layar tidak dipasang', () => {
    const { pohon, diminta } = render({ akses: { data: [] } });
    assert.match(teksPohon(pohon), new RegExp(PESAN_BELUM_DIDUKUNG));
    assert.equal(cariNama(pohon, 'Outlet'), null);
    assert.deepEqual(diminta, ['waka-akses']);
  });

  it('didukung: konteks portal Waka, isi dikunci per akun', () => {
    const { pohon } = render({ akses: { data: [FITUR_AKSES_WAKA] } });
    assert.equal(pohon.props.value, 'waka-kurikulum');
    assert.ok(cariNama(pohon, 'Outlet'));
    assert.equal(cariNama(pohon, 'BingkaiDesain'), null);
  });

  it('semester berikutnya hanya bila server menandai waka-semester-v1', () => {
    const didukung = (fitur) => cariNama(render({ akses: { data: fitur } }).pohon, 'RuangSemester').props.semesterDidukung;
    assert.equal(didukung([FITUR_AKSES_WAKA]), false);
    assert.equal(didukung([FITUR_AKSES_WAKA, FITUR_SEMESTER_WAKA]), true);
  });

  it('akun tanpa portal Waka tidak memicu kueri apa pun', () => {
    const { diminta } = render({ user: { ...WAKA, daftarPersona: [] }, akses: { data: [FITUR_AKSES_WAKA] } });
    assert.deepEqual(diminta, []);
  });

  it('token kedaluwarsa tidak memicu kueri', () => {
    const { diminta } = render({ user: { ...WAKA, accessToken: 'rusak' }, akses: { data: [FITUR_AKSES_WAKA] } });
    assert.deepEqual(diminta, []);
  });

  it('halaman berdesain baru dibingkai seperti di portal admin', () => {
    for (const layar of [
      'guru-piket', 'guru-pengganti', 'sesi', 'kelas', 'tingkat', 'jurusan', 'wali-kelas', 'perizinan-pegawai',
      'hari', 'kategori-waktu', 'tahun-ajaran',
    ]) {
      assert.equal(berdesain(`/dashboard/waka-kurikulum/${layar}`), true, layar);
    }
    for (const layar of ['waktu', 'jadwal-mapel', 'hari/tambah-hari']) {
      assert.equal(berdesain(`/dashboard/waka-kurikulum/${layar}`), false, layar);
    }
    const { pohon } = render({ akses: { data: [FITUR_AKSES_WAKA] }, pathname: '/dashboard/waka-kurikulum/sesi' });
    assert.ok(cariNama(pohon, 'BingkaiDesain'));
  });
});
