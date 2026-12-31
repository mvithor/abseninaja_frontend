// Sambungan komponen pengumuman: keadaan kartu (termasuk 404), teks polos, dan alur kirim ulang dengan kunci yang sama.
import { readFileSync, readdirSync } from 'node:fs';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { buatPenyimpanKunciKirim } from './aturan.js';

const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });
const BUTIR = {
  id: 7, judul: '<b>Rapor</b>', tujuan: ['wali'], cakupan: 'semua', status: 'terkirim', terkirimAt: '2027-01-24T01:00:00Z',
  jadwalKirimAt: null, penerima: 1080, dibaca: 810,
};

let mod;
before(async () => {
  mod = await muatModulUji({
    kartu: 'src/apps/admin-sekolah/pengumuman/KartuPengumuman.jsx',
    buat: 'src/apps/admin-sekolah/pengumuman/DialogBuatPengumuman.jsx',
    rincian: 'src/apps/admin-sekolah/pengumuman/DialogRincianPengumuman.jsx',
    // Dibundel bersama, jadi generasi sesinya instans yang sama dengan yang dibaca komponen.
    sesi: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default {};',
      'konteksToast\\.js$': 'export const useToast = () => (t) => globalThis.__toastPengumuman.push(t);',
      // Tema tiruan alat uji tidak memuat `theme.admin`; hanya `useTheme` yang diganti, komponen MUI tetap tiruan bawaan.
      '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => globalThis.__temaPengumuman; module.exports = m;",
    },
  });
  globalThis.__temaPengumuman = TEMA;
});

const TEMA = {
  admin: {
    kurangiGerak: false,
    status: { alpa: '#d00' },
    warna: new Proxy({}, { get: (_s, nama) => String(nama) }),
  },
};

