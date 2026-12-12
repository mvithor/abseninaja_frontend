// Aturan kepemilikan kunci sesi saat tulis dan hapus. Tabel keputusan murni; skenario dua dan tiga tab dengan Redux Persist nyata
// ada di `penjagaSesi.test.js`. Identitas = { id (token dan akun), sekolah }.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buatKepemilikanSesi, bersihkanPenyimpananBilaMilik, identitasDariIsi, identitasDariUser, samaIdentitas,
} from './kepemilikanSesi.js';

const id = (nama, sekolah = null) => ({ id: `["${nama}",1]`, sekolah });
const A = id('a');
const B = id('b');
const C = id('c');

/** Tab dengan sesi `sekarang`, yang terakhir mengetahui `dikenal` di penyimpanan. */
const tab = ({ sekarang = null, dikenal = null } = {}) => {
  const k = buatKepemilikanSesi();
  let sek = sekarang;
  k.pasangIdentitasSekarang(() => sek);
  k.catatDikenal(dikenal);
  return { k, ubahSekarang: (baru) => { sek = baru; } };
};

describe('samaIdentitas', () => {
  it('token dan akun sama; sekolah sama atau salah satu belum diketahui; dua id berbeda berarti sesi lain', () => {
    assert.equal(samaIdentitas(null, null), true);
    assert.equal(samaIdentitas(A, null), false);
    assert.equal(samaIdentitas(A, B), false);
    assert.equal(samaIdentitas(id('a', 10), id('a', 10)), true);
    assert.equal(samaIdentitas(id('a', null), id('a', 10)), true);
    assert.equal(samaIdentitas(id('a', 10), id('a', 20)), false);
    assert.equal(samaIdentitas(id('a', 10), id('a', '10')), true);
  });
});

describe('bolehMenulis', () => {
  it('tab yang dihentikan tidak menulis apa pun, walau isi sama dengan sesinya dan kunci kosong', () => {
    const { k } = tab({ sekarang: A, dikenal: null });
    assert.equal(k.bolehMenulis(A, null), true);
    k.hentikan();
    assert.equal(k.bolehMenulis(A, null), false);
    assert.equal(k.bolehMenulis(A, A), false);
    assert.equal(k.bolehMenulis(null, A), false);
    k.lanjutkan();
    assert.equal(k.bolehMenulis(A, A), true);
  });

  it('tulisan usang (isi bukan sesi tab sekarang) dibuang', () => {
    const { k } = tab({ sekarang: B, dikenal: A });
    assert.equal(k.bolehMenulis(A, A), false, 'isi akun lama sesudah tab berganti ke B');
    assert.equal(k.bolehMenulis(null, A), false, 'isi kosong padahal tab punya sesi B');
    assert.equal(k.bolehMenulis(B, A), true);
  });

  it('kunci kosong atau berisi sesi yang sama: boleh', () => {
    const { k } = tab({ sekarang: A });
    assert.equal(k.bolehMenulis(A, null), true);
    assert.equal(k.bolehMenulis(A, A), true);
  });

  it('sesi yang sudah dibaca tab lalu menghilang dari kunci (logout di tab lain) tidak dihidupkan kembali', () => {
    const { k } = tab({ sekarang: A, dikenal: A });
    assert.equal(k.bolehMenulis(A, null), false, 'penulisan ulang sesi yang pernah dibaca: ditolak');
    // Sesi BARU (token berbeda) pada kunci kosong sah.
    const baru = tab({ sekarang: B, dikenal: A });
    assert.equal(baru.k.bolehMenulis(B, null), true);
    // Tab tanpa pengetahuan sebelumnya (boot) pada kunci kosong sah.
    const boot = tab({ sekarang: A, dikenal: null });
    assert.equal(boot.k.bolehMenulis(A, null), true);
  });

  it('kunci berisi sesi lain: hanya pemilik terakhir yang diketahui atau sesi baru milik tab yang boleh menimpa', () => {
    const pemilik = tab({ sekarang: B, dikenal: A });
    assert.equal(pemilik.k.bolehMenulis(B, A), true);
    const usang = tab({ sekarang: A, dikenal: A });
    assert.equal(usang.k.bolehMenulis(A, C), false);
    const baru = tab({ sekarang: B, dikenal: A });
    assert.equal(baru.k.bolehMenulis(B, C), true);
  });

  it('penulisan kosong: hanya dari pemilik terakhir yang diketahui (logout) atau saat kunci kosong', () => {
    const logout = tab({ sekarang: null, dikenal: A });
    assert.equal(logout.k.bolehMenulis(null, A), true);
    assert.equal(logout.k.bolehMenulis(null, null), true);
    const tanpaSesi = tab({ sekarang: null, dikenal: null });
    assert.equal(tanpaSesi.k.bolehMenulis(null, B), false, 'tab tanpa sesi tidak mengosongkan sesi tab lain');
    const usang = tab({ sekarang: null, dikenal: A });
    assert.equal(usang.k.bolehMenulis(null, B), false, 'tab usang (pemilik terakhir A) tidak mengosongkan sesi B');
  });

  it('id sekolah: snapshot sekolah lama tidak menimpa sekolah baru milik tab lain (token dan akun sama)', () => {
    const lama = id('a', 10);
    const baru = id('a', 20);
    const usang = tab({ sekarang: lama, dikenal: lama });
    assert.equal(usang.k.bolehMenulis(lama, baru), false, 'A (sekolah 10) menulis ulang sementara kunci sudah sekolah 20');
    const pemilik = tab({ sekarang: baru, dikenal: lama });
    assert.equal(pemilik.k.bolehMenulis(baru, lama), true, 'tab yang mengetahui sekolah 10 memperbarui ke 20');
  });

  it('id sekolah yang diketahui tidak diturunkan menjadi tidak diketahui oleh sesi yang sama; naik dari null boleh', () => {
    const tanpa = id('a', null);
    const dengan = id('a', 10);
    const t = tab({ sekarang: tanpa, dikenal: tanpa });
    assert.equal(t.k.bolehMenulis(tanpa, dengan), false);
    const naik = tab({ sekarang: dengan, dikenal: tanpa });
    assert.equal(naik.k.bolehMenulis(dengan, tanpa), true);
  });
});

