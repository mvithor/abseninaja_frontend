// Tombol pilih logo ekskul harus berupa tombol biasa (type="button") yang membuka input berkas tersembunyi lewat
// onClick. Tombol <button> asli memicu onClick saat Enter atau Space ditekan, sedangkan pola lama
// `Button component="label"` tanpa onClick tidak membuka pemilih berkas dari papan ketik dan menambah label kedua.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    tambah: 'src/apps/admin-sekolah/ekskul/Add/EkskulForm.jsx',
    ubah: 'src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm.jsx',
  }, {
    tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' },
  });
});

const NAMA_PANJANG = 'logo-ekskul-pramuka-penggalang-gugus-depan-sekolah-final-revisi-ketiga.png';

const siapkanUji = () => {
  globalThis.__uji = {
    queryClient: {},
    useQuery: () => ({ data: [], isError: false }),
    useMutation: () => ({ mutate: () => {}, isPending: false, isSuccess: false, isError: false, status: 'idle' }),
  };
};

const propsUbah = (ekskulData, lain = {}) => ({
  ekskulData,
  handleChange: () => {},
  handleSubmit: () => {},
  handleCancel: () => {},
  isLoading: false,
  onPembinaChange: () => {},
  onLogoChange: () => {},
  ...lain,
});

const bagianLogo = (pohon, idInput) => {
  const [input] = cariSemua(pohon, (el, n) => n === 'input' && el.props.id === idInput);
  const [tombol] = cariSemua(pohon, (el, n) => n === 'Button' && /Pilih Logo/.test(teksPohon(el)));
  const label = cariSemua(pohon, (el) => el.props?.htmlFor === idInput);
  return { input, tombol, label };
};

const periksaTombol = (pohon, idInput) => {
  const { input, tombol, label } = bagianLogo(pohon, idInput);
  assert.ok(input, `input #${idInput} ada`);
  assert.ok(tombol, 'tombol Pilih Logo ada');
  assert.equal(input.props.type, 'file');
  assert.equal(input.props.hidden, true);
  assert.equal(tombol.props.component, undefined, 'tombol bukan <label>');
  assert.equal(tombol.props.type, 'button', 'tombol tidak ikut mengirim formulir');
  assert.equal(typeof tombol.props.onClick, 'function', 'Enter/Space pada <button> memanggil onClick');
  assert.equal(
    cariSemua(tombol, (el, n) => n === 'input').length, 0, 'input tidak lagi dibungkus tombol',
  );
  assert.equal(label.length, 1, 'input hanya punya satu label (CustomFormLabel htmlFor)');

  let klik = 0;
  input.props.ref.current = { click: () => { klik += 1; } };
  tombol.props.onClick({ type: 'click' });
  assert.equal(klik, 1, 'onClick membuka pemilih berkas');
};

describe('tombol pilih logo ekskul dapat dipakai dengan papan ketik', () => {
  it('formulir tambah: tombol biasa membuka input berkas tersembunyi', () => {
    siapkanUji();
    const pohon = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: () => {} }).render();
    periksaTombol(pohon, 'logo_file');
  });

  it('formulir ubah: tombol biasa membuka input berkas tersembunyi', () => {
    const pohon = renderDangkal(m.ubah.default, propsUbah({ nama_ekskul: 'Pramuka', logo_url: '' })).render();
    periksaTombol(pohon, 'logo');
  });

  it('formulir ubah: tombol dan input terkunci selama pengiriman', () => {
    const pohon = renderDangkal(
      m.ubah.default, propsUbah({ nama_ekskul: 'Pramuka' }, { isianTerkunci: true }),
    ).render();
    const { input, tombol } = bagianLogo(pohon, 'logo');
    assert.equal(tombol.props.disabled, true);
    assert.equal(input.props.disabled, true);
  });
});

describe('nama berkas logo terpilih tetap tampil bersama pratinjau', () => {
  it('formulir tambah: pratinjau dan nama berkas tampil berdampingan, nama boleh dipatah', () => {
    siapkanUji();
    const r = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: () => {} });
    const { input } = bagianLogo(r.render(), 'logo_file');
    const berkas = new File([new Uint8Array(8)], NAMA_PANJANG, { type: 'image/png' });
    input.props.onChange({ target: { files: [berkas] } });
    const pohon = r.render();
    const gambar = cariSemua(pohon, (el) => el.props?.alt === 'Pratinjau logo');
    assert.equal(gambar.length, 1, 'pratinjau PNG tampil');
    const [nama] = cariSemua(pohon, (el, n) => n === 'Typography' && teksPohon(el).includes(NAMA_PANJANG));
    assert.ok(nama, 'nama berkas tampil walau pratinjau tampil');
    assert.equal(nama.props.sx?.overflowWrap, 'anywhere');
    assert.match(teksPohon(nama), /^Berkas terpilih: /);
  });

  it('formulir ubah: pratinjau dan nama berkas baru tampil berdampingan, nama boleh dipatah', () => {
    const berkas = new File([new Uint8Array(8)], NAMA_PANJANG, { type: 'image/png' });
    const pohon = renderDangkal(
      m.ubah.default, propsUbah({ nama_ekskul: 'Pramuka', logo_url: 'https://contoh.test/lama.png', logo_file: berkas }),
    ).render();
    const pratinjau = cariSemua(pohon, (_el, n) => n === 'PratinjauLogo');
    assert.equal(pratinjau.length, 1, 'hanya pratinjau berkas baru, bukan logo lama');
    assert.notEqual(pratinjau[0].props.src, 'https://contoh.test/lama.png');
    const [nama] = cariSemua(pohon, (el, n) => n === 'Typography' && teksPohon(el).includes(NAMA_PANJANG));
    assert.ok(nama, 'nama berkas tampil walau pratinjau tampil');
    assert.equal(nama.props.sx?.overflowWrap, 'anywhere');
    assert.match(teksPohon(nama), /^Berkas baru: /);
  });
});
