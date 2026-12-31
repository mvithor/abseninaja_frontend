// Sambungan halaman Tugas orang tua yang NYATA (halaman dan hook-nya) dengan jawaban server tiruan: permintaan per anak,
// data tidak tercampur antar anak, cache bersama Beranda, jumlah permintaan tidak mengikuti jumlah tugas, dan rincian
// lewat tautan langsung tetap seperti semula.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, namaElemen, pilihButirDropdown, renderDangkal } from '../../../utils/ujiKomponen.js';
import { rasioKontras } from '../../../theme/kontras.js';
import { MEREK } from '../../../theme/admin/token.js';

const HTTP = `
const jawab = (url, opsi = {}) => {
  globalThis.__panggilan.push({ url, params: opsi.params, headers: opsi.headers });
  return Promise.resolve({ data: globalThis.__jawabHttp(url, opsi) });
};
export default { get: jawab, put: jawab, post: jawab, patch: jawab };
export const masukMobile = async () => {}; export const keluarMobile = async () => {}; export const siapkanSesiPemantauan = async () => {};
`;

let m;
before(async () => {
  m = await muatModulUji({
    daftar: 'src/views/apps/wali/TugasWali.jsx',
    rincian: 'src/views/apps/wali/TugasDetailWali.jsx',
    beranda: 'src/apps/wali/dasbor/useBeranda.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': HTTP,
      'apiMobile$': HTTP,
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', timeZone: 'Asia/Jakarta', userId: 7 }); export const potretSesiMobile = () => null;",
      'useMediaQuery$': 'export default () => Boolean(globalThis.__sempit);',
    },
  });
});

const BESOK = '2030-01-02T00:00:00Z';
const tugas = (anak, n, status = 'BELUM_KUMPUL') => ({
  id: `${anak}-${n}`, judul: `Tugas ${anak} ${n}`, status_pengumpulan: status, due_at: BESOK, submission_mode: 'FILE',
  submission_mode_label: 'Upload File', offering: { kelas: `Kelas ${anak}`, mata_pelajaran: 'Informatika' }, guru: { nama: 'Bu Guru' },
});
const daftar = (anak, n, total = n) => ({ siswa_id: anak, meta: { total }, data: Array.from({ length: n }, (_, i) => tugas(anak, i)) });
const nama = (anak, fitur = true) => ({
  meta: { fitur: fitur ? ['wali-pilih-anak-v1'] : [] },
  data: anak.map((id) => ({ siswa_id: id, nama_siswa: `Anak ${id}`, timezone_sekolah: 'Asia/Jakarta' })),
});

/** Menyiapkan lingkungan: `cache` berkunci awalan kunci kueri. Semua queryFn aktif dijalankan dan dicatat. */
const siapkan = (cache, { cari = '', sempit = false, params = {}, state = null } = {}) => {
  const catatan = { kueri: [], alamat: [], pindah: [] };
  globalThis.__catatan = catatan;
  globalThis.__panggilan = [];
  globalThis.__sempit = sempit;
  globalThis.__jawabHttp = () => ({});
  let sp = new URLSearchParams(cari);
  globalThis.__uji = {
    state: { user: { role: 'wali siswa', userId: 7 } },
    params,
    location: { pathname: '/', search: cari, state },
    navigate: (...arg) => catatan.pindah.push(arg),
    searchParams: [sp, (isi, opsi) => {
      sp = typeof isi === 'function' ? isi(sp) : new URLSearchParams(isi);
      catatan.alamat.push({ cari: sp.toString(), ganti: Boolean(opsi?.replace) });
    }],
    useQuery: (opsi) => {
      if (opsi.enabled !== false) { catatan.kueri.push(opsi); opsi.queryFn({}).catch(() => {}); }
      const teks = opsi.queryKey.join('/');
      const kunci = Object.keys(cache).find((k) => teks === k || teks.startsWith(`${k}/`));
      const isi = kunci ? cache[kunci] : undefined;
      const galat = isi?.galat;
      return { data: galat ? undefined : isi, error: galat, isError: Boolean(galat), isPending: isi === undefined, refetch: () => {} };
    },
  };
  return catatan;
};