describe('kartu "Pengumuman sekolah"', () => {
  let kueri;
  beforeEach(() => {
    globalThis.__uji = { state: { user: { timezone_sekolah: 'Asia/Jakarta' } }, useQuery: () => kueri };
  });

  const gambar = () => renderDangkal(mod.kartu.default).render();
  const tombolBuat = (pohon) => cariSemua(pohon, (el, nama) => nama === 'Button' && teksPohon(el) === 'Buat pengumuman')[0];

  it('endpoint belum ada (404): "Data belum tersedia" dan tombol buat nonaktif', () => {
    kueri = { isError: true, error: galatHttp(404, { error: 'Endpoint not found' }), data: undefined };
    const pohon = gambar();
    assert.match(teksPohon(pohon), /Data belum tersedia/);
    assert.equal(tombolBuat(pohon).props.disabled, true);
    assert.match(teksPohon(pohon), /disebar ke aplikasi wali murid, murid, dan guru\./);
  });

  it('kueri kartu berkunci akun dan sekolah yang sedang masuk', () => {
    const kunci = [];
    globalThis.__uji = {
      state: { user: { userId: 'u1', sekolahId: 's1', timezone_sekolah: 'Asia/Jakarta' } },
      useQuery: (opsi) => { kunci.push(opsi.queryKey); return { isError: false, isPending: true }; },
    };
    gambar();
    assert.ok(kunci[0].includes('u1') && kunci[0].includes('s1'), JSON.stringify(kunci[0]));
  });

  it('kueri dialog rincian berkunci akun dan sekolah yang sedang masuk', () => {
    const kunci = [];
    globalThis.__uji = {
      state: { user: { userId: 'u1', sekolahId: 's1' } },
      queryClient: {},
      useQuery: (opsi) => { kunci.push(opsi.queryKey); return { isPending: true }; },
      useMutation: () => ({ mutate() {}, isPending: false }),
    };
    renderDangkal(mod.rincian.default, { open: true, onClose() {}, id: 7, cakupanAwal: 'semua' }).render();
    assert.deepEqual(kunci[0], ['pengumuman-admin', 'rincian', 'u1', 's1', 7]);
  });

  it('data tampil sebagai teks polos dengan status, tombol buat aktif', () => {
    kueri = { isError: false, isPending: false, data: [BUTIR] };
    const pohon = gambar();
    assert.match(teksPohon(pohon), /<b>Rapor<\/b>/);
    assert.equal(tombolBuat(pohon).props.disabled, false);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ButtonBase').length, 1);
  });

  it('pengumuman terkirim atau terjadwal diberitahukan lewat toast bersama', () => {
    globalThis.__toastPengumuman = [];
    kueri = { isError: false, isPending: false, data: [] };
    const layar = renderDangkal(mod.kartu.default);
    tombolBuat(layar.render()).props.onClick();
    const { onBerhasil } = cariSemua(layar.render(), (_el, n) => n === 'DialogBuatPengumuman')[0].props;
    onBerhasil({ judul: 'Rapor' }, { id: 1, status: 'terkirim' });
    onBerhasil({ judul: 'Ujian', jadwal_kirim_at: '2027-01-26T00:00:00Z' }, { id: 2, status: 'terjadwal' });
    // Kiriman segera berstatus awal "mengirim": belum boleh disebut terkirim.
    onBerhasil({ judul: 'Libur' }, { id: 3, status: 'mengirim' });
    assert.equal(globalThis.__toastPengumuman[2].judul, 'Pengumuman sedang dikirim');
    assert.deepEqual(globalThis.__toastPengumuman[0], { judul: 'Pengumuman dikirim', teks: 'Rapor' });
    assert.equal(globalThis.__toastPengumuman[1].judul, 'Pengumuman dijadwalkan');
    assert.match(globalThis.__toastPengumuman[1].teks, /^Ujian\. Dikirim /);
  });

  it('penyegaran berkala berhenti pada 403 dan endpoint belum ada, walau tembolok berisi baris mengirim', () => {
    let opsi;
    globalThis.__uji.useQuery = (o) => { opsi = o; return { isError: false, isPending: true }; };
    gambar();
    const selang = (error) => opsi.refetchInterval({ state: { data: [{ ...BUTIR, status: 'mengirim' }], error } });
    assert.equal(selang(null), 5000);
    assert.equal(selang(galatHttp(403, {})), false);
    assert.equal(selang(galatHttp(404, { error: 'Endpoint not found' })), false);
    assert.equal(selang(galatHttp(500, {})), 5000);
  });

  it('akses ditolak (403): data tembolok tidak ditampilkan dan tombol buat nonaktif', () => {
    kueri = { isError: true, isPending: false, error: galatHttp(403, { msg: 'Akses ditolak' }), data: [BUTIR], refetch: () => {} };
    const pohon = gambar();
    assert.doesNotMatch(teksPohon(pohon), /Rapor|Lihat semua/);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ButtonBase').length, 0);
    assert.equal(tombolBuat(pohon).props.disabled, true);
    assert.match(teksPohon(pohon), /Coba lagi/);
  });

  it('404 berpesan bisnis: tombol buat tetap aktif dan ada "Coba lagi"', () => {
    kueri = { isError: true, isPending: false, error: galatHttp(404, { msg: 'Sekolah tidak ditemukan' }), data: undefined, refetch: () => {} };
    const pohon = gambar();
    assert.equal(tombolBuat(pohon).props.disabled, false);
    assert.doesNotMatch(teksPohon(pohon), /Data belum tersedia/);
    assert.match(teksPohon(pohon), /Coba lagi/);
  });

  it('404 tidak diulang dan tidak ditanya ulang saat difokuskan; galat lain tetap', () => {
    let opsi;
    globalThis.__uji.useQuery = (o) => { opsi = o; return { data: [], isError: false }; };
    gambar();
    const keadaan = (status) => ({ state: { error: galatHttp(status, {}) } });
    for (const pemicu of [opsi.refetchOnWindowFocus, opsi.refetchOnReconnect]) {
      assert.equal(pemicu(keadaan(404)), false);
      assert.equal(pemicu(keadaan(500)), true);
      assert.equal(pemicu({ state: { error: null } }), true);
    }
    assert.equal(opsi.retry(0, galatHttp(404, {})), false);
    // Tanpa baris "mengirim" tidak ada penyegaran berkala.
    assert.equal(opsi.refetchInterval({ state: { data: [] } }), false);
    assert.equal(opsi.refetchInterval({ state: { data: [{ status: 'mengirim' }] } }), 5000);
  });

  it('kosong dan gagal dibedakan', () => {
    kueri = { isError: false, isPending: false, data: [] };
    const kosong = cariSemua(gambar(), (_el, nama) => nama === 'Kosong');
    assert.deepEqual(kosong.map((el) => [el.props.judul, el.props.keterangan]), [
      ['Belum ada pengumuman', 'Kirim pengumuman pertama ke wali murid, murid, dan guru.'],
    ]);
    kueri = { isError: true, error: galatHttp(500, {}), data: undefined, refetch: () => {} };
    const pohon = gambar();
    assert.match(teksPohon(pohon), /Gagal memuat data/);
    assert.doesNotMatch(teksPohon(pohon), /Belum ada pengumuman/);
  });

  it('tidak ada dangerouslySetInnerHTML dan tidak ada em dash pada teks tampil', () => {
    const folder = new URL('./', import.meta.url);
    for (const nama of readdirSync(folder).filter((n) => /\.jsx?$/.test(n) && !n.endsWith('.test.js'))) {
      const sumber = readFileSync(new URL(nama, folder), 'utf8');
      assert.doesNotMatch(sumber, /dangerouslySetInnerHTML|—|\bAnda\b/, nama);
    }
  });
});

