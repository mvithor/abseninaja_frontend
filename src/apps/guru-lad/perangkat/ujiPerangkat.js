// Pembantu bersama uji komponen "Gunakan perangkat ajar". Hanya dipakai berkas uji.
import { cariSemua, namaElemen, teksPohon } from '../../../utils/ujiKomponen.js';

/** Axios tiruan: setiap permintaan dicatat dan dijawab uji lewat `ok` atau `gagal`. */
export const TIRUAN = {
  '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
    export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
      background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
      info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;`,
  '(^|/)axiosInstance(\\.js)?$': `const kirim = (cara) => (url, a, b) => new Promise((ok, gagal) => {
      const opsi = cara === 'get' ? a : b;
      globalThis.__permintaan.push({ cara, url, badan: cara === 'post' ? a : undefined, params: opsi?.params, ok: (data) => ok({ data }), gagal });
    });
    export default { get: kirim('get'), post: kirim('post'), put: kirim('put'), patch: kirim('patch'), delete: kirim('delete') };`,
  '^react-router$': 'export const Link = function Link() { return null; };',
  // Pembantu unduh bersama: tiap unduhan dicatat dan diselesaikan uji.
  '(^|/)perangkatAjarApi(\\.js)?$': `export const unduhFile = (url, nama) => new Promise((ok, gagal) => {
      globalThis.__unduhan.push({ url, nama, ok, gagal });
    });`,
};

// Dengan jam tiruan, `setTimeout` tidak maju sendiri; mikrotugas cukup untuk menyelesaikan jawaban axios tiruan.
export const tunggu = async () => { for (let i = 0; i < 20; i += 1) await null; };

export const galat = (status, kode, { headers = {}, ...lain } = {}) => Object.assign(new Error(`HTTP ${status}`), {
  isAxiosError: true, response: { status, headers, data: { msg: 'pesan server', ...(kode ? { kode } : {}), ...lain } },
});
export const putus = () => Object.assign(new Error('Network Error'), { isAxiosError: true });

/** Komponen lokal tanpa hook yang ikut diperluas supaya teks dan tombolnya terbaca. */
const LOKAL = ['IsiPratinjau', 'IsiKktp', 'BarisTp', 'Peringatan', 'DokumenAsli', 'DaftarBerkas', 'DaftarSasaran', 'Catatan'];

export function luaskan(pohon) {
  if (Array.isArray(pohon)) return pohon.map(luaskan);
  if (!pohon || typeof pohon !== 'object' || !pohon.$$typeof) return pohon;
  if (LOKAL.includes(namaElemen(pohon))) {
    let tipe = pohon.type;
    while (typeof tipe === 'object') tipe = tipe.type;
    return luaskan(tipe(pohon.props));
  }
  const props = Object.fromEntries(Object.entries(pohon.props ?? {}).map(([k, v]) => [k, luaskan(v)]));
  return { ...pohon, props };
}

/** Semua teks yang terlihat: anak, serta `label`, `summary`, dan judul yang dikirim lewat prop. */
export const semuaTeks = (pohon) => {
  if (Array.isArray(pohon)) return pohon.map(semuaTeks).join(' ');
  if (typeof pohon === 'string' || typeof pohon === 'number') return String(pohon);
  if (!pohon || typeof pohon !== 'object' || !pohon.$$typeof) return '';
  return ['label', 'action', 'children'].map((k) => semuaTeks(pohon.props?.[k])).join(' ');
};

export const tombolBernama = (pohon, nama) => cariSemua(pohon, (el, n) => n === 'Button' && teksPohon(el) === nama)[0]?.props;
