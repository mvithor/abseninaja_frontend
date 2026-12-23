// Perilaku tampilan "Isi Data Anak": bagian yang terbuka, tombol menuju formulir, pemilih anak, dan isian yang dikirim
// kontrol baru tetap sama dengan yang diterima server.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { bersihkanBagian, isianKosong, validasiBagian } from '../../../components/wali-data/waliConfig.js';

const FIXTURE = JSON.parse(readFileSync(new URL('../../../components/wali-data/fixtures/responsBackend.json', import.meta.url), 'utf8'));

let m;
before(async () => {
  globalThis.sessionStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  m = await muatModulUji({
    ringkasan: 'src/apps/wali/data-anak/RingkasanAnak.jsx',
    halaman: 'src/views/apps/wali/DataAnakWali.jsx',
    ekonomi: 'src/apps/wali/bagian/FormEkonomi.jsx',
    geografis: 'src/apps/wali/bagian/FormGeografis.jsx',
    kesehatan: 'src/apps/wali/bagian/FormKesehatan.jsx',
    kendaraan: 'src/apps/wali/bagian/FormKendaraan.jsx',
    pekerjaan: 'src/apps/wali/masukan/PilihPekerjaan.jsx',
    kartu: 'src/apps/wali/masukan/PilihanKartu.jsx',
  });
});

const dataAnak = (status, data = {}) => ({
  data: { ekonomi: null, geografis: null, kesehatan: null, kendaraan: null, ...data },
  status: { ekonomi: 'kosong', geografis: 'kosong', kesehatan: 'kosong', kendaraan: 'kosong', ...status },
  bagian_lengkap: Object.values(status).filter((s) => s === 'lengkap').length,
  total_bagian: 4,
  diperbarui_pada: null,
  ekskul: { daftar: ['Voli', 'Pramuka'] },
});

const EKONOMI = { penghasilan_rentang: 'lt1', bantuan: ['KIP'], tanggungan: 3, pekerjaan_ayah: 'Sopir', pekerjaan_ibu: 'Guru' };

const buka = (data, draf = {}) => {
  globalThis.__uji = { state: { user: {} } };
  const dibuka = [];
  const r = renderDangkal(m.ringkasan.default, { anak: { nis: '123' }, data, draf, onBuka: (k) => dibuka.push(k) });
  const pohon = () => r.render();
  const kepala = () => cariSemua(pohon(), (el) => el.props.className === 'dax-h');
  return {
    dibuka,
    pohon,
    kepala,
    terbuka: () => kepala().map((el) => el.props['aria-expanded']),
    tombol: (teks) => cariSemua(pohon(), (el) => el.type === 'button' && teksPohon(el).trim() === teks)[0]?.props,
    teks: () => teksPohon(pohon()),
  };
};

describe('ringkasan satu anak', () => {
  it('bagian berikutnya terbuka; bisa ditutup dan dipindah', () => {
    const h = buka(dataAnak({ ekonomi: 'lengkap' }, { ekonomi: EKONOMI }));
    assert.deepEqual(h.terbuka(), [false, true, false, false]);
    h.kepala()[1].props.onClick();
    assert.deepEqual(h.terbuka(), [false, false, false, false]);
    h.kepala()[0].props.onClick();
    assert.deepEqual(h.terbuka(), [true, false, false, false]);
    assert.match(h.teks(), /Sopir/);
    h.tombol('Ubah jawaban').onClick();
    assert.deepEqual(h.dibuka, ['ekonomi']);
  });

  it('bagian lengkap menyebut tanggal simpannya sendiri menurut zona sekolah; tanpa versi tidak disebut', () => {
    const data = dataAnak({ ekonomi: 'lengkap', kesehatan: 'lengkap' }, { ekonomi: EKONOMI });
    // 17.30 UTC = 18 Des di zona sekolah bawaan (WIB).
    data.versi = { ekonomi: '2026-12-17T17:30:00.123456Z', geografis: null, kesehatan: null, kendaraan: null };
    const h = buka(data);
    h.kepala()[0].props.onClick();
    assert.match(h.teks(), /Disimpan 18 Des 2026/);
    h.kepala()[2].props.onClick();
    assert.doesNotMatch(h.teks(), /Disimpan/);
    const lama = buka(dataAnak({ ekonomi: 'lengkap' }, { ekonomi: EKONOMI }));
    lama.kepala()[0].props.onClick();
    assert.doesNotMatch(lama.teks(), /Disimpan/);
  });

  it('tombol utama menuju bagian berikutnya; teksnya mengikuti kemajuan', () => {
    const baru = buka(dataAnak({}));
    baru.tombol('Mulai mengisi').onClick();
    baru.tombol('Isi sekarang').onClick();
    assert.deepEqual(baru.dibuka, ['ekonomi', 'ekonomi']);
    const lanjut = buka(dataAnak({ ekonomi: 'lengkap' }, { ekonomi: EKONOMI }));
    lanjut.tombol('Lanjutkan mengisi').onClick();
    assert.deepEqual(lanjut.dibuka, ['geografis']);
  });

  it('semua lengkap: tanpa tombol lanjut, tidak ada yang terbuka sendiri', () => {
    const h = buka(dataAnak({ ekonomi: 'lengkap', geografis: 'lengkap', kesehatan: 'lengkap', kendaraan: 'lengkap' }, { ekonomi: EKONOMI }));
    assert.match(h.teks(), /Semua bagian lengkap/);
    assert.equal(h.tombol('Lanjutkan mengisi'), undefined);
    assert.deepEqual(h.terbuka(), [false, false, false, false]);
  });

  it('isian lama ditawarkan "Lengkapi" dengan penjelasan; draf yang belum disimpan disebut', () => {
    const usang = buka(dataAnak({}, { ekonomi: { ...EKONOMI, pekerjaan_ibu: '' } }));
    assert.match(usang.teks(), /Perlu diperbarui/);
    assert.match(usang.teks(), /Belum dijawab/);
    assert.ok(usang.tombol('Lengkapi'));
    assert.match(buka(dataAnak({}), { kendaraan: true }).teks(), /Ada isian yang belum disimpan/);
  });

  it('ekskul dari sekolah dan catatan privasi selalu ada', () => {
    assert.match(buka(dataAnak({})).teks(), /Voli, Pramuka\. Diisi oleh sekolah\..*hanya dilihat Guru BK/);
  });
});

