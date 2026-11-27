// Sambungan halaman Identitas Sekolah: komponen sungguhan dijalankan dengan hook tiruan, penyimpan kunci dan
// QueryClient sungguhan. Yang dijaga: apa yang terkirim, kapan terkunci, dan apa yang terjadi sesudah jawaban.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const identitas = (ubah = {}) => ({
  nama: 'SMA Contoh',
  npsn: '10101010',
  bentuk_pendidikan: { kode: 'SMA', nama: 'SMA', naungan: 'Dinas' },
  alamat: 'Jalan Lama',
  wilayah: { provinsi: { kode: null, nama: null } },
  kode_pos: null,
  telepon: null,
  email_sekolah: null,
  situs_web: null,
  instansi_induk: null,
  instansi_induk_saran: 'Dinas',
  kepala_sekolah: { nama: null, nip: null },
  kop: { baris: null, versi: 4, pratinjau: ['SMA CONTOH', 'Jalan Lama'] },
  logo: null,
  ...ubah,
});

const KUNCI = ['identitas-sekolah', 7];
const peristiwa = { preventDefault: () => {} };

let m;
let qc;
let mutasi;
let kiriman;
let render;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx',
      form: 'src/apps/admin-sekolah/identitas-sekolah/Edit/FormIdentitasSekolah.jsx',
      panelLogo: 'src/apps/admin-sekolah/identitas-sekolah/Edit/PanelLogoSekolah.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(KUNCI, identitas());
  mutasi = {};
  kiriman = [];
  globalThis.__uji = {
    queryClient: qc,
    useQuery: (opsi) => ({ data: qc.getQueryData(opsi.queryKey) }),
    useMutation: (opsi) => {
      const { nama } = opsi.meta;
      mutasi[nama] = opsi;
      return { mutate: (isi) => kiriman.push([nama, isi]), isPending: false };
    },
  };
  render = renderDangkal(m.halaman.IsiIdentitas, { userId: 7, awal: identitas() }).render;
});

const form = () => cariNama(render(), 'FormIdentitasSekolah').props;
const logo = () => cariNama(render(), 'PanelLogoSekolah').props;
const panelKunci = () => cariNama(render(), 'PanelHasilTidakPasti').props;
const sesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
const putus = () => new Error('Network Error');

const ubahDanSimpan = (bidang, nilai) => {
  form().onUbah(bidang, nilai);
  form().onSimpan(peristiwa);
};

