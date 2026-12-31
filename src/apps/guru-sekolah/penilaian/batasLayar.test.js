// Lembar nilai Penilaian memakai batas yang berlaku (kontrak KKTP-SATU). Semua nama dan angka karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { layar: 'src/apps/guru-sekolah/penilaian/LayarIsi.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

/** Elemen isi formulir di dalam bingkai, lalu dirender untuk membaca judul dan daftar muridnya. */
const buka = (Layar, data, props) => {
  globalThis.__uji = {
    navigate: () => {},
    queryClient: { removeQueries: () => {} },
    useQuery: () => ({ data, dataUpdatedAt: 1, isError: false, refetch: () => {} }),
  };
  const bingkai = renderDangkal(Layar, { api: {}, userId: 7, zona: 'Asia/Jakarta', pergi: () => {}, ...props }).render();
  const isi = bingkai.props.children(data);
  const pohon = renderDangkal(isi.type, isi.props).render();
  return { sub: cariNama(pohon, 'Kepala').props.sub[0], kkm: cariNama(pohon, 'DaftarNilaiMurid').props.kkm };
};

const sesi = (meta) => buka(m.layar.IsiSesi, { meta: { judul: 'Tes lisan', ...meta }, data: [] }, { penilaianId: 'p-1' });
const tugas = (isi) => buka(m.layar.IsiTugas, { data: { tugas: { judul: 'Latihan', status: 'PUBLISHED', ...isi }, roster: [] }, meta: {} }, { tugasId: 't-1' });

describe('lembar Penilaian: batas ketuntasan', () => {
  const dariTp = { kkm: 70, kkm_berlaku: 75, kkm_sumber: 'TP', kktp_tp: [{ kode: '1.1', kktp: 75 }] };

  it('dari TP: daftar memakai kkm_berlaku dan judul menyebut asalnya', () => {
    for (const r of [sesi(dariTp), tugas(dariTp)]) {
      assert.equal(r.kkm, 75);
      assert.match(r.sub, /Batas 75 dari KKTP TP 1\.1/);
      assert.doesNotMatch(r.sub, /KKTP 70/);
    }
  });

  it('server lama memakai kkm; null tidak menampilkan batas', () => {
    assert.deepEqual([sesi({ kkm: 70 }).kkm, sesi({ kkm: 70, kkm_berlaku: null }).kkm], [70, null]);
    assert.match(tugas({ kkm: 70 }).sub, /KKTP 70$/);
    assert.doesNotMatch(tugas({ kkm: 70, kkm_berlaku: null }).sub, /KKTP/);
  });
});
