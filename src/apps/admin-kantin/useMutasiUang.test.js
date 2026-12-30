// Penjaga kiriman uang di hook bersama: kunci disimpan sebelum POST dan bertahan saat halaman dipasang ulang.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { mutasiTiruan, tunggu } from './ujiKantin.js';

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
  let ajukan;
  const r = renderDangkal(() => {
    ({ ajukan } = m.hook.default({
      jenis: 'pencairan',
      kirim: ({ idempotency_key: kunci }) => new Promise((jawab, gagal) => { terkirim.push({ kunci, jawab, gagal }); }),
      sasaranDari: ({ nominal }) => `${kini}:${nominal}`,
      onBerhasil: (_res, { sudahTercatat }) => kejadian.push(sudahTercatat ? 'sudah tercatat' : 'berhasil'),
      onTidakBerjalan: () => kejadian.push('tidak berjalan'),
      onGagal: (_galat, { belumPasti }) => kejadian.push(belumPasti ? 'belum pasti' : 'ditolak'),
    }));
    return null;
  });
  return {
    kejadian,
    kirim: async (nominal = 1000) => {
      nomor += 1;
      ajukan({ nominal, idempotency_key: `k-${nomor}` });
      await tunggu();
    },
    gantiProp: (baru) => { kini = baru; r.render(); },
    tinggalkan: r.bongkar,
  };
};
const berhasil = (ulang = false) => ({ data: { idempotent_replay: ulang } });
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

test('berhasil sesudah halaman ditinggalkan: kiriman berikutnya hanya memastikan, baru sesudahnya kunci baru', async () => {
  const lama = pasang();
  await lama.kirim();
  lama.tinggalkan();
  await jawab(0, berhasil());
  assert.match(penyimpan.ambil(SASARAN).pesan, /sudah tercatat saat halaman ditinggalkan/);

  const baru = pasang();
  await baru.kirim();
  assert.equal(terkirim[1].kunci, 'k-1');
  await jawab(1, berhasil(true));
  assert.deepEqual(baru.kejadian, ['sudah tercatat']);
  await baru.kirim();
  assert.equal(terkirim[2].kunci, 'k-3');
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

test('jawaban mengenai sasaran saat dikirim walau prop halaman sudah berganti', async () => {
  const hal = pasang();
  await hal.kirim();
  hal.gantiProp('kantin:lain');
  await jawab(0, berhasil());
  assert.equal(penyimpan.ambil(SASARAN), null);
});
