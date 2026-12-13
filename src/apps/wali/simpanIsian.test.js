// Menyimpan isian anak: formulir terkunci selagi menyimpan, draf hanya dibuang bila sama dengan yang dikirim, kontrol versi
// (409) tanpa menimpa, dan 503. Halaman IsiDataWali dan mutasi TanStack NYATA; hanya server dan penyimpanan yang tiruan.
import { setImmediate as giliranBerikut, setTimeout as tidur } from 'node:timers/promises';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const SISWA = 's1';
const AKUN = 11;

const area = () => {
  const isi = new Map();
  return {
    isi,
    getItem: (k) => isi.get(k) ?? null,
    setItem: (k, v) => { isi.set(k, String(v)); },
    removeItem: (k) => { isi.delete(k); },
    clear: () => { isi.clear(); },
    key: (i) => [...isi.keys()][i] ?? null,
    get length() { return isi.size; },
  };
};

/** Server berversi: PUT dengan versi basi dijawab 409, seperti kontrak WALI-BE. */
const buatServer = () => {
  const server = {
    isian: { kesehatan: { status: 'sehat', kondisi: [], golongan_darah: 'A', alergi: null } },
    versi: { kesehatan: 'v1' },
    put: [],
    tahan: null,
    paksa: null,
    dataAnak: () => ({
      siswa: { id: SISWA, nama: 'Murid Contoh' },
      data: structuredClone(server.isian),
      ...(server.tanpaVersi ? {} : { versi: { ...server.versi } }),
      status: { ekonomi: 'kosong', geografis: 'kosong', kesehatan: 'lengkap', kendaraan: 'kosong' },
    }),
    axios: {
      put: async (url, badan, opsi) => {
        server.put.push({ url, badan, params: opsi?.params });
        if (server.tahan) await server.tahan;
        if (server.paksa) throw Object.assign(new Error('galat'), { response: server.paksa });
        const bagian = url.split('/').pop();
        // Sama dengan backend: tanpa query tidak diperiksa; "null" berarti belum pernah diisi.
        const diminta = opsi?.params?.versi;
        if (diminta !== undefined && (diminta === 'null' || diminta === '' ? null : diminta) !== server.versi[bagian]) {
          throw Object.assign(new Error('409'), {
            response: { status: 409, headers: {}, data: { kode: 'DATA_BERUBAH', msg: 'Data sudah diubah dari tab atau perangkat lain. Muat ulang untuk melihat perubahan.' } },
          });
        }
        server.isian[bagian] = badan;
        server.versi[bagian] = `v${server.put.length + 1}`;
        return { data: { msg: 'disimpan', data: server.dataAnak() } };
      },
    },
  };
  return server;
};

let m;
const asli = {};
before(async () => {
  ['sessionStorage', 'localStorage', 'document'].forEach((n) => { asli[n] = Object.getOwnPropertyDescriptor(globalThis, n); });
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: { getElementById: () => null } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: area() });
  m = await muatModulUji({
    isi: 'src/views/apps/wali/IsiDataWali.jsx',
    draf: 'src/apps/wali/useDraf.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { get: async () => ({ data: {} }), put: (...a) => globalThis.__server.axios.put(...a) };',
      // Alat uji tidak menyediakan useSearchParams.
      '^react-router-dom$': `
        const u = () => globalThis.__uji;
        export const useNavigate = () => u().navigate;
        export const useParams = () => u().params;
        export const useSearchParams = () => [new URLSearchParams(), () => {}];
        export const Navigate = function Navigate() { return null; };
      `,
    },
  });
});
after(() => {
  Object.entries(asli).forEach(([nama, d]) => { if (d) Object.defineProperty(globalThis, nama, d); else delete globalThis[nama]; });
});

const tunda = () => {
  let lepas;
  const janji = new Promise((r) => { lepas = r; });
  return { janji, lepas };
};
const giliran = async () => {
  for (let i = 0; i < 10; i += 1) await giliranBerikut();
  await tidur(5);
};
const gunakanSimpanan = (simpanan) => Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: simpanan });
const KUNCI_DRAF = `abseninaja_wali_draf_${AKUN}_${SISWA}_kesehatan`;

