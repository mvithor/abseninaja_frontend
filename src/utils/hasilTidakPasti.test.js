import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  OPSI_MUTASI_TANPA_JEDA,
  adalahEndpointBelumAda,
  adalahHasilTidakPasti,
  bolehKirimSasaran,
  buatGalatTanpaKirim,
  buatPenyimpanKunci,
  catatHasilMutasiPadaKunci,
  klasifikasiHasilTidakPasti,
  muatUlangLaluBukaKunci,
  teksServerAman,
} from './hasilTidakPasti.js';

const galatHttp = (status, data) => ({ response: { status, data } });

test('OPSI_MUTASI_TANPA_JEDA: mutasi tidak dijeda saat luring dan tidak diulang otomatis', () => {
  assert.equal(OPSI_MUTASI_TANPA_JEDA.networkMode, 'always');
  assert.equal(OPSI_MUTASI_TANPA_JEDA.retry, false);
});

test('klasifikasiHasilTidakPasti: tanpa respons (putus, batas waktu, luring) belum pasti', () => {
  assert.equal(adalahHasilTidakPasti(new Error('Network Error')), true);
  assert.equal(adalahHasilTidakPasti({ code: 'ECONNABORTED', request: {} }), true);
  assert.equal(adalahHasilTidakPasti({ code: 'ERR_NETWORK', request: {}, response: undefined }), true);
});

test('klasifikasiHasilTidakPasti: SEMUA 5xx belum pasti apa pun badannya', () => {
  assert.equal(adalahHasilTidakPasti(galatHttp(500, { msg: 'Internal Server Error' })), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(500, { msg: 'Gagal', kode: 'APA_SAJA' })), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(502, '<html>Bad Gateway</html>')), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(504, { message: 'Gateway Timeout' })), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(503, null)), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(524, '')), true);
});

test('klasifikasiHasilTidakPasti: 503 WHATSAPP_NONAKTIF pasti tanpa tulis; kode sama dengan status lain tetap belum pasti', () => {
  assert.equal(adalahHasilTidakPasti(galatHttp(503, { msg: 'x', kode: 'WHATSAPP_NONAKTIF' })), false);
  assert.equal(adalahHasilTidakPasti(galatHttp(500, { msg: 'x', kode: 'WHATSAPP_NONAKTIF' })), true);
});

test('klasifikasiHasilTidakPasti: 503 KALENDER_SIBUK pasti tanpa tulis (bagian 37.1); kode itu pada status lain dan 503 tanpa kode tetap belum pasti', () => {
  assert.equal(adalahHasilTidakPasti(galatHttp(503, { message: 'x', msg: 'Kalender sedang sibuk. Coba lagi.', kode: 'KALENDER_SIBUK' })), false);
  assert.equal(adalahHasilTidakPasti(galatHttp(500, { msg: 'x', kode: 'KALENDER_SIBUK' })), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(502, { msg: 'x', kode: 'KALENDER_SIBUK' })), true);
  // Kontrol positif: 503 lain tanpa kode pasti, atau dengan kode asing, tetap belum pasti.
  assert.equal(adalahHasilTidakPasti(galatHttp(503, { msg: 'Layanan tidak tersedia' })), true);
  assert.equal(adalahHasilTidakPasti(galatHttp(503, { msg: 'x', kode: 'KODE_ASING' })), true);
  assert.equal(klasifikasiHasilTidakPasti(galatHttp(503, { kode: 'KALENDER_SIBUK' })).kode, 'KALENDER_SIBUK');
});

test('klasifikasiHasilTidakPasti: 4xx dan galat lokal tanpa kirim adalah pasti', () => {
  assert.equal(adalahHasilTidakPasti(galatHttp(400, { msg: 'Alasan tidak valid' })), false);
  assert.equal(adalahHasilTidakPasti(galatHttp(409, { kode: 'SISWA_SUDAH_KELUAR' })), false);
  assert.equal(adalahHasilTidakPasti(galatHttp(404, { error: 'Endpoint not found' })), false);
  assert.equal(adalahHasilTidakPasti(buatGalatTanpaKirim('tidak valid')), false);
  assert.equal(adalahHasilTidakPasti(null), false);
  const info = klasifikasiHasilTidakPasti(galatHttp(409, { kode: 'ADMIN_TERAKHIR' }));
  assert.equal(info.kode, 'ADMIN_TERAKHIR');
  assert.equal(info.status, 409);
});

test('teksServerAman menolak teks bawaan Inggris dan HTML', () => {
  assert.equal(teksServerAman('Internal Server Error'), null);
  assert.equal(teksServerAman('  internal server error '), null);
  assert.equal(teksServerAman('<!DOCTYPE html><html>'), null);
  assert.equal(teksServerAman('Bad Gateway'), null);
  assert.equal(teksServerAman('Endpoint not found'), null);
  assert.equal(teksServerAman(''), null);
  assert.equal(teksServerAman(42), null);
  assert.equal(teksServerAman(' Murid tidak ditemukan. '), 'Murid tidak ditemukan.');
});

