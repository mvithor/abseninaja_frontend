// Tujuh layar tulis di portal Waka: aksi yang dilarang kontrak tidak tampil, bidang yang dikosongkan ditandai, dan
// versi baris dikirim balik. Portal diberikan lewat `__uji.konteks`; tanpa itu layar berjalan sebagai admin sekolah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from '../../admin-sekolah/versiData.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      waktu: 'src/views/apps/admin-sekolah/waktu/WaktuList.jsx',
      tabelWaktu: 'src/apps/admin-sekolah/waktu/List/WaktuTable.jsx',
      offering: 'src/views/apps/admin-sekolah/mata-pelajaran/MataPelajaranDetail.jsx',
      jadwal: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelList.jsx',
      agenda: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
      piket: 'src/apps/admin-sekolah/guru-piket/DialogTambahPiket.jsx',
    },
    {
      tiruan: {
        'hooks/useSchoolTimezone(\\.js)?$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async (jalur) => { (globalThis.__panggilan ||= []).push(jalur); return { data: { data: [] } }; },
          delete: async (jalur) => { (globalThis.__panggilan ||= []).push(jalur); return { data: {} }; },
        };`,
      },
    },
  );
});

const pasang = (komponen, { portal, data, props = {}, params }) => {
  const mutasi = [];
  const kueri = [];
  const dibuang = [];
  globalThis.__uji = {
    konteks: portal,
    params,
    state: { user: { userId: 7 }, customizer: {} },
    queryClient: { invalidateQueries: (s) => dibuang.push(s.queryKey) },
    useQuery: (opsi) => { kueri.push(opsi); return { data: data(opsi), isError: false, refetch: () => {} }; },
    useMutation: (opsi) => { mutasi.push(opsi); return { mutate: () => {}, isPending: false }; },
  };
  let pohon;
  const r = renderDangkal(() => { pohon = komponen(props); return pohon; });
  return { mutasi, kueri, dibuang, pohon: () => pohon, render: () => r.render() };
};

const WAKA = 'waka-kurikulum';
const hariIni = hariIniDiZona('Asia/Jakarta');

describe('versi baris', () => {
  it('ditambahkan hanya bila server mengirimnya', () => {
    assert.equal(denganVersi('/a/1', undefined), '/a/1');
    assert.equal(denganVersi('/a/1', null), '/a/1');
    assert.equal(denganVersi('/a/1', 3), '/a/1?versi=3');
    assert.equal(denganVersi('/a/1?forceDetach=true', '2026-12-23T01:02:03Z'), '/a/1?forceDetach=true&versi=2026-12-23T01%3A02%3A03Z');
  });

  it('409 DATA_BERUBAH saja yang dianggap data basi', () => {
    assert.equal(dataBerubah({ response: { status: 409, data: { kode: 'DATA_BERUBAH' } } }), true);
    assert.equal(dataBerubah({ response: { status: 409, data: { kode: 'LAIN' } } }), false);
    assert.equal(dataBerubah(new Error('x')), false);
  });

  it('hapus jadwal mengirim versi barisnya; data basi memuat ulang daftar', async () => {
    const baris = { id: 'j1', versi: 4 };
    const layar = pasang(m.jadwal.default, { data: () => ({ rows: [baris], meta: { total: 1 } }) });
    const hapus = layar.mutasi.at(-1);
    globalThis.__panggilan = [];
    await hapus.mutationFn('j1');
    assert.deepEqual(globalThis.__panggilan, ['/api/v1/admin-sekolah/jadwal-mapel/j1?versi=4']);
    const asli = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try {
      hapus.onError({ response: { status: 409, data: { kode: 'DATA_BERUBAH' } } });
    } finally {
      globalThis.setTimeout = asli;
    }
    layar.render();
    assert.deepEqual(layar.dibuang, [['jadwal-mapel-paged']]);
    assert.equal(cariNama(layar.pohon(), 'Alerts').props.error, PESAN_DATA_BERUBAH);
  });
});

describe('aksi yang disembunyikan untuk Waka', () => {
  it('jam pelajaran: tanpa hapus; admin tetap bisa', () => {
    const data = () => ({ rows: [], meta: { total: 0 } });
    assert.equal(cariNama(pasang(m.waktu.default, { portal: WAKA, data }).pohon(), 'WaktuTable').props.bisaHapus, false);
    assert.equal(cariNama(pasang(m.waktu.default, { data }).pohon(), 'WaktuTable').props.bisaHapus, true);
  });

  it('kelas pengampu mapel: Waka dan admin sama-sama bisa menghapus (kontrak butir 8)', () => {
    const opsi = { params: { id: '2' }, data: () => [] };
    const props = (portal) => cariNama(pasang(m.offering.default, { ...opsi, portal }).pohon(), 'MataPelajaranTableDetail').props;
    assert.equal(props(WAKA).bisaHapus, true);
    assert.equal(props(undefined).bisaHapus, true);
  });

  const agenda = (id, mulai) => ({
    id, jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', judul: 'Libur', tanggal_mulai: mulai, tanggal_selesai: geserHari(hariIni, 5),
  });
  const bukaTabel = (portal) => {
    const layar = pasang(m.agenda.DaftarAgenda, {
      portal, props: { userId: 7 }, data: (o) => (o.queryKey[0] === 'sasaran-agenda' ? { tingkat: [] } : []),
    });
    cariNama(layar.pohon(), 'ToolbarKalender').props.onTampilan('tabel');
    layar.render();
    return layar;
  };

  it('agenda berjalan sejak kemarin terkunci; mulai hari ini boleh', () => {
    const layar = bukaTabel(WAKA);
    const tabel = () => cariNama(layar.pohon(), 'AgendaTable').props;
    const lampau = agenda('a1', geserHari(hariIni, -1));
    assert.equal(tabel().bisaUbah(lampau), false);
    assert.equal(tabel().bisaUbah(agenda('a2', hariIni)), true);

    tabel().handleDelete(lampau);
    layar.render();
    assert.equal(cariNama(layar.pohon(), 'DialogKonfirmasi'), null);
    assert.equal(cariNama(layar.pohon(), 'DialogAlasanLampau'), null);

    tabel().handleEdit(lampau);
    layar.render();
    assert.ok(cariNama(layar.pohon(), 'DialogAgendaTerkunci'));
    assert.equal(cariNama(layar.pohon(), 'DialogAgenda'), null);
  });

  it('admin sekolah tetap bisa mengubah agenda lampau', () => {
    const layar = bukaTabel(undefined);
    assert.equal(cariNama(layar.pohon(), 'AgendaTable').props.bisaUbah(agenda('a1', geserHari(hariIni, -1))), true);
  });

  it('piket: Waka memakai daftar guru dropdown, admin daftar lengkap', async () => {
    for (const [portal, jalur] of [[WAKA, '/api/v1/admin-sekolah/dropdown/guru'], [undefined, '/api/v1/admin-sekolah/guru']]) {
      const layar = pasang(m.piket.default, { portal, data: () => undefined, props: { onTutup: () => {}, onBerhasil: () => {} } });
      globalThis.__panggilan = [];
      await layar.kueri[0].queryFn().catch(() => {});
      assert.deepEqual(globalThis.__panggilan, [jalur]);
    }
  });
});