/** Satu "tab": halaman isian kesehatan dengan sessionStorage dan klien kuerinya sendiri. */
const bukaTab = ({ simpanan = area(), klien = new QueryClient() } = {}) => {
  const server = globalThis.__server;
  const tab = { simpanan, klien, navigasi: [], cache: server.dataAnak(), gagalMuat: false, tahanMuat: null, jumlahGet: 0 };
  let pengamat = null;
  const pakai = () => {
    gunakanSimpanan(simpanan);
    globalThis.__uji = {
      state: { user: { role: 'wali siswa', userId: AKUN } },
      params: { siswaId: SISWA, bagian: 'kesehatan' },
      navigate: (...a) => tab.navigasi.push(a),
      queryClient: klien,
      useQuery: () => ({
        data: tab.cache, isLoading: false, isFetching: false, isFetchedAfterMount: true, error: null,
        refetch: async () => {
          tab.jumlahGet += 1;
          if (tab.tahanMuat) await tab.tahanMuat;
          if (tab.gagalMuat) return { isError: true };
          tab.cache = server.dataAnak();
          return { isError: false };
        },
      }),
      useIsMutating: (saringan) => klien.isMutating(saringan),
      useMutation: (opsi) => {
        if (!pengamat) {
          pengamat = new MutationObserver(klien, opsi);
          tab.lepasPengamat = pengamat.subscribe(() => {});
        } else pengamat.setOptions(opsi);
        return {
          isPending: pengamat.getCurrentResult().isPending,
          mutate: (v, cb) => { pengamat.mutate(v, cb).catch(() => {}); },
        };
      },
    };
  };
  let halaman;
  let formulir = null;
  let kunci = null;
  const pohonHalaman = () => {
    pakai();
    halaman ??= renderDangkal(m.isi.default, {});
    return halaman.render();
  };
  tab.tunggu = () => cariSemua(pohonHalaman(), (_el, n) => n === 'TungguSimpan')[0];
  tab.pohon = () => {
    const bungkus = tab.tunggu();
    pakai();
    const el = bungkus.props.children;
    if (!formulir || kunci !== el.key) {
      pengamat = null;
      formulir = renderDangkal(el.type, el.props);
      kunci = el.key;
    }
    pakai();
    return formulir.render(el.props);
  };
  const cari = (cocok) => cariSemua(tab.pohon(), cocok)[0];
  tab.isian = () => cari((_el, n) => n === 'FormKesehatan').props;
  tab.tinggalkan = () => formulir.bongkar();
  tab.teksStatus = () => cariSemua(tab.pohon(), (el) => el.props.role === 'status').map((el) => teksPohon(el)).join(' | ');
  // Menekan "Ganti" di dialog; janjinya baru selesai sesudah GET selesai.
  tab.ganti = () => cariSemua(tab.dialog().children, (el) => teksPohon(el).trim() === 'Ganti')[0].props.onClick;
  tab.ubah = (perubahan) => { tab.isian().ubah((f) => ({ ...f, ...perubahan })); tab.pohon(); };
  tab.kunciForm = () => cari((el) => el.props.component === 'fieldset').props;
  tab.tombol = (teks) => cari((el) => typeof el.props.onClick === 'function' && teksPohon(el).trim().startsWith(teks))?.props;
  tab.simpanBtn = () => cari((el, n) => n === 'Button' && el.props.variant === 'contained' && el.props.fullWidth).props;
  tab.toast = () => cari((_el, n) => n === 'Snackbar').props.message;
  tab.peringatan = () => cariSemua(tab.pohon(), (el, n) => n === 'Alert' && el.props.role === 'alert').map((el) => teksPohon(el)).join(' | ');
  tab.dialog = () => cari((_el, n) => n === 'Dialog').props;
  tab.draf = () => JSON.parse(simpanan.getItem(KUNCI_DRAF) ?? 'null');
  tab.pohon();
  return tab;
};

beforeEach(() => { globalThis.__server = buatServer(); });

