// Beralih portal atau keluar dari menu akun saat ada isian belum dikirim harus diminta konfirmasi dulu.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji({
    tahan: 'src/apps/guru-sekolah/isi-absensi/useTahanPergi.js',
    pindah: 'src/utils/penjagaPindah.js',
    menu: 'src/layouts/full/vertical/header/ProfileMenu.jsx',
    cari: 'src/layouts/admin-sekolah/PencarianAdmin.jsx',
  });
});

const pakai = (kotor) => {
  globalThis.__uji = { navigate: () => {} };
  let nilai;
  const layar = renderDangkal(() => { nilai = m.tahan.default(kotor); return null; });
  return { nilai: () => nilai, gambar: () => layar.render(), bongkar: () => layar.bongkar() };
};

describe('pindah yang dipicu kode', () => {
  it('isian belum dikirim: ditahan sampai pengguna setuju', () => {
    const r = pakai(true);
    let jalan = 0;
    m.pindah.mintaPindah(() => { jalan += 1; });
    r.gambar();
    assert.equal(jalan, 0);
    assert.equal(r.nilai().ditahan, true);
    r.nilai().tetap();
    r.gambar();
    assert.equal(jalan, 0);
    m.pindah.mintaPindah(() => { jalan += 1; });
    r.gambar();
    r.nilai().tinggalkan();
    assert.equal(jalan, 1);
    r.bongkar();
  });

  it('tanpa isian, atau halaman sudah dilepas: langsung jalan', () => {
    let jalan = 0;
    const r = pakai(false);
    m.pindah.mintaPindah(() => { jalan += 1; });
    r.bongkar();
    const s = pakai(true);
    s.bongkar();
    m.pindah.mintaPindah(() => { jalan += 1; });
    assert.equal(jalan, 2);
  });

  it('menu akun: beralih portal dan keluar lewat penjaga, cache tidak dibersihkan sebelum disetujui', () => {
    const dibuang = [];
    const pindah = [];
    globalThis.__uji = {
      location: { pathname: '/dashboard/guru-sekolah/isi-absensi' },
      navigate: (ke) => pindah.push(ke),
      state: { user: { userId: 7, role: 'pegawai', daftarPersona: [{ kode: 'guru_mapel' }, { kode: 'kepala_sekolah' }] } },
      queryClient: {
        clear: () => {}, removeQueries: () => dibuang.push('buang'), cancelQueries: () => {}, invalidateQueries: () => {}, resetQueries: () => {},
        getQueryCache: () => ({ findAll: () => [] }), getMutationCache: () => ({ findAll: () => [], getAll: () => [] }),
      },
    };
    let pohon;
    renderDangkal(() => { pohon = m.menu.default({ avatar: 'A' }); return pohon; });
    const pilihan = cariSemua(pohon, (e) => typeof e.props.onClick === 'function' && /Beralih ke|Keluar/.test(teksPohon(e)));
    assert.equal(pilihan.length >= 2, true);
    const tahan = (e) => e.preventDefault();
    window.addEventListener(m.pindah.PERISTIWA_PINDAH, tahan);
    pilihan.forEach((p) => p.props.onClick());
    window.removeEventListener(m.pindah.PERISTIWA_PINDAH, tahan);
    assert.deepEqual([pindah, dibuang], [[], []]);
    pilihan[0].props.onClick();
    assert.equal(pindah.length, 1);
  });
});

// Laci menu ditutup oleh onClick butirnya, jadi klik yang ditahan tetap harus sampai ke sana. React Router sendiri tidak
// berpindah bila `defaultPrevented`.
describe('klik tautan yang ditahan', () => {
  // EventTarget Node tidak melepas pendengar capture yang didaftarkan dengan `true`, jadi tiap uji memakai dokumen baru.
  beforeEach(() => { globalThis.document = new EventTarget(); });

  const klikTautan = () => {
    const e = new Event('click', { bubbles: true, cancelable: true });
    const a = { href: 'http://web.tiruan/tujuan', target: '', hasAttribute: () => false };
    Object.defineProperties(e, { button: { value: 0 }, target: { value: { closest: () => a } } });
    document.dispatchEvent(e);
    return e;
  };

  it('perpindahan dibatalkan, tetapi klik tetap diteruskan ke penutup laci', () => {
    const r = pakai(true);
    const e = klikTautan();
    r.gambar();
    assert.equal(e.defaultPrevented, true);
    assert.equal(e.cancelBubble, false);
    assert.equal(r.nilai().ditahan, true);
    r.bongkar();
  });

  it('tanpa isian: klik tidak disentuh', () => {
    const r = pakai(false);
    assert.equal(klikTautan().defaultPrevented, false);
    r.bongkar();
  });
});

describe('cari menu di bilah atas', () => {
  const MENU = [{ id: '1', title: 'Perangkat Ajar', href: '/dashboard/guru-sekolah/perangkat-ajar' }];
  const tanpaSumber = () => ({ kataTertunda: '', sumber: {} });
  // Memilih satu hasil lewat klik atau Enter, di bilah desktop maupun mode cari ponsel.
  const pilihHasil = (cara, penuh, ke) => {
    globalThis.__uji = { navigate: (alamat) => ke.push(alamat) };
    const layar = renderDangkal(m.cari.default.render, {
      menuItems: MENU, portal: { useSumber: tanpaSumber, hanyaMenu: true }, penuh, onTutup: () => {},
    });
    const ambil = (cocok) => cariSemua(layar.render(), cocok)[0];
    const isian = () => ambil((_el, n) => n === 'InputBase').props;
    isian().onChange({ target: { value: 'perangkat' } });
    if (cara === 'klik') ambil((el) => el.props.role === 'option').props.onClick();
    else isian().onKeyDown({ key: 'Enter', preventDefault: () => {} });
  };

  for (const [cara, penuh] of [['klik', false], ['Enter', false], ['klik', true], ['Enter', true]]) {
    it(`${cara}${penuh ? ' di ponsel' : ''}: ditahan selama isian belum dikirim, pindah sesudah disetujui`, () => {
      const ke = [];
      const r = pakai(true);
      pilihHasil(cara, penuh, ke);
      r.gambar();
      assert.deepEqual(ke, []);
      assert.equal(r.nilai().ditahan, true);
      r.nilai().tinggalkan();
      assert.deepEqual(ke, [MENU[0].href]);
      r.bongkar();
    });
  }

  it('tanpa isian: langsung pindah', () => {
    const ke = [];
    const r = pakai(false);
    pilihHasil('klik', false, ke);
    assert.deepEqual(ke, [MENU[0].href]);
    r.bongkar();
  });
});
