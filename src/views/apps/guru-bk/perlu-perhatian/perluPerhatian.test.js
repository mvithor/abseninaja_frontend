// Sambungan layar Murid Perlu Perhatian Guru BK: menu dan rute, satu permintaan daftar per halaman, saringan di server,
// rincian hanya saat dibuka, keadaan memuat, kosong, galat, belum tersedia, dan tanpa salinan data murid. Nama rekaan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QueryClient } from '@tanstack/query-core';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const ID = 'e6c8f95d-bb9c-43a0-b1a5-86ec147534a6';
const uji = globalThis;
let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-bk/perlu-perhatian/PerluPerhatianPage.jsx',
      daftar: 'src/apps/guru-bk/perhatian/DaftarPerhatian.jsx',
      rincian: 'src/apps/guru-bk/perhatian/RincianPerhatian.jsx',
      menu: 'src/layouts/full/vertical/sidebar/MenuItemsGuruBk.jsx',
      menuBk: 'src/layouts/guru-bk/menuBk.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };' } },
  );
});

const data = (ubah = {}) => ({
  dari: '2026-11-26', sampai: '2026-12-25', hariIniMenunggu: false,
  ringkasan: { total: 7, tanpa_keterangan: 4, terlambat: 2, tugas: 3, nilai: 1 },
  cakupan: { kurang: [], semuaKurang: false },
  murid: [{ id: ID, nama: 'Ani', kelas: 'VIII A', alasan: [{ kunci: 'a', teks: 'Terlambat 3 kali' }], izinMenunggu: 0 }],
  total: 1, jumlahHalaman: 1, ...ubah,
});

const render = ({
  cari = '', koordinator = false, daftar = { data: data() }, kelas = [{ id: 12, nama: 'VIII A' }],
} = {}) => {
  const alamat = { kini: new URLSearchParams(cari) };
  const kueri = {};
  const permintaan = [];
  uji.__uji = {
    state: { user: { userId: 'u1' } },
    navigate: (...a) => permintaan.push(['navigate', ...a]),
    get: async (url, opsi) => {
      permintaan.push([url, opsi?.params]);
      return { data: { data: { murid: [] }, meta: { total: 0, page: 1, limit: 20 } } };
    },
    useQuery: (o) => {
      const dasar = { isLoading: false, isError: false, isPlaceholderData: false, error: null, refetch: () => {} };
      if (o.queryKey[0] === 'bk-konteks') return { ...dasar, data: { aktif: true, is_koordinator: koordinator, kelas } };
      if (o.queryKey[0] === 'bk-referensi-kelas') {
        kueri.referensi = o;
        return { ...dasar, data: o.enabled ? [{ id: 99, nama: 'IX Z' }] : undefined };
      }
      kueri.daftar = o;
      return { ...dasar, data: undefined, fetchStatus: 'idle', failureCount: 0, ...daftar };
    },
  };
  const setAlamat = (fn) => { alamat.kini = fn(alamat.kini); uji.__uji.searchParams = [alamat.kini, setAlamat]; };
  uji.__uji.searchParams = [alamat.kini, setAlamat];
  const layar = renderDangkal(m.halaman.default);
  return { pohon: () => layar.render(), alamat, kueri, permintaan };
};
const galatHttp = (status) => ({ isError: true, error: { response: { status, data: {} } } });
const kosong = (pohon) => cariSemua(pohon, (_e, n) => n === 'KeadaanKosongBk').map((e) => e.props.judul);

describe('menu, rute, dan desain', () => {
  it('menu di bawah Pemetaan Murid', () => {
    const judul = m.menu.default.map((x) => x.title ?? x.subheader);
    assert.equal(judul[judul.indexOf('Pemetaan Murid') + 1], 'Murid Perlu Perhatian');
    assert.equal(m.menu.default.find((x) => x.title === 'Murid Perlu Perhatian').href, '/dashboard/guru-bk/perlu-perhatian');
  });

  it('berikon rancangan BK seperti menu lain', () => {
    const [butir] = m.menuBk.susunMenuBk([{ href: '/dashboard/guru-bk/perlu-perhatian', icon: 'bawaan' }]);
    assert.equal(typeof butir.icon, 'function');
  });

  it('rute di balik gerbang BK, berdesain BK tanpa panggung kaca', async () => {
    const baca = (jalur) => readFileSync(new URL(`../../../../${jalur}`, import.meta.url), 'utf8');
    assert.match(baca('routes/Router.jsx'), /path: 'perlu-perhatian', element: <PerluPerhatianBk\/>/);
    assert.match(baca('components/pemetaan-siswa/GerbangKonteksBk.jsx'), /"\/dashboard\/guru-bk\/perlu-perhatian"/);
    const { pakaiIsiDesainBk } = await import('../../../../theme/admin/rute.js');
    assert.equal(pakaiIsiDesainBk('/dashboard/guru-bk/perlu-perhatian'), true);
  });
});

