// Layar "Gunakan perangkat ajar" yang sungguhan dijalankan dengan hook tiruan (`renderDangkal`) dan axios tiruan yang
// jawabannya dikendalikan uji: kapan permintaan terkirim, berapa kali, dan jawaban mana yang dibuang.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

let m;
let permintaan;

before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/apps/guru-lad/perangkat/PerangkatAjarKelas.jsx',
      penyimpan: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;`,
        '(^|/)axiosInstance(\\.js)?$': `const kirim = (cara) => (url, a, b) => new Promise((ok, gagal) => {
            const opsi = cara === 'get' ? a : b;
            globalThis.__permintaan.push({ cara, url, badan: cara === 'post' ? a : undefined, params: opsi?.params, ok: (data) => ok({ data }), gagal });
          });
          export default { get: kirim('get'), post: kirim('post'), put: kirim('put'), patch: kirim('patch'), delete: kirim('delete') };`,
      },
    },
  );
});

beforeEach(() => { permintaan = []; globalThis.__permintaan = permintaan; });

const KELAS = {
  id: 31, nama_kelas: 'VII A', mapel: 'Akidah', jenis: 'NYATA', sumber: 'ABSENIN',
  sambungan: { disinkron_pada: '2027-01-04T07:15:00+07:00', lepas_pada: null },
};
const MAMPU = ['sinkron', 'kehadiran', 'perangkat_ajar'];

/** Pasang layar; `catat` menghitung panggilan balik ke halaman kelas. */
function pasang(ubah = {}) {
  const catat = { berubah: 0, akses: 0, manual: 0 };
  const props = {
    kelasId: '31',
    kelas: KELAS,
    kemampuan: MAMPU,
    tampil: true,
    onBerubah: () => { catat.berubah += 1; },
    onAksesBerubah: () => { catat.akses += 1; },
    onIsiManual: () => { catat.manual += 1; },
    ...ubah,
  };
  const r = renderDangkal(m.layar.default, props);
  const pohon = () => r.render();
  const tombol = (nama) => cariSemua(pohon(), (el, n) => n === 'Button' && teksPohon(el) === nama)[0]?.props;
  return {
    r, props, catat, pohon, tombol,
    teks: () => teksPohon(pohon()),
    dialog: () => cariNama(pohon(), 'DialogPerangkat')?.props,
    buka: () => tombol('Gunakan perangkat ajar').onClick(),
    ubahProps: (baru) => r.render({ ...props, ...baru }),
  };
}

describe('Butir 1: tombol hanya bila server mampu dan kelasnya dari Abseninaja', () => {
  for (const [nama, ubah] of [
    ['tanpa kemampuan (backend lama)', { kemampuan: undefined }],
    ['kemampuan tanpa perangkat_ajar', { kemampuan: ['sinkron', 'kehadiran'] }],
    ['kelas manual', { kelas: { ...KELAS, sumber: 'LAD', sambungan: null } }],
    ['kelas contoh', { kelas: { ...KELAS, jenis: 'KASUS' } }],
  ]) {
    it(`${nama}: tidak ada apa pun dan tidak ada permintaan`, () => {
      const p = pasang(ubah);
      assert.equal(p.pohon(), null);
      assert.equal(permintaan.length, 0);
    });
  }

  it('kelas dari Abseninaja: tombol tampil, dan tanpa ditekan tidak ada permintaan walau dirender berkali-kali', () => {
    const p = pasang();
    p.pohon();
    p.pohon();
    assert.ok(p.tombol('Gunakan perangkat ajar'));
    assert.equal(permintaan.length, 0);
  });

  it('bukan tab Struktur dan kelas sudah berisi: tombol tidak tampil', () => {
    const p = pasang({ tampil: false });
    assert.equal(p.pohon(), null);
  });

  it('tekan tombol: satu GET pratinjau kelas ini tanpa versi_id; render ulang dan tekan lagi tidak menambah', () => {
    const p = pasang();
    const { onClick } = p.tombol('Gunakan perangkat ajar');
    onClick();
    onClick();
    p.pohon();
    p.pohon();
    assert.equal(permintaan.length, 1);
    assert.equal(permintaan[0].cara, 'get');
    assert.equal(permintaan[0].url, '/api/v1/lad/kelas/31/perangkat-ajar');
    assert.equal(permintaan[0].params, undefined);
    assert.equal(p.dialog().buka, true);
    assert.equal(p.dialog().keadaan.memuat, true);
  });
});
