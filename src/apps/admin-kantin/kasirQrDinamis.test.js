// Uji komponen render KasirPosPage (mode QR Bayar HP tanpa modal PIN + timeout retry idempoten),
// BannerPembayaranMasuk, dan DialogQrKantin.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, tunggu } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji(
    {
      rq: '@tanstack/react-query',
      hasil: 'src/utils/hasilTidakPasti.js',
      kasir: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
      banner: 'src/apps/admin-kantin/dashboard/BannerPembayaranMasuk.jsx',
      dialogQr: 'src/apps/admin-kantin/dashboard/DialogQrKantin.jsx',
    },
    { tiruan: TIRUAN_KANTIN },
  );
});

const TOKEN_QR_HP = 'EDPQR1.AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const MENU_ITEM = { id: 1, nama_menu: 'Nasi Goreng', kategori: 'makanan', harga: 15000, is_tersedia: true };

test('KasirPosPage: scan token EDPQR1 menampilkan badge QR Bayar HP, bayar langsung tanpa modal PIN, dan tahan timeout replay', async () => {
  const kiriman = [];
  let gagalTimeoutSekali = true;
  const qc = new m.rq.QueryClient();
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();

  globalThis.__uji = {
    state: { user: { userId: 50, accessToken: 'tok-kantin' } },
    outlet: { profil: { kantin: { id: 5, nama_kantin: 'Kantin Utama', saldo_mengendap: 100000 } }, unitAktif: true },
    queryClient: qc,
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({
      data: { pages: [{ items: [MENU_ITEM], pagination: { page: 1, total: 1, total_halaman: 1 } }] },
      isLoading: false,
      isError: false,
      hasNextPage: false,
    }),
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-dompet' && opsi.enabled) {
        const lookup = opsi.queryKey[3];
        const modeQr = Boolean(lookup?.kode_qr === TOKEN_QR_HP);
        return {
          data: {
            siswa: { id: 's-1', nama: 'Budi Santoso', nis: '20260001', kelas: 'X IPA 1', status: 'aktif' },
            dompet: { id: 42, saldo: 50000, limit_harian: 30000, is_aktif: true, punya_pin: true, terkunci_sampai: null },
            pemakaian_hari_ini: 0,
            ...(modeQr ? { mode_qr_bayar_dinamis: true, token_qr_kedaluwarsa_pada: new Date(Date.now() + 60_000).toISOString() } : {}),
          },
          isFetching: false,
          isError: false,
          refetch: () => {},
        };
      }
      return { data: undefined, isFetching: false, isError: false };
    },
    http: async ({ metode, url, data }) => {
      kiriman.push({ metode, url, data });
      if (gagalTimeoutSekali) {
        gagalTimeoutSekali = false;
        const err = new Error('timeout');
        err.code = 'ECONNABORTED';
        throw err;
      }
      return {
        data: {
          msg: 'Berhasil',
          data: {
            idempotent_replay: true,
            transaksi: { id: 99, kode_transaksi: 'KNT-20261230-01', nominal: 15000, jenis_transaksi: 'BELANJA' },
          },
        },
      };
    },
  };

  const r = renderDangkal(m.kasir.default, {});
  let pohon = r.render();

  // 1. Tambah 1 item menu ke keranjang
  const kartuMenu = cariSemua(pohon, (_el, n) => n === 'CardActionArea')[0];
  kartuMenu.props.onClick();

  // 2. Scan token QR HP EDPQR1.* di form scan
  pohon = r.render();
  const inputQr = cariSemua(pohon, (el) => el.props.placeholder?.startsWith?.('Scan'))[0];
  inputQr.props.onChange({ target: { value: TOKEN_QR_HP } });
  pohon = r.render();
  const formScan = cariSemua(
    pohon,
    (el) => el.props.component === 'form' && cariSemua(el, (anak) => anak.props.placeholder?.startsWith?.('Scan')).length > 0,
  )[0];
  formScan.props.onSubmit({ preventDefault: () => {} });

  // 3. Verifikasi badge QR Bayar HP tampil & tombol bayar langsung (tanpa modal PIN)
  pohon = r.render();
  const chipQr = cariSemua(pohon, (el, n) => n === 'Chip' && el.props.label === 'QR Bayar HP (Terotorisasi PIN)');
  assert.equal(chipQr.length, 1, 'chip QR Bayar HP (Terotorisasi PIN) wajib tampil');
  assert.match(teksPohon(pohon), /Pembayaran langsung tanpa ketik PIN ulang/);
  const tombolBayar = cariSemua(
    pohon,
    (el, n) => n === 'Button' && /Bayar Sekarang \(QR HP\)/.test(teksPohon(el)),
  )[0];
  assert.ok(tombolBayar, 'tombol Bayar Sekarang (QR HP) wajib tampil');

  // 4. Klik bayar pertama -> simulasi timeout (hasil belum pasti); dialog PIN TIDAK terbuka
  tombolBayar.props.onClick();
  await tunggu();
  pohon = r.render();
  const dialogPin = cariSemua(pohon, (el, n) => n === 'Dialog' && el.props['aria-labelledby'] === 'judul-checkout-pin')[0];
  assert.equal(dialogPin.props.open, false);
  assert.equal(kiriman.length, 1);
  assert.equal(kiriman[0].data.token_qr_bayar, TOKEN_QR_HP);
  assert.equal('pin' in kiriman[0].data, false);
  const kunciPertama = kiriman[0].data.idempotency_key;

  // 5. Klik bayar ulang -> memakai token_qr_bayar & idempotency_key yang SAMA persis (anti double debit!)
  const tombolBayarUlang = cariSemua(
    pohon,
    (el, n) => n === 'Button' && /Bayar Sekarang \(QR HP\)/.test(teksPohon(el)),
  )[0];
  assert.ok(tombolBayarUlang, 'mode QR HP harus tetap tersedia selama retry hasil belum pasti');
  tombolBayarUlang.props.onClick();
  await tunggu();
  assert.equal(kiriman.length, 2);
  assert.equal(kiriman[1].data.token_qr_bayar, TOKEN_QR_HP);
  assert.equal(kiriman[1].data.idempotency_key, kunciPertama);
});

