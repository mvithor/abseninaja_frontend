// Putaran akhir Isi absensi dan Riwayat jurnal (tinjauan 1c6dd78c dan uji kirim sungguhan): akses dicabut pada riwayat,
// cakupan perubahan TP dan kegiatan, jurnal ganda antar halaman, penolakan BLOK_LAMA_AMBIGU, dan "Simpan murid lain".
import { createRequire } from 'node:module';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

const wajib = createRequire(import.meta.url);
const { InfiniteQueryObserver, QueryClient } = createRequire(wajib.resolve('@tanstack/react-query'))('@tanstack/query-core');

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      daftar: 'src/views/apps/guru-sekolah/RiwayatJurnalPage.jsx',
      halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
      absensi: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
      jurnal: 'src/apps/guru-sekolah/isi-absensi/PanelJurnal.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const jeda = () => new Promise((r) => { setTimeout(r, 20); });

const butir = (ids, lain = {}) => ({
  jurnal_ids: ids, tanggal: '2026-12-01', materi: `Materi ${ids.join('+')}`, mapel: 'Matematika', kelas: 'X Contoh',
  jam_mulai: '07:10:00', jam_selesai: '07:55:00', ...lain,
});
const halaman = (data, lanjut = null) => ({ meta: { has_more: Boolean(lanjut), next_cursor: lanjut }, data });

/** Layar riwayat di atas TanStack Query sungguhan (cache, gcTime, dan halaman berikutnya seperti di peramban). */
function riwayat(jawab, client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })) {
  const minta = [];
  let observer;
  let lepas;
  globalThis.__klien = {
    get: async (url, konfig) => {
      minta.push(konfig.params.cursor ?? null);
      return { data: await jawab(konfig.params) };
    },
  };
  globalThis.__uji = {
    state: { user: { userId: 7 } }, navigate: () => {}, queryClient: client,
    useInfiniteQuery: (o) => {
      if (!observer) {
        observer = new InfiniteQueryObserver(client, o);
        lepas = observer.subscribe(() => {});
      }
      observer.setOptions(o);
      return observer.getCurrentResult();
    },
  };
  let pohon;
  const layar = renderDangkal(() => { pohon = m.daftar.default({}); return pohon; });
  const gambar = () => { layar.render(); return pohon; };
  const tombol = (t) => cariSemua(gambar(), (e) => e.type === 'button' && teksPohon(e) === t);
  return {
    client, minta, tombol,
    tunggu: async () => { await jeda(); gambar(); },
    pohon: gambar,
    teks: () => teksPohon(gambar()),
    pesanGalat: () => cariNama(gambar(), 'GalatKp')?.props.pesan ?? null,
    ulang: async () => { cariNama(gambar(), 'GalatKp').props.onUlang(); await jeda(); },
    baris: () => cariSemua(gambar(), (e) => e.type === 'li'),
    tutup: () => { lepas(); observer.destroy(); layar.bongkar(); },
  };
}

