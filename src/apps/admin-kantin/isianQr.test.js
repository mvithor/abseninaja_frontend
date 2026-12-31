// P2-1: isian kode QR kasir dikosongkan sesudah dipakai supaya pindaian berikutnya tidak menempel.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('isian dikosongkan baik saat kartu dikenali maupun gagal, dan kartu yang sama bisa dipindai ulang', () => {
  let dicari = null;
  let muatUlang = 0;
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: {} }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({}),
    useQuery: (opsi) => {
      if (opsi.queryKey[0] !== 'kantin-dompet') return { data: undefined };
      dicari = opsi.queryKey[3];
      return { data: undefined, isError: Boolean(dicari), refetch: () => { muatUlang += 1; } };
    },
  };
  const r = renderDangkal(m.pos.default, {});
  const isianQr = () => cariSemua(r.render(), (el) => el.props.placeholder?.startsWith?.('Scan'))[0];
  const pindai = (kode) => {
    // Pemindai mengetik menyambung isi yang ada lalu menekan Enter.
    isianQr().props.onChange({ target: { value: `${isianQr().props.value}${kode}` } });
    const formulir = cariSemua(r.render(), (el) => el.props.component === 'form'
      && cariSemua(el, (anak) => anak.props.placeholder?.startsWith?.('Scan')).length > 0)[0];
    formulir.props.onSubmit({ preventDefault: () => {} });
    r.render();
  };

  pindai('KARTU-AAA');
  assert.equal(isianQr().props.value, '');
  assert.deepEqual(dicari, { kode_qr: 'KARTU-AAA' });
  pindai('KARTU-BBB');
  assert.deepEqual(dicari, { kode_qr: 'KARTU-BBB' });
  assert.equal(muatUlang, 0);
  pindai('KARTU-BBB');
  assert.equal(muatUlang, 1);
});
