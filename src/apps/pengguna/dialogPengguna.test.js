// Dialog "Ubah Pengguna" dan "Atur Ulang Sandi". Tanpa useMutation: `__uji` sengaja tidak menyediakannya, jadi
// dialog yang memakainya gagal di sini (variabel mutasi berisi sandi tidak boleh tertinggal di cache).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { PESAN_AKUN } from './kontrakPengguna.js';

let m;
before(async () => {
  m = await muatModulUji({
    ubah: 'src/apps/pengguna/DialogUbahPengguna.jsx',
    sandi: 'src/apps/pengguna/DialogAturUlangSandi.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { put: (...a) => globalThis.__uji.api.put(...a), post: (...a) => globalThis.__uji.api.post(...a) };',
    },
  });
});

const BUDI = Object.freeze({ userId: 17, name: 'Budi Santoso', email: 'budi@sekolah.sch.id' });
const SITI = Object.freeze({ userId: 18, name: 'Siti Aminah', email: 'siti@sekolah.sch.id' });
const galat = (status, data) => ({ message: 'Request failed', response: { status, data } });

/** Server tiruan: tiap panggilan dicatat; `jawab` menentukan hasilnya. */
const server = (jawab = async () => ({ data: {} })) => {
  const terkirim = [];
  const panggil = (metode) => (url, badan) => {
    terkirim.push({ metode, url, badan });
    return jawab(url, badan);
  };
  globalThis.__uji = { api: { put: panggil('put'), post: panggil('post') } };
  return terkirim;
};

const form = (pohon) => cariSemua(pohon, (el) => el.props.component === 'form')[0];
const kirim = (layar) => form(layar.render()).props.onSubmit({ preventDefault: () => {} });
const pesanGalat = (pohon) => teksPohon(cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'error')[0] ?? null);

const bukaUbah = (sasaran = BUDI) => {
  const catatan = { tutup: 0, berhasil: [] };
  const layar = renderDangkal(m.ubah.default, {
    sasaran, onTutup: () => { catatan.tutup += 1; }, onBerhasil: (pesan) => catatan.berhasil.push(pesan),
  });
  const isian = () => cariSemua(layar.render(), (el) => String(el.props.id).startsWith('ubah-pengguna-') && Boolean(el.props.onChange));
  const nilai = () => Object.fromEntries(isian().map((el) => [el.props.name, el.props.value]));
  const isi = (name, value) => isian().find((el) => el.props.name === name).props.onChange({ target: { name, value } });
  return { layar, catatan, nilai, isi };
};

describe('dialog Ubah Pengguna', () => {
  it('isian diisi dari akun sasaran dan tidak punya kolom sandi', () => {
    server();
    const d = bukaUbah();
    assert.deepEqual(d.nilai(), { name: 'Budi Santoso', email: 'budi@sekolah.sch.id' });
    assert.equal(cariNama(d.layar.render(), 'KolomSandi'), null);
  });

  it('mengirim PUT berisi nama dan email saja, lalu memberi tahu induk', async () => {
    const terkirim = server(async () => ({ data: { message: 'User Budi Santoso berhasil diperbarui' } }));
    const d = bukaUbah();
    d.isi('email', 'baru@sekolah.sch.id');
    await kirim(d.layar);
    assert.deepEqual(terkirim, [{
      metode: 'put', url: '/api/v1/admin-sekolah/users/17', badan: { name: 'Budi Santoso', email: 'baru@sekolah.sch.id' },
    }]);
    assert.deepEqual(d.catatan.berhasil, ['User Budi Santoso berhasil diperbarui']);
  });

  it('galat server tampil apa adanya dan isian dipertahankan', async () => {
    for (const [data, teks] of [
      [{ msg: 'Format email tidak valid' }, 'Format email tidak valid'],
      [{ message: 'Email sudah digunakan oleh pengguna lain' }, 'Email sudah digunakan oleh pengguna lain'],
      [{ errors: ['Nama salah', 'Email salah'] }, 'Nama salah, Email salah'],
    ]) {
      server(async () => { throw galat(400, data); });
      const d = bukaUbah();
      d.isi('name', 'Bud');
      await kirim(d.layar);
      assert.equal(pesanGalat(d.layar.render()), teks);
      assert.equal(d.nilai().name, 'Bud');
      assert.deepEqual(d.catatan.berhasil, []);
    }
  });

  it('tidak bisa terkirim ganda dan tidak bisa ditutup selama mengirim', async () => {
    let selesai;
    const terkirim = server(() => new Promise((ok) => { selesai = ok; }));
    const d = bukaUbah();
    const pertama = kirim(d.layar);
    kirim(d.layar);
    cariNama(d.layar.render(), 'Dialog').props.onClose();
    assert.equal(terkirim.length, 1);
    assert.equal(d.catatan.tutup, 0);
    selesai({ data: {} });
    await pertama;
    assert.equal(d.catatan.berhasil.length, 1);
  });

  it('akun sasaran berganti: isian dan galat mengikuti akun baru', async () => {
    server(async () => { throw galat(400, { msg: 'salah' }); });
    const d = bukaUbah();
    await kirim(d.layar);
    d.layar.render({ sasaran: SITI, onTutup: () => {}, onBerhasil: () => {} });
    assert.deepEqual(d.nilai(), { name: 'Siti Aminah', email: 'siti@sekolah.sch.id' });
    assert.equal(pesanGalat(d.layar.render()), '');
  });

  it('tertutup bila tidak ada sasaran', () => {
    server();
    assert.equal(cariNama(bukaUbah(null).layar.render(), 'Dialog').props.open, false);
  });
});

