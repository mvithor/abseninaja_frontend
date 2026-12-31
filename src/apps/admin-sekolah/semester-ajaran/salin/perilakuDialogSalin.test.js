// Perilaku sambungan dialog salin: komponen dijalankan lewat perender dangkal (src/utils/ujiKomponen.js), lalu prop yang
// diterima anaknya dibaca dan dipanggil.
import { createRequire } from 'node:module';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import {
  CATATAN_BATAS_DITOLAK_PRATINJAU,
  PESAN_GALAT_SALIN,
  PESAN_HASIL_TIDAK_PASTI,
  kunciMutasiSalin,
  ringkasKelasPratinjau,
} from './salinSemester.js';

const wajib = createRequire(import.meta.url);

// `useReducer` dibangun di atas `useState` perender dangkal.
const REACT_DENGAN_REDUCER = `
const asli = require(${JSON.stringify(wajib.resolve('react'))});
const kait = {};
for (const nama of ['useState', 'useRef', 'useMemo', 'useCallback', 'useEffect', 'useId']) {
  kait[nama] = (...a) => globalThis.__ujiKait[nama](...a);
}
kait.useReducer = (reducer, awal, init) => {
  const [nilai, setel] = globalThis.__ujiKait.useState(() => (init ? init(awal) : awal));
  return [nilai, (aksi) => setel((lama) => reducer(lama, aksi))];
};
module.exports = { ...asli, ...kait };
`;

const TA1 = '11111111-1111-4111-8111-111111111111';
const TA2 = '22222222-2222-4222-8222-222222222222';
const S_GANJIL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S_GENAP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const S_LAMA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OK1 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';

const baris = (id, semester, ta) => ({
  id, semester, tahun_ajaran_id: ta, is_aktif: false, is_locked: false, TahunAjaran: { id: ta, tahun_ajaran: '2026/2027' },
});
const TARGET = baris(S_GENAP, 'genap', TA1);
const DAFTAR = [TARGET, baris(S_GANJIL, 'ganjil', TA1), baris(S_LAMA, 'genap', TA2)];
const PRATINJAU = {
  sumber_id: S_GANJIL,
  lintas_tahun: false,
  kelas: [{
    id: 7, nama_kelas: 'X IPA 1', murid_aktif: 30, dipilih_bawaan: true, offering: { A: 1, C: 1 }, jadwal_sumber: 3,
    offering_kosong: [{ id: OK1, nama_mapel: 'Seni' }],
    offering_akan_dibuat: 1, offering_akan_diadopsi: 0, pengampu_akan_dibuat: 1, jadwal_akan_dibuat: 2, jadwal_akan_ditolak: 1,
    status: 'BARU',
  }],
  ringkasan: { jadwal: { ditolak: 300 } },
  jadwal_ditolak: [],
  jadwal_ditolak_terpotong: true,
};
const galatHttp = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });
const MEMUAT = { data: undefined, status: 'pending', fetchStatus: 'fetching', error: null };
const BERHASIL = { data: PRATINJAU, status: 'success', fetchStatus: 'idle', error: null };

let m;
before(async () => {
  m = await muatModulUji(
    {
      dialog: 'src/apps/admin-sekolah/semester-ajaran/salin/DialogSalinSemester.jsx',
      ditolak: 'src/apps/admin-sekolah/semester-ajaran/salin/DaftarDitolak.jsx',
    },
    {
      tiruan: {
        '^react$': REACT_DENGAN_REDUCER,
        '^@mui/material/styles$': "export const useTheme = () => ({ breakpoints: { down: () => '' } });",
        '(^|/)axiosInstance$': 'export default {};',
      },
    },
  );
});

let hasilKueri;
let opsiKueri;
let opsiMutasi;
let panggilRefetch;
let kiriman;

beforeEach(() => {
  hasilKueri = MEMUAT;
  panggilRefetch = 0;
  kiriman = [];
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.__uji = {
    queryClient: { isMutating: () => 0, invalidateQueries: () => {}, getMutationCache: () => ({ findAll: () => [] }) },
    useQuery: (opsi) => {
      opsiKueri = opsi;
      return { ...hasilKueri, refetch: () => { panggilRefetch += 1; } };
    },
    useMutation: (opsi) => {
      opsiMutasi = opsi;
      return { isPending: false, mutate: (v) => kiriman.push(v) };
    },
  };
});

const buka = (daftar = DAFTAR) => renderDangkal(m.dialog.default, { target: TARGET, daftarSemester: daftar, onTutup: () => {} });
const anak = (r, nama) => cariSemua(r.render(), (_el, n) => n === nama)[0] ?? null;
const tombol = (r, label) => cariSemua(r.render(), (el, n) => n === 'Button' && teksPohon(el) === label)[0] ?? null;
const peringatan = (pohon) => cariSemua(pohon, (_el, n) => n === 'Alert').map(teksPohon);
const keLangkahPratinjau = (r, sumberId = S_GANJIL) => {
  anak(r, 'LangkahSumber').props.onPilih(sumberId);
  tombol(r, 'Lihat Pratinjau').props.onClick();
};

