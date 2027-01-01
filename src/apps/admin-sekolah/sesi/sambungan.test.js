// Sambungan halaman Sesi Mengajar: menu dan rute, tanggal di URL, sesi yang dibuka, tombol pengingat, dan toast.
// Bagian dalam komponen yang masih stub tidak diuji; yang dijaga adalah prop yang diterimanya.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import PropTypes from 'prop-types';
import { cariNama, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { RUTE_SESI, pakaiIsiDesain, pakaiKerangkaAdmin } from '../../../theme/admin/rute.js';
import { susunMenuPortal } from '../../../layouts/full/vertical/sidebar/menuSekolah.js';
import { kelompokkanMenu } from '../../../layouts/admin-sekolah/kelompokMenu.js';
import { jejakMenu } from '../../../layouts/admin-sekolah/jejakMenu.js';
import { menuDatar } from '../../../layouts/admin-sekolah/pencarian.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const KINI = new Date('2027-01-25T04:30:00.000Z');

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/apps/admin-sekolah/sesi/HalamanSesi.jsx',
    kepala: 'src/apps/admin-sekolah/sesi/KepalaSesi.jsx',
    tombol: 'src/apps/admin-sekolah/sesi/TombolIngatkan.jsx',
    penanda: 'src/apps/admin-sekolah/sesi/PenandaStatus.jsx',
    toast: 'src/apps/admin-sekolah/sesi/ToastSesi.jsx',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    laman: 'src/views/apps/admin-sekolah/sesi/SesiMengajarPage.jsx',
  }, {
    tiruan: {
      '^react-router-dom$': `
        export const Link = function Link() { return null; };
        export const useSearchParams = () => [
          new URLSearchParams(globalThis.__uji.search),
          (ubah, opsi) => {
            globalThis.__uji.search = ubah(new URLSearchParams(globalThis.__uji.search)).toString();
            globalThis.__uji.opsiUrl = opsi;
          },
        ];`,
      'utils/axiosInstance(\\.js)?$': `export default {
        get: async () => ({ data: {} }),
        post: async (...a) => (globalThis.__uji.post ? globalThis.__uji.post(...a) : { data: {} }),
      };`,
      'umum/layar\\.js$': `
        export const PONSEL = '@media ponsel';
        export const useSekarang = (berdetak) => { globalThis.__uji.detak?.push(berdetak); return globalThis.__uji.sekarang; };
        export const usePonsel = () => false;`,
      'konteksToast\\.js$': `
        export const useToast = () => (t) => globalThis.__uji.toast.push(t);
        export const KonteksToast = { Provider: function Provider() { return null; } };`,
    },
  });
});

