// Perilaku layar Katalog Menu Kantin: kunci hasil belum pasti, penjaga klik ganda, penjaga sesi,
// pilihan foto di dialog, dan tabel menu.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/admin-kantin/MenuKantinPage.jsx',
    dialog: 'src/apps/admin-kantin/menu/MenuFormDialog.jsx',
    tabel: 'src/apps/admin-kantin/menu/MenuTable.jsx',
    kunci: 'src/utils/hasilTidakPasti.js',
  }, {
    tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { request: (c) => globalThis.__uji.server(c) };' },
  });
});

beforeEach(() => m.kunci.penyimpanKunciHasilTidakPasti.bersihkan());

const NASI = Object.freeze({
  id: 3, nama_menu: 'Nasi Goreng', kategori: 'makanan', harga: 12000, is_tersedia: true,
  foto_url: 'https://berkas.tiruan.test/nasi.jpg',
});
const TEH = Object.freeze({
  id: 4, nama_menu: 'Es Teh', kategori: 'minuman', harga: 3000, is_tersedia: true, foto_url: null,
});

const isianKirim = (tambahan = {}) => {
  const fd = new FormData();
  const isi = { nama_menu: 'Nasi Goreng', kategori: 'makanan', harga: '12000', is_tersedia: 'true', ...tambahan };
  for (const [k, v] of Object.entries(isi)) fd.append(k, v);
  return fd;
};

const galatJaringan = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const galatDitolak = () => Object.assign(new Error('400'), {
  response: { status: 400, data: { msg: 'Nama menu sudah dipakai.' }, headers: {} },
});

function siapkanHalaman({ items = [TEH] } = {}) {
  const queryClient = new QueryClient();
  const server = { items, gagal: false };
  const status = { sibuk: false };
  const kiriman = [];
  const disegarkan = [];
  const invalidasiAsli = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = (saringan, opsi) => {
    disegarkan.push(saringan.queryKey);
    return invalidasiAsli(saringan, opsi);
  };
  let opsiSimpan;
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    queryClient,
    useQuery: () => ({ data: { items: server.items, pagination: { total: server.items.length } }, isLoading: false }),
    useMutation: (opsi) => {
      if (opsi.mutationKey?.[0] !== 'simpanMenuKantin') return { mutate: () => {}, isPending: false };
      opsiSimpan = opsi;
      return { mutate: (variabel) => kiriman.push(variabel), isPending: status.sibuk };
    },
  };
  const halaman = renderDangkal(m.halaman.default, {});
  const elemen = (nama) => cariNama(halaman.render(), nama).props;

  /** Kueri daftar aktif sungguhan supaya muat ulang benar-benar terjadi. */
  const pasangDaftar = async () => {
    const pengamat = new QueryObserver(queryClient, {
      queryKey: ['kantin-menu', 7, { page: 1, limit: 10 }],
      queryFn: async () => {
        if (server.gagal) throw new Error('putus');
        return { items: server.items };
      },
      retry: false,
    });
    const lepas = pengamat.subscribe(() => {});
    await pengamat.refetch();
    return () => { lepas(); queryClient.clear(); };
  };

  return {
    server,
    status,
    kiriman,
    disegarkan,
    pasangDaftar,
    elemen,
    // Elemen tema tiruan tidak bernama; pilihan kategori dikenali dari propnya.
    saringKategori: () => cariSemua(halaman.render(), (el) => el.props.displayEmpty)[0].props,
    dialog: () => elemen('MenuFormDialog'),
    tambah: () => elemen('AddButton').onClick(),
    ubah: (item) => elemen('MenuTable').onEdit(item),
    opsi: () => { halaman.render(); return opsiSimpan; },
    gagal(galat) {
      halaman.render();
      opsiSimpan.onError(galat, kiriman.at(-1), opsiSimpan.onMutate());
      opsiSimpan.onSettled?.();
    },
  };
}

