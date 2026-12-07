// Sambungan kartu "Tanda tangan rekap per semester": komponen sungguhan dijalankan dengan hook tiruan, penyimpan
// kunci dan QueryClient sungguhan. Yang dijaga: apa yang tampil, apa yang terkirim, dan nasib jawaban.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx',
      potret: 'src/apps/admin-sekolah/identitas-sekolah/potretSemester.js',
      identitas: 'src/apps/admin-sekolah/identitas-sekolah/identitasSekolah.js',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('letak kartu di halaman identitas', () => {
  const halaman = () => {
    globalThis.__uji = {
      queryClient: qc,
      state: { user: { userId: 7 } },
      useQuery: () => ({ status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} }),
    };
    let elemen;
    renderDangkal(() => { elemen = m.halaman.default({}); return null; });
    let pohon;
    renderDangkal(() => { pohon = elemen.type(elemen.props); return null; });
    return pohon;
  };

  it('kartu terpisah berada di bawah kartu identitas dan memakai akun yang sama', () => {
    const urutan = cariSemua(halaman(), (_e, nama) => nama === 'ParentCard' || nama === 'KartuPotretSemester');
    assert.deepEqual(urutan.map((e) => e.type.name), ['ParentCard', 'KartuPotretSemester']);
    assert.equal(urutan[1].props.userId, 7);
    assert.equal(cariNama(urutan[0], 'KartuPotretSemester'), null);
  });

  it('kunci kueri potret berdiri sendiri sehingga muat ulang identitas tidak ikut menyentuhnya', () => {
    qc.setQueryData(m.potret.kunciKueriPotret(7), { daftar: [] });
    assert.equal(qc.getQueryCache().findAll({ queryKey: m.identitas.kunciKueriIdentitas(7) }).length, 0);
  });
});
