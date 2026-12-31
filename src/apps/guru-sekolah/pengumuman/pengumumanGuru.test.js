// Halaman Pengumuman guru berdesain portal guru: keadaan memuat, kosong, galat, daftar, dan rincian; satu permintaan per
// halaman; portal wali yang memakai TampilanPengumuman tidak ikut berubah.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { pakaiIsiDesainGuru, RUTE_ISI_DESAIN_GURU } from '../../../theme/admin/rute.js';

const GURU = '/dashboard/guru-sekolah';
const baca = (jalur) => readFileSync(new URL(`../../../../${jalur}`, import.meta.url), 'utf8');

// Tiruan router bawaan tidak punya useSearchParams (dipakai useHalamanUrl).
const TIRUAN_ROUTER = `
export const useParams = () => globalThis.__uji.params || {};
export const useSearchParams = () => [new URLSearchParams(), () => {}];
export const Link = function Link() { return null; };
`;

let m;
let permintaan;

before(async () => {
  m = await muatModulUji({
    tampilan: 'src/apps/guru-sekolah/pengumuman/PengumumanGuru.jsx',
    daftar: 'src/views/apps/guru-sekolah/PengumumanPage.jsx',
    rinci: 'src/views/apps/guru-sekolah/PengumumanDetailPage.jsx',
    wali: 'src/apps/pengumuman/TampilanPengumuman.jsx',
  }, {
    tiruan: { '^react-router-dom$': TIRUAN_ROUTER, 'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a) };' },
  });
});

beforeEach(() => {
  permintaan = [];
  globalThis.__uji = {
    state: { user: { userId: 7, sekolahId: 's-1', timezone_sekolah: 'Asia/Jakarta' } },
    params: { id: 'a' },
    queryClient: { setQueriesData: () => {}, invalidateQueries: () => {} },
    get: async (url, opsi) => {
      permintaan.push([url, opsi?.params]);
      return { data: { data: [], meta: { per_halaman: 20, total: 0 } } };
    },
  };
});

const RINCIAN = { id: 'a', judul: 'Rapat', isi: '<b>x</b>\nBaris 2', sekolahNama: 'MTs Contoh', terkirimAt: '2026-12-16T01:00:00Z' };
const DAFTAR = {
  jumlahHalaman: 1,
  butir: [
    { id: 'a/b', judul: 'Rapat', ringkas: 'Hari Senin', terkirimAt: '2026-12-16T01:00:00Z', belumDibaca: true },
    { id: 'b', judul: 'Libur', ringkas: 'Akhir semester', terkirimAt: null, belumDibaca: false },
  ],
};
const PROPS = { halaman: 1, onHalaman: () => {}, dasar: `${GURU}/pengumuman`, timeZone: 'Asia/Jakarta' };
const galat = (status, data, refetch = () => {}) => ({ isPending: false, isError: true, data, error: { response: { status } }, refetch });
const ada = (data, lain = {}) => ({ isPending: false, isError: false, data, ...lain });

/** Pohon dengan komponen lokal (rangka muat, galat) dijalankan satu tingkat. */
const pohon = (komponen, props) => {
  const el = renderDangkal(komponen, props).render();
  return ['Memuat', 'GalatGuru'].includes(namaElemen(el)) ? el.type(el.props) : el;
};
const daftar = (query, lain = {}) => pohon(m.tampilan.DaftarGuru, { ...PROPS, ...lain, query });
const rinci = (query) => pohon(m.tampilan.RincianGuru, { query, timeZone: 'Asia/Jakarta' });
const kelas = (p, nama) => cariSemua(p, (el) => String(el.props.className ?? '').split(' ').includes(nama));

