// Putaran 3: kalimat lepas kelas (server menghapus jamnya) dan temuan uji peramban portal Admin.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    mapel: 'src/apps/admin-sekolah/penyusunan-jadwal/DialogMapel.jsx',
    hapusMapel: 'src/apps/admin-sekolah/penyusunan-jadwal/DialogHapusMapel.jsx',
    rincian: 'src/views/apps/admin-sekolah/mata-pelajaran/MataPelajaranDetail.jsx',
    kelas: 'src/apps/admin-sekolah/kelas/List/KelasTable.jsx',
    tambah: 'src/apps/admin-sekolah/jadwal-mapel/Add/JadwalMapelForm.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }), delete: async () => ({ data: {} }) };',
      '^src/components/container/PageContainer$': 'export default function PageContainer() { return null; }',
    },
  });
});

const gaya = (jalur) => readFileSync(new URL(`../../${jalur}`, import.meta.url), 'utf8');
const BARU = /Guru dilepas dan jam di jadwalnya ikut dihapus/;

const kueri = (data) => ({ data, isLoading: false, isError: false, refetch() {} });
const siapkan = (useQuery, mutasi = []) => {
  globalThis.__uji = {
    state: { user: { userId: 1 } }, params: { id: '5', mapelId: '5' },
    queryClient: { invalidateQueries() {} },
    useQuery,
    useMutation: (o) => { mutasi.push(o); return { mutate() {}, isPending: false, reset() {} }; },
  };
  return mutasi;
};

// ---------------------------------------------------------------- A. lepas kelas menghapus jam

describe('A. kalimat lepas kelas dari mata pelajaran', () => {
  it('dialog Ubah mata pelajaran', () => {
    siapkan(() => kueri(undefined));
    const pohon = renderDangkal(m.mapel.default, { mapel: { id: 5, nama_mapel: 'IPA', kode_mapel: 'IPA' }, onTutup() {} });
    const luar = pohon.render();
    let isian = cariNama(luar, 'Isian');
    if (!isian) {
      siapkan(() => kueri([{ id: 'o1', offering_id: 'o1', kelas_id: 1, nama_kelas: 'VII A', guru: [] }]));
      isian = cariNama(renderDangkal(m.mapel.default, { mapel: { id: 5, nama_mapel: 'IPA', kode_mapel: 'IPA' }, onTutup() {} }).render(), 'Isian');
    }
    const r = renderDangkal(isian.type, {
      ...isian.props,
      diajarkan: [{ id: 'o1', kelas_id: 1, nama_kelas: 'VII A' }], kelas: [{ id: 1, nama_kelas: 'VII A' }],
    });
    cariSemua(r.render(), (el) => el.props.children === 'Batalkan semua')[0].props.onClick();
    assert.match(teksPohon(r.render()), BARU);
  });

  it('dialog Hapus mata pelajaran', () => {
    siapkan(({ queryKey }) => (queryKey[0] === 'mapelDetail'
      ? kueri([{ id: 'o1', nama_kelas: 'VII A', kode_offering: 'K', guru: [] }]) : kueri(undefined)));
    const r = renderDangkal(m.hapusMapel.default, { mapel: { id: 5, nama_mapel: 'IPA', kode_mapel: 'IPA' }, onTutup() {} });
    cariSemua(r.render(), (el) => el.props.role === 'checkbox')[0].props.onClick();
    assert.match(teksPohon(r.render()), BARU);
  });

  it('halaman Rincian mata pelajaran: kalimat dan alasan penolakan server', () => {
    const mutasi = siapkan(({ queryKey }) => kueri(queryKey[0] === 'mapelDetail' ? [{ id: 'o1', nama_kelas: 'VII A', versi: 'v' }] : []));
    let pohon;
    const r = renderDangkal(() => { pohon = m.rincian.default({}); return pohon; });
    assert.match(teksPohon(pohon), BARU);

    const msg = 'Offering tidak dapat dihapus karena sudah memiliki 2 catatan kehadiran guru.';
    const jeda = [];
    const asli = globalThis.setTimeout;
    globalThis.setTimeout = (_fn, lama) => { jeda.push(lama); return 0; };
    try {
      mutasi[0].onError({ response: { status: 409, data: { msg, kode: 'OFFERING_PUNYA_RIWAYAT' } } });
    } finally {
      globalThis.setTimeout = asli;
    }
    r.render();
    assert.equal(cariNama(pohon, 'Alerts').props.error, msg);
    assert.deepEqual(jeda, [6000], 'alasan cukup lama untuk dibaca');
  });
});