describe('A: akses dicabut pada riwayat', () => {
  const dua = (keadaan) => (p) => {
    if (keadaan.galat) throw keadaan.galat;
    return p.cursor ? halaman([butir(['u2'])]) : halaman([butir(['u1'], { materi: 'Materi kelas dicabut' })], 'k2');
  };

  it('403 pada halaman berikutnya membuang daftar lama dari layar dan dari cache', async () => {
    const keadaan = {};
    const r = riwayat(dua(keadaan));
    try {
      await r.tunggu();
      assert.match(r.teks(), /Materi kelas dicabut/);
      keadaan.galat = galat(403);
      r.tombol('Muat lebih banyak')[0].props.onClick();
      await r.tunggu();
      assert.doesNotMatch(r.teks(), /Materi kelas dicabut|Belum ada jurnal/);
      assert.equal(r.tombol('Buka').length, 0);
      assert.equal(r.tombol('Muat lebih banyak').length, 0);
      assert.match(r.pesanGalat(), /tidak memiliki akses/);
      assert.doesNotMatch(JSON.stringify(r.client.getQueryCache().getAll().map((q) => q.state.data)), /dicabut/);

      // Coba lagi yang gagal karena hal lain tidak memunculkan daftar lama atau mengaku belum ada jurnal.
      keadaan.galat = galat(500);
      await r.ulang();
      assert.doesNotMatch(r.teks(), /Materi kelas dicabut|Belum ada jurnal/);
      assert.match(r.pesanGalat(), /Server sedang bermasalah/);

      keadaan.galat = null;
      r.minta.length = 0;
      await r.ulang();
      assert.match(r.teks(), /Materi kelas dicabut/);
      assert.deepEqual(r.minta, [null]);
    } finally {
      r.tutup();
    }
  });

  it('403 tidak menambah permintaan sendiri', async () => {
    const keadaan = { galat: galat(403) };
    const r = riwayat(dua(keadaan));
    try {
      await r.tunggu();
      await r.tunggu();
      assert.deepEqual(r.minta, [null]);
      assert.match(r.pesanGalat(), /tidak memiliki akses/);
    } finally {
      r.tutup();
    }
  });

  // Muat ulang di latar dibatalkan oleh "Muat lebih banyak"; jawabannya tetap datang belakangan.
  const bersaing = async () => {
    const antre = [];
    let tahan = false;
    const r = riwayat((p) => (tahan
      ? new Promise((selesai, tolak) => { antre.push({ selesai, tolak }); })
      : halaman([butir(['u1'])], p.cursor ? null : 'k2')));
    await r.tunggu();
    tahan = true;
    r.client.refetchQueries();
    await r.tunggu();
    r.tombol('Muat lebih banyak')[0].props.onClick();
    await r.tunggu();
    assert.equal(antre.length, 2);
    return { r, latar: antre[0], lanjut: antre[1] };
  };
  const cache = (r) => r.client.getQueryCache().getAll()[0].state;

  it('403 dari muat ulang yang dibatalkan tidak menghapus galat dan "Coba lagi"', async () => {
    const { r, latar, lanjut } = await bersaing();
    try {
      lanjut.tolak(galat(403));
      await r.tunggu();
      assert.match(r.pesanGalat(), /tidak memiliki akses/);
      const sebelum = cache(r);
      latar.tolak(galat(403));
      await r.tunggu();
      assert.equal(cache(r), sebelum);
      assert.match(r.pesanGalat() ?? '', /tidak memiliki akses/);
    } finally {
      r.tutup();
    }
  });

  it('403 dari muat ulang yang dibatalkan tidak membuang daftar yang masih dimuat', async () => {
    const { r, latar, lanjut } = await bersaing();
    try {
      latar.tolak(galat(403));
      await r.tunggu();
      assert.equal(r.baris().length, 1);
      lanjut.selesai(halaman([butir(['u2'])]));
      await r.tunggu();
      assert.equal(r.baris().length, 2);
    } finally {
      r.tutup();
    }
  });

  it('layar yang dibuka lagi tidak memakai daftar dari cache', async () => {
    const pertama = riwayat(dua({}));
    await pertama.tunggu();
    pertama.tutup();
    await jeda();
    assert.equal(pertama.client.getQueryCache().getAll().length, 0);
    const lagi = riwayat(() => { throw galat(403); }, pertama.client);
    try {
      assert.doesNotMatch(lagi.teks(), /Materi kelas dicabut/);
      await lagi.tunggu();
      assert.doesNotMatch(lagi.teks(), /Materi kelas dicabut/);
    } finally {
      lagi.tutup();
    }
  });
});

describe('C: jurnal yang sama tidak tampil dua kali', () => {
  it('butir yang muncul lagi di halaman berikutnya dibuang menurut id', async () => {
    const r = riwayat((p) => (p.cursor
      ? halaman([butir(['u1'], { jam_mulai: '09:00:00' }), butir(['u3'])])
      : halaman([butir(['u1']), butir(['u2'])], 'k2')));
    try {
      await r.tunggu();
      r.tombol('Muat lebih banyak')[0].props.onClick();
      await r.tunggu();
      assert.deepEqual(r.baris().map((b) => b.key), ['u1', 'u2', 'u3']);
    } finally {
      r.tutup();
    }
  });

  it('butir yang membawa jurnal baru tampil utuh: materi cocok dengan yang dibuka, kunci tetap unik', async () => {
    const pindah = [];
    const r = riwayat((p) => (p.cursor
      ? halaman([butir(['u1', 'u2']), butir(['u2', 'u1'])])
      : halaman([butir(['u1'])], 'k2')));
    try {
      globalThis.__uji.navigate = (ke) => pindah.push(ke);
      await r.tunggu();
      r.tombol('Muat lebih banyak')[0].props.onClick();
      await r.tunggu();
      assert.equal(r.baris().length, 2);
      assert.equal(new Set(r.baris().map((b) => b.key)).size, 2);
      assert.match(teksPohon(r.baris()[1]), /Materi u1\+u2/);
      r.tombol('Buka')[1].props.onClick();
      assert.deepEqual(pindah, ['/dashboard/guru-sekolah/isi-absensi?jurnal=u1,u2']);
    } finally {
      r.tutup();
    }
  });
});

