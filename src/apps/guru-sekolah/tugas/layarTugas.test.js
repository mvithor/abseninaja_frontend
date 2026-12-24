// Sambungan layar tugas: muat ulang gagal tidak membongkar formulir, tanggal draf menurut zona sekolah, kategori dan
// hapus lampiran sesudah sebagian terkirim atau sesi berganti. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x', search: '' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/TugasFormPage.jsx',
      formulir: 'src/apps/guru-sekolah/tugas/FormulirTugas.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = async () => {};',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jayapura";',
      },
    },
  );
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });
const JADWAL = { data: { groups: [{ mapel_id: 1, label: 'Mapel', slots: [{ offering_id: 'o-1', kelas: 'IX A' }, { offering_id: 'o-2', kelas: 'IX B' }] }] } };

const pasangHalaman = ({ id = null, hasil }) => {
  const opsi = {};
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    searchParams: [new URLSearchParams(id ? { id } : {}), () => {}],
    useQuery: (o) => {
      const nama = o.queryKey[0] === 'guru-tugas-jadwal' ? 'jadwal' : o.queryKey[3];
      opsi[nama] = o;
      return { isError: false, refetch: () => {}, ...hasil[nama] };
    },
  };
  const pohon = renderDangkal(m.halaman.default).render();
  return { opsi, formulir: cariNama(pohon, 'FormulirTugas'), galat: cariNama(pohon, 'GalatKp') };
};

describe('halaman formulir tugas', () => {
  it('muat ulang jadwal yang gagal tidak membongkar formulir', () => {
    const r = pasangHalaman({ hasil: { jadwal: { data: JADWAL, isError: true, error: new Error('putus') } } });
    assert.ok(r.formulir);
    assert.equal(r.galat, null);
    assert.equal(r.opsi.jadwal.refetchOnWindowFocus, false);
    assert.equal(r.opsi.jadwal.refetchOnReconnect, false);
    assert.ok(pasangHalaman({ hasil: { jadwal: { isError: true, error: new Error('putus') } } }).galat, 'gagal muat pertama tetap tampil');
  });

  it('tanggal draf lama mengikuti zona sekolah, sama dengan halaman rincian', () => {
    const due_at = '2026-12-30T16:59:59.000Z';
    const r = pasangHalaman({
      id: 't-1',
      hasil: {
        jadwal: { data: JADWAL },
        rincian: { data: { id: 't-1', status: 'DRAFT', offering_id: 'o-1', due_at } },
        prefill: { data: { offering_id: 'o-1', judul: 'Draf', due_date: '2026-12-30' } },
      },
    });
    assert.equal(r.formulir.props.awal.tenggat, '2026-12-31');
  });
});

const AWAL = {
  offeringIds: ['o-1', 'o-2'], judul: 'Latihan', instruksi: '', kategori: 'HARIAN', sifat: '', kkm: '', jenisSoal: '',
  mode: 'FILE', maksLampiran: '3', tenggat: '2026-12-30', terlambat: false, batasTerlambat: '', nilaiMaks: '',
  sasaran: 'FULL_CLASS', murid: [],
};
const KELAS = [{ offeringId: 'o-1', kelas: 'IX A', mapelId: '1', mapel: 'Mapel' }, { offeringId: 'o-2', kelas: 'IX B', mapelId: '1', mapel: 'Mapel' }];

const pasangFormulir = (props) => {
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {}, removeQueries: () => {} },
    useQuery: () => ({ data: undefined, isLoading: false, error: null }),
  };
  return renderDangkal(m.formulir.default, {
    userId: 7, hariIni: '2026-12-24', awal: AWAL, mode: 'baru', kelasList: KELAS, onSelesai: () => {}, ...props,
  });
};
const tombol = (layar, teks) => cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === teks)[0];

describe('formulir tugas sesudah kirim', () => {
  it('kategori terkunci begitu satu kelas tersimpan, supaya kelas yang gagal tidak terbuang', async () => {
    const api = {
      buatTugas: async (d) => {
        if (d.offering_id === 'o-2') throw Object.assign(new Error('x'), { response: { status: 429, data: {}, headers: {} } });
        return { data: { id: 't-1', status: 'DRAFT' } };
      },
    };
    const layar = pasangFormulir({ api });
    const kategori = () => cariSemua(layar.render(), (e, n) => n === 'Pilihan' && e.props.nilai === 'HARIAN')[0];
    assert.equal(kategori().props.mati, false);
    await tombol(layar, 'Simpan draf').props.onClick();
    await tunggu();
    assert.equal(kategori().props.mati, true);
  });

  it('hapus lampiran membawa penjaga sesi; jawaban sesudah sesi berganti tidak mengubah layar', async () => {
    let konfig;
    let lepas;
    const api = { hapusLampiran: (_t, _l, k) => { konfig = k; return new Promise((r) => { lepas = r; }); } };
    const layar = pasangFormulir({ api, mode: 'draf', tugas: { id: 't-1', lampiran: [{ id: 'l-1', file_name: 'soal.pdf' }] } });
    const berkas = () => cariNama(layar.render(), 'BerkasGuru').props;
    berkas().onHapus(berkas().lampiran[0]);
    const kirim = cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus')[0].props.onClick();
    assert.equal(konfig.sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    assert.equal(konfig.sesiMasihSama(), false);
    lepas({});
    await kirim;
    assert.equal(berkas().lampiran.length, 1);
  });
});