describe('halaman daftar pengumuman guru', () => {
  const render = () => {
    const kueri = [];
    globalThis.__uji.useQuery = (o) => { kueri.push(o); return { isPending: true }; };
    let hasil;
    renderDangkal(() => { hasil = m.daftar.default(); return hasil; });
    return { hasil, kueri };
  };

  it('memakai kerangka halaman desain dengan kepala h1 dan subjudul yang sama', () => {
    const { hasil } = render();
    assert.equal(namaElemen(hasil), 'HalamanKepsek');
    assert.equal(hasil.props.judul, 'Pengumuman');
    assert.equal(hasil.props.keterangan, 'Pengumuman resmi dari sekolah');
    const [h1] = cariSemua(hasil, (el) => el.type === 'h1');
    assert.equal(h1.props.className, 'ju');
    assert.equal(teksPohon(h1), 'Pengumuman');
    assert.equal(teksPohon(kelas(hasil, 'kx-sub')[0]), 'Pengumuman resmi dari sekolah.');
    assert.equal(cariNama(hasil, 'DaftarGuru').props.dasar, `${GURU}/pengumuman`);
  });

  it('tepat satu kueri, dan kueri itu satu permintaan daftar guru', async () => {
    const { kueri } = render();
    assert.equal(kueri.length, 1);
    await kueri[0].queryFn({});
    assert.deepEqual(permintaan, [['/api/v1/guru/pengumuman', { halaman: 1 }]]);
  });
});

describe('daftar guru', () => {
  it('memuat: rangka berlabel, tanpa daftar', () => {
    const p = daftar({ isPending: true });
    assert.equal(p.props.className, 'gr-sk');
    assert.equal(p.props['aria-label'], 'Memuat pengumuman');
    assert.equal(p.props['aria-busy'], true);
    assert.equal(kelas(p, 'sk').length, 1);
  });

  it('galat server: kartu galat desain dengan coba lagi', () => {
    let dicoba = 0;
    const p = daftar(galat(500, undefined, () => { dicoba += 1; }));
    const kartu = cariNama(p, 'GalatKp');
    assert.equal(kartu.props.judul, 'Pengumuman gagal dimuat.');
    kartu.props.onUlang();
    assert.equal(dicoba, 1);
  });

  it('403 dan 404 menyembunyikan salinan lama, tanpa coba lagi, dengan pesan berbeda', () => {
    for (const [status, pesan] of [[404, /belum tersedia/], [403, /akun ini/]]) {
      const p = daftar(galat(status, DAFTAR));
      assert.match(teksPohon(p), pesan);
      assert.doesNotMatch(teksPohon(p), /Rapat/);
      assert.equal(cariNama(p, 'GalatKp'), null);
      assert.equal(cariSemua(p, (el) => el.props.to).length, 0);
    }
  });

  it('penyegaran gagal dengan data tersimpan: daftar tetap tampil', () => {
    assert.equal(cariSemua(daftar(galat(500, DAFTAR)), (el) => el.props.to).length, 2);
  });

  it('kosong: kalimat lama, berbeda untuk halaman di luar jangkauan yang tetap punya penomoran', () => {
    const kosong = { butir: [], jumlahHalaman: 1 };
    const satu = daftar(ada(kosong));
    assert.equal(teksPohon(kelas(satu, 'kx-ok')[0]), 'Belum ada pengumuman.');
    assert.equal(cariNama(satu, 'Pagination'), null);
    const lewat = daftar(ada(kosong), { halaman: 3 });
    assert.equal(teksPohon(kelas(lewat, 'kx-ok')[0]), 'Tidak ada pengumuman di halaman ini.');
    assert.ok(cariNama(lewat, 'Pagination'));
  });

  it('butir: tautan ber-id di-encode, tag "Belum dibaca" hanya pada yang belum dibaca, waktu zona sekolah', () => {
    const p = daftar(ada(DAFTAR));
    const tautan = cariSemua(p, (el) => el.props.to);
    assert.deepEqual(tautan.map((el) => el.props.to), [`${GURU}/pengumuman/a%2Fb`, `${GURU}/pengumuman/b`]);
    assert.deepEqual(tautan.map((el) => cariSemua(el, (_e, n) => n === 'TagGuru').map((t) => t.props.teks)), [['Belum dibaca'], []]);
    assert.match(teksPohon(tautan[0]), /Rapat.*Hari Senin.*16 Des.*08[.:]00/);
    assert.equal(kelas(p, 'pl').length, 1);
    assert.deepEqual(kelas(p, 'pt').map(teksPohon), ['Rapat', 'Libur']);
  });

  it('penomoran halaman bila lebih dari satu halaman; data lama diredupkan selagi berpindah', () => {
    const dipilih = [];
    const p = daftar(ada({ ...DAFTAR, jumlahHalaman: 3 }, { isPlaceholderData: true }), { onHalaman: (n) => dipilih.push(n) });
    const nomor = cariNama(p, 'Pagination');
    assert.equal(nomor.props.count, 3);
    assert.equal(nomor.props.page, 1);
    nomor.props.onChange(null, 2);
    assert.deepEqual(dipilih, [2]);
    assert.equal(p.props.style.opacity, 0.6);
    assert.equal(daftar(ada(DAFTAR)).props.style, undefined);
    assert.equal(cariNama(daftar(ada(DAFTAR)), 'Pagination'), null);
  });
});