const pasang = ({ search = '', hasil = {}, pending = false } = {}) => {
  const kueri = [];
  const mutasi = [];
  globalThis.__uji = {
    search, sekarang: KINI, toast: [], mutasi, pending,
    state: { user: { role: 'admin sekolah', accessToken: token, userId: 7, sekolahId: 's-1', sekolahNama: 'SMK Contoh', timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: { setQueriesData: () => {}, invalidateQueries: () => {}, removeQueries: () => {} },
    useQuery: (opsi) => { kueri.push(opsi); return globalThis.__uji.hasil; },
    useMutation: (opsi) => ({ isPending: globalThis.__uji.pending, mutate: (sesi) => mutasi.push({ opsi, sesi }) }),
    hasil: { data: undefined, isError: false, error: null, refetch: () => {}, ...hasil },
  };
  return { kueri, mutasi };
};

const sesi = (ubah = {}) => ({
  sesiId: 's1', jamMulai: '07:00', jamSelesai: '08:30', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawaiId: 9, nama: 'Sri Wahyuni, S.Pd.' }, status: 'belum_diisi', bisaDiingatkan: true, diingatkanPada: null,
  bolehLagiPada: null, ...ubah,
});
const data = (tanggal = '2027-01-25') => ({
  daftar: [sesi(), sesi({ sesiId: 's2' })],
  meta: { tanggal, hariIni: '2027-01-25', zona: 'Asia/Jakarta', keadaan: 'ada', jeda: [] },
});

describe('menu dan rute', () => {
  it('"Sesi Mengajar" di grup Harian tepat sesudah "Absensi", ikut pencarian dan jejak halaman', () => {
    const menu = susunMenuPortal('admin-sekolah', m.menu.default, {});
    const harian = kelompokkanMenu(menu).find((g) => g.label === 'Harian').items.map((i) => i.title);
    assert.equal(harian[harian.indexOf('Absensi') + 1], 'Sesi Mengajar');
    assert.deepEqual(menuDatar(menu).filter((i) => i.judul === 'Sesi Mengajar').map((i) => i.href), [RUTE_SESI]);
    const jejak = jejakMenu(menu, RUTE_SESI);
    assert.deepEqual([jejak.simpul.map((n) => n.title), jejak.persis], [['Sesi Mengajar'], true]);
  });

  it('rute di bawah penjaga admin sekolah, berkerangka dan berisi desain baru', () => {
    assert.equal(RUTE_SESI, '/dashboard/admin-sekolah/sesi');
    assert.equal(pakaiKerangkaAdmin(RUTE_SESI, 'admin sekolah'), true);
    assert.equal(pakaiIsiDesain(RUTE_SESI), true);
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/admin-sekolah'");
    const blok = router.slice(awal, router.indexOf("path: 'identitas-sekolah'", awal));
    assert.match(blok, /allowedRoles=\{\['admin sekolah'\]\}/);
    assert.match(blok, /path: 'sesi', element: <AdminSekolahSesi \/>/);
  });
});

describe('KepalaSesi', () => {
  it('nama sekolah boleh null (akun tanpa nama di konteks)', (t) => {
    const peringatan = t.mock.method(console, 'error', () => {});
    const props = { namaSekolah: null, meta: data().meta, daftar: [], galat: false, children: 'navigasi' };
    PropTypes.checkPropTypes(m.kepala.default.propTypes, props, 'prop', 'KepalaSesi');
    assert.deepEqual(peringatan.mock.calls.map((c) => c.arguments.join(' ')), []);
    assert.doesNotMatch(teksPohon(renderDangkal(m.kepala.default, props).render()), /null/);
  });
});

describe('HalamanSesi', () => {
  const buka = (opsi) => {
    const catatan = pasang(opsi);
    const layar = renderDangkal(m.halaman.default);
    const prop = (nama) => cariNama(layar.render(), nama).props;
    return { ...catatan, layar, prop };
  };

  it('tanpa tanggal: satu permintaan untuk hari sekolah, kunci per akun dan sekolah', () => {
    const { kueri, prop } = buka();
    assert.equal(kueri.length, 1);
    assert.deepEqual(kueri[0].queryKey, ['sesi-mengajar', 7, 's-1', 'daftar', `kini:${prop('NavigasiTanggal').tanggal}`]);
    assert.equal(kueri[0].enabled, true);
    assert.equal(prop('DaftarSesi').memuat, true);
    assert.equal(prop('KepalaSesi').namaSekolah, 'SMK Contoh');
    assert.equal(prop('PanelRincian').sesiId, null);
  });

  it('?tanggal= dipakai bila sah, diabaikan bila tidak', () => {
    assert.equal(buka({ search: 'tanggal=2027-01-22' }).prop('NavigasiTanggal').tanggal, '2027-01-22');
    for (const search of ['tanggal=2027-02-30', 'tanggal=besok', 'tanggal=']) {
      assert.match(buka({ search }).kueri.at(-1).queryKey.at(-1), /^kini:/, search);
    }
  });

  it('hari ini dari server; berpindah tanggal mengubah URL dan "hari ini" menghapusnya', () => {
    const { prop } = buka({ search: 'lain=1', hasil: { data: data() } });
    assert.equal(prop('NavigasiTanggal').hariIni, '2027-01-25');
    assert.equal(prop('NavigasiTanggal').tanggal, '2027-01-25');
    prop('NavigasiTanggal').onUbah('2027-01-22');
    assert.equal(globalThis.__uji.search, 'lain=1&tanggal=2027-01-22');
    prop('DaftarSesi').onUbahTanggal(null);
    assert.equal(globalThis.__uji.search, 'lain=1');
    prop('NavigasiTanggal').onUbah('2027-01-25');
    assert.equal(globalThis.__uji.search, 'lain=1');
  });

  it('membuka rincian memberi panel baris awalnya; berpindah tanggal atau menutup melepasnya', () => {
    const { prop } = buka({ hasil: { data: data() } });
    prop('DaftarSesi').onBuka('s2');
    assert.equal(prop('PanelRincian').sesiId, 's2');
    assert.equal(prop('PanelRincian').sesiAwal.sesiId, 's2');
    assert.equal(prop('PanelRincian').tanggal, '2027-01-25');
    assert.equal(prop('PenyediaToastSesi').diSampingPanel, true);
    prop('PanelRincian').onTutup();
    assert.equal(prop('PanelRincian').sesiId, null);
    assert.equal(prop('PenyediaToastSesi').diSampingPanel, false);

    prop('DaftarSesi').onBuka('s1');
    globalThis.__uji.search = 'tanggal=2027-01-22';
    assert.equal(prop('PanelRincian').sesiId, null);
    globalThis.__uji.search = '';
    assert.equal(prop('PanelRincian').sesiId, null, 'kembali tidak membuka panel lagi');
  });

  it('akses daftar ditolak: panel dari baris menutup dan rincian di tembolok dibuang', () => {
    for (const status of [403, 404]) {
      const { prop, layar } = buka({ hasil: { data: data() } });
      const klien = new QueryClient();
      const rincian = ['sesi-mengajar', 7, 's-1', 'rincian', '2027-01-25', 's1'];
      const lain = ['sesi-mengajar', 7, 's-1', 'daftar', '2027-01-22'];
      klien.setQueryData(rincian, { rincian: { tidakHadir: [{ nama: 'Bunga' }] } });
      klien.setQueryData(lain, { daftar: [] });
      globalThis.__uji.queryClient = klien;
      prop('DaftarSesi').onBuka('s1');
      assert.equal(prop('PanelRincian').sesiId, 's1');
      assert.ok(klien.getQueryData(rincian), 'selama akses ada, tembolok tidak disentuh');

      const galat = { response: { status, data: {}, headers: {} } };
      globalThis.__uji.hasil = { data: data(), isError: true, error: galat, refetch: () => {} };
      assert.equal(cariNama(layar.render(), 'PanelRincian'), null, `${status}: panel dilepas, bukan sekadar digeser tutup`);
      assert.equal(prop('PenyediaToastSesi').diSampingPanel, false);
      assert.equal(klien.getQueryData(rincian), undefined, String(status));
      assert.ok(klien.getQueryData(lain), 'hanya rincian yang dibuang');

      globalThis.__uji.hasil = { data: data(), isError: false, error: null, refetch: () => {} };
      assert.equal(prop('PanelRincian').sesiId, null, 'akses pulih tidak membuka panel sendiri');
    }
  });

  it('penyegaran gagal biasa tidak menutup panel', () => {
    const { prop } = buka({ hasil: { data: data() } });
    prop('DaftarSesi').onBuka('s1');
    globalThis.__uji.hasil = { data: data(), isError: true, error: { response: { status: 500, data: {}, headers: {} } } };
    assert.equal(prop('PanelRincian').sesiId, 's1');
  });

  it('?sesi= membuka panel sesi itu begitu daftarnya ada; menutup panel membuang parameternya', () => {
    assert.equal(buka({ search: 'sesi=s2' }).prop('PanelRincian').sesiId, null, 'daftar belum ada');

    const { prop } = buka({ search: 'lain=1&sesi=s2', hasil: { data: data() } });
    assert.equal(prop('PanelRincian').sesiId, 's2');
    assert.equal(prop('PanelRincian').sesiAwal.sesiId, 's2');
    assert.equal(prop('PenyediaToastSesi').diSampingPanel, true);
    prop('PanelRincian').onTutup();
    assert.equal(globalThis.__uji.search, 'lain=1');
    assert.deepEqual(globalThis.__uji.opsiUrl, { replace: true }, 'tombol kembali tidak membuka panel lagi');
    assert.equal(prop('PanelRincian').sesiId, null);
  });

  it('?sesi= yang tidak ada di daftar diabaikan, tanpa permintaan tambahan', () => {
    for (const search of ['sesi=', 'sesi=entah', 'sesi=%3Cscript%3E', 'sesi=S2']) {
      const { prop, kueri } = buka({ search, hasil: { data: data() } });
      assert.equal(prop('PanelRincian').sesiId, null, search);
      assert.equal(prop('PenyediaToastSesi').diSampingPanel, false, search);
      assert.deepEqual([...new Set(kueri.map((k) => k.queryKey[3]))], ['daftar'], search);
    }
  });

  it('berpindah tanggal membuang ?sesi=; menutup panel tanpa parameter tidak mengubah URL', () => {
    const { prop } = buka({ search: 'sesi=entah', hasil: { data: data() } });
    prop('NavigasiTanggal').onUbah('2027-01-22');
    assert.equal(globalThis.__uji.search, 'tanggal=2027-01-22');

    globalThis.__uji.search = '';
    globalThis.__uji.opsiUrl = 'belum';
    prop('DaftarSesi').onBuka('s1');
    prop('PanelRincian').onTutup();
    assert.equal(globalThis.__uji.opsiUrl, 'belum');
  });

  it('penyegaran gagal mempertahankan data; akses dicabut atau endpoint tidak ada membuangnya', () => {
    const gagal = (status) => buka({
      hasil: { data: data(), isError: true, error: { response: { status, data: {}, headers: {} } } },
    }).prop('DaftarSesi');
    assert.ok(gagal(500).data);
    assert.match(gagal(500).galat.pesan, /Data tidak berubah/);
    assert.equal(gagal(403).data, undefined);
    assert.equal(gagal(404).data, undefined);
    assert.equal(gagal(404).memuat, false);
  });
});

describe('TombolIngatkan', () => {
  const pasangTombol = (ubah, opsi) => {
    const catatan = pasang(opsi);
    const layar = renderDangkal(m.tombol.default, { sesi: sesi(ubah), meta: data().meta });
    return { ...catatan, layar };
  };
  let dihentikan = 0;
  const tekan = (layar) => layar.render().props.onClick({ stopPropagation: () => { dihentikan += 1; } });

  it('jam yang seluruhnya sudah berpengganti tanpa tombol: server selalu menolak pengingatnya', () => {
    const penggantian = (lengkap) => ({ lengkap, pengganti: [{ pegawaiId: 4, nama: 'Budi' }] });
    assert.equal(pasangTombol({ penggantian: penggantian(true) }).layar.render(), null);
    assert.equal(teksPohon(pasangTombol({ penggantian: penggantian(false) }).layar.render()), 'Ingatkan');
  });

  it('blok sebagian digantikan yang sudah diisi tetap punya tombol selama server membolehkan', () => {
    const penggantian = { lengkap: false, pengganti: [{ pegawaiId: 4, nama: 'Budi' }] };
    const layar = (lebih) => pasangTombol({ status: 'sudah_diisi', penggantian, ...lebih }).layar.render();
    assert.equal(teksPohon(layar()), 'Ingatkan');
    assert.equal(layar({ bisaDiingatkan: false }), null);
  });

  it('kirim sekali walau diketuk dua kali, tanpa membuka baris di bawahnya', () => {
    const { layar, mutasi } = pasangTombol();
    assert.equal(teksPohon(layar.render()), 'Ingatkan');
    assert.equal(layar.render().props['aria-label'], 'Ingatkan Sri Wahyuni untuk sesi Matematika X RPL 1');
    dihentikan = 0;
    tekan(layar);
    tekan(layar);
    assert.equal(mutasi.length, 1);
    assert.equal(mutasi[0].sesi.sesiId, 's1');
    assert.equal(dihentikan, 2);
  });

  const selesaikan = async (mutasi, jalan, ...argumen) => {
    const [{ opsi, sesi: s }] = mutasi;
    const konteks = await opsi.onMutate(s);
    opsi[jalan](...argumen, s, konteks);
    return globalThis.__uji.toast;
  };

  it('toast berhasil, belum pasti, dan gagal', async () => {
    const berhasil = pasangTombol();
    tekan(berhasil.layar);
    assert.deepEqual(await selesaikan(berhasil.mutasi, 'onSuccess', { dikirimPada: '2027-01-25T04:30:00.000Z', bolehLagiPada: '2027-01-25T05:00:00.000Z' }), [{
      judul: 'Pengingat diantrekan',
      teks: 'Untuk Sri Wahyuni. Bisa diingatkan lagi 12.00 WIB.',
    }]);

    const ragu = pasangTombol();
    tekan(ragu.layar);
    assert.equal((await selesaikan(ragu.mutasi, 'onSuccess', null))[0].judul, 'Pengingat belum pasti terkirim');

    const gagal = pasangTombol();
    tekan(gagal.layar);
    const [t] = await selesaikan(gagal.mutasi, 'onError', { response: { status: 409, data: { kode: 'GURU_TANPA_AKUN' }, headers: {} } });
    assert.equal(t.jenis, 'galat');
    assert.match(t.teks, /belum punya akun/);
  });

  it('hanya tombol yang punya waktu "boleh lagi" yang berlangganan jam', () => {
    const langganan = (ubah) => {
      pasang();
      globalThis.__uji.detak = [];
      renderDangkal(m.tombol.default, { sesi: sesi(ubah), meta: data().meta });
      return [...new Set(globalThis.__uji.detak)];
    };
    assert.deepEqual(langganan(), [false]);
    assert.deepEqual(langganan({ bisaDiingatkan: false, bolehLagiPada: '2027-01-25T04:42:00.000Z' }), [true]);
  });

  it('menunggu: menyebut jamnya, ketukan hanya memberi tahu batasnya', () => {
    const { layar, mutasi } = pasangTombol({
      bisaDiingatkan: false, diingatkanPada: '2027-01-25T04:12:00.000Z', bolehLagiPada: '2027-01-25T04:42:00.000Z',
    });
    assert.equal(teksPohon(layar.render()), 'Diingatkan 11:12');
    assert.equal(layar.render().props['aria-disabled'], 'true');
    assert.equal(
      layar.render().props['aria-label'],
      'Sudah diingatkan pukul 11:12. Bisa diingatkan lagi pukul 11:42, untuk sesi Matematika X RPL 1',
    );
    tekan(layar);
    assert.equal(mutasi.length, 0);
    assert.equal(globalThis.__uji.toast[0].teks, 'Sri Wahyuni sudah diingatkan pukul 11:12. Pengingat berikutnya bisa dikirim pukul 11:42.');
  });

  it('tombol lain untuk sesi yang sama ikut "Mengirim", juga sesudah yang mengirim dilepas', async () => {
    pasang();
    const klien = new QueryClient();
    const terkirim = [];
    let jawab;
    globalThis.__uji.queryClient = klien;
    globalThis.__uji.post = (...a) => { terkirim.push(a); return new Promise((selesai) => { jawab = selesai; }); };
    globalThis.__uji.useIsMutating = (saringan) => klien.isMutating(saringan);
    globalThis.__uji.useMutation = (opsi) => {
      const pengamat = new MutationObserver(klien, opsi);
      return { isPending: false, mutate: (v) => { pengamat.mutate(v).catch(() => {}); } };
    };
    const tombol = (ubah) => renderDangkal(m.tombol.default, { sesi: sesi(ubah), meta: data().meta });
    const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 5); });

    const baris = tombol();
    const panel = tombol();
    const sesiLain = tombol({ sesiId: 's2' });
    tekan(baris);
    await tunggu();
    baris.bongkar();
    assert.equal(teksPohon(panel.render()), 'Mengirim');
    assert.equal(panel.render().props['aria-disabled'], 'true');
    assert.equal(teksPohon(sesiLain.render()), 'Ingatkan');
    tekan(panel);
    await tunggu();
    assert.equal(terkirim.length, 1);

    jawab({ data: {} });
    await tunggu();
    assert.equal(teksPohon(panel.render()), 'Ingatkan');
  });

  it('sedang mengirim, dan tanpa tombol bila tidak bisa diingatkan', () => {
    assert.equal(teksPohon(pasangTombol({}, { pending: true }).layar.render()), 'Mengirim');
    for (const ubah of [{ status: 'guru_berhalangan' }, { status: 'guru_nonaktif' }, { status: 'sudah_diisi' }, { bisaDiingatkan: false }]) {
      assert.equal(pasangTombol(ubah).layar.render(), null, JSON.stringify(ubah));
    }
  });
});

