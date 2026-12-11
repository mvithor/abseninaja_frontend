// Sambungan layar libur nasional: kapan alasan diminta dan apa yang terkirim. Sekaligus memastikan tiap layar
// dapat dirender (impor lengkap).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { ZONA_LIBUR } from '../../agenda-akademik/aturanLiburNasional.js';

const VIEW = 'src/views/apps/super-admin/libur-nasional';
let m;
before(async () => {
  m = await muatModulUji(
    {
      daftar: `${VIEW}/LiburNasionalList.jsx`,
      tambah: `${VIEW}/LiburNasionalAdd.jsx`,
      edit: `${VIEW}/LiburNasionalEdit.jsx`,
      halamanTempel: `${VIEW}/LiburNasionalTempel.jsx`,
      form: 'src/apps/super-admin/libur-nasional/LiburForm.jsx',
      tempel: 'src/apps/super-admin/libur-nasional/LiburTempelForm.jsx',
      tabel: 'src/apps/super-admin/libur-nasional/LiburTable.jsx',
      agendaTambah: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaAdd.jsx',
      agendaEdit: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaEdit.jsx',
    },
    { tiruan: { 'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';", '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const hariIni = hariIniDiZona(ZONA_LIBUR);
const libur = (tanggal) => ({ id: 'l1', tanggal, jenis: 'LIBUR_NASIONAL', nama: 'Hari libur', berlaku_naungan: null, sumber: 'SKB' });

function pasang(komponen, props, kueri = { data: [] }) {
  const kiriman = [];
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { userId: 1 } },
    useQuery: () => ({ isError: false, refetch: () => {}, ...kueri }),
    useMutation: () => ({ mutate: (isi) => kiriman.push(isi), isPending: false }),
  };
  const r = renderDangkal(komponen, props);
  return { kiriman, render: () => r.render() };
}
// Halaman terbuka di tampilan Bulan; uji tabel berpindah dulu lewat kontrol segmen, seperti pengguna.
const keTabel = (layar) => cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tabel');
const kirimForm = (layar) => cariSemua(layar.render(), (el) => el.props.component === 'form')[0]
  .props.onSubmit({ preventDefault: () => {} });

describe('layar libur nasional', () => {
  it('semua halaman dapat dirender', () => {
    for (const nama of ['daftar', 'tambah', 'edit', 'halamanTempel', 'agendaTambah', 'agendaEdit']) {
      assert.doesNotThrow(() => pasang(m[nama].default, {}), nama);
    }
    assert.doesNotThrow(() => pasang(m.tabel.default, {
      libur: [libur('2027-01-01')], page: 0, rowsPerPage: 10, isLoading: false, pesanKosong: '',
    }));
  });

  it('tanggal jauh langsung terkirim; tanggal dekat menunggu alasan', () => {
    const jauh = pasang(m.form.default, { userId: 1, libur: libur(geserHari(hariIni, 30)) });
    kirimForm(jauh);
    assert.equal(jauh.kiriman.length, 1);
    assert.equal(jauh.kiriman[0].badan.sumber, 'SKB');

    const dekat = pasang(m.form.default, { userId: 1, libur: libur(geserHari(hariIni, 3)) });
    kirimForm(dekat);
    assert.equal(dekat.kiriman.length, 0);
    cariNama(dekat.render(), 'DialogAlasanLampau').props.onKonfirmasi('ralat SKB');
    assert.equal(dekat.kiriman[0].alasan, 'ralat SKB');
  });

  it('tempel massal dengan tanggal lampau menunggu alasan', () => {
    const layar = pasang(m.tempel.default, { userId: 1 });
    cariSemua(layar.render(), (el) => el.props.id === 'tempelan')[0]
      .props.onChange({ target: { value: '2020-01-01; Tahun Baru' } });
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    cariNama(layar.render(), 'DialogAlasanLampau').props.onKonfirmasi('isi susulan');
    assert.equal(layar.kiriman[0].aksi, 'massal');
    assert.equal(layar.kiriman[0].badan.length, 1);
  });

  it('hapus: tanggal jauh konfirmasi biasa, tanggal lampau wajib alasan', () => {
    const butir = libur(geserHari(hariIni, 30));
    const jauh = pasang(m.daftar.DaftarLibur, { userId: 1 }, { data: [butir] });
    keTabel(jauh);
    cariNama(jauh.render(), 'LiburTable').props.handleDelete(butir);
    cariNama(jauh.render(), 'DialogKonfirmasi').props.onKonfirmasi();
    assert.deepEqual(jauh.kiriman, [{ aksi: 'hapus', id: 'l1' }]);

    const lama = libur(geserHari(hariIni, -30));
    const lampau = pasang(m.daftar.DaftarLibur, { userId: 1 }, { data: [lama] });
    keTabel(lampau);
    cariNama(lampau.render(), 'LiburTable').props.handleDelete(lama);
    cariNama(lampau.render(), 'DialogAlasanLampau').props.onKonfirmasi('salah isi');
    assert.deepEqual(lampau.kiriman, [{ aksi: 'hapus', id: 'l1', alasan: 'salah isi' }]);
  });
});
