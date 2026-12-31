// Sakelar Kantin di Fitur Tambahan Sekolah: enam angka dampak pada dialog, 409 sekolah mandiri, dan konfirmasi yang tidak
// boleh terkirim dua kali, ke sekolah lain, atau atas sesi lain.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, onlineManager } from '@tanstack/react-query';
import {
  isiKonfirmasiNonaktif, namaFitur, pesanSekolahMandiri, rincianDampakKantin,
} from './teksFitur.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { buatRequestInterceptor } from '../../../utils/axiosInterceptors.js';

const TETAP = 'Pengembalian saldo, pencairan, dan riwayat tetap berjalan sesudah Kantin dimatikan.';
const PRATINJAU = Object.freeze({
  peringatan: true,
  jumlah_dompet_bersaldo: 12,
  total_saldo_murid: 1250000,
  jumlah_pencairan_belum_selesai: 2,
  jumlah_pengembalian_belum_selesai: 3,
  jumlah_tagihan_belum_dibayar: 4,
  jumlah_tagihan_perlu_refund: 0,
  pesan: 'Transaksi kantin baru berhenti dan menu Uang Jajan di ponsel disembunyikan sampai kantin diaktifkan kembali. '
    + 'Saldo tetap tersimpan, sedangkan pengembalian dan pencairan tetap dapat diproses.',
});
const MSG_MANDIRI = 'Sekolah ini berjenis LAD mandiri; fiturnya tetap dan tidak dikelola dari menu ini.';
const galatMandiri = (badan = { msg: MSG_MANDIRI, kode: 'SEKOLAH_MANDIRI' }) => Object.assign(
  new Error('Request failed with status code 409'), { response: { status: 409, data: badan } },
);

