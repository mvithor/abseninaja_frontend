// Avatar bersama: foto hanya dari alamat http/https; inisial bila tanpa bidang, null, alamat lain, atau gagal dimuat.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { muatModulUji, renderDangkal, cariNama, cariSemua, teksPohon } from '../../utils/ujiKomponen.js';
import { urlFoto } from './gayaBersama.js';
import { petakanIzin } from '../../apps/admin-sekolah/dasbor/sumber/izin.js';
import { susunHasil } from './pencarian.js';

let m;
before(async () => {
  m = await muatModulUji({
    avatar: 'src/layouts/admin-sekolah/AvatarOrang.jsx',
    antrean: 'src/apps/admin-sekolah/dasbor/blok/PerluDitindaklanjuti.jsx',
  }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } });
});

const FOTO = 'https://foto.contoh.test/a.jpg';
const pasang = (fotoUrl) => {
  globalThis.__uji = {};
  return renderDangkal(m.avatar.default, { nama: 'Bunga Lestari', fotoUrl });
};
const gambar = (pohon) => cariSemua(pohon, (el) => el.props.component === 'img')[0];

describe('foto profil', () => {
  it('hanya alamat http dan https lengkap yang dipakai', () => {
    for (const sah of [FOTO, 'http://foto.contoh.test/a.jpg']) assert.equal(urlFoto(sah), sah);
    for (const tolak of [undefined, null, '', 7, '/unggahan/a.jpg', 'a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AA==', 'blob:https://x.test/1', 'file:///etc/hosts', '//foto.contoh.test/a.jpg']) {
      assert.equal(urlFoto(tolak), null, String(tolak));
    }
  });

  it('foto dimuat malas, dekoratif, menutupi lingkaran, tanpa inisial selagi dimuat', () => {
    const layar = pasang(FOTO);
    const pohon = layar.render();
    const img = gambar(pohon).props;
    assert.deepEqual([img.src, img.loading, img.alt, img.sx.objectFit], [FOTO, 'lazy', '', 'cover']);
    assert.equal(teksPohon(pohon), '');
    assert.equal(cariNama(pohon, 'Avatar').props['aria-hidden'], true);
  });

  it('tanpa bidang, null, dan alamat bukan http(s): inisial, tanpa elemen gambar', () => {
    for (const fotoUrl of [undefined, null, 'javascript:alert(1)']) {
      const pohon = pasang(fotoUrl).render();
      assert.equal(gambar(pohon), undefined);
      assert.match(teksPohon(pohon), /BL/);
    }
  });

  it('gagal dimuat: kembali ke inisial; alamat baru dicoba lagi', () => {
    const layar = pasang(FOTO);
    gambar(layar.render()).props.onError();
    const pohon = layar.render();
    assert.equal(gambar(pohon), undefined);
    assert.match(teksPohon(pohon), /BL/);
    assert.equal(gambar(layar.render({ nama: 'Bunga Lestari', fotoUrl: `${FOTO}?v=2` })).props.src, `${FOTO}?v=2`);
  });

  it('antrean izin meneruskan foto_url daftar ke avatar; tanpa bidang tetap null', () => {
    const butir = petakanIzin('pegawai', [{ id: 1, status: 'Menunggu', nama_pegawai: 'Budi', foto_url: FOTO }, { id: 2, status: 'Menunggu', nama_pegawai: 'Sri' }]);
    assert.deepEqual(butir.map((b) => b.fotoUrl), [FOTO, null]);
    globalThis.__uji = {};
    const pohon = renderDangkal(m.antrean.BarisIzin, { butir: butir[0], keterangan: '', nonaktif: false, onSetujui() {}, onTolak() {}, onRincian() {} }).render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'AvatarOrang')[0].props.fotoUrl, FOTO);
  });

  it('hasil pencarian: foto hanya bila server memuat bidangnya', () => {
    const data = (lebih) => ({ data: [{ id: 'a', User: { name: 'Bunga' }, ...lebih }] });
    const item = (lebih) => susunHasil({
      kata: 'bu', kataTertunda: 'bu', menu: [], sumber: { murid: data(lebih), guru: data(lebih), staf: { data: [] }, kelas: { data: [] } },
    }).datar;
    assert.deepEqual(item({ foto_url: FOTO }).map((i) => i.fotoUrl), [FOTO, FOTO]);
    assert.deepEqual(item({ foto_url: null }).map((i) => i.fotoUrl), [null, null]);
    assert.ok(item({}).every((i) => !('fotoUrl' in i)));
  });
});