describe('dialog buat: kirim dan coba lagi', () => {
  const kirim = [];
  let opsiMutasi;
  let penyimpan;
  let terkirim;

  beforeEach(() => {
    kirim.length = 0;
    terkirim = [];
    let n = 0;
    penyimpan = buatPenyimpanKunciKirim(() => `kunci-${(n += 1)}`);
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => ({ data: undefined, isError: false, isFetching: false }),
      useMutation: (opsi) => {
        opsiMutasi = opsi;
        return { isPending: false, mutate: (variabel) => kirim.push(variabel) };
      },
    };
  });

  const buka = () => renderDangkal(mod.buat.default, {
    open: true, onClose: () => {}, penyimpanKunci: penyimpan, onBerhasil: (b) => terkirim.push(b),
  });
  const tombolUtama = (pohon) => cariNama(pohon, 'DialogDasbor').props.utama;
  const isiForm = (dialog) => {
    const bidang = (id) => cariSemua(dialog.render(), (el, nama) => nama === 'Box' && el.props.id === id)[0];
    bidang('pgm-judul').props.onChange({ target: { value: 'Rapor' } });
    bidang('pgm-isi').props.onChange({ target: { value: 'Sabtu.' } });
  };
  // Menjalankan balikan mutasi seperti TanStack: onMutate (penjaga sesi), lalu sukses atau galat, lalu onSettled.
  const selesaikan = async (variabel, galat) => {
    const konteks = await opsiMutasi.onMutate(variabel);
    if (galat) opsiMutasi.onError(galat, variabel, konteks);
    else opsiMutasi.onSuccess({ id: 1 }, variabel, konteks);
    opsiMutasi.onSettled();
  };

  it('isian kosong tidak mengirim apa pun', () => {
    const dialog = buka();
    tombolUtama(dialog.render()).props.onClick();
    assert.equal(kirim.length, 0);
  });

  it('klik ganda mengirim sekali; coba ulang memakai kunci sama; isian berubah memakai kunci baru', async () => {
    const dialog = buka();
    isiForm(dialog);
    const tombol = tombolUtama(dialog.render());
    tombol.props.onClick();
    tombol.props.onClick();
    assert.equal(kirim.length, 1);
    assert.deepEqual(kirim[0], { badan: { judul: 'Rapor', isi: 'Sabtu.', tujuan: ['wali', 'murid'], cakupan: 'semua' }, kunci: 'kunci-1' });

    await selesaikan(kirim[0], new Error('Network Error'));
    tombolUtama(dialog.render()).props.onClick();
    assert.equal(kirim[1].kunci, 'kunci-1');

    await selesaikan(kirim[1], galatHttp(429, { kode: 'TERLALU_SERING' }));
    const isi = cariSemua(dialog.render(), (el, nama) => nama === 'Box' && el.props.id === 'pgm-isi')[0];
    isi.props.onChange({ target: { value: 'Senin.' } });
    tombolUtama(dialog.render()).props.onClick();
    assert.equal(kirim[2].kunci, 'kunci-2');

    await selesaikan(kirim[2]);
    assert.deepEqual(terkirim, [kirim[2].badan]);
  });
});