describe('sambungan dialog salin (MEDIUM-B3)', () => {
  it('N5: sumber lintas tahun tidak membuka pratinjau sebelum kotak konfirmasi dicentang', () => {
    const r = buka();
    keLangkahPratinjau(r, S_LAMA);
    assert.equal(anak(r, 'LangkahPratinjau'), null);
    anak(r, 'LangkahSumber').props.onSetujuLintas(true);
    tombol(r, 'Lihat Pratinjau').props.onClick();
    assert.ok(anak(r, 'LangkahPratinjau'));
  });

  it('N6: kartu kelas menghitung dari pilihan yang akan dikirim (jadwal mati, mapel kosong dicentang)', () => {
    const r = buka();
    hasilKueri = BERHASIL;
    keLangkahPratinjau(r);
    const langkah = anak(r, 'LangkahPratinjau');
    const pilihan = { kelasIds: [7], sertakanJadwal: false, kosongIds: [OK1] };
    const isi = renderDangkal(langkah.type, { ...langkah.props, pilihan }).render();
    const kartu = cariSemua(isi, (_el, n) => n === 'KartuKelas');
    assert.equal(kartu.length, 1);
    assert.deepEqual(kartu[0].props.ringkas, ringkasKelasPratinjau(PRATINJAU.kelas[0], pilihan));
    assert.equal(kartu[0].props.ringkas.jadwalDisalin, false);
    assert.equal(kartu[0].props.ringkas.offeringDibuat, 2);
  });

  it('N7: tombol Coba Lagi pada galat pratinjau memuat ulang kueri', () => {
    const r = buka();
    hasilKueri = { data: undefined, status: 'error', fetchStatus: 'idle', error: new Error('Network Error') };
    keLangkahPratinjau(r);
    const langkah = anak(r, 'LangkahPratinjau');
    const isi = renderDangkal(langkah.type, langkah.props).render();
    const alert = cariSemua(isi, (el, n) => n === 'Alert' && el.props.action)[0];
    assert.equal(teksPohon(alert.props.action), 'Coba Lagi');
    alert.props.action.props.onClick();
    assert.equal(panggilRefetch, 1);
  });

  it('keterangan batas 200 baris tampil pada pratinjau terpotong, daftar ditolak menerima total walau tanpa baris', () => {
    const r = buka();
    hasilKueri = BERHASIL;
    keLangkahPratinjau(r);
    const langkah = anak(r, 'LangkahPratinjau');
    const isi = renderDangkal(langkah.type, langkah.props).render();
    assert.ok(cariSemua(isi, (el, n) => n === 'Typography' && teksPohon(el) === CATATAN_BATAS_DITOLAK_PRATINJAU).length === 1);
    const daftar = cariSemua(isi, (_el, n) => n === 'DaftarDitolak')[0];
    assert.deepEqual([daftar.props.tampil, daftar.props.total, daftar.props.terpotong], [0, 300, true]);
    const blok = teksPohon(renderDangkal(m.ditolak.default, daftar.props).render());
    assert.match(blok, /Perkiraan jadwal yang ditolak \(300\)/);
    assert.match(blok, /Rincian 300 baris yang ditolak tidak ditampilkan/);
    assert.match(blok, /Jumlah per alasan belum tersedia/);
  });
});

describe('sambungan peringatan sesudah salin ditolak (LOW-B1)', () => {
  it('pesan yang sama dengan galat pratinjau tidak diulang di atas; tampil lagi bila pratinjau berhasil', () => {
    const r = buka();
    hasilKueri = BERHASIL;
    keLangkahPratinjau(r);
    tombol(r, 'Salin').props.onClick();
    assert.equal(kiriman.length, 1);
    const ditolak = galatHttp(409, { kode: 'TARGET_TERKUNCI' });
    hasilKueri = { data: undefined, status: 'error', fetchStatus: 'idle', error: ditolak };
    opsiMutasi.onError(ditolak);
    assert.deepEqual(peringatan(r.render()), []);
    hasilKueri = BERHASIL;
    assert.deepEqual(peringatan(r.render()), [PESAN_GALAT_SALIN.TARGET_TERKUNCI]);
  });
});

describe('sambungan penyalinan lama yang berakhir belum pasti (HIGH-B1)', () => {
  const pasangMutasiGagal = async () => {
    const qc = new QueryClient();
    const mutasi = qc.getMutationCache().build(qc, {
      mutationKey: kunciMutasiSalin(S_GENAP),
      networkMode: 'always',
      retry: 0,
      mutationFn: async () => { throw galatHttp(504, '<html>'); },
    });
    await mutasi.execute({ targetId: S_GENAP, badan: { sumber_id: S_GANJIL } }).catch(() => {});
    globalThis.__uji.queryClient = { isMutating: () => 1, getMutationCache: () => qc.getMutationCache() };
  };

  it('Periksa Lewat Pratinjau Ulang menjalankan kueri pratinjau untuk sumber yang dikirim', async () => {
    await pasangMutasiGagal();
    const r = buka();
    assert.deepEqual(peringatan(r.render()), [PESAN_HASIL_TIDAK_PASTI]);
    assert.equal(opsiKueri.enabled, false);
    tombol(r, 'Periksa Lewat Pratinjau Ulang').props.onClick();
    assert.equal(anak(r, 'LangkahPratinjau').props.sumberLabel, 'Ganjil 2026/2027');
    assert.equal(opsiKueri.enabled, true);
    assert.ok(opsiKueri.queryKey.includes(S_GANJIL));
  });

  it('sumber sudah tidak ada di daftar: kembali ke pilih sumber dengan peringatan', async () => {
    await pasangMutasiGagal();
    const r = buka(DAFTAR.filter((b) => b.id !== S_GANJIL));
    tombol(r, 'Periksa Lewat Pratinjau Ulang').props.onClick();
    assert.ok(anak(r, 'LangkahSumber'));
    assert.equal(anak(r, 'LangkahPratinjau'), null);
    assert.deepEqual(peringatan(r.render()), [PESAN_HASIL_TIDAK_PASTI]);
    assert.equal(opsiKueri.enabled, false);
  });
});