describe('(H1) selama menyimpan', () => {
  it('formulir terkunci, tombol tidak dapat ditekan ganda, lalu draf dibuang dan berpindah', async () => {
    const tab = bukaTab();
    tab.ubah({ alergi: 'udang' });
    assert.equal(tab.draf().isian.alergi, 'udang');
    const server = tunda();
    globalThis.__server.tahan = server.janji;

    const tombol = tab.simpanBtn();
    tombol.onClick();
    tombol.onClick(); // klik ganda sebelum sempat dirender ulang
    await giliran();
    assert.equal(globalThis.__server.put.length, 1);
    assert.equal(tab.kunciForm().disabled, true);
    assert.equal(tab.kunciForm().inert, true);
    assert.equal(tab.simpanBtn().disabled, true);
    tab.isian().ubah((f) => ({ ...f, alergi: 'diketik saat terkunci' }));
    assert.equal(tab.isian().nilai.alergi, 'udang', 'isian tidak berubah selama terkunci');
    tab.simpanBtn().onClick();
    await giliran();
    assert.equal(globalThis.__server.put.length, 1);

    server.lepas();
    await giliran();
    assert.equal(tab.draf(), null);
    assert.equal(tab.navigasi.length, 1);
    assert.equal(tab.kunciForm().disabled, false);
  });

  it('isi yang berubah sesudah dikirim tidak dibuang: draf tetap, tidak berpindah, ada pemberitahuan', async () => {
    const tab = bukaTab();
    tab.ubah({ alergi: 'udang' });
    const ubahSebelumTerkunci = tab.isian().ubah;
    const server = tunda();
    globalThis.__server.tahan = server.janji;
    tab.simpanBtn().onClick();
    await giliran();
    // Seakan ada jalur ubah yang lolos dari kunci (mis. ditangkap sebelum penyimpanan dimulai).
    ubahSebelumTerkunci((f) => ({ ...f, alergi: 'udang dan kacang' }));
    tab.pohon();
    server.lepas();
    await giliran();

    assert.equal(globalThis.__server.isian.kesehatan.alergi, 'udang');
    assert.equal(tab.navigasi.length, 0);
    assert.equal(tab.toast(), 'Tersimpan. Ada perubahan baru yang belum disimpan.');
    assert.deepEqual([tab.draf().isian.alergi, tab.draf().versi], ['udang dan kacang', 'v2']);

    globalThis.__server.tahan = null;
    tab.simpanBtn().onClick();
    await giliran();
    assert.deepEqual(globalThis.__server.put[1].params, { versi: 'v2' }, 'simpan berikutnya memakai versi baru');
    assert.equal(globalThis.__server.isian.kesehatan.alergi, 'udang dan kacang');
    assert.equal(tab.draf(), null);
  });

  it('gagal: draf utuh dan formulir aktif lagi', async () => {
    const tab = bukaTab();
    tab.ubah({ alergi: 'udang' });
    globalThis.__server.paksa = { status: 500, headers: {}, data: {} };
    tab.simpanBtn().onClick();
    await giliran();
    assert.equal(tab.draf().isian.alergi, 'udang');
    assert.equal(tab.kunciForm().disabled, false);
    assert.equal(tab.simpanBtn().disabled, false);
    assert.equal(tab.navigasi.length, 0);
  });

  it('formulir sudah dilepas saat jawaban tiba: draf yang sama dibuang, draf yang berbeda dipertahankan', async () => {
    for (const [sesudah, harapan] of [[null, null], ['diubah di halaman lain', 'diubah di halaman lain']]) {
      globalThis.__server = buatServer();
      const tab = bukaTab();
      tab.ubah({ alergi: 'udang' });
      const server = tunda();
      globalThis.__server.tahan = server.janji;
      tab.simpanBtn().onClick();
      await giliran();
      tab.lepasPengamat();
      gunakanSimpanan(tab.simpanan);
      if (sesudah) {
        const draf = tab.draf();
        tab.simpanan.setItem(KUNCI_DRAF, JSON.stringify({ ...draf, isian: { ...draf.isian, alergi: sesudah } }));
      }
      server.lepas();
      await giliran();
      assert.equal(tab.draf()?.isian.alergi ?? null, harapan);
      if (harapan) assert.equal(tab.draf().versi, 'v2');
      assert.equal(tab.navigasi.length, 0);
    }
  });

  it('bagian yang dibuka lagi selagi simpanannya berjalan menunggu hasilnya dulu', async () => {
    const tab = bukaTab();
    tab.ubah({ alergi: 'udang' });
    const server = tunda();
    globalThis.__server.tahan = server.janji;
    tab.simpanBtn().onClick();
    await giliran();

    const lagi = bukaTabBaru(tab);
    const bungkus = () => { gunakanSimpanan(tab.simpanan); return lagi.render(lagi.props()); };
    assert.match(teksPohon(bungkus()), /Menunggu simpanan sebelumnya selesai/);
    server.lepas();
    await giliran();
    assert.equal(bungkus(), lagi.anak(), 'formulir dipasang sesudah simpanan selesai');
  });
});

