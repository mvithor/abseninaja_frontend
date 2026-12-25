// P3-4: detail dompet yang gagal dimuat bisa dicoba lagi tanpa menutup dialog.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, semua } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    aksi: 'src/apps/admin-kantin/dompet/DompetAksiDialogs.jsx',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const ulangDari = (dialog) => {
  const galat = semua(dialog.render(), 'Alert').find((el) => el.props.severity === 'error');
  return galat.props.action;
};

test('galat detail disertai tombol Coba Lagi pada dompet kasir dan Admin Sekolah', () => {
  for (const halaman of ['dompetKasir', 'dompetSekolah']) {
    let muatUlang = 0;
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      outlet: { unitAktif: true },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => (String(opsi.queryKey[0]).endsWith('kantin-dompet')
        ? { data: undefined, isError: true, error: new Error('putus'), refetch: () => { muatUlang += 1; } }
        : { data: undefined }),
    };
    const r = renderDangkal(m[halaman].default, {});
    const dialog = renderDangkal(m.aksi.DetailDompetDialog, { ...satu(r, 'DetailDompetDialog').props, buka: true });
    const tombol = ulangDari(dialog);
    assert.equal(teksPohon(tombol), 'Coba Lagi', halaman);
    tombol.props.onClick();
    assert.equal(muatUlang, 1, halaman);
  }
});