describe('halaman menu kantin: hasil kiriman belum pasti', () => {
  it('kunci bertahan saat dialog ditutup lalu dibuka kembali, tanpa tombol tutup yang membukanya', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatJaringan());

    assert.ok(layar.dialog().entriKunci, 'kunci terpasang');
    assert.equal(layar.dialog().galatUnggah, null, 'tidak ada peringatan yang dapat ditutup untuk hasil belum pasti');
    layar.dialog().onTutupGalatUnggah();
    layar.dialog().onTutup();
    assert.equal(layar.dialog().buka, false);
    layar.tambah();
    assert.ok(layar.dialog().entriKunci, 'kunci tetap ada sesudah dibuka kembali');
  });

  it('galat pasti dari server tidak mengunci dan tampil di dialog', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatDitolak());
    assert.equal(layar.dialog().entriKunci, null);
    assert.equal(layar.dialog().galatUnggah.pesan, 'Nama menu sudah dipakai.');
  });

  it('kunci ubah milik menu itu saja, bukan menu lain atau tambah menu', () => {
    const layar = siapkanHalaman({ items: [NASI, TEH] });
    layar.ubah(NASI);
    layar.dialog().onSimpan(isianKirim({ harga: '13000' }));
    layar.gagal(galatJaringan());
    assert.ok(layar.dialog().entriKunci);
    layar.dialog().onTutup();
    layar.ubah(TEH);
    assert.equal(layar.dialog().entriKunci, null);
    layar.dialog().onTutup();
    layar.tambah();
    assert.equal(layar.dialog().entriKunci, null);
    layar.dialog().onTutup();
    layar.ubah(NASI);
    assert.ok(layar.dialog().entriKunci);
  });

  it('jawaban yang tiba sesudah halaman tidak menampilkan dialog tetap mengunci sasaran yang dikirim', () => {
    const layar = siapkanHalaman({ items: [NASI] });
    layar.ubah(NASI);
    layar.dialog().onSimpan(isianKirim());
    const variabel = layar.kiriman.at(-1);
    assert.deepEqual([variabel.mode, variabel.id], ['ubah', 3], 'sasaran ikut dalam variabel mutasi');
    layar.dialog().onTutup();
    layar.gagal(galatJaringan());
    layar.ubah(NASI);
    assert.ok(layar.dialog().entriKunci);
  });

  it('mutationFn memakai sasaran dari variabel, bukan keadaan dialog saat dipanggil', async () => {
    const layar = siapkanHalaman({ items: [NASI] });
    const terkirim = [];
    globalThis.__uji.server = async (config) => {
      terkirim.push([config.method, config.url]);
      return { data: { msg: 'ok' } };
    };
    layar.ubah(NASI);
    layar.dialog().onSimpan(isianKirim());
    const variabel = layar.kiriman.at(-1);
    layar.dialog().onTutup();
    layar.tambah();
    await layar.opsi().mutationFn(variabel);
    assert.deepEqual(terkirim, [['put', '/api/v1/kantin/menu/3']]);
  });

  it('muat ulang berhasil membuka kunci dan memberi tahu bila menu sudah ada di daftar', async (t) => {
    const layar = siapkanHalaman();
    t.after(await layar.pasangDaftar());
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatJaringan());
    layar.server.items = [NASI, TEH];
    await layar.dialog().onMuatUlangKunci();
    assert.equal(layar.dialog().entriKunci, null);
    assert.match(layar.dialog().catatanKunci.keterangan, /"Nasi Goreng" sudah ada di daftar/);
  });

  it('muat ulang gagal tidak membuka kunci', async (t) => {
    const layar = siapkanHalaman();
    t.after(await layar.pasangDaftar());
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatJaringan());
    layar.server.gagal = true;
    await layar.dialog().onMuatUlangKunci();
    assert.ok(layar.dialog().entriKunci);
    assert.ok(layar.dialog().entriKunci.galatMuatUlang);
  });

  it('mode ubah: memberi tahu bila data server sudah berubah sejak dialog dibuka', async (t) => {
    const layar = siapkanHalaman({ items: [NASI] });
    t.after(await layar.pasangDaftar());
    layar.ubah(NASI);
    layar.dialog().onSimpan(isianKirim({ harga: '13000' }));
    layar.gagal(galatJaringan());
    layar.server.items = [{ ...NASI, harga: 13000 }];
    await layar.dialog().onMuatUlangKunci();
    assert.match(layar.dialog().catatanKunci.keterangan, /sudah sama dengan isian yang dikirim/);
  });

  it('periksa daftar menutup dialog, mencari nama yang dikirim di halaman pertama, dan kunci tetap', () => {
    const layar = siapkanHalaman();
    layar.elemen('SearchButton').onChange({ target: { value: 'teh' } });
    layar.saringKategori().onChange({ target: { value: 'minuman' } });
    layar.elemen('MenuTable').onChangePage(null, 2);
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatJaringan());
    layar.disegarkan.length = 0;
    layar.dialog().onPeriksaDaftar();

    assert.equal(layar.dialog().buka, false);
    assert.equal(layar.elemen('SearchButton').value, 'Nasi Goreng');
    assert.equal(layar.saringKategori().value, '');
    assert.equal(layar.elemen('MenuTable').page, 0);
    assert.deepEqual(layar.disegarkan, [['kantin-menu', 7]]);
    layar.tambah();
    assert.ok(layar.dialog().entriKunci);
  });

  it('periksa daftar memotong nama panjang ke batas pencarian server (100 karakter)', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.dialog().onSimpan(isianKirim({ nama_menu: 'a'.repeat(150) }));
    layar.gagal(galatJaringan());
    layar.dialog().onPeriksaDaftar();
    assert.equal(layar.elemen('SearchButton').value, 'a'.repeat(100));
  });

  it('kiriman baru menutup catatan lama', async (t) => {
    const layar = siapkanHalaman();
    t.after(await layar.pasangDaftar());
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.gagal(galatJaringan());
    await layar.dialog().onMuatUlangKunci();
    assert.ok(layar.dialog().catatanKunci);
    layar.dialog().onSimpan(isianKirim());
    assert.equal(layar.dialog().catatanKunci, null);
  });
});