// ---------------------------------------------------------------- B. tampilan

describe('B1 dan B2: tombol aksi tabel mode kartu tetap di dalam kartu', () => {
  it('lebar kolom aksi 1% dibatalkan di mode kartu', () => {
    const css = gaya('apps/admin-sekolah/data-sekolah/dataSekolah.css');
    assert.match(css, /\.ui\.ds \.ds-kls td\.c-aksi\{[^}]*width:auto/);
  });
});

describe('B3: tombol nonaktif tidak berubah saat disorot', () => {
  it('sorot hanya berlaku untuk tombol aktif, tanpa menaikkan kekhususan aturan', () => {
    const css = gaya('components/ui/ui.css');
    ['utama', 'lunak', 'polos'].forEach((jenis) => {
      assert.ok(css.includes(`.ui .dabt.${jenis}:hover:not(:where(:disabled)){`), jenis);
    });
  });
});

describe('B4: ikon tombol kaki lonceng tidak menciut', () => {
  it('ikon tidak ikut menyusut dan teks boleh turun baris di layar sangat sempit', () => {
    const css = gaya('components/ui/lonceng/lonceng.css');
    assert.match(css, /\.lc \.nop-b>svg\{flex:none\}/);
    assert.match(css, /@media \(max-width:360px\)\{\s*\.lc \.nop-b\{white-space:normal/);
  });
});

// Pada 390 px kotak cari dulu menyusut sampai petunjuknya tak terbaca (baris alat tidak membungkus), dan teks tabel kosong
// ditengahkan pada lebar tabel yang lebih lebar daripada wadahnya.
describe('P3: daftar murid dan periode PMB pada layar ponsel', () => {
  for (const [nama, jalur] of [
    ['daftar murid', 'views/apps/admin-sekolah/data-siswa/SiswaList.jsx'],
    ['periode PMB', 'views/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodList.jsx'],
  ]) {
    it(`${nama}: baris alat membungkus, jadi kotak cari mendapat baris sendiri`, () => {
      const sumber = gaya(jalur);
      const sebelumCari = sumber.slice(0, sumber.indexOf('<SearchButton'));
      assert.match(sebelumCari.slice(sebelumCari.lastIndexOf('<Box')), /flexWrap: ["']wrap["']/);
    });
  }

  it('periode PMB: teks tabel kosong tetap di dalam bagian tabel yang terlihat', () => {
    const sumber = gaya('apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodTable.jsx');
    assert.match(sumber, /<TableContainer sx=\{\{ containerType: 'inline-size' \}\}>/);
    const kosong = sumber.slice(sumber.indexOf('(periods?.length || 0) === 0'), sumber.indexOf('Belum ada Periode PMB'));
    assert.match(kosong, /position: 'sticky'/);
    assert.match(kosong, /width: 'calc\(100cqw - 32px\)'/);
  });
});

describe('B5a: kelas tanpa murid', () => {
  it('tombol lulus nonaktif tidak mengaku kelas sudah pernah diluluskan', () => {
    const pohon = renderDangkal(m.kelas.default, {
      kelas: [{ id: 1, nama_kelas: 'VII A', jumlah_siswa: 0 }], onDetail() {}, onEdit() {}, onLulus() {}, onHapus() {},
    }).render();
    const lulus = cariSemua(pohon, (el) => el.props.nama === 'cakup')[0];
    assert.equal(lulus.props.disabled, true);
    assert.equal(lulus.props.label, 'Tidak ada murid di VII A untuk diluluskan');
  });
});

describe('B5a: tombol lulus nonaktif terlihat nonaktif dan sebabnya terbaca', () => {
  const gambar = (jumlah) => teksPohon(renderDangkal(m.kelas.default, {
    kelas: [{ id: 1, nama_kelas: 'VII A', jumlah_siswa: jumlah }], onDetail() {}, onEdit() {}, onLulus() {}, onHapus() {},
  }).render());

  it('sebabnya tertulis di baris kelas tanpa murid, bukan hanya saat disorot', () => {
    assert.match(gambar(0), /Tidak ada murid untuk diluluskan/);
    assert.doesNotMatch(gambar(32), /Tidak ada murid untuk diluluskan/);
  });

  it('tombol ikon nonaktif tampak pudar dan tidak berubah saat disorot', () => {
    const css = gaya('components/ui/ui.css');
    assert.match(css, /\.ui \.wib:disabled\{opacity:\.4;cursor:default\}/);
    assert.match(css, /\.ui \.wib:hover:not\(:where\(:disabled\)\)\{background:var\(--kb\)\}/);
  });
});

describe('B5b: tambah jadwal tanpa guru', () => {
  const pasang = () => {
    const kirim = [];
    const galat = [];
    const data = {
      kelas: [{ id: 9, nama_kelas: 'VII A' }],
      waktuOptions: [{ id: 1, hari_id: 1, kategori_waktu: 'KBM', jam_mulai: '07:00', jam_selesai: '08:00' }],
      offeringOptions: [{ id: 'of-1', label: 'Matematika' }],
      guruOptions: [{ id: 'g-1', offering_id: 'of-1', nama_guru: 'Guru Uji' }],
      hariAktif: [{ id: 1, nama_hari: 'Senin' }],
      hariTersedia: ['Senin'],
      takenPerDay: {},
    };
    siapkan(({ queryKey }) => kueri(data[queryKey[0]]));
    let opsi;
    globalThis.__uji.useMutation = (o) => { opsi = o; return { mutate: (badan) => kirim.push(badan), isPending: false }; };
    let pohon;
    const r = renderDangkal(() => { pohon = m.tambah.default({ setSuccess() {}, setError: (g) => galat.push(g) }); return pohon; });
    cariSemua(pohon, (el) => el.type?.name === 'CustomSelect')[0].props.onChange({ target: { value: '9' } });
    r.render();
    cariSemua(pohon, (_el, n) => n === 'Button')[0].props.onClick();
    r.render();
    const isi = (bidang, nilai) => {
      cariSemua(pohon, (_el, n) => n === 'SlotRow')[0].props.handleJadwalChange('Senin', 0, bidang, nilai);
      r.render();
    };
    const simpan = () => cariSemua(pohon, (el) => el.props?.onSubmit !== undefined)[0].props.onSubmit({ preventDefault() {} });
    // Pesan galat di dalam form, di atas tombol Simpan.
    const pesanDekatSimpan = () => {
      r.render();
      return cariSemua(pohon, (el, n) => n === 'Alert' && el.props.role === 'alert').map(teksPohon).join(' ');
    };
    const tolakServer = (msg) => opsi.onError({ response: { status: 409, data: { msg } } });
    return { isi, simpan, kirim, galat, pesanDekatSimpan, tolakServer };
  };

  it('dicegah di layar dengan pesan "Pilih guru", tidak dikirim ke server', () => {
    const f = pasang();
    f.isi('waktu_id', 1);
    f.isi('offering_id', 'of-1');
    f.simpan();
    assert.deepEqual(f.kirim, []);
    assert.match(f.galat.at(-1), /^Pilih guru untuk setiap jam pelajaran hari Senin/);
  });

  it('pesannya tampil di dekat tombol Simpan dan bertahan sampai isian diubah', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const f = pasang();
    f.isi('waktu_id', 1);
    f.isi('offering_id', 'of-1');
    f.simpan();
    t.mock.timers.tick(60000);
    assert.match(f.pesanDekatSimpan(), /Pilih guru untuk setiap jam pelajaran hari Senin/);
    f.isi('guru_id', 'g-1');
    assert.equal(f.pesanDekatSimpan(), '');
  });

  it('galat simpan dari server juga tampil di dekat tombol Simpan', () => {
    const f = pasang();
    f.tolakServer('Jam ini bentrok dengan jadwal lain.');
    assert.match(f.pesanDekatSimpan(), /Jam ini bentrok dengan jadwal lain\./);
    f.isi('waktu_id', 1);
    assert.equal(f.pesanDekatSimpan(), '');
  });

  it('dengan guru terpilih tetap terkirim', () => {
    const f = pasang();
    f.isi('waktu_id', 1);
    f.isi('offering_id', 'of-1');
    f.isi('guru_id', 'g-1');
    f.simpan();
    assert.equal(f.kirim.length, 1);
  });
});
