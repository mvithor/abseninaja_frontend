// Absensi manual: tanggal dikirim sebagai tanggal kalender ('YYYY-MM-DD'). Server menafsirkan teks ISO di zona SEKOLAH,
// jadi tengah malam perangkat yang zonanya lebih timur daripada sekolah (mis. WIT, sekolah WIB) jatuh di hari sebelumnya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

process.env.TZ = 'Asia/Jayapura';

let m;
before(async () => {
  m = await muatModulUji({ tambah: 'src/apps/admin-sekolah/absensi/Add/AbsensiForm.jsx' }, {
    tiruan: {
      'utils/axiosInstance$': 'export default {};',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
      'pemilih/PemilihJam$': 'export default function PemilihJam() { return null; }',
    },
  });
});

const tambahAbsensi = (pilih) => {
  const terkirim = [];
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data: [], isError: false }),
    // Isi badan permintaan seperti yang sampai di server.
    useMutation: () => ({ mutate: (isi) => terkirim.push(JSON.parse(JSON.stringify(isi))), isPending: false }),
  };
  const layar = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: () => {} });
  cariNama(layar.render(), 'PemilihTanggal').props.onChange(pilih);
  cariSemua(layar.render(), (el) => el.props.name === 'status_kehadiran_id')[0]
    .props.onChange({ target: { name: 'status_kehadiran_id', value: 3 } });
  cariSemua(layar.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  return terkirim[0].tanggal;
};

describe('tanggal absensi manual', () => {
  it('tanggal pilihan admin dikirim tanpa bergeser, apa pun zona perangkatnya', () => {
    assert.equal(tambahAbsensi(new Date(2026, 4, 5)), '2026-05-05');
  });
});