test('adalahEndpointBelumAda: 404 umum backend lama, bukan 404 berkode', () => {
  assert.equal(adalahEndpointBelumAda(galatHttp(404, { error: 'Endpoint not found' })), true);
  assert.equal(adalahEndpointBelumAda(galatHttp(404, '<html>Cannot POST</html>')), true);
  assert.equal(adalahEndpointBelumAda(galatHttp(404, { msg: 'Murid tidak ditemukan.', kode: 'SISWA_TIDAK_ADA' })), false);
  assert.equal(adalahEndpointBelumAda(galatHttp(404, { msg: 'Akun tidak ditemukan.' })), false);
  assert.equal(adalahEndpointBelumAda(galatHttp(400, {})), false);
  assert.equal(adalahEndpointBelumAda(new Error('x')), false);
});

test('penyimpan kunci: bertahan sampai dilepas, potret tidak berubah tanpa perubahan', () => {
  const p = buatPenyimpanKunci();
  let jumlah = 0;
  const berhenti = p.langgan(() => { jumlah += 1; });
  p.pasang('murid:a', { pesan: 'belum pasti' });
  const potret1 = p.ambil('murid:a');
  assert.equal(potret1.pesan, 'belum pasti');
  assert.equal(p.ambil('murid:a'), potret1);
  assert.equal(p.ambil('murid:b'), null);
  assert.equal(bolehKirimSasaran({ entriKunci: potret1 }), false);
  assert.equal(bolehKirimSasaran({ entriKunci: null }), true);
  assert.equal(bolehKirimSasaran({ entriKunci: null, memproses: true }), false);
  p.lepas('murid:a');
  assert.equal(p.ambil('murid:a'), null);
  berhenti();
  p.pasang('murid:c', {});
  assert.equal(jumlah, 2);
});

test('catatHasilMutasiPadaKunci: belum pasti memasang, jawaban pasti melepas', () => {
  const p = buatPenyimpanKunci();
  catatHasilMutasiPadaKunci({ penyimpan: p, kunci: 'admin:5', hasilTidakPasti: true, pesan: 'x' });
  assert.ok(p.ambil('admin:5'));
  catatHasilMutasiPadaKunci({ penyimpan: p, kunci: 'admin:5', hasilTidakPasti: false });
  assert.equal(p.ambil('admin:5'), null);
});

test('muatUlangLaluBukaKunci: kunci hanya lepas bila muat ulang berhasil', async () => {
  const p = buatPenyimpanKunci();
  p.pasang('admin:7', { pesan: 'x' });
  const gagal = await muatUlangLaluBukaKunci({
    penyimpan: p,
    kunci: 'admin:7',
    queryClient: {},
    daftarKunciKueri: [['userAdmin']],
    muatUlang: async () => { throw new Error('Request failed with status code 500'); },
  });
  assert.equal(gagal.berhasil, false);
  assert.ok(p.ambil('admin:7'));
  assert.equal(p.ambil('admin:7').galatMuatUlang, 'Gagal memuat ulang data. Periksa koneksi lalu coba lagi.');
  assert.equal(p.ambil('admin:7').sedangMuatUlang, false);

  const berhasil = await muatUlangLaluBukaKunci({
    penyimpan: p,
    kunci: 'admin:7',
    queryClient: {},
    daftarKunciKueri: [['userAdmin']],
    muatUlang: async () => {},
  });
  assert.equal(berhasil.berhasil, true);
  assert.equal(p.ambil('admin:7'), null);
});

test('muatUlangLaluBukaKunci dengan muatUlangKueriAktif sungguhan: luring dan kueri gagal tetap terkunci', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let gagalkan = true;
  const observer = new QueryObserver(queryClient, {
    queryKey: ['userAdmin'],
    queryFn: async () => {
      if (gagalkan) throw new Error('500');
      return [{ user_id: 1 }];
    },
  });
  const berhenti = observer.subscribe(() => {});
  await new Promise((r) => setTimeout(r, 0));

  const p = buatPenyimpanKunci();
  p.pasang('admin:1', { pesan: 'x' });

  const luring = await muatUlangLaluBukaKunci({
    penyimpan: p, kunci: 'admin:1', queryClient, daftarKunciKueri: [['userAdmin']], opsi: { sedangDaring: () => false },
  });
  assert.equal(luring.berhasil, false);
  assert.match(p.ambil('admin:1').galatMuatUlang, /luring/);

  const galatServer = await muatUlangLaluBukaKunci({
    penyimpan: p, kunci: 'admin:1', queryClient, daftarKunciKueri: [['userAdmin']], opsi: { sedangDaring: () => true },
  });
  assert.equal(galatServer.berhasil, false);
  assert.ok(p.ambil('admin:1'));

  const tanpaKueriAktif = await muatUlangLaluBukaKunci({
    penyimpan: p, kunci: 'admin:1', queryClient, daftarKunciKueri: [['kunci-lain']], opsi: { sedangDaring: () => true },
  });
  assert.equal(tanpaKueriAktif.berhasil, false);
  assert.ok(p.ambil('admin:1'));

  gagalkan = false;
  const sukses = await muatUlangLaluBukaKunci({
    penyimpan: p, kunci: 'admin:1', queryClient, daftarKunciKueri: [['userAdmin']], opsi: { sedangDaring: () => true },
  });
  assert.equal(sukses.berhasil, true);
  assert.equal(p.ambil('admin:1'), null);
  berhenti();
  queryClient.clear();
});