describe('simpan identitas', () => {
  it('mengirim hanya perubahan, sekali, walau tombol ditekan dua kali', () => {
    ubahDanSimpan('alamat', '');
    form().onSimpan(peristiwa);
    assert.deepEqual(kiriman, [['simpan', { badan: { alamat: null } }]]);
  });

  it('isian tidak sah tidak dikirim dan galatnya sampai pada bidangnya', () => {
    ubahDanSimpan('kode_pos', '12');
    assert.equal(kiriman.length, 0);
    assert.match(form().galat.kode_pos, /5 digit/);
    form().onUbah('kode_pos', '123');
    assert.equal(form().galat.kode_pos, undefined);
  });

  it('tanpa perubahan tidak ada kiriman', () => {
    form().onSimpan(peristiwa);
    assert.equal(kiriman.length, 0);
  });

  it('ketiga mutasi tidak dijeda saat luring, tidak diulang, dan berbagi satu kunci mutasi', () => {
    render();
    const semua = Object.values(mutasi);
    assert.equal(semua.length, 3);
    for (const opsi of semua) {
      assert.equal(opsi.networkMode, 'always');
      assert.equal(opsi.retry, false);
      assert.deepEqual(opsi.mutationKey, ['simpan-edit', 'identitas-sekolah', '7']);
    }
  });

  it('sukses mengunci formulir, memperbarui cache, dan baru terbuka lewat Ubah Lagi', async () => {
    ubahDanSimpan('alamat', 'Jalan Baru');
    const data = identitas({ alamat: 'Jalan Baru', kop: { baris: null, versi: 5, pratinjau: ['BARU'] } });
    await mutasi.simpan.onSuccess({ data: { msg: 'Identitas sekolah berhasil disimpan.', data } }, {}, sesi());
    mutasi.simpan.onSettled();
    assert.equal(form().pesanSukses, 'Identitas sekolah berhasil disimpan.');
    assert.equal(form().terkunci, true);
    assert.deepEqual(qc.getQueryData(KUNCI).kop.pratinjau, ['BARU']);
    form().onUbah('alamat', 'diabaikan');
    form().onSimpan(peristiwa);
    assert.equal(kiriman.length, 1);
    assert.equal(form().isian.alamat, 'Jalan Baru');
    form().onUbahLagi();
    assert.equal(form().terkunci, false);
    assert.equal(form().adaPerubahan, false);
  });

  it('muat ulang yang sedang berjalan dibatalkan sehingga data lama tidak menimpa hasil simpan atau logo', async () => {
    for (const [nama, hasil] of [
      ['simpan', { data: { msg: 'ok', data: identitas({ alamat: 'Jalan Baru' }) } }],
      ['unggah', { pesan: 'ok', identitas: identitas({ alamat: 'Jalan Baru' }) }],
      ['hapus', { pesan: 'ok', identitas: identitas({ alamat: 'Jalan Baru' }) }],
    ]) {
      render();
      let selesaikanLama;
      const muatLama = qc.fetchQuery({
        queryKey: KUNCI, queryFn: () => new Promise((resolve) => { selesaikanLama = resolve; }), staleTime: 0,
      }).catch(() => {});
      await new Promise((r) => setTimeout(r, 0));
      await mutasi[nama].onSuccess(hasil, {}, sesi());
      selesaikanLama(identitas({ alamat: 'Jalan Usang' }));
      await muatLama;
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(qc.getQueryData(KUNCI).alamat, 'Jalan Baru', nama);
    }
  });

  it('jawaban unggah dan hapus logo dari sesi lama tidak menulis cache atau kunci akun berikutnya', async () => {
    logo();
    const lama = sesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    qc.clear();
    for (const nama of ['unggah', 'hapus']) {
      await mutasi[nama].onSuccess({ pesan: 'ok', identitas: identitas() }, {}, lama);
      mutasi[nama].onError(putus(), { versi: 4 }, lama);
    }
    assert.equal(qc.getQueryData(KUNCI), undefined);
    assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil('identitas-sekolah:7'), null);
    assert.equal(logo().pesanSukses, '');
  });

  it('jawaban sesi lama tidak menulis cache akun berikutnya', async () => {
    ubahDanSimpan('alamat', 'Jalan Baru');
    const lama = sesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    qc.clear();
    await mutasi.simpan.onSuccess({ data: { msg: 'ok', data: identitas() } }, {}, lama);
    mutasi.simpan.onError(putus(), {}, lama);
    assert.equal(qc.getQueryData(KUNCI), undefined);
    assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil('identitas-sekolah:7'), null);
  });

  it('penolakan server tampil pada bidangnya, menetap, dan isian tetap utuh', () => {
    ubahDanSimpan('telepon', '0812345678');
    const message = 'Telepon harus terdiri dari 6 sampai 30 karakter dan memuat minimal 6 digit.';
    mutasi.simpan.onError({ response: { status: 422, data: { message, msg: message, kode: 'MASUKAN_TIDAK_SAH' } } }, {}, sesi());
    mutasi.simpan.onSettled();
    assert.equal(form().galat.telepon, message);
    assert.equal(form().galatSimpan, message);
    assert.equal(form().isian.telepon, '0812345678');
    assert.equal(form().terkunci, false);
  });

  it('putus jaringan mengunci formulir dan logo tanpa kirim ulang', () => {
    ubahDanSimpan('telepon', '0812345678');
    mutasi.simpan.onError(putus(), {}, sesi());
    mutasi.simpan.onSettled();
    assert.equal(form().terkunci, true);
    assert.equal(logo().terkunci, true);
    assert.equal(form().pesanSukses, '');
    assert.equal(form().galatSimpan, '');
    assert.match(panelKunci().entri.pesan, /belum dapat dipastikan/);
    form().onSimpan(peristiwa);
    assert.equal(kiriman.length, 1);
  });

  it('muat ulang berhasil membuka kunci, menyegarkan data awal, dan mempertahankan isian yang belum tersimpan', async () => {
    const pengamat = new QueryObserver(qc, {
      queryKey: KUNCI, queryFn: async () => identitas({ alamat: 'Diubah Admin Lain' }), staleTime: Infinity,
    });
    const lepas = pengamat.subscribe(() => {});
    ubahDanSimpan('telepon', '0812345678');
    mutasi.simpan.onError(putus(), {}, sesi());
    mutasi.simpan.onSettled();
    await panelKunci().onMuatUlang();
    assert.equal(panelKunci().entri, null);
    assert.equal(form().terkunci, false);
    assert.equal(form().isian.telepon, '0812345678');
    assert.equal(form().isian.alamat, 'Diubah Admin Lain');
    form().onSimpan(peristiwa);
    assert.deepEqual(kiriman.at(-1), ['simpan', { badan: { telepon: '0812345678' } }]);
    lepas();
  });
});