test('BannerPembayaranMasuk & DialogQrKantin merender notifikasi pembayaran masuk dan gambar QR kantin', () => {
  const pohonBanner = renderDangkal(m.banner.default, {
    terhubung: true,
    suaraAktif: true,
    daftarMasuk: [
      {
        transaksi_id: 501,
        kode_transaksi: 'KNT-20261230-XYZ',
        nominal: 18000,
        siswa_nama: 'Budi Santoso',
        siswa_nis: '20260001',
        catatan: 'Es teh manis',
        dibuat_pada: '2026-12-30T05:30:00.000Z',
      },
    ],
  }).render();
  const teksBanner = teksPohon(pohonBanner);
  assert.match(teksBanner, /Pembayaran Masuk Rp 18\.000/);
  assert.match(teksBanner, /Budi Santoso/);
  assert.match(teksBanner, /NISN 20260001/);
  assert.match(teksBanner, /KNT-20261230-XYZ/);

  globalThis.__uji = {
    state: { user: { userId: 50 } },
    useQuery: () => ({
      data: {
        nama_kantin: 'Kantin Utama',
        lokasi: 'Gedung A',
        kode_qr_kantin: 'EDPKNT1.10.5.AbCdEfGhIjKlMnOpQrStUv',
        qr_image_url: 'data:image/png;base64,FAKE',
      },
      isLoading: false,
      isError: false,
    }),
  };
  const pohonQr = renderDangkal(m.dialogQr.default, { buka: true, onTutup: () => {} }).render();
  const teksQr = teksPohon(pohonQr);
  assert.match(teksQr, /Kantin Utama/);
  assert.match(teksQr, /EDPKNT1\.10\.5\.AbCdEfGhIjKlMnOpQrStUv/);
});
