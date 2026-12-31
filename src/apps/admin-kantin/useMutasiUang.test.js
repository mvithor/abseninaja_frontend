// Penjaga kiriman uang di hook bersama: kunci disimpan sebelum POST dan bertahan saat halaman dipasang ulang.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { mutasiTiruan, tunggu } from './ujiKantin.js';

const axios = createRequire(import.meta.url)('axios');
const HTTP = (status, data = {}) => ({ response: { status, data } });
const SASARAN = 'kantin:uji:1000';

let m;
let penyimpan;
let terkirim; // { kunci, jawab(res), gagal(galat) } per POST
let nomor;

before(async () => {
  m = await muatModulUji({
    hook: 'src/apps/admin-kantin/useMutasiUang.js',
    kunci: 'src/apps/admin-kantin/kunciKirim.js',
    hasil: 'src/utils/hasilTidakPasti.js',
    rq: '@tanstack/react-query',
    cache: 'src/utils/cacheSesi.js',
    interceptor: 'src/utils/axiosInterceptors.js',
  });
  penyimpan = m.hasil.penyimpanKunciHasilTidakPasti;
});

beforeEach(() => {
  penyimpan.bersihkan();
  terkirim = [];
  nomor = 0;
  globalThis.__uji = { useMutation: mutasiTiruan };
});

/** Satu pemasangan halaman; `awalan` meniru prop yang menentukan sasaran. */
const pasang = (awalan = 'kantin:uji') => {
  const kejadian = [];
  let kini = awalan;
  let hook;
  const r = renderDangkal(() => {
    hook = m.hook.default({
      jenis: 'topup',
      kirim: ({ idempotency_key: kunci }) => new Promise((jawab, gagal) => { terkirim.push({ kunci, jawab, gagal }); }),
      sasaranDari: ({ nominal }) => `${kini}:${nominal}`,
      onBerhasil: (_res, { sudahTercatat }) => kejadian.push(sudahTercatat ? 'sudah tercatat' : 'berhasil'),
      onTidakBerjalan: () => kejadian.push('tidak berjalan'),
      onGagal: (_galat, { belumPasti }) => kejadian.push(belumPasti ? 'belum pasti' : 'ditolak'),
    });
    return null;
  });
  return {
    kejadian,
    hook: () => { r.render(); return hook; },
    kirim: async (nominal = 1000) => {
      nomor += 1;
      hook.ajukan({ nominal, idempotency_key: `k-${nomor}` });
      await tunggu();
    },
    gantiProp: (baru) => { kini = baru; r.render(); },
    tinggalkan: r.bongkar,
  };
};
const berhasil = (ulang = false, kode = undefined) => ({
  data: { idempotent_replay: ulang, transaksi: { kode_transaksi: kode } },
});
const jawab = async (i, res) => { terkirim[i].jawab(res); await tunggu(); };
const gagal = async (i, galat) => { terkirim[i].gagal(galat); await tunggu(); };

test('percobaan yang masih berjalan menahan isi yang sama dari halaman baru; 504 sesudahnya mewariskan kuncinya', async () => {
  const lama = pasang();
  await lama.kirim();
  assert.equal(penyimpan.ambil(SASARAN).konteks.kunciIdem, 'k-1', 'kunci sudah tersimpan sebelum ada jawaban');
  assert.equal(penyimpan.ambil(SASARAN).pesan, '', 'kiriman biasa tidak memunculkan peringatan');
  lama.tinggalkan();

  const baru = pasang();
  await baru.kirim();
  assert.equal(terkirim.length, 1);
  assert.match(penyimpan.ambil(SASARAN).pesan, /masih menunggu jawaban/);
  await baru.kirim(2000); // isi lain tidak ikut tertahan
  assert.deepEqual(terkirim.map((t) => t.kunci), ['k-1', 'k-3']);
  await jawab(1, berhasil());

  await gagal(0, HTTP(504));
  assert.match(penyimpan.ambil(SASARAN).pesan, /belum pasti/);
  await baru.kirim();
  assert.equal(terkirim[2].kunci, 'k-1');
});