/** Pembungkus TungguSimpan yang baru dipasang di tab yang sama (halaman dibuka lagi). */
function bukaTabBaru(tab) {
  const el = tab.tunggu();
  const r = renderDangkal(el.type, el.props);
  return { render: (props) => r.render(props), props: () => el.props, anak: () => el.props.children };
}

describe('(H2) kontrol versi', () => {
  it('versi dari GET dikirim sebagai query; belum pernah diisi = "null"; server tanpa versi = tanpa query', async () => {
    const tab = bukaTab();
    tab.simpanBtn().onClick();
    await giliran();
    assert.deepEqual(globalThis.__server.put[0].params, { versi: 'v1' });

    globalThis.__server = buatServer();
    globalThis.__server.versi.kesehatan = null;
    const baru = bukaTab();
    baru.simpanBtn().onClick();
    await giliran();
    assert.deepEqual(globalThis.__server.put[0].params, { versi: 'null' });

    globalThis.__server = buatServer();
    globalThis.__server.tanpaVersi = true;
    const tanpa = bukaTab();
    tanpa.simpanBtn().onClick();
    await giliran();
    assert.equal(globalThis.__server.put[0].params, undefined);
  });

  it('dua perangkat mengisi pertama kali: yang kedua mendapat 409, bukan menimpa', async () => {
    globalThis.__server.versi.kesehatan = null;
    const satu = bukaTab();
    const dua = bukaTab();
    satu.ubah({ alergi: 'udang' });
    satu.simpanBtn().onClick();
    await giliran();
    dua.ubah({ golongan_darah: 'B' });
    dua.simpanBtn().onClick();
    await giliran();
    assert.equal(globalThis.__server.isian.kesehatan.alergi, 'udang');
    assert.match(dua.peringatan(), /Data sudah diubah/);
  });

  const duaTab = async () => {
    const satu = bukaTab();
    const dua = bukaTab(); // formulir lama: dibuka sebelum tab 1 menyimpan
    satu.ubah({ alergi: 'udang' });
    satu.simpanBtn().onClick();
    await giliran();
    dua.ubah({ golongan_darah: 'B' });
    dua.simpanBtn().onClick();
    await giliran();
    return { satu, dua };
  };

  it('dua tab: tab kedua mendapat 409, perubahan tab pertama utuh, draf tab kedua utuh, tanpa simpan ulang', async () => {
    const { dua } = await duaTab();
    assert.equal(globalThis.__server.put.length, 2);
    assert.deepEqual([globalThis.__server.isian.kesehatan.alergi, globalThis.__server.isian.kesehatan.golongan_darah], ['udang', 'A']);
    assert.deepEqual([dua.draf().isian.golongan_darah, dua.draf().versi], ['B', 'v1']);
    assert.match(dua.peringatan(), /Data sudah diubah dari tab atau perangkat lain\. Muat ulang untuk melihat perubahan\./);
    assert.ok(dua.tombol('Muat ulang data terbaru'));
    assert.equal(dua.navigasi.length, 0);

    dua.tombol('Tetap di sini').onClick();
    assert.equal(dua.peringatan(), '');
    assert.equal(dua.draf().isian.golongan_darah, 'B');
    assert.equal(globalThis.__server.put.length, 2);
  });

  it('muat ulang meminta konfirmasi, lalu mengganti formulir dengan data terbaru', async () => {
    const { dua } = await duaTab();
    dua.tombol('Muat ulang data terbaru').onClick();
    assert.equal(dua.dialog().open, true);
    assert.equal(dua.draf().isian.golongan_darah, 'B', 'belum ada yang dibuang sebelum dikonfirmasi');
    await cariSemua(dua.dialog().children, (el) => teksPohon(el).trim() === 'Ganti')[0].props.onClick();
    await giliran();
    assert.equal(dua.draf(), null);
    assert.equal(dua.isian().nilai.alergi, 'udang');
    assert.equal(dua.isian().nilai.golongan_darah, 'A');

    dua.ubah({ golongan_darah: 'B' });
    dua.simpanBtn().onClick();
    await giliran();
    assert.deepEqual(globalThis.__server.put.at(-1).params, { versi: 'v2' });
    assert.deepEqual([globalThis.__server.isian.kesehatan.alergi, globalThis.__server.isian.kesehatan.golongan_darah], ['udang', 'B']);
  });

  it('muat ulang gagal: isian dan draf tetap', async () => {
    const { dua } = await duaTab();
    dua.gagalMuat = true;
    dua.tombol('Muat ulang data terbaru').onClick();
    await cariSemua(dua.dialog().children, (el) => teksPohon(el).trim() === 'Ganti')[0].props.onClick();
    await giliran();
    assert.equal(dua.draf().isian.golongan_darah, 'B');
    assert.equal(dua.isian().nilai.golongan_darah, 'B');
    assert.match(dua.toast(), /belum dapat diambil/);
  });

  /** Tab kedua sesudah 409, "Ganti" sudah ditekan, GET-nya ditahan sampai `lepas()`. */
  const gantiTertunda = async () => {
    const { dua } = await duaTab();
    const get = tunda();
    dua.tahanMuat = get.janji;
    // Fungsi ubah yang ditangkap sebelum terkunci: mewakili jalur yang lolos dari kunci.
    const ubahSebelumTerkunci = dua.isian().ubah;
    dua.tombol('Muat ulang data terbaru').onClick();
    const ganti = dua.ganti();
    const janji = ganti();
    dua.pohon();
    return { dua, lepas: get.lepas, janji, ganti, ubahSebelumTerkunci };
  };

  it('selagi GET tertunda formulir terkunci: tidak bisa mengetik, menyimpan, atau membuang; lalu data terbaru dipakai', async () => {
    const { dua, lepas, janji, ganti } = await gantiTertunda();
    assert.equal(dua.kunciForm().disabled, true);
    assert.equal(dua.kunciForm().inert, true);
    assert.equal(dua.simpanBtn().disabled, true);
    assert.match(teksPohon(dua.simpanBtn().children), /Memuat data terbaru/);
    assert.match(dua.teksStatus(), /Memuat data terbaru/);
    dua.isian().ubah((f) => ({ ...f, golongan_darah: 'O' }));
    assert.equal(dua.isian().nilai.golongan_darah, 'B', 'isian tidak berubah selama terkunci');
    dua.simpanBtn().onClick();
    ganti(); // klik kedua pada tombol dialog yang sedang menutup
    await giliran();
    assert.equal(globalThis.__server.put.length, 2, 'tidak ada PUT baru');
    assert.equal(dua.jumlahGet, 1, 'satu GET saja');
    assert.equal(dua.draf().isian.golongan_darah, 'B', 'draf belum dibuang sebelum data tiba');

    lepas();
    await janji;
    assert.equal(dua.draf(), null);
    assert.equal(dua.isian().nilai.golongan_darah, 'A');
    assert.equal(dua.kunciForm().disabled, false);
    assert.equal(dua.simpanBtn().disabled, false);
  });

  it('isian yang tetap berubah selagi GET tertunda tidak ditimpa, dan versi dasarnya tidak dinaikkan', async () => {
    const { dua, lepas, janji, ubahSebelumTerkunci } = await gantiTertunda();
    ubahSebelumTerkunci((f) => ({ ...f, golongan_darah: 'O' }));
    dua.pohon();
    lepas();
    await janji;
    assert.deepEqual([dua.draf().isian.golongan_darah, dua.draf().versi], ['O', 'v1']);
    assert.equal(dua.isian().nilai.golongan_darah, 'O');
    assert.equal(dua.kunciForm().disabled, false);
    assert.match(dua.toast(), /tidak diganti/);
    assert.match(dua.peringatan(), /Data sudah diubah/);
    dua.simpanBtn().onClick();
    await giliran();
    assert.equal(globalThis.__server.isian.kesehatan.alergi, 'udang', 'perubahan tab pertama tidak tertimpa diam-diam');
    assert.equal(dua.draf().isian.golongan_darah, 'O');
  });

  it('GET tertunda lalu gagal: formulir aktif lagi, draf utuh, ada pesan', async () => {
    const { dua, lepas, janji } = await gantiTertunda();
    dua.gagalMuat = true;
    lepas();
    await janji;
    assert.equal(dua.kunciForm().disabled, false);
    assert.equal(dua.simpanBtn().disabled, false);
    assert.equal(dua.teksStatus(), '');
    assert.equal(dua.draf().isian.golongan_darah, 'B');
    assert.match(dua.toast(), /belum dapat diambil/);
    dua.ubah({ golongan_darah: 'O' });
    assert.equal(dua.draf().isian.golongan_darah, 'O');
    dua.tahanMuat = null;
    dua.gagalMuat = false;
    dua.tombol('Muat ulang data terbaru').onClick();
    await dua.ganti()();
    assert.equal(dua.draf(), null, 'muat ulang bisa dicoba lagi');
  });

  it('halaman ditinggalkan selagi GET tertunda: draf tidak dibuang dan formulir tidak dipasang ulang', async () => {
    const { dua, lepas, janji } = await gantiTertunda();
    const kunciAwal = dua.tunggu().props.children.key;
    dua.tinggalkan();
    lepas();
    await janji;
    assert.equal(dua.draf()?.isian.golongan_darah, 'B');
    assert.equal(dua.tunggu().props.children.key, kunciAwal);
  });

  it('draf yang dipulihkan memakai versi dasarnya sendiri, bukan versi terbaru', async () => {
    const simpanan = area();
    const lama = bukaTab({ simpanan });
    lama.ubah({ golongan_darah: 'O' });
    globalThis.__server.versi.kesehatan = 'v9'; // diubah dari perangkat lain
    const dibukaLagi = bukaTab({ simpanan });
    assert.equal(dibukaLagi.isian().nilai.golongan_darah, 'O');
    dibukaLagi.simpanBtn().onClick();
    await giliran();
    assert.deepEqual(globalThis.__server.put[0].params, { versi: 'v1' });
    assert.equal(dibukaLagi.draf().isian.golongan_darah, 'O');
  });
});