describe('halaman Sesi Mengajar bersama', () => {
  it('memasang pengaturan admin, tetapi tidak menimpa pengaturan portal yang sudah ada (Waka)', () => {
    pasang();
    // PageContainer > Box > penyedia konteks.
    const nilai = () => renderDangkal(m.laman.default, {}).render().props.children.props.children.props.value;
    assert.deepEqual(nilai(), { statusTanpaIkon: true });
    const waka = { hanyaBaca: true, useDaftar: () => null };
    globalThis.__uji.konteks = waka;
    assert.equal(nilai(), waka);
  });
});

describe('PenandaStatus dan toast halaman', () => {
  it('admin dan Waka: hanya tulisan; tanpa pengaturan itu (kepala sekolah) tetap berikon', () => {
    pasang();
    const gambar = () => renderDangkal(m.penanda.default, { status: 'belum_diisi' }).render();
    assert.ok(cariNama(gambar(), 'IconClock'));
    globalThis.__uji.konteks = { statusTanpaIkon: true };
    assert.equal(cariNama(gambar(), 'IconClock'), null);
    assert.equal(teksPohon(gambar()), 'Belum diisi');
  });

  it('"Guru berhalangan" berikon kalender bersilang rancangan, bukan ikon guru nonaktif', () => {
    pasang();
    const gambar = (status) => renderDangkal(m.penanda.default, { status }).render();
    const ikon = cariNama(gambar('guru_berhalangan'), 'IkonBerhalangan');
    assert.ok(ikon);
    assert.equal(cariNama(gambar('guru_berhalangan'), 'IconUserX'), null);
    assert.ok(cariNama(gambar('guru_nonaktif'), 'IconUserX'));
    assert.ok(cariNama(gambar('berlangsung'), 'IkonBerlangsung'));
    const garis = cariNama(renderDangkal(ikon.type, ikon.props).render(), 'path').props.d;
    assert.equal(garis, 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16M10 14l4 4M14 14l-4 4');
  });

  it('label bawaan atau teks pengganti', () => {
    pasang();
    const gambar = (props) => teksPohon(renderDangkal(m.penanda.default, props).render());
    const penggantian = { lengkap: false, pengganti: [{ nama: 'Budi' }, { nama: 'Sari' }] };
    assert.equal(gambar({ status: 'belum_diisi', penggantian }), 'Belum diisi (pengganti: Budi, Sari)');
    assert.equal(gambar({ status: 'guru_berhalangan', alasan: 'izin', penggantian }), 'Guru izin');
    assert.equal(gambar({ status: 'guru_berhalangan' }), 'Guru izin atau sakit');
    assert.equal(gambar({ status: 'guru_berhalangan', alasan: 'izin' }), 'Guru izin');
    assert.equal(gambar({ status: 'guru_berhalangan', alasan: 'sakit' }), 'Guru sakit');
    assert.equal(gambar({ status: 'berlangsung', teks: 'Sekarang, 11:30', kecil: true }), 'Sekarang, 11:30');
  });

  it('lapisan toast baru dipasang ketika ada toast; paling banyak tiga', () => {
    pasang();
    const layar = renderDangkal(m.toast.PenyediaToastSesi, { children: 'isi' });
    assert.equal(cariNama(layar.render(), 'Portal'), null);
    const kirim = cariNama(layar.render(), 'Provider').props.value;
    ['a', 'b', 'c', 'd'].forEach((judul) => kirim({ judul }));
    const tumpukan = cariNama(layar.render(), 'Portal').props.children.props.children;
    assert.deepEqual(tumpukan.map((t) => t.props.toast.judul), ['b', 'c', 'd']);
  });
});