const bukaSandi = (sasaran = BUDI) => {
  const catatan = { tutup: 0, berhasil: [] };
  const props = (s) => ({
    terbuka: Boolean(s),
    sasaran: s,
    jalur: s ? `/api/v1/admin-sekolah/users/${s.userId}/sandi` : null,
    onTutup: () => { catatan.tutup += 1; },
    onBerhasil: (pesan) => catatan.berhasil.push(pesan),
  });
  const layar = renderDangkal(m.sandi.default, props(sasaran));
  const kolom = () => cariSemua(layar.render(), (el, n) => n === 'KolomSandi');
  const nilai = () => kolom().map((el) => el.props.value);
  const isi = (sandi, konfirmasi = sandi) => {
    kolom()[0].props.onChange({ target: { value: sandi } });
    kolom()[1].props.onChange({ target: { value: konfirmasi } });
  };
  return { layar, catatan, kolom, nilai, isi, ganti: (s) => layar.render(props(s)) };
};

describe('dialog Atur Ulang Sandi', () => {
  it('dua isian sandi ber-autoComplete new-password, dan konfirmasi menyebut keluar dari semua perangkat', () => {
    server();
    const d = bukaSandi();
    assert.deepEqual(d.kolom().map((el) => el.props.autoComplete), ['new-password', 'new-password']);
    assert.match(teksPohon(d.layar.render()), /keluar dari semua perangkat/);
  });

  it('isian username tersembunyi berisi email sasaran, mendahului isian sandi', () => {
    server();
    const d = bukaSandi();
    const username = () => cariSemua(d.layar.render(), (el) => el.props.autoComplete === 'username');
    const [isian] = username();
    assert.ok(isian, 'isian username harus ada');
    assert.equal(isian.type, 'input');
    assert.equal(isian.props.value, BUDI.email);
    assert.equal(isian.props.readOnly, true);
    // `hidden` = display:none: tidak terlihat, tidak bisa difokus, tidak dibaca pembaca layar.
    assert.equal(isian.props.hidden, true);
    const urutan = cariSemua(form(d.layar.render()), (el) => Boolean(el.props.autoComplete)).map((el) => el.props.autoComplete);
    assert.deepEqual(urutan, ['username', 'new-password', 'new-password']);

    d.ganti(SITI);
    assert.equal(username()[0].props.value, SITI.email);
    d.ganti(null);
    assert.equal(username().length, 0);
  });

  it('syarat sandi dicek sebelum mengirim, batas 72 dihitung byte', async () => {
    for (const [sandi, konfirmasi, pola] of [
      ['abc1', 'abc1', /minimal 8/],
      ['abcdefgh', 'abcdefgh', /huruf dan angka/],
      ['12345678', '12345678', /huruf dan angka/],
      [`${'é'.repeat(36)}1`, `${'é'.repeat(36)}1`, /terlalu panjang/],
      ['Rahasia123', 'Rahasia124', /Konfirmasi/],
    ]) {
      const terkirim = server();
      const d = bukaSandi();
      d.isi(sandi, konfirmasi);
      await kirim(d.layar);
      assert.match(pesanGalat(d.layar.render()), pola);
      assert.equal(terkirim.length, 0);
    }
  });

  it('sukses: POST sandi_baru, isian dikosongkan, pesan menyebut semua perangkat tanpa memuat sandi', async () => {
    const terkirim = server();
    const d = bukaSandi();
    d.isi('Rahasia123');
    await kirim(d.layar);
    assert.deepEqual(terkirim, [{ metode: 'post', url: '/api/v1/admin-sekolah/users/17/sandi', badan: { sandi_baru: 'Rahasia123' } }]);
    assert.deepEqual(d.nilai(), ['', '']);
    assert.equal(d.catatan.berhasil.length, 1);
    assert.match(d.catatan.berhasil[0], /semua perangkat/);
    assert.doesNotMatch(d.catatan.berhasil[0], /Rahasia123/);
  });

  it('sukses dengan peringatan server: dialog tetap terbuka menampilkannya, isian hilang', async () => {
    server(async () => ({ data: { peringatan: 'Sesi lama belum berhasil dicabut.' } }));
    const d = bukaSandi();
    d.isi('Rahasia123');
    await kirim(d.layar);
    const peringatan = cariSemua(d.layar.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning')[0];
    assert.equal(teksPohon(peringatan), 'Sesi lama belum berhasil dicabut.');
    assert.equal(d.kolom().length, 0);
    assert.equal(d.catatan.berhasil.length, 0);
  });

  it('galat server tampil; 404 tanpa msg diberi pesan jelas', async () => {
    for (const [status, data, teks] of [
      [409, { kode: 'AKUN_LINTAS_SEKOLAH', msg: 'Akun lintas sekolah.' }, 'Akun lintas sekolah.'],
      [400, { kode: 'PAKAI_GANTI_SANDI', msg: 'Pakai Ganti Password.' }, 'Pakai Ganti Password.'],
      [404, { error: 'Endpoint not found' }, PESAN_AKUN.SANDI_BELUM_TERSEDIA],
    ]) {
      server(async () => { throw galat(status, data); });
      const d = bukaSandi();
      d.isi('Rahasia123');
      await kirim(d.layar);
      assert.equal(pesanGalat(d.layar.render()), teks);
      assert.equal(d.catatan.berhasil.length, 0);
    }
  });

  it('isian dikosongkan saat dialog ditutup', () => {
    server();
    const d = bukaSandi();
    d.isi('Rahasia123');
    cariNama(d.layar.render(), 'Dialog').props.onClose();
    assert.equal(d.catatan.tutup, 1);
    assert.deepEqual(d.nilai(), ['', '']);
  });

  it('isian dikosongkan saat akun sasaran berganti atau induk menutup', () => {
    server();
    const d = bukaSandi();
    d.isi('Rahasia123');
    d.ganti(SITI);
    assert.deepEqual(d.nilai(), ['', '']);
    d.isi('Rahasia456');
    d.ganti(null);
    d.ganti(SITI);
    assert.deepEqual(d.nilai(), ['', '']);
  });

  it('tidak bisa terkirim ganda dan tidak bisa ditutup selama mengirim', async () => {
    let selesai;
    const terkirim = server(() => new Promise((ok) => { selesai = ok; }));
    const d = bukaSandi();
    d.isi('Rahasia123');
    const pertama = kirim(d.layar);
    kirim(d.layar);
    cariNama(d.layar.render(), 'Dialog').props.onClose();
    assert.equal(terkirim.length, 1);
    assert.equal(d.catatan.tutup, 0);
    selesai({ data: {} });
    await pertama;
  });

  it('sumber dialog tidak memakai cache kueri, penyimpanan peramban, atau log', () => {
    const kode = readFileSync(new URL('./DialogAturUlangSandi.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(kode, /useMutation|useQuery|localStorage|sessionStorage|indexedDB|console\.|logDev|telemetri/);
  });
});
