// Halaman Nilai: kelas yang tampil tidak berganti saat daftar dimuat ulang, dan penahan isian dilepas bersama tabelnya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/NilaiPage.jsx',
      kelas: 'src/apps/guru-sekolah/nilai/KelasNilai.jsx',
      dialog: 'src/apps/guru-sekolah/nilai/DialogTempel.jsx',
      lembar: 'src/apps/guru-sekolah/nilai/LembarMurid.jsx',
    },
    {
      tiruan: {
        'utils/axiosInstance$': 'export default {};',
        'arsip/useUnduhArsip$': 'export default () => ({ dikunci: false, berjalan: null, galat: null, unduh: () => {} });',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      },
    },
  );
});

const kelas = (id) => ({ offering_id: id, label: id, mapel: {}, kelas: {} });
const pemilihKelas = (pohon) => cariSemua(pohon, (_e, nama) => nama === 'PilihKelas');

describe('halaman Nilai', () => {
  it('tanpa ?offering=, urutan daftar yang berubah tidak memasang ulang tabel', () => {
    let daftar = [kelas('o1'), kelas('o2')];
    globalThis.__uji = { useQuery: () => ({ data: { data: daftar } }) };
    const layar = renderDangkal(m.halaman.default);
    const kunci = () => cariNama(layar.render(), 'KelasNilai').key;
    assert.equal(kunci(), 'o1');
    daftar = [kelas('o0'), kelas('o1'), kelas('o2')];
    assert.equal(kunci(), 'o1');
  });

  [['pilihan bawaan', ''], ['pilihan dari alamat', 'offering=o1']].forEach(([nama, alamat]) => {
    it(`kelas terpilih hilang dari daftar (${nama}): tidak pindah kelas diam-diam, guru diminta memilih`, () => {
      let daftar = [kelas('o1'), kelas('o2')];
      const pindah = [];
      globalThis.__uji = {
        useQuery: () => ({ data: { data: daftar } }),
        searchParams: [new URLSearchParams(alamat), () => {}],
        navigate: (ke) => pindah.push(ke),
      };
      const layar = renderDangkal(m.halaman.default);
      assert.equal(cariNama(layar.render(), 'KelasNilai').key, 'o1');
      daftar = [kelas('o2')];
      const pohon = layar.render();
      assert.equal(cariNama(pohon, 'KelasNilai'), null);
      assert.match(teksPohon(cariSemua(pohon, (e) => e.props.role === 'alert')), /tidak ada lagi.*Pilih kelas/);
      const [pilihan, ...lain] = pemilihKelas(pohon);
      assert.deepEqual([pilihan.props.nilai, lain.length], ['', 0]);
      pilihan.props.onUbah('o2');
      assert.deepEqual(pindah, ['/dashboard/guru-sekolah/nilai?offering=o2']);
    });
  });

  it('daftar kelas menjadi kosong: guru diberi tahu isian kelas tadi tidak tersimpan', () => {
    let daftar = [kelas('o1')];
    globalThis.__uji = { useQuery: () => ({ data: { data: daftar } }) };
    const layar = renderDangkal(m.halaman.default);
    assert.ok(cariNama(layar.render(), 'KelasNilai'));
    daftar = [];
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'KelasNilai'), null);
    assert.match(teksPohon(cariSemua(pohon, (e) => e.props.role === 'alert')), /tidak ada lagi.*belum disimpan.*tidak tersimpan/);
    assert.equal(cariNama(pohon, 'Kosong').props.judul, 'Belum ada kelas');
    assert.equal(pemilihKelas(pohon).length, 0);
  });

  it('belum pernah ada kelas: hanya keadaan kosong, tanpa peringatan', () => {
    globalThis.__uji = { useQuery: () => ({ data: { data: [] } }) };
    const pohon = renderDangkal(m.halaman.default).render();
    assert.equal(cariNama(pohon, 'Kosong').props.judul, 'Belum ada kelas');
    assert.equal(cariSemua(pohon, (e) => e.props.role === 'alert').length, 0);
  });

  it('penahan isian dilepas saat tabel dilepas', () => {
    globalThis.__uji = { useQuery: () => ({ isError: false, data: undefined, dataUpdatedAt: 0, refetch: () => {} }) };
    const pergiRef = { current: null };
    const layar = renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1', pergiRef });
    assert.equal(typeof pergiRef.current, 'function');
    layar.bongkar();
    assert.equal(pergiRef.current, null);
  });
});

const kolomTempel = (...id) => id.map((k) => ({ id: k, nama: k.toUpperCase(), judul: '', maks: 100 }));
const muridTempel = (...id) => id.map((k) => ({ siswa_id: k, nama: `Murid ${k}`, nilai_per_sesi: {}, bisa_diisi: { a: true, b: true, c: true } }));