describe('logo', () => {
  const png = new File(['x'], 'logo.png', { type: 'image/png' });

  it('berkas yang melanggar batas tidak dipilih dan alasannya tampil', () => {
    logo().onPilih({ name: 'besar.png', type: 'image/png', size: 4194305 });
    assert.equal(logo().berkas, null);
    assert.match(logo().galat, /4 MiB/);
  });

  it('unggah hanya lewat tombol, sekali, dan membawa versi kop saat dikirim', () => {
    logo().onPilih(png);
    assert.equal(kiriman.length, 0);
    logo().onUnggah(peristiwa);
    logo().onUnggah(peristiwa);
    assert.deepEqual(kiriman, [['unggah', { berkas: png, versi: 4 }]]);
  });

  it('hapus menunggu konfirmasi dan tidak terkirim dua kali', () => {
    qc.setQueryData(KUNCI, identitas({ logo: { url: 'https://logo' } }));
    logo().onMintaHapus();
    assert.equal(logo().dialogHapus, true);
    assert.equal(kiriman.length, 0);
    logo().onHapus();
    logo().onHapus();
    assert.deepEqual(kiriman, [['hapus', { versi: 4 }]]);
  });

  it('unggah berhasil membuang pilihan tanpa menyentuh isian formulir yang belum disimpan', async () => {
    form().onUbah('telepon', '0812345678');
    logo().onPilih(png);
    logo().onUnggah(peristiwa);
    await mutasi.unggah.onSuccess(
      { pesan: 'Logo sekolah berhasil disimpan.', identitas: identitas({ logo: { url: 'https://baru' } }) }, {}, sesi(),
    );
    mutasi.unggah.onSettled();
    assert.equal(logo().berkas, null);
    assert.equal(logo().logoUrl, 'https://baru');
    assert.equal(logo().pesanSukses, 'Logo sekolah berhasil disimpan.');
    assert.equal(form().isian.telepon, '0812345678');
    assert.equal(form().adaPerubahan, true);
  });

  it('unggahan yang dibatalkan karena sedang keluar akun tidak mengunci dan tidak menampilkan pesan', () => {
    logo().onPilih(png);
    logo().onUnggah(peristiwa);
    const batal = Object.assign(new Error('Unggahan dibatalkan.'), { name: 'AbortError', infoUnggah: { dibatalkan: true } });
    mutasi.unggah.onError(batal, { versi: 4 }, sesi());
    mutasi.unggah.onSettled();
    assert.equal(panelKunci().entri, null);
    assert.equal(logo().galat, '');
    assert.equal(logo().pesanSukses, '');
  });

  it('hapus yang tidak pasti menutup dialog, mengunci, dan mencatat versi untuk diperiksa', () => {
    qc.setQueryData(KUNCI, identitas({ logo: { url: 'https://logo' } }));
    logo().onMintaHapus();
    logo().onHapus();
    mutasi.hapus.onError(putus(), { versi: 4 }, sesi());
    mutasi.hapus.onSettled();
    assert.equal(logo().dialogHapus, false);
    assert.equal(logo().terkunci, true);
    assert.deepEqual({ ...panelKunci().entri.konteks }, { aksi: 'logo', versi: 4 });
  });
});