const DUA = {
  'wali-mobile/beranda/nama-anak': nama(['r', 's']),
  'wali-mobile/beranda/tugas/r': daftar('r', 3),
  'wali-mobile/beranda/tugas/s': daftar('s', 2),
};
const elemen = (pohon, n) => cariSemua(pohon, (_e, x) => x === n);
/** Render pertama dibuang supaya catatan permintaan hanya berisi satu putaran. */
const render = (komponen) => {
  const r = renderDangkal(komponen);
  globalThis.__panggilan.length = 0;
  globalThis.__catatan.kueri.length = 0;
  return r.render();
};
const halaman = () => render(m.daftar.default);
const panggilanTugas = () => globalThis.__panggilan.filter((x) => x.url.includes('/tugas-mapel-anak'));
const baris = (pohon) => elemen(pohon, 'BarisTugas').map((e) => e.props.t.id);

describe('daftar tugas: permintaan dan pemisahan anak', () => {
  it('satu permintaan daftar berheader untuk anak terpilih saja; jumlahnya tidak mengikuti jumlah tugas', () => {
    const jumlah = [2, 40].map((n) => {
      const c = siapkan({ ...DUA, 'wali-mobile/beranda/tugas/r': daftar('r', n) });
      const p = halaman();
      assert.equal(baris(p).length, n);
      return c.kueri.map((k) => k.queryKey.slice(1, -1).join('/'));
    });
    assert.deepEqual(jumlah[0], jumlah[1]);
    const daftarTugas = globalThis.__panggilan.filter((x) => x.url.endsWith('/tugas-mapel-anak'));
    assert.deepEqual(daftarTugas.map((x) => x.params.siswa_id), ['r']);
    for (const x of daftarTugas) assert.equal(x.headers['X-Client-Features'], 'wali-pilih-anak-v1');
    const mapel = globalThis.__panggilan.filter((x) => x.url.endsWith('/mapel-options'));
    assert.deepEqual(mapel.map((x) => x.params.siswa_id), ['r']);
  });

  it('memakai kunci dan bentuk permintaan yang sama dengan Beranda', () => {
    const anak = [{ id: 'r', panggil: 'R' }, { id: 's', panggil: 'S' }];
    const beranda = siapkan(DUA);
    render(() => m.beranda.useTugasIzin({ nama: { data: nama(['r', 's']) }, anak }));
    const dariBeranda = globalThis.__panggilan.filter((x) => x.url.endsWith('/tugas-mapel-anak'));
    const tugasSaja = (c) => c.kueri.map((k) => k.queryKey).filter((k) => k[2] === 'tugas');
    const kunciBeranda = tugasSaja(beranda);
    const sini = siapkan(DUA);
    halaman();
    assert.deepEqual(tugasSaja(sini), kunciBeranda.slice(0, 1));
    assert.deepEqual(globalThis.__panggilan.filter((x) => x.url.endsWith('/tugas-mapel-anak')), dariBeranda.slice(0, 1));
  });

  it('anak lain tidak diminta satu per satu: angkanya dari cache atau satu ringkasan bersama', () => {
    const ids = ['r', 's', 't', 'u'];
    const c = siapkan({
      'wali-mobile/beranda/nama-anak': nama(ids),
      'wali-mobile/beranda/tugas/r': daftar('r', 3),
      'wali-mobile/beranda/tugas/t': daftar('t', 1),
      'wali-beranda': { data: { anak: [{ siswa_id: 's', tugas: { tertunda: 5, daftar: [] } }] } },
    });
    const p = halaman();
    assert.deepEqual(elemen(p, 'PilihAnak')[0].props.daftar.map((a) => a.sub), [
      '3 perlu dikumpulkan', '5 perlu dikumpulkan', '1 perlu dikumpulkan', undefined,
    ]);
    assert.deepEqual(globalThis.__panggilan.filter((x) => x.url.endsWith('/tugas-mapel-anak')).map((x) => x.params.siswa_id), ['r']);
    assert.equal(c.kueri.filter((k) => k.queryKey[0] === 'wali-beranda').length, 1);
  });

  it('keterangan anak tidak melompat saat berpindah: ringkasan dan daftar memakai arti yang sama', () => {
    const tutup = (anak) => ({ siswa_id: anak, meta: { total: 2 }, data: [tugas(anak, 0, 'MELEWATI_DEADLINE'), tugas(anak, 1, 'DINILAI')] });
    const ringkas = { data: { anak: [{ siswa_id: 's', tugas: { tertunda: 0, daftar: [] } }] } };
    const cache = { ...DUA, 'wali-mobile/beranda/tugas/r': tutup('r'), 'wali-beranda': ringkas };
    delete cache['wali-mobile/beranda/tugas/s'];
    const sub = () => elemen(halaman(), 'PilihAnak')[0].props.daftar.map((a) => a.sub);
    siapkan(cache);
    assert.deepEqual(sub(), ['1 melewati batas', 'Tidak ada yang tertunda']);
    siapkan({ ...cache, 'wali-mobile/beranda/tugas/s': tutup('s') }, { cari: 'anak=s' });
    assert.deepEqual(sub(), ['1 melewati batas', '1 melewati batas']);
  });

  it('tab belum dikumpulkan yang kosong tidak menyatakan semua terkumpul bila ada yang sudah ditutup', () => {
    const teks = (...status) => {
      siapkan({ ...DUA, 'wali-mobile/beranda/tugas/r': { siswa_id: 'r', meta: { total: status.length }, data: status.map((s, i) => tugas('r', i, s)) } }, { cari: 'status=BELUM_KUMPUL' });
      const p = halaman();
      const catatan = cariSemua(p, (e) => e.props.className === 'note');
      return [elemen(p, 'KosongTugas')[0].props.teks, catatan.length];
    };
    assert.deepEqual(teks('DINILAI'), ['Semua tugas sudah dikumpulkan anak.', 1]);
    assert.deepEqual(teks('MELEWATI_DEADLINE', 'DINILAI'), ['Tidak ada tugas yang masih bisa dikumpulkan.', 0]);
  });

  it('alamat menyebut anak tetapi daftar anak gagal: tidak meminta apa pun dan menawarkan coba lagi', () => {
    const c = siapkan({ 'wali-mobile/beranda/nama-anak': { galat: { response: { status: 500 } } } }, { cari: 'anak=s' });
    const p = halaman();
    assert.equal(globalThis.__panggilan.filter((x) => x.url.includes('/tugas-mapel-anak')).length, 0);
    assert.equal(c.kueri.filter((k) => k.queryKey[2] === 'tugas').length, 0);
    assert.equal(elemen(p, 'GalatTugas').length, 1);
    assert.equal(elemen(p, 'RangkaTugas').length, 0);
  });

  it('hanya tugas anak terpilih yang tampil; anak tak dikenal jatuh ke anak pertama', () => {
    for (const [cari, anak] of [['', 'r'], ['anak=s', 's'], ['anak=zz', 'r']]) {
      siapkan(DUA, { cari });
      const p = halaman();
      assert.ok(baris(p).every((id) => id.startsWith(`${anak}-`)) && baris(p).length, cari);
      assert.equal(elemen(p, 'PilihAnak')[0].props.terpilih, anak);
      const [panel] = elemen(p, 'PanelTugas');
      assert.equal(panel.props.siswaId, anak);
      assert.ok(panel.props.t.id.startsWith(`${anak}-`));
    }
  });

  it('jawaban yang menggemakan anak lain ditolak', async () => {
    const c = siapkan(DUA);
    globalThis.__jawabHttp = () => daftar('s', 1);
    halaman();
    const untukR = c.kueri.find((k) => k.queryKey.includes('r') && k.queryKey[2] === 'tugas');
    await assert.rejects(untukR.queryFn({}), /bukan milik anak/);
  });

  it('pindah anak membuang saringan, pencarian, dan tugas terpilih anak sebelumnya', () => {
    const c = siapkan(DUA, { cari: 'anak=r&status=DINILAI&mapel=4&q=x&pilih=r-1' });
    elemen(halaman(), 'PilihAnak')[0].props.onPilih('s');
    assert.deepEqual(c.alamat.at(-1), { cari: 'anak=s', ganti: true });
  });

  it('tanpa penanda server: tanpa siswa_id dan tanpa pemilih anak', () => {
    siapkan({ 'wali-mobile/beranda/nama-anak': nama(['r', 's'], false), 'wali-mobile/beranda/tugas/r': { meta: { total: 1 }, data: [tugas('x', 1)] } }, { cari: 'anak=s' });
    const p = halaman();
    assert.equal(elemen(p, 'PilihAnak').length, 0);
    assert.deepEqual(baris(p), ['x-1']);
    assert.equal(elemen(p, 'PanelTugas')[0].props.siswaId, '');
    assert.ok(panggilanTugas().length && panggilanTugas().every((x) => x.params.siswa_id === undefined));
  });
});