describe('daftar', () => {
  it('satu permintaan per halaman, saringan dan halaman dikirim ke server', async () => {
    const layar = render({ cari: 'kelas=12&alasan=TUGAS&halaman=2' });
    await assert.rejects(async () => { await layar.kueri.daftar.queryFn({}); throw new Error('selesai'); });
    assert.deepEqual(layar.permintaan, [['/api/v1/guru-bk/perlu-perhatian', {
      lingkup: 'saya', kelas_id: '12', alasan: 'TUGAS', page: 2, limit: 20,
    }]]);
  });

  it('data murid tidak ditahan di cache: kunci milik pembukaan ini dan gcTime 0', () => {
    const { kueri } = render();
    assert.equal(kueri.daftar.gcTime, 0);
    assert.match(String(kueri.daftar.queryKey.at(-1)), /^buka-/);
    assert.equal(kueri.daftar.queryKey[1], 'u1');
  });

  it('hitungan dari ringkasan, menyaring alasan lewat alamat dan kembali ke halaman 1', () => {
    const layar = render({ cari: 'halaman=3' });
    const strip = cariNama(layar.pohon(), 'StripSaring').props;
    assert.deepEqual(strip.metrik.map((x) => x.nilai), [4, 2, 3, 1]);
    strip.onPilih('NILAI');
    assert.equal(layar.alamat.kini.toString(), 'alasan=NILAI');
  });

  it('anggota: kelas dari konteks, tanpa pemilih lingkup dan tanpa referensi', () => {
    const layar = render();
    assert.equal(cariNama(layar.pohon(), 'PemilihLingkupBk'), null);
    assert.equal(layar.kueri.referensi.enabled, false);
    assert.deepEqual(cariNama(layar.pohon(), 'Dropdown').props.opsi.map((o) => o.teks), ['Semua kelas', 'VIII A']);
  });

  it('koordinator lingkup semua: kelas sekolah dari referensi, ganti lingkup melepas kelas', () => {
    const layar = render({ koordinator: true, cari: 'lingkup=semua&kelas=99' });
    assert.equal(layar.kueri.referensi.enabled, true);
    assert.deepEqual(cariNama(layar.pohon(), 'Dropdown').props.opsi.map((o) => o.teks), ['Semua kelas', 'IX Z']);
    cariNama(layar.pohon(), 'PemilihLingkupBk').props.onChange('saya');
    assert.equal(layar.alamat.kini.toString(), '');
  });

  it('halaman berikutnya dari meta server', () => {
    const layar = render({ daftar: { data: data({ total: 41, jumlahHalaman: 3 }) } });
    const tombol = cariSemua(layar.pohon(), (e, n) => n === 'TombolKecil' && /Berikutnya/.test(teksPohon(e)))[0];
    assert.equal(tombol.props.disabled, false);
    tombol.props.onClick();
    assert.equal(layar.alamat.kini.get('halaman'), '2');
  });

  it('halaman melewati jumlahnya: pindah ke halaman terakhir, tanpa "Halaman 9 dari 3"', () => {
    const lewat = (total, jumlahHalaman) => ({ data: data({ murid: [], total, jumlahHalaman }) });
    const layar = render({ cari: 'alasan=TUGAS&halaman=9', daftar: lewat(41, 3) });
    assert.equal(layar.alamat.kini.toString(), 'alasan=TUGAS&halaman=3');
    const satu = render({ cari: 'halaman=2', daftar: lewat(0, 1) });
    assert.equal(satu.alamat.kini.toString(), '');
  });

  it('halaman lewat tidak pernah tampil; data halaman sebelumnya tidak memicu pindah', () => {
    const daftar = { data: data({ total: 41, jumlahHalaman: 3 }), isPlaceholderData: true };
    assert.equal(render({ cari: 'halaman=9', daftar }).alamat.kini.get('halaman'), '9');
    // Alamat ditahan (belum berpindah): rangka, bukan angka halaman yang mustahil.
    const layar = render({ cari: 'halaman=9', daftar: { data: data({ murid: [], total: 41, jumlahHalaman: 3 }) } });
    uji.__uji.searchParams = [new URLSearchParams('halaman=9'), () => {}];
    const pohon = layar.pohon();
    assert.ok(cariNama(pohon, 'RangkaBaris'));
    assert.doesNotMatch(teksPohon(pohon), /Halaman 9|Menampilkan/);
    assert.deepEqual(kosong(pohon), []);
  });

  it('memuat: rangka, tanpa angka nol', () => {
    const { pohon } = render({ daftar: {} });
    assert.ok(cariNama(pohon(), 'RangkaBaris'));
    assert.equal(cariNama(pohon(), 'StripSaring').props.isLoading, true);
    assert.equal(cariNama(pohon(), 'DaftarPerhatian'), null);
  });

  it('galat: coba lagi, tanpa hitungan', () => {
    const { pohon } = render({ daftar: galatHttp(500) });
    assert.equal(cariNama(pohon(), 'GalatPanel').props.judul, 'Daftar murid gagal dimuat');
    assert.equal(typeof cariNama(pohon(), 'GalatPanel').props.onCobaLagi, 'function');
    assert.equal(cariNama(pohon(), 'StripSaring'), null);
  });

  it('server belum punya rute (404): Belum tersedia', () => {
    const { pohon } = render({ daftar: galatHttp(404) });
    assert.deepEqual(kosong(pohon()), ['Belum tersedia']);
    assert.equal(cariNama(pohon(), 'InputCariBk'), null);
    assert.equal(cariNama(pohon(), 'GalatPanel'), null);
  });

  it('kosong dibedakan: tidak ada murid, belum cukup data, dan tidak cocok saringan', () => {
    const tanpa = (ubah) => ({ data: data({ murid: [], total: 0, ...ubah }) });
    assert.deepEqual(kosong(render({ daftar: tanpa() }).pohon()), ['Tidak ada murid']);
    assert.deepEqual(kosong(render({ daftar: tanpa({ cakupan: { kurang: ['kehadiran'], semuaKurang: true } }) }).pohon()), ['Belum cukup data']);
    assert.deepEqual(kosong(render({ daftar: tanpa(), cari: 'alasan=NILAI' }).pohon()), ['Tidak ada murid yang cocok']);
  });

  const kurangSemua = { kurang: ['kehadiran', 'tugas', 'nilai'], semuaKurang: true };
  const tanpaMurid = (cakupan) => ({ data: data({ murid: [], total: 0, cakupan }) });

  it('satu kelas dipilih dan datanya belum cukup: Belum cukup data, dengan atur ulang', () => {
    const layar = render({ cari: 'kelas=12', daftar: tanpaMurid(kurangSemua) });
    assert.deepEqual(kosong(layar.pohon()), ['Belum cukup data']);
    const keadaan = cariNama(layar.pohon(), 'KeadaanKosongBk').props;
    assert.equal(keadaan.aksiLabel, 'Atur ulang saringan');
    keadaan.onAksi();
    assert.equal(layar.alamat.kini.toString(), '');
    assert.equal(cariNama(render({ daftar: tanpaMurid(kurangSemua) }).pohon(), 'KeadaanKosongBk').props.aksiLabel, undefined);
  });

  it('dengan saringan alasan: tidak cocok, keterangan cakupan tetap tampil', () => {
    const pohon = render({ cari: 'kelas=12&alasan=NILAI', daftar: tanpaMurid(kurangSemua) }).pohon();
    assert.deepEqual(kosong(pohon), ['Tidak ada murid yang cocok']);
    assert.match(teksPohon(pohon), /Belum cukup data: kehadiran, tugas, nilai/);
  });

  it('cakupan null (lebih dari satu kelas): tidak pernah Belum cukup data', async () => {
    const { susunDaftar } = await import('../../../../apps/guru-bk/perhatian/aturanPerhatian.js');
    const susunan = susunDaftar({ data: { murid: [], ringkasan: {}, cakupan: null }, meta: { total: 0, page: 1, limit: 20 } });
    const pohon = render({ daftar: { data: susunan } }).pohon();
    assert.deepEqual(kosong(pohon), ['Tidak ada murid']);
    assert.doesNotMatch(teksPohon(pohon), /Belum cukup data/);
  });

  it('mengetik belum mengubah keadaan kosong sebelum jeda cari lewat', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const layar = render({ daftar: tanpaMurid({ kurang: [], semuaKurang: false }) });
    cariNama(layar.pohon(), 'InputCariBk').props.onChange('a');
    assert.deepEqual(kosong(layar.pohon()), ['Tidak ada murid']);
    t.mock.timers.tick(400);
    assert.deepEqual(kosong(layar.pohon()), ['Tidak ada murid yang cocok']);
  });

  it('isian cari dibatasi sepanjang yang diterima server', () => {
    assert.equal(cariNama(render().pohon(), 'InputCariBk').props.maxLength, 100);
  });

  it('keterangan hari ini menunggu', () => {
    assert.match(teksPohon(render({ daftar: { data: data({ hariIniMenunggu: true }) } }).pohon()), /hari ini/i);
  });
});