describe('PanelLogoSekolah', () => {
  const kosong = () => {};
  const tombolKonfirmasi = (props) => {
    let pohon;
    renderDangkal(() => {
      pohon = m.panelLogo.default({
        logoUrl: 'https://logo', onPilih: kosong, onBatalPilih: kosong, onUnggah: kosong, onMintaHapus: kosong,
        onBatalHapus: kosong, onHapus: kosong, onTutupGalat: kosong, onTutupSukses: kosong, ...props,
      });
      return null;
    });
    return cariSemua(pohon, (e, nama) => nama === 'Button' && teksPohon(e) === 'Ya, Hapus Logo')[0].props;
  };

  it('tombol konfirmasi hapus hanya aktif selagi dialog terbuka dan tidak ada proses atau kunci', () => {
    assert.equal(tombolKonfirmasi({ dialogHapus: true }).disabled, false);
    for (const props of [{ dialogHapus: false }, { dialogHapus: true, menghapus: true }, { dialogHapus: true, terkunci: true }]) {
      assert.equal(tombolKonfirmasi(props).disabled, true, JSON.stringify(props));
    }
  });
});

describe('FormIdentitasSekolah', () => {
  const dasarProps = {
    identitas: identitas(),
    isian: {
      alamat: '', kode_pos: '', telepon: '', email_sekolah: '', situs_web: '', instansi_induk: '',
      kepala_sekolah: '', nip_kepala_sekolah: '', kop_baris: ['A'], wilayah: {},
    },
    onUbah: () => {}, onPilihWilayah: () => {}, onSimpan: () => {}, onUbahLagi: () => {}, onTutupGalat: () => {},
  };
  const pohon = (props) => {
    let hasil;
    renderDangkal(() => { hasil = m.form.default({ ...dasarProps, ...props }); return null; });
    return hasil;
  };

  it('selama mengirim tombol memakai isLoading dan seluruh isian serta tombol ubah terkunci', () => {
    const p = pohon({ terkunci: true, mengirim: true, adaPerubahan: true });
    assert.equal(cariNama(p, 'SubmitButton').props.isLoading, true);
    // Elemen tema diimpor sebagai default, sehingga dikenali lewat nama fungsinya.
    const isian = cariSemua(p, (e) => e.type?.name === 'CustomTextField');
    assert.equal(isian.length, 9);
    assert.ok(isian.every((e) => e.props.disabled === true));
    const tombol = cariSemua(p, (_e, nama) => nama === 'Button' || nama === 'IconButton');
    assert.ok(tombol.every((e) => e.props.disabled === true));
    assert.equal(cariNama(p, 'PilihanWilayah').props.terkunci, true);
  });

  it('nama dan NPSN tidak mempunyai isian', () => {
    const nama = cariSemua(pohon({}), (e) => e.type?.name === 'CustomTextField').map((e) => e.props.name);
    assert.equal(nama.includes('alamat'), true);
    assert.equal(nama.includes('nama'), false);
    assert.equal(nama.includes('npsn'), false);
  });
});
