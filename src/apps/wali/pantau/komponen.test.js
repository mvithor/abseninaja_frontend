// Perangkat bersama halaman pemantauan orang tua: warna menurut rancangan, keadaan galat dan kosong.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { MEREK, PERMUKAAN, STATUS_LATAR, STATUS_TEKS, TINTA } from '../../../theme/admin/token.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    komponen: 'src/apps/wali/pantau/komponen.jsx',
    warna: 'src/apps/wali/pantau/warna.js',
  }, {
    tiruan: {
      'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
    },
  });
});

const galat = (status, refetch = () => {}) => ({ isPending: false, isError: true, data: undefined, error: { response: { status } }, refetch });
const berisi = (data) => ({ isPending: false, isError: false, data, refetch: () => {} });
// Komponen lokal (tidak diperluas renderDangkal) digambar terpisah dengan prop yang diterimanya.
const gambarElemen = (el) => renderDangkal(el.type, el.props).render();

describe('warna nada mengikuti tag rancangan', () => {
  it('Sakit (nada ungu) hijau, hadir ungu muda, sisanya sesuai token status', () => {
    const { warnaNada } = m.warna;
    assert.deepEqual(warnaNada('ungu'), [STATUS_TEKS.sakit, STATUS_LATAR.sakit]);
    assert.deepEqual(warnaNada('hadir'), [STATUS_TEKS.hadir, STATUS_LATAR.hadir]);
    assert.deepEqual(warnaNada('peringatan'), [STATUS_TEKS.terlambat, STATUS_LATAR.terlambat]);
    assert.deepEqual(warnaNada('info'), [STATUS_TEKS.izin, STATUS_LATAR.izin]);
    assert.deepEqual(warnaNada('galat'), [STATUS_TEKS.alpa, STATUS_LATAR.alpa]);
    assert.deepEqual(warnaNada('tak-dikenal'), [TINTA[700], PERMUKAAN.kabut]);
  });

  it('netral rancangan pada mode terang; mode gelap tetap memakai permukaan tema', () => {
    const { warnaDesain } = m.warna;
    const terang = warnaDesain({ palette: { mode: 'light' } });
    assert.equal(terang.kertas, PERMUKAAN.kertas);
    assert.equal(terang.garis, PERMUKAAN.garis);
    assert.equal(terang.redup, TINTA[500]);
    assert.equal(terang.merek, MEREK[500]);
    const gelap = warnaDesain({ palette: { mode: 'dark', background: { paper: 'paper-gelap' }, divider: 'garis-gelap', text: { primary: 'p', secondary: 's' } } });
    assert.equal(gelap.kertas, 'paper-gelap');
    assert.equal(gelap.redup, 's');
  });
});

describe('KeadaanPantau', () => {
  it('galat muat: panel berjudul dengan pesan dan tombol coba lagi yang memanggil refetch, tanpa kartu pembungkus', () => {
    let panggil = 0;
    const pohon = renderDangkal(m.komponen.KeadaanPantau, {
      query: galat(500, () => { panggil += 1; }), bingkai: true, judul: 'Wali kelas', children: () => null,
    }).render();
    assert.notEqual(pohon.type, m.komponen.KartuWali);
    const panel = gambarElemen(pohon);
    assert.match(teksPohon(panel), /Data belum bisa dimuat/);
    assert.equal(panel.props.role, 'alert');
    const tombol = cariSemua(panel, (el, nama) => nama === 'Button')[0];
    assert.match(teksPohon(tombol), /Coba lagi/);
    tombol.props.onClick();
    assert.equal(panggil, 1);
  });

  it('galat dengan keadaan yang dikenal tetap memakai pesan keadaan, bukan panel galat', () => {
    const pohon = renderDangkal(m.komponen.KeadaanPantau, {
      query: { ...galat(403), error: { response: { status: 403, data: { code: 'INVALID_ROLE_FOR_MOBILE' } } } }, children: () => null,
    }).render();
    assert.equal(pohon.type, m.komponen.Kosong);
  });

  it('kosong: judul dan penjelasan diteruskan ke Kosong', () => {
    const pohon = renderDangkal(m.komponen.KeadaanPantau, {
      query: berisi({ butir: [] }), kosong: (d) => !d.butir.length, judulKosong: 'Belum ada data', pesanKosong: 'Daftar muncul nanti.', children: () => 'isi',
    }).render();
    assert.equal(pohon.type, m.komponen.Kosong);
    assert.match(teksPohon(gambarElemen(pohon)), /Belum ada data.*Daftar muncul nanti\./);
  });

  it('memuat: rangka yang dibaca pembaca layar', () => {
    const pohon = renderDangkal(m.komponen.KeadaanPantau, { query: { isPending: true }, children: () => null }).render();
    const rangka = gambarElemen(pohon);
    assert.equal(rangka.props.role, 'status');
    assert.equal(rangka.props['aria-label'], 'Memuat data');
  });

  it('berisi: children menerima data', () => {
    const pohon = renderDangkal(m.komponen.KeadaanPantau, { query: berisi('X'), children: (d) => `isi ${d}` }).render();
    assert.equal(pohon, 'isi X');
  });
});

describe('PilihAnak', () => {
  it('radio per anak dengan nama depan, keterangan, dan pilihan yang ditandai', () => {
    const dipilih = [];
    const pohon = renderDangkal(m.komponen.PilihAnak, {
      daftar: [{ id: 's1', nama: 'Raka Mahendra', sub: 'X TKJ 1' }, { id: 's2', nama: 'Salsa Mahendra' }], terpilih: 's1', onPilih: (id) => dipilih.push(id),
    }).render();
    const radio = cariSemua(pohon, (el) => el.props.role === 'radio');
    assert.deepEqual(radio.map((r) => r.props['aria-checked']), [true, false]);
    assert.match(teksPohon(radio[0]), /RM.*Raka.*X TKJ 1/);
    radio[1].props.onClick();
    assert.deepEqual(dipilih, ['s2']);
  });
});
