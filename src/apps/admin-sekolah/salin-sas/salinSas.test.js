// Halaman Salin nilai SAS admin sekolah terhadap server tiruan sesuai kontrak: daftar, saringan, setujui, tolak,
// tiap kode galat, rute, dan menu.
import { readFileSync } from 'node:fs';
import { afterEach, before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { susunMenuPortal } from '../../../layouts/full/vertical/sidebar/menuSekolah.js';
import { teksHasil, uraiGalatDaftar, uraiGalatKeputusan } from './salinSas.js';

const RUTE = '/api/v1/admin-sekolah/lad-salin-sas';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/admin-sekolah/salin-sas/SalinSasList.jsx',
    tabel: 'src/apps/admin-sekolah/salin-sas/List/SalinSasTable.jsx',
    dialog: 'src/apps/admin-sekolah/salin-sas/DialogKeputusan.jsx',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
  }, {
    tiruan: {
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a), post: (...a) => globalThis.__uji.post(...a) };',
    },
  });
});
afterEach(() => mock.timers.reset());

const butir = (i, lain = {}) => ({
  id: `s-${i}`, status: 'MENUNGGU', kelas: `VII ${i}`, mapel: 'Matematika', guru_lama: `Lama ${i}`, guru_baru: `Baru ${i}`,
  jumlah_nilai: 30, diminta_pada: '2026-12-24T08:00:00+07:00', diputus_pada: null, diputus_oleh: null, alasan_tolak: null,
  hasil: null, ...lain,
});

const galatHttp = (status, kode, headers = {}) => Object.assign(new Error(String(status)), {
  response: { status, data: kode ? { msg: kode, kode } : {}, headers },
});

/** Server tiruan menurut kontrak. `gagalGet` dan `gagalPost` memaksa satu jawaban galat; `hasil` isi jawaban setujui. */
const buatServer = (baris) => {
  const server = {
    baris, get: [], post: [], gagalGet: null, gagalPost: null, hasil: { disalin: 30, sudah_terisi: 0, tanpa_pasangan: 0, dari_aplikasi: 0 },
    async ambil(url, { params }) {
      server.get.push({ url, params });
      if (server.gagalGet) throw server.gagalGet;
      const cocok = server.baris.filter((b) => !params.status || b.status === params.status);
      const awal = (params.page - 1) * params.limit;
      return {
        data: {
          data: cocok.slice(awal, awal + params.limit),
          meta: {
            total: cocok.length, page: params.page, limit: params.limit,
            menunggu: server.baris.filter((b) => b.status === 'MENUNGGU').length,
          },
        },
      };
    },
    async kirim(url, badan) {
      server.post.push(badan === undefined ? [url] : [url, badan]);
      if (server.gagalPost) throw server.gagalPost;
      const [, id, aksi] = url.match(/\/([^/]+)\/(setujui|tolak)$/);
      const b = server.baris.find((x) => x.id === id);
      Object.assign(b, {
        status: aksi === 'setujui' ? 'DISETUJUI' : 'DITOLAK',
        alasan_tolak: badan?.alasan ?? null,
        hasil: aksi === 'setujui' ? server.hasil : null,
      });
      return { data: { data: b } };
    },
  };
  return server;
};

// `useMutation` tiruan yang menjalankan `onMutate`, `mutationFn`, dan panggilan baliknya.
const mutasiNyata = (opsi) => ({
  isPending: false,
  mutate: async (variabel) => {
    let konteks;
    try {
      konteks = await opsi.onMutate?.(variabel);
      opsi.onSuccess?.(await opsi.mutationFn(variabel), variabel, konteks);
    } catch (e) {
      opsi.onError?.(e, variabel, konteks);
    } finally {
      opsi.onSettled?.();
    }
  },
});

// Bukan setTimeout: uji hitung mundur memalsukannya.
const tunggu = () => new Promise((a) => { process.nextTick(() => Promise.resolve().then(() => process.nextTick(a))); });
const komponen = (pohon, nama) => cariSemua(pohon, (_e, n) => n === nama);