describe('rincian', () => {
  it('tidak dimuat sebelum dibuka; dibuka lewat baris atau alamat', () => {
    const layar = render();
    assert.equal(cariNama(layar.pohon(), 'RincianPerhatian'), null);
    cariNama(layar.pohon(), 'DaftarPerhatian').props.onBuka(ID);
    assert.equal(layar.alamat.kini.get('murid'), ID);
    const dialog = cariNama(layar.pohon(), 'RincianPerhatian').props;
    assert.deepEqual([dialog.buka, dialog.id, dialog.baris.nama], [true, ID, 'Ani']);
    dialog.onTutup();
    const tutup = cariNama(layar.pohon(), 'RincianPerhatian').props;
    assert.deepEqual([tutup.buka, tutup.id, tutup.ke], [false, ID, dialog.ke]);
    cariNama(layar.pohon(), 'DaftarPerhatian').props.onBuka(ID);
    assert.equal(cariNama(layar.pohon(), 'RincianPerhatian').props.ke, dialog.ke + 1);
  });

  it('tautan notifikasi (?murid=) langsung membuka; id tak sah diabaikan', () => {
    assert.equal(cariNama(render({ cari: `murid=${ID}` }).pohon(), 'RincianPerhatian').props.buka, true);
    assert.equal(cariNama(render({ cari: 'murid=../x' }).pohon(), 'RincianPerhatian'), null);
  });

  it('server tanpa rute: tautan ?murid= tidak membuka dialog di atas Belum tersedia', () => {
    const { pohon } = render({ cari: `murid=${ID}`, daftar: galatHttp(404) });
    assert.deepEqual(kosong(pohon()), ['Belum tersedia']);
    assert.equal(cariNama(pohon(), 'RincianPerhatian'), null);
  });

  const dialog = (kueri, queryClient) => {
    const catatan = { navigasi: [] };
    uji.__uji = {
      queryClient,
      state: { user: { userId: 'u1' } },
      navigate: (...a) => catatan.navigasi.push(a),
      get: async (url) => { catatan.url = url; return { data: { data: { siswa_id: ID, alasan: [] } } }; },
      useQuery: (o) => { catatan.opsi = o; return { data: undefined, isError: false, error: null, failureCount: 0, refetch: () => {}, ...kueri }; },
    };
    const pohon = renderDangkal(m.rincian.default, { buka: true, id: ID, ke: 1, onTutup: () => {}, baris: { nama: 'Ani', kelas: 'VIII A' } }).render();
    return { pohon, catatan, props: cariNama(pohon, 'DialogBk').props };
  };

  it('satu GET ke rute murid itu; profil BK ditautkan', async () => {
    const r = dialog({ data: { nama: 'Ani', kelas: 'VIII A', alasan: [], izinMenunggu: 1 } });
    await r.catatan.opsi.queryFn({});
    assert.equal(r.catatan.url, `/api/v1/guru-bk/perlu-perhatian/${ID}`);
    assert.equal(r.catatan.opsi.gcTime, 0);
    r.props.utama.props.onClick();
    assert.deepEqual(r.catatan.navigasi, [[`/dashboard/guru-bk/murid/${ID}`]]);
    assert.match(teksPohon(r.props.children), /1 hari izin menunggu/);
  });

  it('404: pesan biasa, tanpa tautan profil', () => {
    const r = dialog(galatHttp(404));
    assert.match(teksPohon(r.props.children), /tidak tersedia/);
    assert.equal(r.props.utama, undefined);
    assert.equal(cariNama(r.pohon, 'GalatPanel'), null);
  });

  it('403: baris yang sudah termuat dibuang dan profil BK diperiksa ulang', () => {
    const klien = new QueryClient();
    const daftar = ['bk-perhatian', 'u1', {}, 'buka-1'];
    klien.setQueryData(daftar, data());
    klien.setQueryData(['bk-konteks', 'u1'], { aktif: true });
    dialog(galatHttp(500), klien);
    assert.ok(klien.getQueryData(daftar));
    dialog(galatHttp(403), klien);
    assert.equal(klien.getQueryData(daftar), undefined);
    assert.equal(klien.getQueryState(['bk-konteks', 'u1']).isInvalidated, true);
    klien.clear();
  });

  it('galat lain: coba lagi', () => {
    assert.equal(typeof cariNama(dialog(galatHttp(500)).pohon, 'GalatPanel').props.onCobaLagi, 'function');
  });
});

describe('baris', () => {
  it('nama, kelas, teks alasan, dan izin menunggu', () => {
    uji.__uji = {};
    const buka = [];
    const pohon = renderDangkal(m.daftar.default, {
      onBuka: (id) => buka.push(id),
      murid: [{ ...data().murid[0], izinMenunggu: 2 }],
    }).render();
    const teks = teksPohon(pohon);
    for (const isi of ['Ani', 'VIII A', 'Terlambat 3 kali', '2 hari izin menunggu']) assert.ok(teks.includes(isi), isi);
    cariNama(pohon, 'TombolKecil').props.onClick();
    assert.deepEqual(buka, [ID]);
  });
});