describe('halaman menu kantin: klik ganda, penutupan, dan sesi', () => {
  it('dua kali simpan sebelum render ulang hanya mengirim sekali; sesudah selesai boleh lagi', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    const { onSimpan } = layar.dialog();
    onSimpan(isianKirim());
    onSimpan(isianKirim());
    assert.equal(layar.kiriman.length, 1);
    layar.gagal(galatDitolak());
    layar.dialog().onSimpan(isianKirim());
    assert.equal(layar.kiriman.length, 2);
  });

  it('dialog tidak dapat ditutup selama mengirim', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.status.sibuk = true;
    layar.dialog().onTutup();
    layar.dialog().onPeriksaDaftar();
    assert.equal(layar.dialog().buka, true);
  });

  it('jawaban sukses dari sesi yang sudah berganti diabaikan', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    const konteks = layar.opsi().onMutate();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    layar.disegarkan.length = 0;
    layar.opsi().onSuccess({ msg: 'Tersimpan' }, layar.kiriman.at(-1), konteks);
    assert.deepEqual(layar.disegarkan, []);
    assert.equal(layar.elemen('Alerts').success, '');
    assert.equal(layar.dialog().buka, true);
  });

  it('jawaban sukses sesi yang sama menyegarkan daftar dan menutup dialog', () => {
    const layar = siapkanHalaman();
    layar.tambah();
    layar.dialog().onSimpan(isianKirim());
    layar.opsi().onSuccess({ msg: 'Tersimpan' }, layar.kiriman.at(-1), layar.opsi().onMutate());
    assert.deepEqual(layar.disegarkan, [['kantin-menu', 7]]);
    assert.equal(layar.elemen('Alerts').success, 'Tersimpan');
    assert.equal(layar.dialog().buka, false);
  });
});

const png = () => new File(['x'], 'nasi.png', { type: 'image/png' });

function siapkanDialog(tambahan = {}) {
  globalThis.__uji = {};
  const panggilan = { simpan: [], periksa: 0 };
  const d = renderDangkal(m.dialog.default, {
    buka: true,
    mode: 'ubah',
    awal: NASI,
    onSimpan: (v) => panggilan.simpan.push(v),
    onTutup: () => {},
    onPeriksaDaftar: () => { panggilan.periksa += 1; },
    ...tambahan,
  });
  const tombol = (teks) => cariSemua(d.render(), (el, n) => n === 'Button' && teksPohon(el.props.children) === teks)[0];
  const masukan = () => cariSemua(d.render(), (el) => el.type === 'input' && el.props.type === 'file')[0];
  return {
    panggilan,
    tombol,
    render: () => d.render(),
    teks: () => teksPohon(d.render()),
    pratinjau: () => cariNama(d.render(), 'Avatar'),
    pilih(berkas) {
      const target = { files: berkas ? [berkas] : [], value: berkas ? `C:\\${berkas.name}` : '' };
      masukan().props.onChange({ target });
      return target;
    },
    kirim: () => cariSemua(d.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} }),
  };
}