describe('teks sakelar kantin', () => {
  it('nama tampil Kantin; kalimat server dipakai utuh, tanpa jumlah jurusan dan tanpa catatan web', () => {
    assert.equal(namaFitur('kantin'), 'Kantin');
    const isi = isiKonfirmasiNonaktif('kantin', PRATINJAU.pesan);
    assert.deepEqual(isi, { pesan: PRATINJAU.pesan, tampilkanJurusan: false });
  });

  it('server tanpa kalimat (atau hanya kalimat confirm:true): catatan web tampil; fitur lain tidak pernah', () => {
    for (const pesan of [undefined, '', 'Kirim ulang dengan confirm:true.']) {
      assert.equal(isiKonfirmasiNonaktif('kantin', pesan).catatan, TETAP, String(pesan));
    }
    assert.equal(isiKonfirmasiNonaktif('sga', undefined).catatan, undefined);
  });

  it('enam angka berlabel; saldo dalam rupiah; nol dari server tetap 0', () => {
    assert.deepEqual(rincianDampakKantin(PRATINJAU).map((b) => `${b.label}: ${b.nilai}`), [
      'Dompet murid yang masih bersaldo: 12',
      'Total saldo murid: Rp 1.250.000',
      'Pencairan belum selesai: 2',
      'Pengembalian saldo belum selesai: 3',
      'Tagihan isi saldo belum dibayar: 4',
      'Tagihan isi saldo perlu refund: 0',
    ]);
  });

  it('bidang yang hilang atau tidak terbaca: "tidak diketahui", bukan 0', () => {
    for (const rusak of [
      undefined, null, '', 'abc', NaN, Infinity, -1, 1.5, false, true, [], {}, ' 5', '1.5', '-3',
      Number.MAX_SAFE_INTEGER + 1, '9007199254740993',
    ]) {
      const jawaban = { ...PRATINJAU, total_saldo_murid: rusak, jumlah_dompet_bersaldo: rusak };
      assert.deepEqual(rincianDampakKantin(jawaban).slice(0, 2).map((b) => b.nilai), ['tidak diketahui', 'tidak diketahui'], String(rusak));
    }
    assert.ok(rincianDampakKantin({}).every((b) => b.nilai === 'tidak diketahui'));
  });

  it('deretan digit dari server (BIGINT) dibaca sebagai angka', () => {
    const jawaban = { ...PRATINJAU, total_saldo_murid: '1250000', jumlah_dompet_bersaldo: '0' };
    assert.deepEqual(rincianDampakKantin(jawaban).slice(0, 2).map((b) => b.nilai), ['0', 'Rp 1.250.000']);
  });

  it('409 SEKOLAH_MANDIRI: kalimat server, atau kalimat web bila server tidak mengirimnya; galat lain null', () => {
    assert.equal(pesanSekolahMandiri(galatMandiri()), MSG_MANDIRI);
    assert.match(pesanSekolahMandiri(galatMandiri({ kode: 'SEKOLAH_MANDIRI' })), /LAD mandiri/);
    assert.equal(pesanSekolahMandiri(galatMandiri({ msg: 'Lain.', kode: 'LAIN' })), null);
    assert.equal(pesanSekolahMandiri(null), null);
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      fitur: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { put: (...a) => globalThis.__uji.put(...a) };' } },
  );
});
const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

/**
 * Menjalankan `fn` dengan `useEffect` yang hasilnya dapat ditahan (seperti efek pasif sesudah paint), sedangkan
 * `useLayoutEffect` tetap langsung berjalan.
 */
let tahanEfekPasif = false;
let kaitAsli;
Object.defineProperty(globalThis, '__ujiKait', {
  configurable: true,
  get: () => kaitAsli && {
    ...kaitAsli,
    useEffect: (jalankan, deps) => kaitAsli.useEffect(() => (tahanEfekPasif ? undefined : jalankan()), deps),
  },
  set: (kait) => { kaitAsli = kait; },
});

/**
 * Halaman dengan mutasi tiruan: `antrean` menyimpan tiap permintaan supaya uji memilih kapan dan bagaimana dijawab.
 * `sungguhan`: mutasi dijalankan `MutationObserver` TanStack memakai opsi dari halaman.
 */
function pasang({ galatMuat, sungguhan = false, put: jawabanPut } = {}) {
  const qc = new QueryClient();
  klien.push(qc);
  const antrean = [];
  const put = [];
  const usang = [];
  qc.invalidateQueries = ({ queryKey }) => { usang.push(queryKey); };
  let opsiMutasi;
  let pengamat;
  let isPendingTiruan = false;
  globalThis.__uji = {
    queryClient: qc,
    params: { id: '12' },
    state: { user: { userId: 7 } },
    put: async (...argumen) => { put.push(argumen); return jawabanPut ? jawabanPut(...argumen) : { data: {} }; },
    useQuery: () => ({ isPending: false, isError: Boolean(galatMuat), error: galatMuat, isLoading: false, data: { data: [] }, refetch: () => {} }),
    useMutation: (opsi) => {
      opsiMutasi = opsi;
      if (!sungguhan) return { mutate: (variabel) => { antrean.push(variabel); }, isPending: isPendingTiruan };
      pengamat ??= new MutationObserver(qc, opsi);
      pengamat.setOptions(opsi);
      return {
        mutate: (variabel) => { antrean.push(variabel); pengamat.mutate(variabel).catch(() => {}); },
        isPending: pengamat.getCurrentResult().isPending,
      };
    },
  };
  const layar = renderDangkal(m.fitur.default, {});
  const pohon = () => layar.render();
  const dialog = () => cariSemua(pohon(), (_el, n) => n === 'Dialog')[0];
  return {
    pohon, dialog, antrean, put, usang,
    menyimpan: (nilai) => { isPendingTiruan = nilai; pohon(); },
    pindahSekolah: (id) => { globalThis.__uji.params = { id }; pohon(); },
    sakelar: (key, enabled) => cariNama(pohon(), 'FiturSekolahEditForm').props.onToggle(key, enabled),
    berputar: () => cariNama(pohon(), 'FiturSekolahEditForm').props.togglingKey,
    tombolYa: () => cariSemua(dialog(), (el, n) => n === 'Button' && el.props.color === 'error')[0].props.onClick,
    alerts: () => cariNama(pohon(), 'Alerts').props,
    kirimKeServer: (variabel) => opsiMutasi.mutationFn(variabel),
    jawab: (badan, variabel) => { pohon(); opsiMutasi.onSuccess(badan, variabel); },
    tolak: (galat, variabel) => { pohon(); opsiMutasi.onError(galat, variabel); },
    bongkar: () => layar.bongkar(),
  };
}

/** Sakelar kantin dimatikan dan pratinjaunya sudah tiba. */
function denganDialog(badan = PRATINJAU, opsi) {
  const s = pasang(opsi);
  s.sakelar('kantin', false);
  s.jawab(badan, s.antrean[0]);
  return s;
}

describe('layar: mematikan dan menyalakan kantin', () => {
  it('dialog memuat pesan server, enam angka, dan hal yang tetap berjalan', () => {
    const s = denganDialog();
    const teks = teksPohon(s.dialog());
    assert.equal(s.dialog().props.open, true);
    assert.ok(teks.includes(PRATINJAU.pesan));
    for (const baris of rincianDampakKantin(PRATINJAU)) assert.ok(teks.includes(`${baris.label}: ${baris.nilai}`), baris.kunci);
    assert.match(teks, /termasuk dompet yang dibekukan, yang tidak muncul di daftar pengembalian/);
    assert.ok(!teks.includes(TETAP), 'kalimat server sudah menyebutnya');
    assert.doesNotMatch(teks, /confirm|Jurusan|\bAnda\b|—/);
    s.bongkar();
  });

  it('server tanpa pesan: dialog memuat kalimat cadangan dan hal yang tetap berjalan', () => {
    const s = denganDialog({ ...PRATINJAU, pesan: undefined });
    const teks = teksPohon(s.dialog());
    assert.match(teks, /Fitur Kantin akan dinonaktifkan\./);
    assert.ok(teks.includes(TETAP));
    s.bongkar();
  });

  it('fitur lain: tanpa baris kantin', () => {
    const s = pasang();
    s.sakelar('sga', false);
    s.jawab({ peringatan: true, pesan: 'Pratinjau.', jumlah_jurusan_aktif: 2, jumlah_kepala_jurusan_aktif: 1 }, s.antrean[0]);
    const teks = teksPohon(s.dialog());
    assert.match(teks, /Jurusan aktif terdampak: 2/);
    assert.doesNotMatch(teks, /saldo|Pencairan|Tagihan/);
    s.bongkar();
  });

  it('nyalakan langsung dan matikan dua tahap: alamat dan badan PUT sesuai kontrak', async () => {
    const s = denganDialog();
    s.tombolYa()();
    await s.kirimKeServer(s.antrean[0]);
    await s.kirimKeServer(s.antrean[1]);
    s.jawab({ msg: 'Fitur kantin berhasil dinonaktifkan untuk MTs Contoh.' }, s.antrean[1]);
    s.sakelar('kantin', true);
    await s.kirimKeServer(s.antrean[2]);
    const alamat = '/api/v1/super-admin/fitur-tambahan/12/fitur/kantin';
    assert.deepEqual(s.put.map(([jalur, badan]) => [jalur, badan]), [
      [alamat, { enabled: false, confirm: false }],
      [alamat, { enabled: false, confirm: true }],
      [alamat, { enabled: true, confirm: false }],
    ]);
    s.bongkar();
  });

  it('klik ganda (sakelar maupun konfirmasi) hanya satu permintaan; sesudah selesai dapat dikirim lagi', () => {
    const s = pasang();
    const onToggle = cariNama(s.pohon(), 'FiturSekolahEditForm').props.onToggle;
    onToggle('kantin', false);
    onToggle('kantin', false);
    assert.equal(s.antrean.length, 1);
    s.jawab(PRATINJAU, s.antrean[0]);
    const ya = s.tombolYa();
    ya();
    ya();
    assert.equal(s.antrean.length, 2);
    s.tolak(Object.assign(new Error('x'), { response: { data: { msg: 'Gagal.' } } }), s.antrean[1]);
    s.tombolYa()();
    assert.equal(s.antrean.length, 3);
    s.bongkar();
  });

  it('sekolah berganti saat dialog terbuka: dialog tertutup, konfirmasi lama tidak terkirim, tidak hidup lagi saat kembali', () => {
    const s = denganDialog();
    s.pindahSekolah('99');
    assert.equal(s.dialog().props.open, false);
    s.tombolYa()();
    assert.equal(s.antrean.length, 1);
    s.pindahSekolah('12');
    assert.equal(s.dialog().props.open, false);
    s.bongkar();
  });

  it('tombol dari render sekolah lama, ditekan sesudah pindah: tidak ada permintaan', () => {
    const s = denganDialog();
    const ya = s.tombolYa();
    s.pindahSekolah('99');
    ya();
    assert.equal(s.antrean.length, 1);
    s.bongkar();
  });

  it('jawaban yang tiba sebelum efek pasif berjalan tetap dianggap milik sekolah lama', () => {
    const s = pasang();
    s.sakelar('kantin', true);
    tahanEfekPasif = true;
    try {
      s.pindahSekolah('99');
      s.jawab({ msg: 'Fitur kantin berhasil diaktifkan untuk MTs Contoh.' }, s.antrean[0]);
      assert.equal(s.alerts().success, '');
      assert.deepEqual(s.usang, [['fitur-sekolah', 12]]);
    } finally {
      tahanEfekPasif = false;
    }
    s.bongkar();
  });

  it('jawaban sukses milik sesi lama tidak menyentuh cache dan tidak tampil', () => {
    const s = pasang();
    s.sakelar('kantin', true);
    m.sesi.naikkanGenerasiSesi();
    s.jawab({ msg: 'Fitur kantin berhasil diaktifkan untuk MTs Contoh.' }, s.antrean[0]);
    assert.deepEqual([s.usang, s.alerts().success], [[], '']);
    s.bongkar();
  });

  it('sesudah jawaban sukses, sakelar yang sama dapat dikirim lagi', () => {
    const s = pasang();
    s.sakelar('kantin', true);
    s.jawab({ msg: 'ok' }, s.antrean[0]);
    s.sakelar('kantin', false);
    assert.equal(s.antrean.length, 2);
    assert.deepEqual(s.usang, [['fitur-sekolah', 12]]);
    s.bongkar();
  });

  it('Escape atau klik latar selagi menyimpan tidak menutup dialog', () => {
    const s = denganDialog();
    s.tombolYa()();
    s.menyimpan(true);
    s.dialog().props.onClose();
    assert.equal(s.dialog().props.open, true);
    s.menyimpan(false);
    s.dialog().props.onClose();
    assert.equal(s.dialog().props.open, false);
    s.bongkar();
  });

  it('luring: PUT tidak diantrekan, gagal saat itu juga, kunci dilepas, dan tidak terkirim sendiri saat pulih', async () => {
    const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 20); });
    onlineManager.setOnline(false);
    try {
      const s = pasang({ sungguhan: true, put: () => { throw new Error('Network Error'); } });
      s.sakelar('kantin', false);
      await tunggu();
      assert.equal(s.put.length, 1, 'dikirim langsung, bukan menunggu daring');
      assert.equal(s.berputar(), null);
      assert.equal(s.alerts().error, 'Terjadi kesalahan saat memperbarui fitur');
      onlineManager.setOnline(true);
      await tunggu();
      assert.equal(s.put.length, 1, 'tidak diulang saat koneksi pulih');
      s.sakelar('kantin', false);
      await tunggu();
      assert.equal(s.put.length, 2, 'kunci sudah dilepas');
      s.bongkar();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('sesi berganti sesaat sesudah klik: ditolak interceptor klien HTTP sebelum ke jaringan, kunci dilepas', async () => {
    const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 20); });
    const periksa = buatRequestInterceptor({ getAccessToken: () => null, isTokenExpired: () => false, forceLogout: () => {} });
    const keJaringan = [];
    const s = pasang({
      sungguhan: true,
      put: async (url, _badan, konfig) => {
        await periksa({ url, headers: {}, ...konfig });
        keJaringan.push(url);
        return { data: {} };
      },
    });
    s.sakelar('kantin', true);
    m.sesi.naikkanGenerasiSesi();
    await tunggu();
    assert.equal(keJaringan.length, 0);
    s.sakelar('kantin', true);
    await tunggu();
    assert.equal(keJaringan.length, 1);
    s.bongkar();
  });

  it('jawaban untuk sekolah sebelumnya tidak membuka dialog atau menampilkan pesan; datanya ditandai usang', () => {
    const s = pasang();
    s.sakelar('kantin', false);
    s.sakelar('sga', true);
    s.pindahSekolah('99');
    assert.equal(s.berputar(), null);
    s.jawab(PRATINJAU, s.antrean[0]);
    assert.equal(s.dialog().props.open, false);
    s.jawab({ msg: 'Fitur sga berhasil diaktifkan untuk MTs Contoh.' }, s.antrean[1]);
    s.tolak(galatMandiri(), s.antrean[1]);
    assert.deepEqual([s.alerts().success, s.alerts().error || ''], ['', '']);
    assert.deepEqual(s.usang, [['fitur-sekolah', 12]]);
    s.bongkar();
  });

  it('sesi berakhir saat dialog terbuka: konfirmasi tidak terkirim, dialog tertutup', () => {
    const s = denganDialog();
    m.sesi.naikkanGenerasiSesi();
    s.tombolYa()();
    assert.equal(s.antrean.length, 1);
    assert.equal(s.dialog().props.open, false);
    s.bongkar();
  });

  it('permintaan membawa penanda sesi yang ditolak klien HTTP sesudah sesi berganti', async () => {
    const s = denganDialog();
    s.tombolYa()();
    await s.kirimKeServer(s.antrean[1]);
    const { sesiMasihSama } = s.put[0][2];
    assert.equal(sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    assert.equal(sesiMasihSama(), false);
    s.bongkar();
  });

  it('409 SEKOLAH_MANDIRI saat konfirmasi: dialog ditutup dan pesannya tampil', () => {
    const s = denganDialog();
    s.tombolYa()();
    s.tolak(galatMandiri(), s.antrean[1]);
    assert.equal(s.dialog().props.open, false);
    assert.equal(s.alerts().error, MSG_MANDIRI);
    s.bongkar();
  });

  it('409 SEKOLAH_MANDIRI saat memuat: pesan server, bukan kode HTTP', () => {
    const s = pasang({ galatMuat: galatMandiri() });
    assert.equal(s.alerts().error, MSG_MANDIRI);
    s.bongkar();
  });
});