describe('daftar tugas: tab, saringan, dan pilihan', () => {
  const campur = {
    ...DUA,
    'wali-mobile/beranda/tugas/r': { siswa_id: 'r', meta: { total: 3 }, data: [tugas('r', 'n', 'DINILAI'), tugas('r', 'b'), tugas('r', 'l', 'MELEWATI_DEADLINE')] },
  };

  it('tab menyaring di peramban dengan jumlah per status; urutan mengikuti rancangan', () => {
    siapkan(campur);
    let p = halaman();
    assert.deepEqual(baris(p), ['r-l', 'r-b', 'r-n']);
    assert.deepEqual(elemen(p, 'TabTugas')[0].props.hitung, { '': 3, DINILAI: 1, BELUM_KUMPUL: 1, MELEWATI_DEADLINE: 1 });
    const c = siapkan(campur, { cari: 'status=DINILAI' });
    p = halaman();
    assert.deepEqual(baris(p), ['r-n']);
    assert.ok(c.kueri.every((k) => k.queryKey[1] !== 'tugas-saring'), 'tidak ada permintaan tambahan');
  });

  it('kosong: pencarian tanpa hasil menawarkan hapus penyaring, anak tanpa tugas tidak', () => {
    const c = siapkan(campur, { cari: 'q=tidakada' });
    const [kosong] = elemen(halaman(), 'KosongTugas');
    assert.equal(kosong.props.judul, 'Tidak ada tugas yang cocok');
    kosong.props.aksi.props.onClick();
    assert.equal(c.alamat.at(-1).cari, '');
    siapkan({ ...DUA, 'wali-mobile/beranda/tugas/r': daftar('r', 0) });
    assert.equal(elemen(halaman(), 'KosongTugas')[0].props.judul, 'Belum ada tugas untuk Anak r');
  });

  it('lebih dari satu halaman server: status diminta ke server dan jumlah per tab disembunyikan', () => {
    const c = siapkan({ ...DUA, 'wali-mobile/beranda/tugas/r': daftar('r', 50, 70), 'wali-mobile/tugas-saring/r': daftar('r', 1) }, { cari: 'status=DINILAI' });
    const p = halaman();
    const [saring] = c.kueri.filter((k) => k.queryKey[1] === 'tugas-saring');
    assert.deepEqual(saring.queryKey.slice(2, -1), ['r', true, '', 'DINILAI', 1]);
    const minta = panggilanTugas().find((x) => x.params.status === 'DINILAI');
    assert.equal(minta.params.siswa_id, 'r');
    assert.equal(minta.params.limit, 50);
    assert.equal(elemen(p, 'TabTugas')[0].props.hitung, null);
    assert.equal(baris(p).length, 1);
  });

  it('layar lebar memilih di panel; layar sempit membuka halaman rincian tanpa panel', () => {
    let c = siapkan(DUA);
    elemen(halaman(), 'BarisTugas')[1].props.onPilih('r-1');
    assert.deepEqual(c.alamat.at(-1), { cari: 'pilih=r-1', ganti: true });
    assert.equal(c.pindah.length, 0);
    c = siapkan(DUA, { sempit: true });
    const p = halaman();
    assert.equal(elemen(p, 'PanelTugas').length, 0);
    elemen(p, 'BarisTugas')[0].props.onPilih('r-0');
    assert.deepEqual(c.pindah, [['/dashboard/wali/tugas/r-0?anak=r', { state: { dariDaftar: true } }]]);
  });
});