describe('dialog rincian: tindakan menurut status', () => {
  const kirim = [];
  let data;
  beforeEach(() => {
    kirim.length = 0;
    data = { ...BUTIR, isi: 'Sabtu.', tingkatId: null, kelas: [], perTujuan: [{ tujuan: 'wali', penerima: 10, dibaca: 4 }], bolehKirimUlangPada: null };
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: ({ queryKey }) => (queryKey[0] === 'pengumuman-admin' ? { data, isPending: false, isError: false } : { data: undefined }),
      useMutation: () => ({ isPending: false, mutate: (variabel) => kirim.push(variabel) }),
    };
  });

  const buka = () => renderDangkal(mod.rincian.default, { open: true, onClose: () => {}, id: 7 });
  // Komponen `DialogDasbor` tidak dijalankan: tombol dibaca dari prop `batal` dan `utama`-nya.
  const lembar = (pohon) => cariSemua(pohon, (_el, n) => n === 'DialogDasbor');
  const tombol = (pohon, indeks = 0) => Object.fromEntries(
    cariSemua([lembar(pohon)[indeks].props.kiri, lembar(pohon)[indeks].props.batal, lembar(pohon)[indeks].props.utama], (_el, n) => n === 'Button').map((el) => [teksPohon(el), el.props]),
  );

  it('terjadwal hanya bisa dibatalkan, terkirim bisa ditarik dan dikirim ulang, status akhir tanpa tindakan', () => {
    data.status = 'terjadwal';
    assert.deepEqual(Object.keys(tombol(buka().render())), ['Batalkan', 'Tutup']);
    data.status = 'terkirim';
    assert.deepEqual(Object.keys(tombol(buka().render())), ['Tarik', 'Tutup', 'Kirim ulang ke yang belum membaca']);
    // "Tarik" juga berlaku selagi pengumuman masih dikirim; kirim ulang belum.
    data.status = 'mengirim';
    assert.deepEqual(Object.keys(tombol(buka().render())), ['Tarik', 'Tutup']);
    for (const status of ['dibatalkan', 'ditarik']) {
      data.status = status;
      assert.deepEqual(Object.keys(tombol(buka().render())), ['Tutup'], status);
    }
  });

  it('403 atau endpoint belum ada: data tembolok, tindakan, dan konfirmasi terbuka ikut ditutup', () => {
    data.status = 'terkirim';
    let hasil = { data, isPending: false, isError: false, refetch: () => {} };
    globalThis.__uji.useQuery = ({ queryKey }) => (queryKey[0] === 'pengumuman-admin' ? hasil : { data: undefined });
    for (const [galat, pesan] of [
      [galatHttp(403, { msg: 'Akses ditolak' }), /tidak berhak/],
      [galatHttp(404, { error: 'Endpoint not found' }), /Data belum tersedia/],
    ]) {
      hasil = { ...hasil, isError: false, error: null };
      const dialog = buka();
      tombol(dialog.render())['Tarik'].onClick();
      hasil = { ...hasil, isError: true, error: galat };
      const pohon = dialog.render();
      const [utama, konfirmasi] = lembar(pohon);
      assert.deepEqual(Object.keys(tombol(pohon)), ['Tutup']);
      assert.equal(konfirmasi.props.open, false);
      assert.equal(utama.props.judul, 'Rincian pengumuman');
      assert.equal(utama.props.keterangan, undefined);
      assert.doesNotMatch(teksPohon(utama.props.children), /Sabtu|Rapor|dari/);
      assert.match(cariSemua(utama.props.children, (_el, n) => n === 'GalatIsian')[0].props.pesan, pesan);
    }
    // Gangguan lain tidak menutup data yang sudah ada.
    hasil = { ...hasil, isError: true, error: galatHttp(500, {}) };
    assert.ok(Object.keys(tombol(buka().render())).includes('Tarik'));
  });

  it('tarik baru dikirim sesudah konfirmasi', () => {
    const dialog = buka();
    tombol(dialog.render())['Tarik'].onClick();
    assert.equal(kirim.length, 0);
    const pohon = dialog.render();
    assert.equal(lembar(pohon)[1].props.open, true);
    tombol(pohon, 1)['Ya, tarik'].onClick();
    assert.deepEqual(kirim, [{ jenis: 'tarik' }]);
  });

  it('kirim ulang nonaktif sebelum boleh_kirim_ulang_pada, aktif bila sudah lewat', () => {
    data.bolehKirimUlangPada = new Date(Date.now() + 3600 * 1000).toISOString();
    const nanti = buka();
    assert.equal(tombol(nanti.render())['Kirim ulang ke yang belum membaca'].disabled, true);
    assert.match(teksPohon(nanti.render()), /Bisa dikirim ulang mulai/);
    nanti.bongkar();
    data.bolehKirimUlangPada = new Date(Date.now() - 1000).toISOString();
    assert.equal(tombol(buka().render())['Kirim ulang ke yang belum membaca'].disabled, false);
  });
});