const pasang = async (baris = [butir(1)], { userId = 'a', gagalGet = null } = {}) => {
  const server = buatServer(baris);
  server.gagalGet = gagalGet;
  const cache = new Map();
  const kueri = [];
  const dimuatUlang = [];
  let terakhir;
  let pohon;
  globalThis.__uji = {
    get: (...a) => server.ambil(...a),
    post: (...a) => server.kirim(...a),
    queryClient: { invalidateQueries: (o) => { dimuatUlang.push(o.queryKey[0]); cache.clear(); } },
    useMutation: mutasiNyata,
    useQuery: (opsi) => {
      kueri.push(opsi);
      const simpan = cache.get(JSON.stringify(opsi.queryKey));
      const refetch = () => { cache.delete(JSON.stringify(opsi.queryKey)); };
      if (simpan?.error) return { isError: true, error: simpan.error, isPlaceholderData: false, refetch };
      if (simpan) {
        terakhir = { data: simpan.data, opsi };
        return { data: simpan.data, isError: false, isPlaceholderData: false, refetch };
      }
      const lama = terakhir && opsi.placeholderData(terakhir.data, terakhir.opsi);
      return { data: lama, isError: false, isPlaceholderData: lama !== undefined, refetch };
    },
  };
  const d = renderDangkal(() => { pohon = m.halaman.IsiSalinSas({ userId }); return pohon; });
  const r = {
    server, kueri, dimuatUlang,
    render: () => d.render(),
    muat: async () => {
      d.render();
      const opsi = kueri.at(-1);
      const kunci = JSON.stringify(opsi.queryKey);
      if (!cache.has(kunci)) {
        try {
          cache.set(kunci, { data: await opsi.queryFn({}) });
        } catch (error) {
          cache.set(kunci, { error });
        }
      }
      d.render();
    },
    tabel: () => komponen(pohon, 'SalinSasTable')[0]?.props,
    dialog: () => komponen(pohon, 'DialogKeputusan')[0]?.props,
    pesan: () => komponen(pohon, 'Alerts')[0].props,
    keterangan: () => komponen(pohon, 'Alert')[0]?.props,
    labelTab: () => komponen(pohon, 'Tab').map((t) => t.props.label),
    pilihTab: (nilai) => { komponen(pohon, 'Tabs')[0].props.onChange(null, nilai); d.render(); },
  };
  await r.muat();
  return r;
};

/** Membuka dialog untuk baris pertama, mengirim, lalu memuat ulang daftar bila diminta. */
const putuskan = async (r, jenis = 'setujui') => {
  r.tabel()[jenis === 'setujui' ? 'onSetujui' : 'onTolak'](r.tabel().daftar[0]);
  r.render();
  r.dialog().onKirim();
  await tunggu();
  await r.muat();
};

const bingkaiDialog = (props) => {
  const sebelumnya = globalThis.__uji;
  globalThis.__uji = {};
  let pohon;
  renderDangkal(() => {
    pohon = m.dialog.default({
      alasan: '', setAlasan: () => {}, galat: '', sisaTunggu: 0, sibuk: false, onKirim: () => {}, onTutup: () => {}, ...props,
    });
    return pohon;
  });
  globalThis.__uji = sebelumnya;
  return pohon.props;
};

const isiTabel = (daftar, panggil = {}) => {
  const sebelumnya = globalThis.__uji;
  globalThis.__uji = {};
  let pohon;
  renderDangkal(() => {
    pohon = m.tabel.default({
      daftar, total: daftar.length, page: 0, rowsPerPage: 20, onPageChange: () => {}, onRowsPerPageChange: () => {},
      onSetujui: () => {}, onTolak: () => {}, timeZone: 'Asia/Jakarta', isLoading: false, kosong: 'Kosong', ...panggil,
    });
    return pohon;
  });
  globalThis.__uji = sebelumnya;
  return pohon;
};