describe('peringatan terlihat', () => {
  it('409 dan 503 menggulir ke peringatannya (tombol Simpan menempel di layar, peringatannya tidak)', async () => {
    const digulir = [];
    const asliDoc = globalThis.document;
    const asliJendela = globalThis.window;
    globalThis.document = { getElementById: (id) => ({ scrollIntoView: () => digulir.push(id) }) };
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    try {
      const tab = bukaTab();
      globalThis.__server.versi.kesehatan = 'v9';
      tab.simpanBtn().onClick();
      await giliran();
      tab.pohon();
      assert.deepEqual(digulir, ['f-konflik']);

      globalThis.__server.paksa = { status: 503, headers: { 'retry-after': '1' }, data: {} };
      tab.simpanBtn().onClick();
      await giliran();
      tab.pohon();
      assert.equal(digulir.at(-1), 'f-sibuk');
      await tidur(1100);
    } finally {
      globalThis.document = asliDoc;
      globalThis.window = asliJendela;
    }
  });
});

describe('(S2) 503', () => {
  it('PUT: "Layanan sibuk, coba lagi", jeda dari Retry-After, draf utuh, lalu dapat dicoba lagi', async () => {
    const tab = bukaTab();
    tab.ubah({ alergi: 'udang' });
    globalThis.__server.paksa = { status: 503, headers: { 'retry-after': '1' }, data: { msg: 'Layanan sibuk, coba lagi' } };
    tab.simpanBtn().onClick();
    await giliran();
    assert.match(tab.peringatan(), /Layanan sibuk, coba lagi/);
    const tombolLagi = () => cariSemua(tab.pohon(), (el, n) => n === 'Alert' && teksPohon(el).includes('Layanan sibuk'))[0].props.action.props;
    assert.equal(tombolLagi().disabled, true);
    assert.equal(tab.simpanBtn().disabled, true);
    assert.equal(tab.draf().isian.alergi, 'udang');
    assert.equal(globalThis.__server.put.length, 1, 'tidak diulang otomatis');

    await tidur(1100);
    tab.pohon();
    assert.equal(tombolLagi().disabled, false);
    globalThis.__server.paksa = null;
    tombolLagi().onClick();
    await giliran();
    assert.equal(globalThis.__server.put.length, 2);
    assert.equal(tab.draf(), null);
  });
});