// Dialog tempel dengan cara urutan, kolom awal A, dan dua angka (A lalu B) sudah siap diterapkan.
const pasangTempel = () => {
  const terapan = [];
  const awal = { kolom: kolomTempel('a', 'b', 'c'), baris: muridTempel('m1', 'm2'), onTerapkan: (isi) => terapan.push(isi), onTutup: () => {} };
  const layar = renderDangkal(m.dialog.default, awal);
  const cari = (cocok) => cariSemua(layar.render(), cocok);
  const pilihCara = () => cari((e) => e.type === 'input' && e.props.type === 'radio')[1].props.onChange();
  const pilihKolom = (id) => cari((_e, nama) => nama === 'Dropdown')[0].props.onPilih(id);
  pilihCara();
  cari((e) => e.type === 'textarea')[0].props.onChange({ target: { value: '80\t90' } });
  const masukkan = () => cari((e) => e.type === 'button' && e.props.children === 'Masukkan nilai')[0].props;
  const sasaran = () => { masukkan().onClick(); return terapan.at(-1).map((s) => [s.muridId, s.kolomId, s.baru]); };
  const peringatan = () => teksPohon(cari((e) => e.props.role === 'alert'));
  const muatUlang = (baru) => layar.render({ ...awal, ...baru });
  return { muatUlang, pilihCara, pilihKolom, masukkan, sasaran, peringatan };
};

describe('dialog Tempel dari Excel saat daftar dimuat ulang', () => {
  const ubahan = [
    ['kolom awal dihapus', { kolom: kolomTempel('b', 'c') }],
    ['kolom di tengah dihapus', { kolom: kolomTempel('a', 'c') }],
    ['urutan kolom berpindah', { kolom: kolomTempel('a', 'c', 'b') }],
    ['daftar murid berubah', { baris: muridTempel('m0', 'm1', 'm2') }],
  ];
  ubahan.forEach(([nama, baru]) => {
    it(`${nama}: penerapan tertahan sampai cara dan kolom awal dipilih lagi`, () => {
      const d = pasangTempel();
      assert.deepEqual(d.sasaran(), [['m1', 'a', 80], ['m1', 'b', 90]]);
      d.muatUlang(baru);
      assert.equal(d.masukkan().disabled, true);
      assert.match(d.peringatan(), /berubah/);
      d.pilihCara();
      assert.equal(d.masukkan().disabled, true, 'kolom awal belum dipilih lagi');
      d.pilihKolom((baru.kolom ?? kolomTempel('a'))[0].id);
      assert.equal(d.masukkan().disabled, false);
      assert.equal(d.peringatan(), '');
    });
  });

  it('muat ulang tanpa perubahan daftar tidak membuang pilihan', () => {
    const d = pasangTempel();
    d.muatUlang({ kolom: kolomTempel('a', 'b', 'c'), baris: muridTempel('m1', 'm2') });
    assert.equal(d.masukkan().disabled, false);
    assert.equal(d.peringatan(), '');
  });
});

describe('kotak nilai lembar murid', () => {
  it('nilai bilangan bulat: papan ketik angka tanpa pecahan; bukan sasaran tidak berkotak', () => {
    const isian = { sel: (k) => ({ teks: '80', terkunci: k === 'b', berubah: false, salah: false }), ubah: () => {}, mengirim: false };
    const kolom = kolomTempel('a', 'b').map((k) => ({ ...k, kategori: 'PRAKTIK', kkm: 75 }));
    const props = {
      kemRef: { current: null }, kolom, murid: muridTempel('m1')[0], nomor: 0, jumlah: 1, judulKelas: '', rata: [], isian,
      konteks: { hariIni: '2026-12-25', zona: 'Asia/Jakarta', semesterTerkunci: false }, onDaftar: () => {}, onGeser: () => {}, onRincian: () => {},
    };
    const baris = cariSemua(renderDangkal(m.lembar.default, props).render(), (_e, nama) => nama === 'BarisNilai');
    const isi = baris.map((el) => renderDangkal(el.type, el.props).render());
    const kotak = isi.map((pohon) => cariNama(pohon, 'KotakNilai'));
    assert.equal(kotak[1], null);
    assert.match(teksPohon(isi[1]), /Bukan sasaran/);
    const [masukan] = cariSemua(renderDangkal(kotak[0].type, kotak[0].props).render(), (e) => e.type === 'input');
    assert.equal(masukan.props.inputMode, 'numeric');
    assert.equal(cariSemua(renderDangkal(m.lembar.default, props).render(), (e) => e.props['data-kn-grup'] !== undefined).length, 1);
  });
});