describe('daftar', () => {
  it('bawaan Menunggu, satu panggilan per halaman berapa pun jumlah barisnya', async () => {
    for (const n of [1, 20]) {
      const r = await pasang(Array.from({ length: n }, (_, i) => butir(i + 1)));
      isiTabel(r.tabel().daftar);
      assert.deepEqual(r.server.get, [{ url: RUTE, params: { status: 'MENUNGGU', page: 1, limit: 20 } }]);
      assert.equal(r.tabel().daftar.length, n);
      assert.equal(r.labelTab()[0], `Menunggu (${n})`);
    }
  });

  it('saringan status; Semua tanpa parameter status; baris saringan lama tidak tampil selagi memuat', async () => {
    const r = await pasang([butir(1), butir(2, { status: 'DISETUJUI' }), butir(3, { status: 'DITOLAK' })]);
    for (const [nilai, params, ids] of [
      ['DISETUJUI', { status: 'DISETUJUI', page: 1, limit: 20 }, ['s-2']],
      ['DITOLAK', { status: 'DITOLAK', page: 1, limit: 20 }, ['s-3']],
      ['SEMUA', { page: 1, limit: 20 }, ['s-1', 's-2', 's-3']],
    ]) {
      r.pilihTab(nilai);
      assert.equal(r.tabel().isLoading, true);
      assert.deepEqual(r.tabel().daftar, []);
      // Jumlah menunggu tidak hilang selagi memuat.
      assert.equal(r.labelTab()[0], 'Menunggu (1)');
      await r.muat();
      assert.deepEqual(r.server.get.at(-1).params, params);
      assert.deepEqual(r.tabel().daftar.map((b) => b.id), ids);
    }
  });

  it('paginasi dari server, saringan baru kembali ke halaman pertama', async () => {
    const r = await pasang(Array.from({ length: 45 }, (_, i) => butir(i + 1)));
    assert.equal(r.tabel().total, 45);
    r.tabel().onPageChange(null, 2);
    await r.muat();
    assert.deepEqual(r.server.get.at(-1).params, { status: 'MENUNGGU', page: 3, limit: 20 });
    assert.equal(r.tabel().daftar.length, 5);
    r.pilihTab('SEMUA');
    await r.muat();
    assert.equal(r.server.get.at(-1).params.page, 1);
    r.tabel().onRowsPerPageChange({ target: { value: '50' } });
    await r.muat();
    assert.deepEqual(r.server.get.at(-1).params, { page: 1, limit: 50 });
  });

  it('halaman yang habis sesudah keputusan mundur ke halaman terakhir', async () => {
    const r = await pasang(Array.from({ length: 21 }, (_, i) => butir(i + 1)));
    r.tabel().onPageChange(null, 1);
    await r.muat();
    await putuskan(r);
    await r.muat();
    assert.equal(r.tabel().page, 0);
    assert.equal(r.tabel().daftar.length, 20);
  });

  it('kunci cache memuat akun dan data akun lain tidak pernah dipakai', async () => {
    const r = await pasang([butir(1)], { userId: 'b' });
    const opsi = r.kueri.at(-1);
    assert.equal(opsi.queryKey[1], 'b');
    assert.equal(opsi.placeholderData({ list: [] }, { queryKey: ['salinSasAdmin', 'a'] }), undefined);
    globalThis.__uji = { state: { user: { userId: 'b' } } };
    let pohon;
    renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
    assert.equal(komponen(pohon, 'IsiSalinSas')[0].key, 'b');
  });

  it('baris: guru lama boleh kosong, pemutus, alasan, ringkasan hasil, aksi hanya saat menunggu', () => {
    const pilih = [];
    const baris = [
      butir(1, { guru_lama: null }),
      butir(2, {
        status: 'DISETUJUI', diputus_pada: '2026-12-24T09:00:00+07:00', diputus_oleh: 'Admin A',
        hasil: { disalin: 28, sudah_terisi: 1, tanpa_pasangan: 1, dari_aplikasi: 0 },
      }),
      butir(3, { status: 'DITOLAK', diputus_oleh: 'Admin B', alasan_tolak: 'Salah kelas' }),
    ];
    const pohon = isiTabel(baris, { onSetujui: (b) => pilih.push(['setujui', b.id]), onTolak: (b) => pilih.push(['tolak', b.id]) });
    const tombol = komponen(pohon, 'Button');
    assert.equal(tombol.length, 2);
    tombol.forEach((t) => t.props.onClick());
    assert.deepEqual(pilih, [['setujui', 's-1'], ['tolak', 's-1']]);
    const teks = cariSemua(pohon, (_e, n) => n === 'Teks').map(teksPohon);
    for (const isi of ['VII 1', '-', 'Baru 1', '30']) assert.ok(teks.includes(isi), isi);
    assert.deepEqual(komponen(pohon, 'Keputusan').map((k) => k.props.item.id), ['s-1', 's-2', 's-3']);
    assert.equal(teksHasil(baris[1].hasil), '28 disalin, 1 sudah terisi, 1 tanpa murid pasangan');
    assert.equal(
      teksHasil({ disalin: 0, sudah_terisi: 0, tanpa_pasangan: 0, dari_aplikasi: 3 }),
      '0 disalin, 0 sudah terisi, 0 tanpa murid pasangan, 3 nilai dari penilaian aplikasi di kelas lama tidak disalin',
    );
    assert.equal(teksHasil(null), '');
  });

  it('403: keterangan jelas, bukan layar galat dan tanpa Coba lagi', async () => {
    const r = await pasang([], { gagalGet: galatHttp(403, 'FITUR_TIDAK_AKTIF') });
    assert.equal(r.tabel(), undefined);
    assert.equal(r.keterangan().severity, 'info');
    assert.match(r.keterangan().children, /fitur LAD/);
    assert.equal(r.keterangan().action, undefined);
  });

  it('rute belum ada: keterangan; jaringan putus: Coba lagi memuat ulang', async () => {
    const belum = await pasang([], { gagalGet: galatHttp(404) });
    assert.match(belum.keterangan().children, /belum tersedia/);

    const r = await pasang([butir(1)], { gagalGet: new Error('Network Error') });
    assert.equal(r.keterangan().severity, 'error');
    r.server.gagalGet = null;
    r.keterangan().action.props.onClick();
    await r.muat();
    assert.equal(r.tabel().daftar.length, 1);
    assert.equal(uraiGalatDaftar(galatHttp(500)).keterangan, false);
    assert.equal(r.kueri[0].retry(0, galatHttp(403)), false);
  });
});

