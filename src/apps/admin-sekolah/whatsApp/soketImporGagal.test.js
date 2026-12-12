// Jalur penolakan impor soket juga memeriksa sesi (SES-W putaran 3, butir 6): galat dari generasi lama tidak muncul di layar sesi baru.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
    status: 'src/apps/admin-sekolah/whatsApp/statusWhatsapp.js',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default {};',
      'utils/socket$': "throw new Error('Env VITE_SOCKET_URL / VITE_SOCKET_PATH belum diset');",
    },
  });
});

const jeda = (ms = 20) => new Promise((r) => { setTimeout(r, ms); });
const pasang = () => {
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {}, setQueryData: () => {}, getQueryState: () => undefined },
    useQuery: () => ({ data: { aktif: true, data: [] }, isPending: false, fetchStatus: 'idle', isError: false }),
  };
  return renderDangkal(m.halaman.default, {});
};
const peringatan = (layar) => cariSemua(layar.render(), (_el, n) => n === 'AlertOtomatis').filter((el) => el.props.children === m.status.PESAN_SOCKET_WHATSAPP_GAGAL);

describe('WhatsAppList: impor soket ditolak', () => {
  it('kontrol: sesi sama, peringatan menetap tampil', async () => {
    const layar = pasang();
    await jeda();
    assert.equal(peringatan(layar).length, 1);
    layar.bongkar();
  });

  it('sesi berakhir sebelum penolakan tiba (komponen masih terpasang): galat generasi lama tidak ditampilkan', async () => {
    const layar = pasang();
    m.cache.naikkanGenerasiSesi();
    await jeda();
    assert.equal(peringatan(layar).length, 0);
    layar.bongkar();
  });
});