describe('dialog menu kantin', () => {
  it('kunci: panel menetap tampil, simpan mati, dan daftar dapat diperiksa', () => {
    const dialog = siapkanDialog({ entriKunci: { pesan: 'Belum pasti.' }, onMuatUlangKunci: () => {} });
    assert.equal(cariNama(dialog.render(), 'PanelHasilTidakPasti').props.entri.pesan, 'Belum pasti.');
    assert.equal(dialog.tombol('Simpan Perubahan').props.disabled, true);
    dialog.kirim();
    assert.equal(dialog.panggilan.simpan.length, 0);
    dialog.tombol('Periksa Daftar Menu').props.onClick();
    assert.equal(dialog.panggilan.periksa, 1);
  });

  it('catatan sesudah muat ulang tampil dan tetap menyediakan pemeriksaan daftar', () => {
    const dialog = siapkanDialog({ catatanKunci: { keterangan: 'Menu sudah ada.' }, onTutupCatatan: () => {} });
    const catatan = cariNama(dialog.render(), 'CatatanSesudahMuatUlang');
    assert.equal(teksPohon(catatan).includes('Menu sudah ada.'), true);
    assert.ok(dialog.tombol('Periksa Daftar Menu'));
  });

  it('pratinjau memakai Avatar dengan ikon cadangan bila gambar gagal dimuat', () => {
    const dialog = siapkanDialog();
    const avatar = dialog.pratinjau();
    assert.equal(avatar.props.src, NASI.foto_url);
    assert.ok(cariNama(avatar.props.children, 'IconToolsKitchen2'));
    assert.equal(cariSemua(dialog.render(), (el) => el.props.component === 'img').length, 0);
  });

  it('batal pilih berkas dan berkas tidak sah tidak membuang pilihan yang sah', () => {
    const dialog = siapkanDialog();
    const berkas = png();
    dialog.pilih(berkas);
    assert.match(dialog.teks(), /Berkas terpilih: nasi\.png/);
    dialog.pilih(null);
    assert.match(dialog.teks(), /Berkas terpilih: nasi\.png/);
    const ditolak = dialog.pilih(new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' }));
    assert.equal(ditolak.value, '', 'input dikosongkan');
    assert.match(dialog.teks(), /Berkas terpilih: nasi\.png/);
    assert.match(dialog.teks(), /menu\.pdf/);
    dialog.kirim();
    assert.equal(dialog.panggilan.simpan[0].get('foto').name, 'nasi.png');
  });

  it('berkas 0 byte ditolak', () => {
    const dialog = siapkanDialog();
    dialog.pilih(new File([], 'kosong.png', { type: 'image/png' }));
    assert.doesNotMatch(dialog.teks(), /Berkas terpilih/);
    assert.match(dialog.teks(), /kosong/);
  });

  it('HEIC: diberi tahu bahwa pratinjaunya tidak tersedia', () => {
    const dialog = siapkanDialog();
    dialog.pilih(new File(['x'], 'nasi.heic', { type: 'image/heic' }));
    assert.equal(dialog.pratinjau(), null);
    assert.match(dialog.teks(), /Pratinjau HEIC tidak tersedia/);
  });

  it('hapus foto dapat dibatalkan tanpa menutup dialog', () => {
    const dialog = siapkanDialog();
    assert.equal(dialog.tombol('Batalkan Hapus Foto'), undefined);
    dialog.tombol('Hapus Foto').props.onClick();
    assert.equal(dialog.pratinjau(), null);
    dialog.tombol('Batalkan Hapus Foto').props.onClick();
    assert.equal(dialog.pratinjau().props.src, NASI.foto_url);
    dialog.kirim();
    assert.equal(dialog.panggilan.simpan[0].get('hapus_foto'), null);
  });
});

describe('tabel menu kantin', () => {
  const rakit = (tambahan = {}) => {
    globalThis.__uji = {};
    const panggilan = [];
    const d = renderDangkal(m.tabel.default, {
      items: [NASI, TEH], total: 2, page: 1, rowsPerPage: 10,
      onChangePage: () => {}, onChangeRowsPerPage: () => {},
      onEdit: (item) => panggilan.push(['edit', item.id]),
      onHapus: (item) => panggilan.push(['hapus', item.id]),
      ...tambahan,
    });
    return { pohon: d.render(), panggilan };
  };

  it('foto memakai Avatar dengan ikon cadangan; menu tanpa foto tidak diberi src', () => {
    const avatar = cariSemua(rakit().pohon, (_e, n) => n === 'Avatar');
    assert.deepEqual(avatar.map((a) => a.props.src), [NASI.foto_url, undefined]);
    assert.ok(avatar.every((a) => cariNama(a.props.children, 'IconToolsKitchen2')));
  });

  it('nomor baris mengikuti halaman dan aksi meneruskan menunya', () => {
    const { pohon, panggilan } = rakit();
    assert.match(teksPohon(pohon), /11.*Nasi Goreng.*12.*Es Teh/s);
    const tombol = cariSemua(pohon, (_e, n) => n === 'IconButton');
    tombol[0].props.onClick();
    tombol[3].props.onClick();
    assert.deepEqual(panggilan, [['edit', 3], ['hapus', 4]]);
  });

  it('unit nonaktif mematikan aksi', () => {
    const tombol = cariSemua(rakit({ unitAktif: false }).pohon, (_e, n) => n === 'IconButton');
    assert.ok(tombol.length === 4 && tombol.every((t) => t.props.disabled));
  });
});