test('berhasil sesudah halaman ditinggalkan: tidak ada yang terkirim sebelum dipilih, dan pilihan baru membawa kunci baru', async () => {
  const lama = pasang();
  await lama.kirim();
  lama.tinggalkan();
  await jawab(0, berhasil(false, 'TRX-1'));
  assert.equal(penyimpan.ambil(SASARAN), null, 'kunci lama tidak diwariskan');

  const baru = pasang();
  await baru.kirim();
  assert.equal(terkirim.length, 1);
  assert.match(baru.hook().pilihan.pesan, /sudah berhasil tadi.*TRX-1/);
  baru.hook().tutupPilihan();
  baru.hook().kirimBaru(); // sudah ditutup: tidak berbuat apa pun
  await tunggu();
  assert.equal(terkirim.length, 1);
  await baru.kirim(2000); // isi lain tidak ditanyakan
  await jawab(1, berhasil());

  await baru.kirim();
  const { kirimBaru } = baru.hook();
  kirimBaru();
  kirimBaru(); // klik ganda
  await tunggu();
  assert.equal(terkirim.length, 3);
  assert.match(terkirim[2].kunci, /^baru-/);
  await jawab(2, berhasil(false, 'TRX-2'));
  await baru.kirim();
  assert.equal(terkirim.length, 3, 'TRX-1 belum pernah terbaca');
  assert.match(baru.hook().pilihan.pesan, /TRX-1/);
  assert.doesNotMatch(baru.hook().pilihan.pesan, /TRX-2/);
});

test('pilihan yang masih terbuka saat akun berganti tidak dapat dikirim, dan catatannya ikut hilang', async () => {
  const lama = pasang();
  await lama.kirim();
  lama.tinggalkan();
  await jawab(0, berhasil());
  const baru = pasang();
  await baru.kirim();
  penyimpan.bersihkan();
  baru.hook().kirimBaru();
  await tunggu();
  assert.equal(terkirim.length, 1);
  await pasang().kirim();
  assert.equal(terkirim.length, 2, 'catatan akun lama tidak ditanyakan kepada akun baru');
});

test('penjaga tidak mengunci selamanya: putus, habis waktu, 401, penolakan, dan berhasil semuanya membuka kiriman berikutnya', async () => {
  const kasus = [
    [{ code: 'ERR_NETWORK' }, true],
    [{ code: 'ECONNABORTED' }, true],
    [HTTP(401), false],
    [HTTP(422), false],
    [null, false],
  ];
  for (const [galat, kunciLama] of kasus) {
    penyimpan.bersihkan();
    terkirim = [];
    const hal = pasang();
    await hal.kirim();
    await (galat ? gagal(0, galat) : jawab(0, berhasil()));
    await hal.kirim();
    assert.equal(terkirim.length, 2, JSON.stringify(galat));
    assert.equal(terkirim[1].kunci === terkirim[0].kunci, kunciLama, JSON.stringify(galat));
  }
});

test('jawaban yang bukan putusan atas kirim ulang mengembalikan kunci dan peringatan semula', async () => {
  const hal = pasang();
  await hal.kirim();
  await gagal(0, HTTP(504));
  const { pesan } = penyimpan.ambil(SASARAN);
  await hal.kirim();
  await pasang().kirim(); // tertahan, pesannya sementara berganti
  await gagal(1, HTTP(429));
  assert.equal(penyimpan.ambil(SASARAN).pesan, pesan);
  await hal.kirim();
  assert.deepEqual(terkirim.map((t) => t.kunci), ['k-1', 'k-1', 'k-1']);
});

test('ganti akun membersihkan penjaga, dan jawaban akun lama tidak menyentuh kiriman akun baru', async () => {
  const lama = pasang();
  await lama.kirim();
  penyimpan.bersihkan();
  const baru = pasang();
  await baru.kirim();
  assert.deepEqual(terkirim.map((t) => t.kunci), ['k-1', 'k-2']);
  await gagal(0, HTTP(504));
  assert.equal(penyimpan.ambil(SASARAN).konteks.kunciIdem, 'k-2');
  assert.deepEqual(lama.kejadian, []);
});