describe('halaman: pemilih anak', () => {
  const ANAK = (id, nama) => ({ id, nama, nis: null, kelas: null, bagian_lengkap: 1, total_bagian: 4 });
  const halaman = (daftar) => {
    const navigasi = [];
    globalThis.__uji = {
      state: { user: { role: 'wali siswa', userId: 1 } },
      navigate: (...a) => navigasi.push(a),
      useQuery: ({ queryKey }) => (queryKey[0] === 'wali-anak'
        ? { data: daftar, isLoading: false, isError: false }
        : { data: dataAnak({}), isError: false }),
    };
    return { pohon: renderDangkal(m.halaman.default).render(), navigasi };
  };
  const komponen = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama)[0];

  it('dua anak: pil dengan kemajuan masing-masing; ringkasan dipasang ulang per anak', () => {
    const { pohon, navigasi } = halaman([ANAK('a1', 'Raka Mahendra'), ANAK('a2', 'Salsa Mahendra')]);
    assert.deepEqual(komponen(pohon, 'PilihAnak').props.daftar.map((a) => [a.id, a.sub]), [['a1', '1 dari 4 bagian'], ['a2', '1 dari 4 bagian']]);
    const ringkasan = komponen(pohon, 'RingkasanAnak');
    assert.equal(ringkasan.key, 'a1');
    ringkasan.props.onBuka('kesehatan');
    assert.deepEqual(navigasi, [['/dashboard/wali/isi/a1/kesehatan']]);
  });

  it('satu anak: tanpa pemilih, nama dan kemajuan ditampilkan', () => {
    const { pohon } = halaman([ANAK('a1', 'Raka Mahendra')]);
    assert.equal(komponen(pohon, 'PilihAnak'), undefined);
    assert.match(teksPohon(pohon), /Raka Mahendra.*Belum ada kelas.*1 dari 4 bagian/);
  });
});

/** Menjalankan satu formulir bagian; `isi` mengembalikan isian terkini setelah kontrolnya dipakai. */
const formulir = (bagian, awal = isianKosong(bagian)) => {
  let nilai = awal;
  const props = () => ({ nilai, galat: {}, ubah: (f) => { nilai = f(nilai); } });
  const r = renderDangkal(m[bagian].default, props());
  const pohon = () => r.render(props());
  const kontrol = (nama, cocok = () => true) => cariSemua(pohon(), (el, n) => n === nama && cocok(el.props))[0]?.props;
  return { pohon, kontrol, isi: () => nilai };
};