describe('dialog buat: sasaran dan kunci (T1, T6, M5, M6)', () => {
  const kirim = [];
  let opsiMutasi;
  let kelas;
  let tingkat;

  beforeEach(() => {
    kirim.length = 0;
    kelas = { data: [{ id: 1, nama_kelas: 'X RPL 1' }, { id: 2, nama_kelas: 'X DKV 1' }] };
    tingkat = { data: [{ id: 10, nama_tingkat: 'X' }] };
    const peta = { data: { hari: [], kelas: [{ id: 1, tingkatId: 10, jumlahMurid: 36 }] } };
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: ({ queryKey }) => ({ kelasOptions: kelas, tingkatOptions: tingkat, dasbor: peta }[queryKey[0]]),
      useMutation: (opsi) => {
        opsiMutasi = opsi;
        return { isPending: false, mutate: (variabel) => kirim.push(variabel) };
      },
    };
  });

  let n;
  const buka = () => {
    n = 0;
    return renderDangkal(mod.buat.default, {
      open: true, onClose: () => {}, penyimpanKunci: buatPenyimpanKunciKirim(() => `kunci-${(n += 1)}`), onBerhasil: () => {},
    });
  };
  const satu = (dialog, cocok) => cariSemua(dialog.render(), cocok)[0];
  const dropdown = (dialog) => satu(dialog, (_el, k) => k === 'Dropdown').props;
  const pilih = (dialog, ...nilai) => nilai.forEach((v) => dropdown(dialog).onPilih(v));
  const dipilih = (dialog) => dropdown(dialog).opsi.filter((o) => o.dipilih).map((o) => o.nilai);
  const pesan = (dialog) => cariSemua(dialog.render(), (_el, k) => k === 'GalatIsian').map((el) => el.props.pesan).filter(Boolean);
  const tombolKirim = (dialog) => satu(dialog, (_el, k) => k === 'DialogDasbor').props.utama.props;
  const isiWajib = (dialog) => {
    satu(dialog, (el, k) => k === 'Box' && el.props.id === 'pgm-judul').props.onChange({ target: { value: 'Rapor' } });
    satu(dialog, (el, k) => k === 'Box' && el.props.id === 'pgm-isi').props.onChange({ target: { value: 'Sabtu.' } });
  };

  it('kelas dikelompokkan per tingkat berjumlah murid; yang tingkatnya tidak diketahui di "Lainnya"', () => {
    const dialog = buka();
    assert.deepEqual(dropdown(dialog).opsi.map((o) => [o.teks, o.kecil ?? null]), [
      ['Semua kelas (2)', null], ['Kelas X', null], ['X RPL 1', '36 murid'], ['Lainnya', null], ['X DKV 1', null],
    ]);
    assert.equal(dropdown(dialog).teks, 'Semua kelas (2)');
  });

  it('satu tingkat, satu kelas, dan beberapa kelas: teks tombol merangkum dan badan mengikuti cakupan', () => {
    const dialog = buka();
    isiWajib(dialog);
    pilih(dialog, 't:10');
    assert.equal(dropdown(dialog).teks, 'Kelas X');
    tombolKirim(dialog).onClick();
    assert.deepEqual([kirim[0].badan.cakupan, kirim[0].badan.tingkat_id, kirim[0].badan.kelas_id], ['tingkat', 10, undefined]);

    const lain = buka();
    isiWajib(lain);
    pilih(lain, 'k:2');
    assert.equal(dropdown(lain).teks, 'X DKV 1');
    pilih(lain, 'k:1');
    assert.equal(dropdown(lain).teks, '2 kelas dipilih');
    assert.equal(dropdown(lain).tetapTerbuka('k:1'), true);
    assert.equal(dropdown(lain).tetapTerbuka('t:10'), false);
    tombolKirim(lain).onClick();
    assert.deepEqual([kirim[1].badan.cakupan, kirim[1].badan.kelas_id, kirim[1].badan.tingkat_id], ['kelas', [1, 2], undefined]);
  });

  it('ganti cakupan mengosongkan pilihan lama; centang terakhir dilepas tidak melebar ke semua', () => {
    const dialog = buka();
    isiWajib(dialog);
    pilih(dialog, 'k:1', 'semua', 'k:2');
    assert.deepEqual(dipilih(dialog), ['k:2']);
    pilih(dialog, 'k:2');
    assert.equal(dropdown(dialog).teks, 'Pilih kelas');
    tombolKirim(dialog).onClick();
    assert.equal(kirim.length, 0);
    assert.ok(pesan(dialog).includes('Pilih minimal satu kelas.'));
  });

  it('kelas yang hilang dari daftar tidak pernah dikirim diam-diam', () => {
    const dialog = buka();
    isiWajib(dialog);
    pilih(dialog, 'k:1', 'k:2');
    kelas = { data: [{ id: 2, nama_kelas: 'X DKV 1' }] };
    tombolKirim(dialog).onClick();
    assert.equal(kirim.length, 0);
    assert.ok(pesan(dialog).some((p) => p.startsWith('Sebagian kelas')));
    assert.deepEqual(dipilih(dialog), ['k:2']);
    tombolKirim(dialog).onClick();
    assert.deepEqual(kirim[0].badan.kelas_id, [2]);
  });

  it('daftar gagal dimuat menahan kiriman walau ada id tersimpan', () => {
    const dialog = buka();
    isiWajib(dialog);
    pilih(dialog, 'k:1');
    kelas = { data: undefined, isError: true, refetch: () => {} };
    assert.equal(dropdown(dialog).teks, 'Pilih kelas');
    tombolKirim(dialog).onClick();
    assert.equal(kirim.length, 0);
    assert.ok(pesan(dialog).some((p) => p.startsWith('Daftar kelas belum termuat')));
  });

  it('409 IDEMPOTENSI_BERBEDA melepas kunci: kiriman berikut memakai kunci baru', async () => {
    const dialog = buka();
    isiWajib(dialog);
    tombolKirim(dialog).onClick();
    const konteks = await opsiMutasi.onMutate(kirim[0]);
    opsiMutasi.onError(galatHttp(409, { kode: 'IDEMPOTENSI_BERBEDA' }), kirim[0], konteks);
    opsiMutasi.onSettled();
    tombolKirim(dialog).onClick();
    assert.deepEqual(kirim.map((k) => k.kunci), ['kunci-1', 'kunci-2']);
  });

  it('jawaban yang tiba sesudah sesi berganti diabaikan', async () => {
    const dialog = buka();
    isiWajib(dialog);
    tombolKirim(dialog).onClick();
    const konteks = await opsiMutasi.onMutate(kirim[0]);
    mod.sesi.naikkanGenerasiSesi();
    opsiMutasi.onError(galatHttp(422, { kode: 'TANPA_PENERIMA' }), kirim[0], konteks);
    assert.deepEqual(pesan(dialog), []);
  });

  it('TANPA_PENERIMA tetap ditampilkan pada kelompok Tujuan', async () => {
    const dialog = buka();
    isiWajib(dialog);
    tombolKirim(dialog).onClick();
    const konteks = await opsiMutasi.onMutate(kirim[0]);
    opsiMutasi.onError(galatHttp(422, { kode: 'TANPA_PENERIMA' }), kirim[0], konteks);
    assert.deepEqual(pesan(dialog), ['Tidak ada penerima untuk tujuan dan cakupan ini.']);
  });

  it('lebih dari 200 kelas: pesan tampil tanpa menekan kirim', () => {
    kelas = { data: Array.from({ length: 201 }, (_, i) => ({ id: i + 1, nama_kelas: `K${i + 1}` })) };
    const dialog = buka();
    isiWajib(dialog);
    pilih(dialog, ...kelas.data.map((k) => `k:${k.id}`));
    assert.ok(pesan(dialog).some((p) => p.includes('200 kelas')));
    tombolKirim(dialog).onClick();
    assert.equal(kirim.length, 0);
  });

  it('pemilih tanggal dibatasi 365 hari; kelompok bergalat bertaut ke pesannya', () => {
    const dialog = buka();
    cariSemua(dialog.render(), (el, k) => k === 'KartuPilih' && el.props.nilai === 'jadwal')[0].props.onUbah();
    const { minDate, maxDate } = satu(dialog, (_el, k) => k === 'IsianTanggalString').props;
    assert.equal(Math.round((maxDate - minDate) / 86400000), 365);
    cariSemua(dialog.render(), (el, k) => k === 'KartuPilih' && el.props.nilai === 'wali')[0].props.onUbah({ target: { checked: false } });
    cariSemua(dialog.render(), (el, k) => k === 'KartuPilih' && el.props.nilai === 'murid')[0].props.onUbah({ target: { checked: false } });
    tombolKirim(dialog).onClick();
    const kelompok = cariSemua(dialog.render(), (el, k) => k === 'Bidang' && el.props.kelompok);
    assert.deepEqual(kelompok.map((el) => el.props['aria-describedby']), ['pgm-galat-tujuan', 'pgm-galat-jadwal']);
  });
});