describe('bolehMenghapus', () => {
  it('kunci kosong, milik tab ini, atau sama dengan sesi tab sekarang: boleh; sesi lain: tidak', () => {
    const t = tab({ sekarang: null, dikenal: A });
    assert.equal(t.k.bolehMenghapus(null), true);
    assert.equal(t.k.bolehMenghapus(A), true);
    assert.equal(t.k.bolehMenghapus(B), false);
    t.ubahSekarang(B);
    assert.equal(t.k.bolehMenghapus(B), true);
  });

  it('tab yang dihentikan tidak menghapus', () => {
    const t = tab({ sekarang: null, dikenal: A });
    t.k.hentikan();
    assert.equal(t.k.bolehMenghapus(A), false);
    assert.equal(t.k.bolehMenghapus(null), false);
  });
});

describe('menunggu tulis dan penolakan', () => {
  it('state berbeda dari yang terakhir diketahui di penyimpanan = menunggu tulis; sesudah ditulis atau ditolak tidak lagi', () => {
    const t = tab({ sekarang: A, dikenal: A });
    assert.equal(t.k.menungguTulis(), false);
    t.ubahSekarang(B);
    t.k.tandaiPerubahanLokal();
    assert.equal(t.k.menungguTulis(), true, 'login atau rotasi token lokal belum tertulis');
    t.k.catatDikenal(B);
    assert.equal(t.k.menungguTulis(), false, 'sudah tertulis');
    t.ubahSekarang(C);
    t.k.tandaiPerubahanLokal();
    assert.equal(t.k.menungguTulis(), true);
    t.k.catatDitolak();
    assert.equal(t.k.menungguTulis(), false, 'ditolak: tab mengikuti penyimpanan');
  });

  it('penolakan memanggil pendengar (penjaga) dan pendengar dapat dicabut', async () => {
    const t = tab({ sekarang: A });
    let n = 0;
    const cabut = t.k.pasangSaatDitolak(() => { n += 1; });
    t.k.pasangSaatDitolak(() => { throw new Error('satu pendengar gagal'); });
    t.k.catatDitolak();
    assert.equal(n, 0, 'ditunda satu mikrotugas (penulisan dapat terjadi di dalam reducer)');
    await Promise.resolve();
    assert.equal(n, 1);
    cabut();
    t.k.catatDitolak();
    await Promise.resolve();
    assert.equal(n, 1);
  });
});

describe('pembantu', () => {
  it('identitasDariIsi membaca kunci sesi (bentuk persist:root: user di bawah kunci user); kosong, rusak, dan tanpa token menjadi null', () => {
    const dengan = JSON.stringify({ user: JSON.stringify({ accessToken: 'tok', userId: 1, sekolahId: 10 }), customizer: '{}', _persist: '{}' });
    assert.deepEqual(identitasDariIsi(dengan), { id: '["tok",1,null]', sekolah: 10 });
    const lama = JSON.stringify({ user: JSON.stringify({ userId: 1, accessToken: 'tok' }) });
    assert.deepEqual(identitasDariIsi(lama), { id: '["tok",1,null]', sekolah: null });
    // Bentuk per bidang (bukan format persist:root) tidak dikenali sebagai sesi.
    assert.equal(identitasDariIsi(JSON.stringify({ accessToken: '"tok"', userId: '1' })), null);
    for (const v of [null, undefined, '', '{', JSON.stringify({}), JSON.stringify({ accessToken: 'null' }), JSON.stringify({ user: '{"userId":1}' })]) {
      assert.equal(identitasDariIsi(v), null);
    }
  });

  it('identitasDariUser: null tanpa token; sekolah dari state', () => {
    assert.equal(identitasDariUser({ userId: 1 }), null);
    assert.deepEqual(identitasDariUser({ userId: 1, accessToken: 'tok', sekolahId: 7 }), { id: '["tok",1,null]', sekolah: 7 });
  });

  it('bersihkanPenyimpananBilaMilik: membersihkan hanya bila kunci bukan milik sesi lain; galat penyimpanan tidak melempar', () => {
    const isiA = JSON.stringify({ user: JSON.stringify({ accessToken: 'tok', userId: 1 }) });
    const idA = identitasDariIsi(isiA);
    let bersih = 0;
    const penyimpanan = (isi) => ({ getItem: () => isi, clear: () => { bersih += 1; } });
    const pemilik = tab({ sekarang: idA, dikenal: idA });
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(isiA), pemilik.k), true);
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(null), pemilik.k), true);
    const lain = JSON.stringify({ user: JSON.stringify({ accessToken: 'lain', userId: 2 }) });
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(lain), pemilik.k), false);
    assert.equal(bersih, 2);
    assert.equal(bersihkanPenyimpananBilaMilik({ getItem: () => { throw new Error('diblokir'); }, clear: () => {} }, pemilik.k), false);
  });
});