describe('isian yang dikirim tetap sama', () => {
  const sama = (bagian, isi) => {
    assert.deepEqual(validasiBagian(bagian, isi), {});
    const diterima = Object.values(FIXTURE.diterima).find((d) => d.bagian === bagian);
    assert.deepEqual(Object.keys(bersihkanBagian(bagian, isi)).sort(), Object.keys(diterima.kirim).sort(), 'bidang yang dikirim');
  };

  it('ekonomi', () => {
    const f = formulir('ekonomi');
    f.kontrol('PilihanDaftar').onChange('1_3');
    f.kontrol('PenghitungAngka').onChange(3);
    f.kontrol('PilihanKartu').onChange(['KIP']);
    f.kontrol('PilihPekerjaan', (p) => p.label === 'Pekerjaan ayah').onChange('Sopir');
    f.kontrol('PilihPekerjaan', (p) => p.label === 'Pekerjaan ibu').onChange('Ibu rumah tangga');
    assert.deepEqual(f.isi(), { penghasilan_rentang: '1_3', bantuan: ['KIP'], tanggungan: 3, pekerjaan_ayah: 'Sopir', pekerjaan_ibu: 'Ibu rumah tangga' });
    sama('ekonomi', f.isi());
  });

  it('geografis: hanya kecamatan, desa, jarak, dan waktu', () => {
    const f = formulir('geografis');
    f.kontrol('KolomTeks', (p) => p.label === 'Kecamatan').onChange('Natar');
    f.kontrol('KolomTeks', (p) => p.label === 'Desa atau kelurahan').onChange('Hajimena');
    f.kontrol('PenghitungAngka', (p) => p.satuan === 'km').onChange(2.5);
    f.kontrol('PenghitungAngka', (p) => p.satuan === 'menit').onChange(20);
    assert.deepEqual(f.isi(), { kecamatan: 'Natar', desa: 'Hajimena', jarak_km: 2.5, waktu_tempuh_menit: 20 });
    sama('geografis', f.isi());
  });

  it('kesehatan: memilih "sehat" mengosongkan kondisi; golongan darah memakai kode server', () => {
    const f = formulir('kesehatan');
    assert.equal(f.kontrol('PilihanKartu', (p) => p.ganda), undefined, 'kondisi belum ditanya');
    f.kontrol('PilihanKartu').onChange('perlu_perhatian');
    f.kontrol('PilihanKartu', (p) => p.ganda).onChange(['Asma']);
    f.kontrol('PilihanSegmen').onChange('tidak_tahu');
    f.kontrol('KolomTeks', (p) => p.label === 'Alergi').onChange('udang');
    sama('kesehatan', f.isi());
    f.kontrol('PilihanKartu').onChange('sehat');
    assert.deepEqual(f.isi().kondisi, []);
  });

  it('kendaraan: SIM hanya untuk motor, disimpan sebagai boolean, dibuang saat cara lain dipilih', () => {
    const f = formulir('kendaraan');
    f.kontrol('PilihanKartu').onChange('motor');
    f.kontrol('PilihanSegmen').onChange('tidak');
    assert.deepEqual(f.isi(), { moda: 'motor', punya_sim: false });
    sama('kendaraan', f.isi());
    f.kontrol('PilihanKartu').onChange('ojek');
    assert.deepEqual(f.isi(), { moda: 'ojek', punya_sim: null });
  });

  it('pekerjaan "Lainnya": mengosongkan pilihan dari daftar lalu membuka kolom tulis', () => {
    let nilai = 'Sopir';
    const props = () => ({ id: 'i', opsi: ['Sopir', 'Guru'], nilai, label: 'Pekerjaan ayah', onChange: (v) => { nilai = v; } });
    const r = renderDangkal(m.pekerjaan.default, props());
    const pohon = () => r.render(props());
    const cari = (nama) => cariSemua(pohon(), (_el, n) => n === nama)[0]?.props;
    assert.equal(cari('KolomTeks'), undefined);
    cari('PilihanDaftar').onChange('__lainnya__');
    assert.equal(nilai, '');
    cari('KolomTeks').onChange('Penjahit');
    assert.equal(nilai, 'Penjahit');
    cari('PilihanDaftar').onChange('Guru');
    assert.equal(nilai, 'Guru');
    assert.equal(cari('KolomTeks'), undefined);
  });

  it('pilihan jamak menambah dan melepas tanpa mengubah urutan yang lain', () => {
    let nilai = ['KIP'];
    const props = () => ({ ganda: true, nilai, opsi: [{ kode: 'KIP', label: 'KIP' }, { kode: 'PKH', label: 'PKH' }], onChange: (v) => { nilai = v; } });
    const r = renderDangkal(m.kartu.default, props());
    const pohon = () => r.render(props());
    const tombol = () => cariSemua(pohon(), (el) => el.props.role === 'checkbox');
    tombol()[1].props.onClick();
    assert.deepEqual(nilai, ['KIP', 'PKH']);
    tombol()[0].props.onClick();
    assert.deepEqual(nilai, ['PKH']);
    assert.deepEqual(tombol().map((t) => t.props['aria-checked']), [false, true]);
  });
});