describe('setujui dan tolak', () => {
  it('dialog setujui menjelaskan penyalinan langsung; POST tanpa badan, daftar dimuat ulang', async () => {
    const r = await pasang();
    r.tabel().onSetujui(r.tabel().daftar[0]);
    r.render();
    const { isi } = bingkaiDialog({ target: r.dialog().target });
    assert.match(isi, /^Penyalinan langsung terjadi begitu disetujui/);
    // 30 adalah jumlah saat diminta, bukan janji jumlah yang disalin.
    assert.match(isi, /Saat diminta ada 30 nilai SAS/);
    assert.match(isi, /bisa lebih sedikit/);
    assert.doesNotMatch(isi, /30 nilai SAS[^.]*disalin/);
    r.dialog().onKirim();
    await tunggu();
    await r.muat();
    assert.deepEqual(r.server.post, [[`${RUTE}/s-1/setujui`]]);
    assert.equal(r.dialog(), undefined);
    assert.equal(r.pesan().success, 'Permintaan disetujui, 30 nilai SAS disalin.');
    assert.deepEqual(r.dimuatUlang, ['salinSasAdmin']);
    assert.equal(r.tabel().daftar.length, 0);
    assert.equal(r.labelTab()[0], 'Menunggu (0)');
  });

  it('pesan sukses memakai hasil.disalin dari jawaban server, termasuk 0', async () => {
    for (const [hasil, pesan] of [
      [{ disalin: 29, sudah_terisi: 1, tanpa_pasangan: 0, dari_aplikasi: 0 }, 'Permintaan disetujui, 29 nilai SAS disalin.'],
      [{ disalin: 0, sudah_terisi: 30, tanpa_pasangan: 0, dari_aplikasi: 0 }, 'Permintaan disetujui, 0 nilai SAS disalin.'],
      // Jawaban tanpa angka: tidak mengarang jumlah.
      [null, 'Permintaan disetujui.'],
    ]) {
      const r = await pasang();
      r.server.hasil = hasil;
      await putuskan(r);
      assert.equal(r.pesan().success, pesan);
    }
  });

  it('tolak: alasan dipangkas, paling banyak 200 huruf; tanpa alasan badan kosong', async () => {
    for (const [isian, badan] of [['  Salah kelas  ', { alasan: 'Salah kelas' }], ['   ', {}]]) {
      const r = await pasang();
      r.tabel().onTolak(r.tabel().daftar[0]);
      r.render();
      const dialog = bingkaiDialog({ target: r.dialog().target });
      const isianAlasan = cariSemua(dialog.children, (e) => e.props.id === 'alasan-tolak-sas')[0];
      assert.equal(isianAlasan.props.slotProps.htmlInput.maxLength, 200);
      r.render();
      r.dialog().setAlasan(isian);
      r.render();
      r.dialog().onKirim();
      await tunggu();
      await r.muat();
      assert.deepEqual(r.server.post, [[`${RUTE}/s-1/tolak`, badan]]);
      assert.equal(r.pesan().success, 'Permintaan ditolak.');
    }
  });

  it('ketuk ganda hanya mengirim sekali', async () => {
    const r = await pasang();
    r.tabel().onSetujui(r.tabel().daftar[0]);
    r.render();
    r.dialog().onKirim();
    r.dialog().onKirim();
    await tunggu();
    assert.equal(r.server.post.length, 1);
  });

  for (const [status, kode, pola] of [
    [404, 'PERMINTAAN_TIDAK_DITEMUKAN', /tidak ditemukan/],
    [409, 'PERMINTAAN_SUDAH_DIPUTUS', /sudah diputuskan/],
    [409, 'KELAS_TUJUAN_TIDAK_BERLAKU', /tidak berlaku/],
    [409, 'SAS_SUDAH_DITAUTKAN', /sudah menautkan/],
    [403, 'FITUR_TIDAK_AKTIF', /fitur LAD/],
  ]) {
    it(`${kode}: dialog ditutup, pesan jelas, daftar dimuat ulang`, async () => {
      const r = await pasang();
      r.server.gagalPost = galatHttp(status, kode);
      await putuskan(r);
      assert.equal(r.dialog(), undefined);
      assert.match(r.pesan().error, pola);
      assert.deepEqual(r.dimuatUlang, ['salinSasAdmin']);
      assert.equal(r.server.get.length, 2);
      assert.equal(r.server.post.length, 1);
    });
  }

  it('KELAS_SUMBER_TIDAK_DITEMUKAN: disuruh menolak, permintaan tetap menunggu dan bisa ditolak', async () => {
    const r = await pasang();
    r.server.gagalPost = galatHttp(404, 'KELAS_SUMBER_TIDAK_DITEMUKAN');
    await putuskan(r);
    assert.equal(r.dialog(), undefined);
    assert.match(r.pesan().error, /kelas guru lama sudah dihapus.*Tolak permintaan ini/);
    assert.doesNotMatch(r.pesan().error, /sudah berubah|Permintaan tidak ditemukan/);
    assert.deepEqual(r.dimuatUlang, ['salinSasAdmin']);
    assert.deepEqual(r.tabel().daftar.map((b) => [b.id, b.status]), [['s-1', 'MENUNGGU']]);
    assert.equal(r.labelTab()[0], 'Menunggu (1)');

    r.server.gagalPost = null;
    await putuskan(r, 'tolak');
    assert.equal(r.server.post.at(-1)[0], `${RUTE}/s-1/tolak`);
    assert.equal(r.pesan().success, 'Permintaan ditolak.');
    assert.equal(r.tabel().daftar.length, 0);
  });

  it('ISIAN_TIDAK_SAH: pesan di dalam dialog yang tetap terbuka', async () => {
    const r = await pasang();
    r.server.gagalPost = galatHttp(422, 'ISIAN_TIDAK_SAH');
    await putuskan(r, 'tolak');
    assert.match(r.dialog().galat, /200 huruf/);
    assert.equal(r.dimuatUlang.length, 0);
  });

  it('SAMBUNGAN_SIBUK: tombol ditahan selama Retry-After, lalu bisa dicoba lagi', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const r = await pasang();
    r.server.gagalPost = galatHttp(409, 'SAMBUNGAN_SIBUK', { 'retry-after': '2' });
    await putuskan(r);
    assert.match(r.dialog().galat, /coba lagi/);
    assert.equal(r.dialog().sisaTunggu, 2);
    const tombol = bingkaiDialog({ target: r.dialog().target, sisaTunggu: 2 });
    assert.equal(tombol.tombol, 'Tunggu 2 detik');
    assert.equal(tombol.bisaKonfirmasi, false);
    r.render();

    // Menutup lalu membuka ulang tidak melewati jeda.
    r.dialog().onTutup();
    r.render();
    r.tabel().onSetujui(r.tabel().daftar[0]);
    r.render();
    r.dialog().onKirim();
    await tunggu();
    assert.equal(r.server.post.length, 1);

    for (const sisa of [1, 0]) {
      mock.timers.tick(1000);
      r.render();
      assert.equal(r.dialog().sisaTunggu, sisa);
    }
    r.server.gagalPost = null;
    r.dialog().onKirim();
    await tunggu();
    await r.muat();
    assert.equal(r.server.post.length, 2);
    assert.match(r.pesan().success, /disetujui/);
  });

  it('SAMBUNGAN_SIBUK: jeda disimpan per permintaan; jeda B tidak menghapus jeda A', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const r = await pasang([butir(1), butir(2)]);
    const buka = (i) => {
      if (r.dialog()) { r.dialog().onTutup(); r.render(); }
      r.tabel().onSetujui(r.tabel().daftar[i]);
      r.render();
    };
    const sibuk = async (i, detik) => {
      r.server.gagalPost = galatHttp(409, 'SAMBUNGAN_SIBUK', { 'retry-after': String(detik) });
      buka(i);
      r.dialog().onKirim();
      await tunggu();
      await r.muat();
    };
    await sibuk(0, 10);
    await sibuk(1, 2);
    assert.equal(r.dialog().sisaTunggu, 2);
    buka(0);
    assert.equal(r.dialog().sisaTunggu, 10);
    r.dialog().onKirim();
    await tunggu();
    assert.equal(r.server.post.length, 2);

    // Waktu berjalan juga saat dialog permintaan lain terbuka.
    buka(1);
    for (const sisa of [1, 0]) {
      mock.timers.tick(1000);
      r.render();
      assert.equal(r.dialog().sisaTunggu, sisa);
    }
    buka(0);
    assert.equal(r.dialog().sisaTunggu, 8);
    mock.timers.tick(8000);
    r.render();
    assert.equal(r.dialog().sisaTunggu, 0);
    r.server.gagalPost = null;
    r.dialog().onKirim();
    await tunggu();
    assert.equal(r.server.post.length, 3);
  });

  it('jawaban hilang atau 5xx: tidak diulang otomatis, daftar dimuat ulang', async () => {
    for (const galat of [new Error('Network Error'), galatHttp(500)]) {
      const r = await pasang();
      r.server.gagalPost = galat;
      await putuskan(r);
      await tunggu();
      assert.equal(r.server.post.length, 1);
      assert.equal(r.dialog(), undefined);
      assert.match(r.pesan().error, /mungkin sudah atau belum tersimpan/);
      assert.equal(r.server.get.length, 2);
    }
  });

  it('galat lain: sesi, laju, rute hilang, dan status tak dikenal punya pesan', () => {
    assert.match(uraiGalatKeputusan(galatHttp(401)).pesan, /Sesi berakhir/);
    assert.equal(uraiGalatKeputusan(galatHttp(429, null, { 'retry-after': '7' })).tunggu, 7);
    assert.match(uraiGalatKeputusan(galatHttp(404)).pesan, /belum tersedia/);
    assert.equal(uraiGalatKeputusan(galatHttp(409, 'KODE_BARU')).muatUlang, true);
    assert.match(uraiGalatKeputusan(galatHttp(400)).pesan, /belum bisa diproses/);
  });
});

describe('rute dan menu', () => {
  it('rute admin sekolah terdaftar', () => {
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    assert.match(router, /views\/apps\/admin-sekolah\/salin-sas\/SalinSasList/);
    assert.match(router, /path: 'salin-sas', element: <SalinSasList \/>/);
  });

  it('menu hanya tampil bila fitur LAD aktif', () => {
    const ada = (fiturAktif) => JSON.stringify(susunMenuPortal('admin-sekolah', m.menu.default, { fiturAktif }))
      .includes('/dashboard/admin-sekolah/salin-sas');
    assert.equal(ada(['lad']), true);
    assert.equal(ada([]), false);
    assert.equal(ada(null), false);
  });
});
