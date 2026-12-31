// W2-1: unduh ZIP kartu kelas dan unduh PNG kartu satuan tidak mengirim permintaan ganda bila diklik dua kali sinkron.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    layar: 'src/views/apps/admin-sekolah/qr-code/QrCodeGenerateList.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: (...args) => globalThis.__uji.axiosGet(...args) };',
      '(^|/)unduhBerkas$': 'export const picuUnduhBlob = (...args) => globalThis.__uji.unduhan.push(args); export const ekstrakGalatUnduh = async () => ({ status: 500, kode: null, dibatalkan: false });',
    },
  });
});

beforeEach(() => {
  globalThis.__uji = {
    queryClient: new m.rq.QueryClient(),
    useQuery: ({ queryKey }) => {
      if (queryKey?.[0] === 'kelasOptions') {
        return { data: [{ id: 10, nama_kelas: 'X IPA 1' }], isLoading: false, isError: false };
      }
      if (queryKey?.[0] === 'siswaOptions') {
        return { data: [{ id: 'siswa-1', User: { name: 'Budi' }, Kelas: { nama_kelas: 'X IPA 1' }, nis: '123' }], isLoading: false, isError: false };
      }
      return { data: [], isLoading: false, isError: false };
    },
    useMutation: (opsi) => ({
      mutate: (variabel) => {
        opsi?.onSuccess?.({ card_url: 'http://contoh.test/kartu.png' }, variabel);
      },
      isPending: false,
    }),
    axiosGet: async () => ({ data: new Uint8Array([1, 2, 3]) }),
    unduhan: [],
  };
});

test('W2-1: dua klik sinkron pada tombol Download ZIP kelas hanya mengirim satu GET dan melepas kunci saat selesai atau gagal', async () => {
  const permintaan = [];
  let selesaikan;
  let gagalkan;
  globalThis.__uji.axiosGet = (url, opsi) => {
    permintaan.push({ url, opsi });
    return new Promise((resolve, reject) => {
      selesaikan = () => resolve({ data: new Uint8Array([1, 2, 3]) });
      gagalkan = (err) => reject(err);
    });
  };

  const r = renderDangkal(m.layar.default, {});
  const pilihKelas = cariSemua(r.render(), (el) => el.props?.name === 'kelas_id')[0];
  pilihKelas.props.onChange({ target: { name: 'kelas_id', value: 10 } });

  const tombolZip = () => cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'outlined' && el.props.startIcon)[0];

  // Dua klik sinkron dalam satu tik.
  const t = tombolZip();
  const p1 = t.props.onClick();
  const p2 = t.props.onClick();
  assert.equal(permintaan.length, 1);

  selesaikan();
  await Promise.all([p1, p2]);

  // Setelah selesai, klik baru diizinkan lalu gagal -> kunci tetap dilepas.
  const p3 = tombolZip().props.onClick();
  assert.equal(permintaan.length, 2);
  gagalkan(new Error('Network Error'));
  await p3;

  const p4 = tombolZip().props.onClick();
  assert.equal(permintaan.length, 3);
  selesaikan();
  await p4;
});

test('W2-1: dua klik sinkron pada tombol Download Kartu (PNG satuan) hanya mengirim satu GET dan melepas kunci saat selesai atau gagal', async () => {
  const permintaan = [];
  let selesaikan;
  let gagalkan;
  globalThis.__uji.axiosGet = (url, opsi) => {
    permintaan.push({ url, opsi });
    return new Promise((resolve, reject) => {
      selesaikan = () => resolve({ data: new Uint8Array([4, 5, 6]) });
      gagalkan = (err) => reject(err);
    });
  };

  const r = renderDangkal(m.layar.default, {});
  const tabel = cariSemua(r.render(), (_el, n) => n === 'QrCodeGenerate')[0];
  tabel.props.handlePreview('siswa-1');

  const tombolUnduhKartu = () =>
    cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0];

  const t = tombolUnduhKartu();
  const p1 = t.props.onClick();
  const p2 = t.props.onClick();
  assert.equal(permintaan.length, 1);

  selesaikan();
  await Promise.all([p1, p2]);

  // Setelah selesai, klik lagi lalu gagal -> kunci tetap dilepas.
  const p3 = tombolUnduhKartu().props.onClick();
  assert.equal(permintaan.length, 2);
  gagalkan(new Error('Network Error'));
  await p3;

  const p4 = tombolUnduhKartu().props.onClick();
  assert.equal(permintaan.length, 3);
  selesaikan();
  await p4;
});
