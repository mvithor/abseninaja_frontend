import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaDaftarBundel, ID_DAFTAR_BUNDEL, pluginDaftarBundel } from './berkasBundel.js';
import { saringBerkasTumpukan } from './saring.js';

const BUILD = {
  'assets/index-AbCd1234.js': { type: 'chunk', fileName: 'assets/index-AbCd1234.js' },
  'assets/Login-x_9-Yz01.js': { type: 'chunk', fileName: 'assets/Login-x_9-Yz01.js' },
  'assets/index-AbCd1234.css': { type: 'asset', fileName: 'assets/index-AbCd1234.css' },
};

const tanam = (base = '/') => {
  const plugin = pluginDaftarBundel();
  plugin.configResolved({ base });
  return plugin.transformIndexHtml.handler('<html></html>', { bundle: BUILD });
};

describe('daftar berkas bundel', () => {
  it('build menanam setiap potongan JavaScript sebagai data (bukan skrip yang dijalankan)', () => {
    const [tag] = tanam();
    assert.deepEqual(tag.attrs, { type: 'application/json', id: ID_DAFTAR_BUNDEL });
    assert.deepEqual(JSON.parse(tag.children), ['/assets/Login-x_9-Yz01.js', '/assets/index-AbCd1234.js']);
  });

  it('yang ditanam saat build mengenali bingkai pada asal aplikasi saja', () => {
    const berkas = bacaDaftarBundel(tanam()[0].children, 'https://app.tiruan.test');
    assert.equal(
      saringBerkasTumpukan('https://app.tiruan.test/assets/index-AbCd1234.js?v=Budi#Budi', berkas),
      'app:///assets/index-AbCd1234.js',
    );
    for (const lain of [
      'https://jahat.tiruan.test/assets/index-AbCd1234.js',
      'https://app.tiruan.test/assets/Budi-AbCd1234.js',
      'https://app.tiruan.test/assets/index-AbCd1234.css',
      'https://app.tiruan.test/src/main.jsx',
      'chrome-extension://abc/assets/index-AbCd1234.js',
      '/aktivasi/Tok3nUmpan77',
      '<anonymous>',
      undefined,
    ]) assert.equal(saringBerkasTumpukan(lain, berkas), undefined, String(lain));
  });

  it('daftar hilang atau rusak berarti kosong, bukan galat', () => {
    for (const teks of [undefined, null, '', 'bukan json', '{}', '[1, "relatif.js"]']) {
      assert.equal(bacaDaftarBundel(teks, 'https://a').size, 0, String(teks));
    }
    assert.equal(saringBerkasTumpukan('https://a/assets/x.js', undefined), undefined);
  });
});
