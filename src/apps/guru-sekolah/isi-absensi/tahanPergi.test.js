// Beralih portal atau keluar dari menu akun saat ada isian belum dikirim harus diminta konfirmasi dulu.
import { before, describe, it } from 'node:test';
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