const gambarPanel = (komponen, props) => {
  let pohon;
  renderDangkal(() => { pohon = komponen(props); return pohon; }).bongkar();
  return pohon;
};

const layar = async (s, b = blok()) => {
  globalThis.__klien = s.klien;
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => {} });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const panel = () => gambarPanel(m.absensi.default, { a: a() });
  const teks = () => teksPohon(panel());
  const teksJurnal = () => teksPohon(gambarPanel(m.jurnal.default, { j: j(), edit: true }));
  const tombol = (t) => cariSemua(panel(), (e) => e.type === 'button' && teksPohon(e) === t)[0];
  const tab = async (t) => {
    cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0].props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const ubah = (x) => { j().ubah(x); r.gambar(); };
  const semuaHadir = () => { a().semuaHadir(false); r.gambar(); };
  return { ...r, a, j, teks, teksJurnal, tombol, tab, jalankan, ubah, semuaHadir };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => !jenis || x === jenis).map(([, badan]) => badan);
const berjurnal = () => blok({ absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u', jadwal_ids: ['j1'] });
const terbuka = async () => {
  const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
  s.blokIds = ['j1'];
  s.jurnalRinci.u = {
    ...jurnalTersimpan({ materi: 'Lama', tp: [1], kegiatan: ['diskusi'] }), id: 'u', jadwal_pelajaran_id: 'j1',
  };
  const r = await layar(s, berjurnal());
  await r.tab('Jurnal');
  return { s, r };
};

const CAKUPAN = /berlaku untuk semua jurnal dari kiriman yang sama, juga bila jamnya tidak tampil di layar ini/;

describe('B: cakupan perubahan TP dan kegiatan disebut sebelum disimpan', () => {
  it('tampil saat kegiatan atau TP diubah, tidak saat hanya materi', async () => {
    const { r } = await terbuka();
    assert.doesNotMatch(r.teksJurnal(), CAKUPAN);
    r.ubah({ materi: 'Baru', catatan: 'c' });
    assert.doesNotMatch(r.teksJurnal(), CAKUPAN);
    r.ubah({ kegiatan: ['praktik'] });
    assert.match(r.teksJurnal(), CAKUPAN);
    r.ubah({ kegiatan: ['diskusi'] });
    assert.doesNotMatch(r.teksJurnal(), CAKUPAN);
    r.ubah({ tp: [1, 2] });
    assert.match(r.teksJurnal(), CAKUPAN);
  });

  it('jurnal yang belum tersimpan tidak memakai keterangan itu', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1 }, j2: { a: 1 } } });
    const r = await layar(s, blok({ absensi_sudah_diisi: true }));
    r.ubah({ kegiatan: ['praktik'], tp: [1] });
    assert.doesNotMatch(r.teksJurnal(), CAKUPAN);
  });
});

