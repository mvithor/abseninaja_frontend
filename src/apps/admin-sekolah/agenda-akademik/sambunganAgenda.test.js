// Sambungan layar Agenda Akademik: apa yang terkirim, dan kapan alasan tanggal lampau diminta.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      form: 'src/apps/admin-sekolah/agenda-akademik/Form/AgendaForm.jsx',
      daftar: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
    },
    {
      tiruan: {
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
      },
    },
  );
});

const hariIni = hariIniDiZona('Asia/Jakarta');
const agenda = (mulai) => ({
  id: 'a1', jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', judul: 'Libur sekolah', keterangan: null,
  tanggal_mulai: mulai, tanggal_selesai: mulai, diperbarui_pada: '2026-12-01T00:00:00.000Z',
});

/** Render dengan mutasi tiruan yang mencatat kiriman. */
function pasang(komponen, props, kueri = { data: [] }) {
  const kiriman = [];
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { userId: 7 } },
    useQuery: () => ({ isError: false, refetch: () => {}, ...kueri }),
    useMutation: () => ({ mutate: (isi) => kiriman.push(isi), isPending: false }),
  };
  const r = renderDangkal(komponen, props);
  return { kiriman, render: () => r.render() };
}
const kirimForm = (layar) => cariSemua(layar.render(), (el) => el.props.component === 'form')[0]
  .props.onSubmit({ preventDefault: () => {} });
const dialogAlasan = (layar) => cariNama(layar.render(), 'DialogAlasanLampau');

describe('formulir agenda', () => {
  it('tanggal mendatang langsung terkirim dengan diperbarui_pada, tanpa konfirmasi lampau', () => {
    const layar = pasang(m.form.default, { userId: 7, agenda: agenda(geserHari(hariIni, 10)) });
    kirimForm(layar);
    assert.equal(dialogAlasan(layar), null);
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].aksi, 'ubah');
    assert.equal(layar.kiriman[0].badan.diperbarui_pada, '2026-12-01T00:00:00.000Z');
    assert.equal(layar.kiriman[0].alasan, undefined);
  });

  it('tanggal lampau ditahan sampai alasan dikonfirmasi', () => {
    const layar = pasang(m.form.default, { userId: 7, agenda: agenda(geserHari(hariIni, -3)) });
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    dialogAlasan(layar).props.onKonfirmasi('salah tanggal');
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].alasan, 'salah tanggal');
  });

  it('isian belum lengkap tidak mengirim apa pun', () => {
    const layar = pasang(m.form.default, { userId: 7 });
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    assert.equal(dialogAlasan(layar), null);
  });
});

describe('hapus dari daftar', () => {
  const tabel = (layar) => cariNama(layar.render(), 'AgendaTable').props;

  it('agenda mendatang memakai konfirmasi biasa', () => {
    const butir = agenda(geserHari(hariIni, 10));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    tabel(layar).handleDelete(butir);
    assert.equal(dialogAlasan(layar), null);
    cariNama(layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1' }]);
  });

  it('agenda lampau meminta alasan', () => {
    const butir = agenda(geserHari(hariIni, -3));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    tabel(layar).handleDelete(butir);
    assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
    dialogAlasan(layar).props.onKonfirmasi('dobel isi');
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1', alasan: 'dobel isi' }]);
  });
});