describe('dialog rincian: konfirmasi, penguncian, dan sesi (T2, T6, M3, M4, M7)', () => {
  const kirim = [];
  let data;
  let opsiMutasi;
  let sibuk;
  let ditutup;

  beforeEach(() => {
    kirim.length = 0;
    sibuk = false;
    ditutup = 0;
    data = { ...BUTIR, judul: 'Rapor', isi: 'Sabtu.', tingkatId: null, kelas: [], perTujuan: [], penerima: 10, dibaca: 4, bolehKirimUlangPada: null };
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => Promise.resolve() },
      useQuery: ({ queryKey }) => (queryKey[0] === 'pengumuman-admin' ? { data, isPending: false, isError: false } : { data: undefined }),
      useMutation: (opsi) => {
        opsiMutasi = opsi;
        return { isPending: sibuk, variables: { jenis: 'tarik' }, mutate: (variabel) => kirim.push(variabel) };
      },
    };
  });

  const buka = () => renderDangkal(mod.rincian.default, { open: true, onClose: () => { ditutup += 1; }, id: 7 });
  const lembar = (dialog, i) => cariSemua(dialog.render(), (_el, k) => k === 'DialogDasbor')[i].props;
  const tombol = (dialog, i = 0) => Object.fromEntries(
    cariSemua([lembar(dialog, i).kiri, lembar(dialog, i).batal, lembar(dialog, i).utama], (_el, k) => k === 'Button').map((el) => [teksPohon(el), el.props]),
  );
  const KASUS = [
    ['terjadwal', 'Batalkan', 'Ya, batalkan', 'batalkan'],
    ['terkirim', 'Tarik', 'Ya, tarik', 'tarik'],
    ['terkirim', 'Kirim ulang ke yang belum membaca', 'Ya, kirim ulang', 'kirimUlang'],
  ];

  it('setiap tindakan menunggu konfirmasi yang menyebut judul, dan klik ganda mengirim sekali', () => {
    for (const [status, pemicu, ya, jenis] of KASUS) {
      kirim.length = 0;
      data.status = status;
      const dialog = buka();
      tombol(dialog)[pemicu].onClick();
      assert.equal(kirim.length, 0, jenis);
      assert.equal(lembar(dialog, 1).open, true, jenis);
      assert.match(teksPohon(lembar(dialog, 1).children), /"Rapor"/, jenis);
      const { onClick } = tombol(dialog, 1)[ya];
      onClick();
      onClick();
      assert.deepEqual(kirim, [{ jenis }]);
    }
  });

  it('konfirmasi kirim ulang menyebut jumlah yang belum membaca; fokus awal pada tombol aman berketerangan', () => {
    data.status = 'terkirim';
    const dialog = buka();
    tombol(dialog)['Kirim ulang ke yang belum membaca'].onClick();
    assert.match(teksPohon(lembar(dialog, 1).children), /ke 6 penerima yang belum membaca/);
    const aman = tombol(dialog, 1).Kembali;
    assert.equal(aman.autoFocus, true);
    assert.equal(aman['aria-describedby'], lembar(dialog, 1).children.props.id);
  });

  it('selama tindakan berjalan dialog tidak bisa ditutup', () => {
    data.status = 'terkirim';
    sibuk = true;
    const dialog = buka();
    assert.equal(lembar(dialog, 0).sibuk, true);
    assert.equal(tombol(dialog).Tutup.disabled, true);
    assert.equal(ditutup, 0);
  });

  it('jawaban yang tiba sesudah sesi berganti diabaikan; sesi yang sama ditampilkan', async () => {
    const hasil = (dialog) => teksPohon(cariSemua(dialog.render(), (el, k) => k === 'Box' && el.props.role === 'status')[0]);
    const sama = buka();
    sama.render();
    let konteks = await opsiMutasi.onMutate({ jenis: 'tarik' });
    opsiMutasi.onSuccess(null, { jenis: 'tarik' }, konteks);
    assert.equal(hasil(sama), 'Pengumuman ditarik.');

    const basi = buka();
    basi.render();
    konteks = await opsiMutasi.onMutate({ jenis: 'tarik' });
    mod.sesi.naikkanGenerasiSesi();
    opsiMutasi.onSuccess(null, { jenis: 'tarik' }, konteks);
    opsiMutasi.onError(galatHttp(409, { kode: 'STATUS_TIDAK_SESUAI' }), { jenis: 'tarik' }, konteks);
    assert.equal(hasil(basi), '');
    assert.equal(lembar(basi, 0).galat, null);
    assert.equal(opsiMutasi.retry, 0);
  });
});
