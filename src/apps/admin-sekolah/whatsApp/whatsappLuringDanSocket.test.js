// R-L5 dan A-L4: pesan luring pada rute templat, dan galat muat modul socket tampil menetap.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    gerbang: 'src/apps/admin-sekolah/whatsApp/GerbangWhatsapp.jsx',
    halaman: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
    status: 'src/apps/admin-sekolah/whatsApp/statusWhatsapp.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default {};',
      'utils/socket$': "throw new Error('Env VITE_SOCKET_URL / VITE_SOCKET_PATH belum diset');",
    },
  });
});

const gerbang = (kueri) => {
  globalThis.__uji = { queryClient: { getQueryState: () => undefined }, useQuery: () => kueri };
  return renderDangkal(m.gerbang.default, { children: 'HALAMAN TEMPLAT' }).render();
};

test('luring tanpa cache menampilkan pesan, bukan putaran tanpa akhir', () => {
  const pohon = gerbang({ isPending: true, fetchStatus: 'paused', isError: false });
  assert.equal(teksPohon(pohon), m.status.PESAN_RUTE_WHATSAPP_LURING);
});

test('memuat saat daring tetap putaran; aktif membuka halaman', () => {
  const memuat = gerbang({ isPending: true, fetchStatus: 'fetching', isError: false });
  assert.equal(cariSemua(memuat, (_el, n) => n === 'CircularProgress').length, 1);
  const aktif = gerbang({ data: { aktif: true, data: [] }, isPending: false, fetchStatus: 'idle', isError: false });
  assert.equal(aktif, 'HALAMAN TEMPLAT');
});

test('modul socket gagal dimuat: peringatan menetap tampil, juga di dialog QR', async () => {
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {}, setQueryData: () => {}, getQueryState: () => undefined },
    useQuery: () => ({ data: { aktif: true, data: [] }, isPending: false, fetchStatus: 'idle', isError: false }),
  };
  const r = renderDangkal(m.halaman.default, {});
  await new Promise((selesai) => { setTimeout(selesai, 20); });
  const peringatan = cariSemua(r.render(), (_el, n) => n === 'AlertOtomatis')[0];
  assert.equal(peringatan.props.children, m.status.PESAN_SOCKET_WHATSAPP_GAGAL);
  assert.equal(peringatan.props.durasi, 0);
  const dialog = cariSemua(r.render(), (_el, n) => n === 'Dialog')[0];
  assert.match(teksPohon(dialog), /tidak dapat dimuat/);
});