describe('daftar tugas: saringan mata pelajaran', () => {
  it('memilih lagi mata pelajaran yang terpasang tidak mengatur ulang halaman dan tugas terpilih', () => {
    const catatan = siapkan(DUA, { cari: 'anak=r&page=2&pilih=r-1' });
    pilihButirDropdown(elemen(halaman(), 'Dropdown')[0]);
    assert.deepEqual(catatan.alamat, []);
  });
});

describe('rincian tugas', () => {
  const rinci = { siswa_id: 's', data: { ...tugas('s', 1), lampiran_guru: [] } };
  const buka = (opsi) => {
    const c = siapkan({ ...DUA, 'wali-mobile/tugas-detail/s-1': rinci }, { params: { id: 's-1' }, ...opsi });
    return { c, p: render(m.rincian.default) };
  };
  const kembali = (p) => cariSemua(p, (e) => namaElemen(e) === 'button' && String(e.props.children).includes('Kembali ke daftar tugas'))[0];
  const permintaan = () => globalThis.__panggilan.find((x) => x.url.endsWith('/tugas-mapel-anak/s-1'));

  it('tautan langsung tanpa anak: permintaan tanpa header dan tanpa siswa_id, seperti sebelumnya', () => {
    const { c, p } = buka();
    assert.deepEqual(permintaan(), { url: '/api/v1/mobile/wali-siswa/tugas-mapel-anak/s-1', params: undefined, headers: undefined });
    kembali(p).props.onClick();
    assert.deepEqual(c.pindah, [['/dashboard/wali/tugas?anak=s&pilih=s-1']]);
  });

  it('dari daftar: anak dikirim ke server dan kembali memakai riwayat', () => {
    const { c, p } = buka({ cari: 'anak=s', state: { dariDaftar: true } });
    assert.deepEqual(permintaan().params, { siswa_id: 's' });
    assert.equal(permintaan().headers['X-Client-Features'], 'wali-pilih-anak-v1');
    kembali(p).props.onClick();
    assert.deepEqual(c.pindah, [[-1]]);
  });
});

it('tombol berkas: tulisan >= 4,5:1 biasa dan saat hover', () => {
  const css = readFileSync(new URL('./tugas.css', import.meta.url), 'utf8');
  assert.match(css, /\.fb\{[^}]*background:var\(--kp\);color:var\(--m700\)/);
  assert.match(css, /\.fb:hover\{background:var\(--m100\)\}/);
  for (const latar of ['#FFFFFF', MEREK[100]]) assert.ok(rasioKontras(MEREK[700], latar) >= 4.5, latar);
});

it('keterangan pemilih anak di ponsel boleh dua baris, tidak dipotong', () => {
  const css = readFileSync(new URL('./tugas.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width:599px\)\{\.bw\.tgs-w \[role=radio\] \.MuiTypography-noWrap\+\.MuiTypography-noWrap\{white-space:normal\}\}/);
});
