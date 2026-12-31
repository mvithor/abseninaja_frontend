// `?kelas_id=` pada Jadwal Pelajaran (tombol Lihat jadwal di halaman Kelas), untuk Admin Sekolah dan Waka.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { jadwal: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelList.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: [] } }) };' } },
  );
});

const KELAS = [{ id: 3, nama_kelas: 'VII A' }, { id: 8, nama_kelas: 'VIII B' }];
const DATA = {
  hari: [{ id: 1, nama_hari: 'Senin' }],
  waktu: [{ id: 11, hari_id: 1, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'KBM' }],
};

const pasang = ({ portal, tautan }) => {
  const diubah = [];
  let kueri = [];
  globalThis.__uji = {
    konteks: portal,
    searchParams: [new URLSearchParams(tautan), (nilai) => diubah.push(nilai)],
    state: { user: { userId: 7 }, customizer: {} },
    queryClient: { invalidateQueries: () => {}, prefetchQuery: () => {} },
    useQuery: (opsi) => {
      kueri.push(opsi);
      const [akar, anak] = opsi.queryKey;
      let data = [];
      if (opsi.queryKey.join(' ').includes('kelas')) data = KELAS;
      else if (akar === 'hariOptions') data = DATA.hari;
      else if (akar === 'waktu-paged') data = DATA.waktu;
      else if (akar === 'jadwal-mapel-paged' && typeof anak === 'object') data = { rows: [], meta: { total: 0 } };
      return { data, isError: false, refetch: () => {} };
    },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  let pohon;
  const r = renderDangkal(() => { kueri = []; pohon = m.jadwal.default({}); return pohon; });
  return {
    diubah,
    kisi: () => cariNama(pohon, 'KisiJadwal').props,
    saringan: () => kueri.find((q) => q.queryKey[0] === 'jadwal-mapel-paged' && typeof q.queryKey[1] === 'object').queryKey[1].filters,
    bukaDaftar: () => { cariNama(pohon, 'Segmen').props.onPilih('daftar'); r.render(); },
    pohon: () => pohon,
  };
};

for (const [peran, portal] of [['admin', undefined], ['waka', 'waka-kurikulum']]) {
  describe(`jadwal dibuka dengan kelas_id (${peran})`, () => {
    it('kisi dan saringan daftar menampilkan kelas itu sejak awal', () => {
      const layar = pasang({ portal, tautan: 'kelas_id=8' });
      assert.equal(layar.kisi().kelas, 'VIII B');
      layar.bukaDaftar();
      assert.equal(layar.saringan().kelas_id, '8');
    });

    it('nilai yang tidak dikenal diabaikan', () => {
      for (const tautan of ['kelas_id=99', 'kelas_id=abc', 'kelas_id=', '']) {
        const layar = pasang({ portal, tautan });
        assert.equal(layar.kisi().kelas, 'VII A', tautan);
        layar.bukaDaftar();
        assert.equal(layar.saringan().kelas_id, '', tautan);
      }
    });
  });
}