describe('rincian guru', () => {
  it('isi teks polos di kartu guru, dengan judul, sekolah, dan waktu', () => {
    const p = rinci(ada(RINCIAN));
    const kartu = cariNama(p, 'KartuGuru');
    assert.equal(kartu.props.judul, 'Rapat');
    assert.match(kartu.props.sub, /^MTs Contoh, .*16 Des/);
    assert.equal(cariSemua(p, (el) => el.props.dangerouslySetInnerHTML !== undefined).length, 0);
    assert.equal(cariSemua(p, (el) => el.props.children === RINCIAN.isi).length, 1);
  });

  it('memuat, galat, dan akses tertutup', () => {
    assert.equal(rinci({ isPending: true }).props['aria-label'], 'Memuat pengumuman');
    assert.ok(cariNama(rinci(galat(500)), 'GalatKp'));
    assert.match(teksPohon(rinci(galat(404, RINCIAN))), /menariknya/);
    assert.equal(cariNama(rinci(galat(404, RINCIAN)), 'KartuGuru'), null);
    assert.match(teksPohon(rinci(galat(403, RINCIAN))), /akun ini/);
  });

  it('halaman rincian: tautan kembali ke daftar guru dan satu kueri rincian', () => {
    const kueri = [];
    globalThis.__uji.useQuery = (o) => { kueri.push(o); return { isPending: true }; };
    let hasil;
    renderDangkal(() => { hasil = m.rinci.default(); return hasil; });
    assert.equal(namaElemen(hasil), 'HalamanKepsek');
    assert.equal(hasil.props.judul, 'Rincian Pengumuman');
    const [kembali] = cariSemua(hasil, (el) => el.props.to);
    assert.equal(kembali.props.to, `${GURU}/pengumuman`);
    assert.equal(kembali.props.className, 'kx-lk gr-kembali');
    assert.match(teksPohon(kembali), /Kembali ke pengumuman/);
    assert.equal(kueri.length, 1);
    assert.deepEqual(kueri[0].queryKey, ['pengumuman', 'guru', 7, 's-1', 'rincian', 'a']);
  });
});

describe('rute berdesain', () => {
  it('daftar dan rincian pengumuman guru berdesain baru, tidak lebih dalam dan tidak portal lain', () => {
    assert.ok(RUTE_ISI_DESAIN_GURU.includes(`${GURU}/pengumuman`));
    for (const jalur of [`${GURU}/pengumuman`, `${GURU}/pengumuman/`, `${GURU}/pengumuman/12`, '/Dashboard/Guru-Sekolah/PENGUMUMAN/AbC/']) {
      assert.equal(pakaiIsiDesainGuru(jalur), true, jalur);
    }
    for (const jalur of [`${GURU}/pengumuman/12/lain`, `${GURU}/pengumuman-lain`, '/dashboard/wali/pengumuman', '/dashboard/wali/pengumuman/12']) {
      assert.equal(pakaiIsiDesainGuru(jalur), false, jalur);
    }
  });
});