test('jawaban berhasil milik akun lama tidak melepas kunci atau meninggalkan catatan pada akun baru', async () => {
  const lama = pasang();
  await lama.kirim();
  lama.tinggalkan();
  penyimpan.bersihkan();
  const baru = pasang();
  await baru.kirim();
  await jawab(0, berhasil());
  assert.equal(penyimpan.ambil(SASARAN).konteks.kunciIdem, 'k-2');
  await jawab(1, berhasil());
  await baru.kirim();
  assert.equal(terkirim.length, 3);
  assert.deepEqual(lama.kejadian, []);
});

test('jawaban mengenai sasaran saat dikirim walau prop halaman sudah berganti', async () => {
  const hal = pasang();
  await hal.kirim();
  hal.gantiProp('kantin:lain');
  await jawab(0, berhasil());
  assert.equal(penyimpan.ambil(SASARAN), null);
});

// TanStack dan interceptor sungguhan dengan adaptor lokal: token dipilih saat permintaan benar-benar dikirim.
for (const [saat, tundaGiliran] of [['sebelum onMutate', 0], ['sesudah onMutate', 1], ['sesudah kirim dipanggil', null]]) {
  test(`ganti akun ${saat}: kiriman akun lama tidak pernah berangkat dengan token akun baru`, async () => {
    let user = { userId: 'A', accessToken: 'token-A' };
    let dengarkan;
    const qc = new m.rq.QueryClient();
    const lepas = m.cache.pasangPembersihCacheSesi({
      store: { getState: () => ({ user }), subscribe: (fn) => { dengarkan = fn; return () => {}; } },
      queryClient: qc,
    });
    const gantiAkun = () => { user = { userId: 'B', accessToken: 'token-B' }; dengarkan(); };
    const berangkat = [];
    const http = axios.create({
      adapter: async (config) => {
        berangkat.push(config.headers.get('Authorization'));
        return { status: 200, data: { data: {} }, config };
      },
    });
    http.interceptors.request.use(m.interceptor.buatRequestInterceptor({
      getAccessToken: () => user.accessToken, isTokenExpired: () => false, forceLogout: () => assert.fail('bukan kedaluwarsa'),
    }));
    let tugas;
    globalThis.__uji = {
      useMutation: (opsi) => ({ mutate: (v) => { tugas = qc.getMutationCache().build(qc, opsi).execute(v); } }),
    };
    const layar = [];
    let dipanggil = 0;
    let ajukan;
    renderDangkal(() => {
      ({ ajukan } = m.hook.default({
        jenis: 'pencairan',
        sasaranDari: () => SASARAN,
        kirim: (isi, konfigurasi) => {
          dipanggil += 1;
          const janji = http.post('/uji', isi, konfigurasi);
          if (tundaGiliran === null) gantiAkun(); // axios menjalankan interceptor pada giliran berikutnya
          return janji.then((r) => r.data);
        },
        onBerhasil: () => layar.push('berhasil'),
        onGagal: () => layar.push('gagal'),
      }));
      return null;
    });
    try {
      ajukan({ nominal: 1000, idempotency_key: 'k-A' });
      if (tundaGiliran === 0) gantiAkun();
      if (tundaGiliran === 1) queueMicrotask(gantiAkun);
      await tugas.catch(() => {});
      assert.deepEqual(berangkat, []);
      assert.equal(dipanggil, tundaGiliran === null ? 1 : 0);
      assert.deepEqual(layar, []);
      assert.equal(penyimpan.ambil(SASARAN), null, 'kunci akun lama tidak masuk ke sesi baru');

      ajukan({ nominal: 1000, idempotency_key: 'k-B' });
      if (tundaGiliran !== null) {
        await tugas;
        assert.deepEqual(berangkat, ['Bearer token-B'], 'akun baru tetap dapat mengirim');
      }
    } finally {
      await tugas?.catch(() => {});
      lepas();
      qc.clear();
    }
  });
}