describe('D: penolakan BLOK_LAMA_AMBIGU tidak menahan materi dan catatan', () => {
  const tolakLama = (s) => {
    s.tolak['jurnal-harian/u'] = (badan) => (badan && (badan.tp_ref || badan.kegiatan)
      ? galat(409, { kode: 'BLOK_LAMA_AMBIGU', message: 'x' }) : null);
  };

  it('TP dan kegiatan dikembalikan, materi dan catatan tetap dan dapat langsung disimpan', async () => {
    const { s, r } = await terbuka();
    tolakLama(s);
    r.ubah({ materi: 'Baru', catatan: 'Cat', tp: [1, 2], kegiatan: ['praktik'] });
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual([r.j().isi.tp, r.j().isi.kegiatan], [[1], ['diskusi']]);
    assert.deepEqual([r.j().isi.materi, r.j().isi.catatan], ['Baru', 'Cat']);
    assert.equal(r.j().kotor, true);
    assert.match(r.j().hasil.pesan, /dikembalikan ke yang tersimpan/);
    assert.match(r.j().hasil.pesan, /Simpan perubahan/);
    assert.doesNotMatch(r.teksJurnal(), CAKUPAN);
    s.tulis.length = 0;
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'ubahJurnal'), [{ id: 'u', materi: 'Baru', catatan: 'Cat' }]);
  });

  it('bila hanya pilihan yang diubah, tidak ada yang diminta disimpan', async () => {
    const { s, r } = await terbuka();
    tolakLama(s);
    r.ubah({ kegiatan: ['praktik'] });
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.j().kotor, false);
    assert.match(r.j().hasil.pesan, /dikembalikan ke yang tersimpan/);
    assert.doesNotMatch(r.j().hasil.pesan, /Simpan perubahan/);
  });

  it('pilihan yang berubah di tempat lain tidak tertinggal di daftar yang akan diganti', async () => {
    const { s, r } = await terbuka();
    tolakLama(s);
    r.ubah({ materi: 'Baru', tp: [1, 2] });
    s.jurnalRinci.u = { ...s.jurnalRinci.u, ...jurnalTersimpan({ materi: 'Lain', tp: [2], kegiatan: ['diskusi'] }) };
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(r.j().selisih, ['materi', 'tp']);
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(r.j().selisih, ['materi']);
    assert.deepEqual(r.j().isi.tp, [2]);
    assert.equal(r.j().isi.materi, 'Baru');
  });
});

describe('E: Simpan murid lain hanya bila ada yang bisa dikirim', () => {
  const konflik = (daftar) => () => galat(409, {
    kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sebagian absensi sudah terisi dengan data berbeda. Muat ulang daftar.',
    konflik: daftar.map(([jam, id]) => ({ jadwal_pelajaran_id: jam, siswa_id: id })),
  });
  const bentrok = async (lain) => {
    const s = serverTiruan();
    s.blokIds = ['j1'];
    const r = await layar(s, blok({ jadwal_ids: ['j1'] }));
    r.semuaHadir();
    s.baris.j1 = { a: { status: 9, catatan: null }, b: { status: 1, catatan: null } };
    lain?.(s);
    s.tolak['absensi-mapel/submit'] = konflik([['j1', 'a']]);
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    return { s, r };
  };

  it('semua baris sudah terisi: tanpa tombol, layar menampilkan yang tersimpan dan daftar beda', async () => {
    const { s, r } = await bentrok();
    assert.equal(r.tombol('Simpan murid lain'), undefined);
    assert.equal(r.a().mode, 'ubah');
    assert.deepEqual(r.a().draf, {});
    assert.equal(r.a().kotor, false);
    assert.deepEqual(r.a().beda.map((b) => [b.nama, b.isian, b.jam]), [['Murid A', 'Hadir', [{ ke: 1, nilai: 'Tanpa Keterangan' }]]]);
    assert.match(r.teks(), /Murid yang berbeda tidak diubah/);
    assert.match(r.a().hasil.pesan, /Tidak ada murid lain yang perlu dikirim/);
    assert.deepEqual(tulisan(s), []); // kiriman yang dijawab 409 tidak disusul tulisan lain
    assert.notEqual(cariNama(r.nilai(), 'PanelAbsensi'), null);
  });

  it('masih ada murid tanpa isian di server: tombol tetap ditawarkan', async () => {
    const { r } = await bentrok((s) => { delete s.baris.j1.b; });
    assert.notEqual(r.tombol('Simpan murid lain'), undefined);
    assert.equal(r.a().mode, 'masuk');
  });

  it('murid baru yang belum dipilih statusnya: tombol tetap ditawarkan', async () => {
    const { r } = await bentrok((s) => { s.murid.push('c'); });
    assert.notEqual(r.tombol('Simpan murid lain'), undefined);
  });

  it('daftar tidak terbaca sesudah 409: tombol tetap ada karena isinya belum diketahui', async () => {
    const { r } = await bentrok((s) => { s.tolak['absensi-mapel/id-list'] = () => galat(500); });
    assert.notEqual(r.tombol('Simpan murid lain'), undefined);
  });
});