describe('gaya baru dan portal lain', () => {
  // Bentuk pohon tampilan bersama sebelum halaman guru dipindah ke komponennya sendiri.
  const bentuk = (n) => {
    if (Array.isArray(n)) return n.flatMap(bentuk);
    if (!n || typeof n !== 'object' || !n.$$typeof) return [];
    const sx = n.props.sx ? ` ${JSON.stringify(n.props.sx)}` : '';
    return [`${namaElemen(n)}${sx}`, ...bentuk(n.props.children)];
  };

  it('DaftarPengumuman dan RincianPengumuman tetap berbentuk dan bergaya sama', () => {
    const butir = [{ id: 'a', judul: 'Rapat', ringkas: 'x', terkirimAt: null, belumDibaca: true }];
    const d = renderDangkal(m.wali.DaftarPengumuman, { ...PROPS, query: ada({ jumlahHalaman: 2, butir }) }).render();
    assert.deepEqual(bentuk(d), [
      'Box {"display":"grid","gap":1.5,"gridTemplateColumns":"minmax(0, 1fr)","opacity":1}',
      'Box {"listStyle":"none","m":0,"p":0,"display":"grid","gap":1}',
      'Box',
      'ButtonBase {"width":"100%","display":"block","textAlign":"left","p":1.5,"borderRadius":"12px","border":"1px solid","borderColor":"divider","bgcolor":"action.hover","&:hover":{"bgcolor":"action.selected"},"&.Mui-focusVisible":{"outline":"3px solid","outlineColor":"primary.main"}}',
      'Box {"display":"flex","alignItems":"center","gap":1}',
      'Typography {"flex":1,"minWidth":0,"fontSize":15,"fontWeight":700,"overflowWrap":"anywhere"}',
      'Box {"width":10,"height":10,"flexShrink":0,"borderRadius":"50%","bgcolor":"error.main"}',
      'Typography {"fontSize":14,"color":"text.secondary","mt":0.25,"overflowWrap":"anywhere"}',
      'Typography {"fontSize":12.5,"color":"text.secondary","mt":0.75}',
      'Box {"display":"flex","justifyContent":"center","pt":1}',
      'Pagination',
    ]);
    const r = renderDangkal(m.wali.RincianPengumuman, { query: ada(RINCIAN) }).render();
    assert.deepEqual(bentuk(r), [
      'Box',
      'Typography {"fontSize":20,"fontWeight":700,"lineHeight":1.3,"overflowWrap":"anywhere"}',
      'Typography {"fontSize":13.5,"color":"text.secondary","mt":0.5}',
      'Typography {"fontSize":15.5,"lineHeight":1.7,"mt":2,"whiteSpace":"pre-wrap","overflowWrap":"anywhere"}',
    ]);
  });

  it('halaman wali masih memakai tampilan bersama, bukan komponen atau gaya guru', () => {
    for (const berkas of ['src/views/apps/wali/PengumumanWali.jsx', 'src/views/apps/wali/PengumumanDetailWali.jsx']) {
      const isi = baca(berkas);
      assert.match(isi, /apps\/pengumuman\/TampilanPengumuman/, berkas);
      assert.doesNotMatch(isi, /guru-sekolah|kepala-sekolah\/desain/, berkas);
    }
    assert.doesNotMatch(baca('src/apps/pengumuman/TampilanPengumuman.jsx'), /^import .*(guru-sekolah|kepala-sekolah|\.css)/m);
  });

  // `.kp .rk` di dasar2.css (lencana peringkat) pernah menjepit ringkasan menjadi kotak 32px.
  it('kelas milik daftar guru tidak bentrok dengan aturan umum gaya desain lain', () => {
    const lain = ['kepala-sekolah/desain/dasar.css', 'kepala-sekolah/desain/dasar2.css', 'kepala-sekolah/desain/kx.css',
      'kepala-sekolah/desain/kx2.css', 'kepala-sekolah/desain/ph.css', 'guru-sekolah/desain/guru.css']
      .map((b) => baca(`src/apps/${b}`)).join('\n');
    const elemen = cariSemua(daftar(ada(DAFTAR)), (el) => typeof el.type !== 'function' && Boolean(el.props.className));
    const tautan = cariSemua(daftar(ada(DAFTAR)), (el) => Boolean(el.props.to));
    const dipakai = new Set([...elemen, ...tautan].flatMap((el) => String(el.props.className ?? '').split(' ').filter(Boolean)));
    // Kelas rancangan yang memang dipakai ulang.
    for (const nama of ['kt', 'pl', 'pt', 'pm']) dipakai.delete(nama);
    assert.ok(dipakai.size > 0);
    for (const nama of dipakai) assert.doesNotMatch(lain, new RegExp(`(^|[},])\\s*\\.kp \\.${nama}(?![\\w-])`, 'm'), nama);
  });

  it('gaya baru hanya berlaku di dalam halaman berdesain (.kp)', () => {
    const css = baca('src/apps/guru-sekolah/pengumuman/pengumuman.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const pemilih = [...css.matchAll(/([^{}]+)\{/g)].flatMap((x) => x[1].split(',')).map((s) => s.trim()).filter((s) => !s.startsWith('@'));
    assert.ok(pemilih.length > 0);
    for (const s of pemilih) assert.match(s, /^\.kp /, s);
    assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, 'warna hanya lewat variabel desain');
  });
});
