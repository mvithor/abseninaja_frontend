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
    onBerhasil({ judul: 'Rapor' });
    onBerhasil({ judul: 'Ujian', jadwal_kirim_at: '2027-01-26T00:00:00Z' });
    assert.deepEqual(globalThis.__toastPengumuman[0], { judul: 'Pengumuman dikirim', teks: 'Rapor' });
    assert.equal(globalThis.__toastPengumuman[1].judul, 'Pengumuman dijadwalkan');
    assert.match(globalThis.__toastPengumuman[1].teks, /^Ujian\. Dikirim /);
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
    assert.equal(opsi.refetchInterval, undefined);
  });

  it('kosong dan gagal dibedakan', () => {
    kueri = { isError: false, isPending: false, data: [] };
    assert.match(teksPohon(gambar()), /Belum ada pengumuman\./);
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
  const tombolUtama = (pohon) => cariSemua(pohon, (el, nama) => nama === 'Button' && el.props.variant === 'contained')[0];
  const isiForm = (dialog) => {
    const bidang = (id) => cariSemua(dialog.render(), (el, nama) => nama === 'TextField' && el.props.id === id)[0];
    bidang('pgm-judul').props.onChange({ target: { value: 'Rapor' } });
    bidang('pgm-isi').props.onChange({ target: { value: 'Sabtu.' } });
    cariNama(dialog.render(), 'Checkbox').props.onChange({ target: { checked: true } });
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
    assert.deepEqual(kirim[0], { badan: { judul: 'Rapor', isi: 'Sabtu.', tujuan: ['wali'], cakupan: 'semua' }, kunci: 'kunci-1' });

    await selesaikan(kirim[0], new Error('Network Error'));
    tombolUtama(dialog.render()).props.onClick();
    assert.equal(kirim[1].kunci, 'kunci-1');

    await selesaikan(kirim[1], galatHttp(429, { kode: 'TERLALU_SERING' }));
    const isi = cariSemua(dialog.render(), (el, nama) => nama === 'TextField' && el.props.id === 'pgm-isi')[0];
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
    cariSemua([lembar(pohon)[indeks].props.batal, lembar(pohon)[indeks].props.utama], (_el, n) => n === 'Button').map((el) => [teksPohon(el), el.props]),
  );

  it('terjadwal hanya bisa dibatalkan, terkirim bisa ditarik dan dikirim ulang, status akhir tanpa tindakan', () => {
    data.status = 'terjadwal';
    assert.deepEqual(Object.keys(tombol(buka().render())), ['Tutup', 'Batalkan pengumuman']);
    data.status = 'terkirim';
    assert.deepEqual(Object.keys(tombol(buka().render())), ['Tutup', 'Tarik pengumuman', 'Kirim ulang ke yang belum membaca']);
    for (const status of ['mengirim', 'dibatalkan', 'ditarik']) {
      data.status = status;
      assert.deepEqual(Object.keys(tombol(buka().render())), ['Tutup'], status);
    }
  });

  it('tarik baru dikirim sesudah konfirmasi', () => {
    const dialog = buka();
    tombol(dialog.render())['Tarik pengumuman'].onClick();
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
