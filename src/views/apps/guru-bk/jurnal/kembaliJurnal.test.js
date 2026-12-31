// Tambah dan Ubah jurnal yang dibuka langsung dari tautan tidak punya halaman sebelumnya: Batal kembali ke daftar Jurnal.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji } from '../../../../utils/ujiKomponen.js';
import { ID_JURNAL, TIRUAN_BK, buatLingkungan, catatan } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
  }, { tiruan: TIRUAN_BK });
});

const DAFTAR = [['/dashboard/guru-bk/jurnal', { replace: true }]];
let env;
beforeEach(() => {
  env = buatLingkungan();
  env.jawab = () => ({ data: catatan({ rahasia: false, bisa_ubah: true }) });
});
afterEach(() => { delete globalThis.window; env.tutup(); });

// `idx` seperti yang ditulis React Router ke history.state: 0 pada entri pertama aplikasi.
const riwayat = (idx) => { globalThis.window = { history: { state: { idx } } }; };

const LAYAR = {
  Tambah: () => env.pasang(m.tambah.default, {}),
  Ubah: () => env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } }),
};

describe('Batal dan tutup formulir jurnal', () => {
  for (const [nama, pasang] of Object.entries(LAYAR)) {
    const buka = async () => {
      const layar = pasang();
      globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: false });
      layar.render();
      return layar.tunggu();
    };

    it(`${nama} dibuka langsung: Batal dan ikon tutup menuju daftar Jurnal`, async () => {
      riwayat(0);
      const pohon = await buka();
      cariNama(pohon, 'JurnalForm').props.onCancel();
      assert.deepEqual(env.pindah, DAFTAR);
      env.pindah.length = 0;
      cariNama(pohon, 'BingkaiFormulir').props.onTutup();
      assert.deepEqual(env.pindah, DAFTAR);
    });

    it(`${nama} dibuka dari halaman lain: kembali satu langkah`, async () => {
      riwayat(2);
      cariNama(await buka(), 'JurnalForm').props.onCancel();
      assert.deepEqual(env.pindah, [[-1]]);
    });
  }
});
