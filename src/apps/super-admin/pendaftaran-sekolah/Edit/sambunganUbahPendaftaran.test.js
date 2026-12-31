// Sambungan layar ubah pendaftaran sekolah: komponen sungguhan dengan hook tiruan, QueryClient dan penyimpan kunci
// sungguhan. Yang dijaga: data milik sekolah pada URL, apa yang terkirim, konfirmasi, galat, dan cache sesudah simpan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const sekolah = (ubah = {}) => ({
  id: 12, nama: 'MTs Contoh', npsn: '10800012', nama_admin: 'Sari', timezone_sekolah: 'Asia/Jakarta', status_id: 3,
  bentuk_pendidikan_kode: null, BentukPendidikan: null, ...ubah,
});
const gagalHttp = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });

let m;
let klien;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahEdit.jsx',
      form: 'src/apps/super-admin/pendaftaran-sekolah/Edit/PendaftaranEditForm.jsx',
      panelGalat: 'src/apps/super-admin/pendaftaran-sekolah/Edit/PanelGalatSimpan.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$':
          'export default { get: (...a) => globalThis.__klien.get(...a), put: (...a) => globalThis.__klien.put(...a) };',
      },
    },
  );
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  klien = { dipanggil: [] };
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  globalThis.__klien = {
    get: async (url) => { klien.dipanggil.push(url); return { data: sekolah() }; },
    put: async () => assert.fail('PUT tak terduga'),
  };
});

/** Halaman untuk satu id pada URL. Hasil kueri detail diatur uji, seperti yang akan dilaporkan TanStack. */
function pasangHalaman(idUrl, { dataCache } = {}) {
  const kueri = { data: dataCache, status: dataCache ? 'success' : 'pending', fetchStatus: 'fetching', error: null };
  const tercatat = { opsi: null };
  let jumlah = dataCache ? 1 : 0;
  globalThis.__uji = {
    params: { id: idUrl },
    queryClient: { getQueryState: () => ({ dataUpdateCount: jumlah }) },
    useQuery: (opsi) => {
      tercatat.opsi = opsi;
      return { ...kueri, dataUpdatedAt: jumlah, refetch: () => {} };
    },
  };
  // Komponen luar hanya memberi `key` per id; isi halaman dijalankan terpisah.
  const luar = renderDangkal(m.halaman.default, {}).render();
  const dalam = renderDangkal(luar.type, luar.props);
  return {
    kunciElemen: luar.key,
    opsi: () => tercatat.opsi,
    pohon: () => dalam.render(),
    form: () => cariNama(dalam.render(), 'PendaftaranEditForm'),
    tunggu: () => cariNama(dalam.render(), 'TungguPotretFormEdit')?.props ?? null,
    datang(data) {
      Object.assign(kueri, { data, status: 'success', fetchStatus: 'idle', error: null });
      jumlah += 1;
      dalam.render();
    },
    gagal(galat) {
      Object.assign(kueri, { status: 'error', fetchStatus: 'idle', error: galat });
      dalam.render();
    },
  };
}

describe('data layar milik sekolah pada URL', () => {
  it('kueri detail beralamat id pada URL dan layar diganti utuh saat id berganti', async () => {
    const h = pasangHalaman('12');
    assert.equal(h.kunciElemen, '12');
    assert.deepEqual(h.opsi().queryKey, ['pendaftaran-sekolah-detail', '12']);
    await h.opsi().queryFn();
    assert.deepEqual(klien.dipanggil, ['/api/v1/super-admin/pendaftaran/12']);
  });

  it('data lama di cache tidak dipakai; formulir baru ada sesudah data segar', () => {
    const h = pasangHalaman('12', { dataCache: sekolah({ nama: 'Nama Basi' }) });
    assert.equal(h.form(), null);
    assert.equal(h.tunggu().status, 'memuat');
    h.datang(sekolah());
    assert.equal(h.form().props.awal.nama, 'MTs Contoh');
    assert.equal(h.form().props.id, '12');
  });

  it('data sekolah lain tidak pernah menjadi isi formulir', async () => {
    const h = pasangHalaman('12');
    globalThis.__klien.get = async () => ({ data: sekolah({ id: 7 }) });
    await assert.rejects(h.opsi().queryFn());
    h.datang(sekolah({ id: 7 }));
    assert.equal(h.form(), null);
  });

  it('404: tanpa formulir, pesan tetap, dan tidak diulang otomatis', async () => {
    const h = pasangHalaman('99');
    globalThis.__klien.get = async () => { throw gagalHttp(404, { msg: 'Sekolah tidak ditemukan' }); };
    const galat = await h.opsi().queryFn().catch((e) => e);
    assert.equal(galat.pesanPengguna, 'Sekolah tidak ditemukan.');
    assert.equal(h.opsi().retry(0, galat), false);
    h.gagal(galat);
    assert.equal(h.form(), null);
    assert.equal(h.tunggu().status, 'galat');
  });
});

const STATUS = [{ id: 1, status_pendaftaran: 'Submitted' }, { id: 3, status_pendaftaran: 'Approved' }];
const BENTUK = [
  { kode: 'MTs', nama: 'Madrasah Tsanawiyah', jenjang: 'SMP', naungan: 'Kementerian Agama' },
  { kode: 'SMK', nama: 'Sekolah Menengah Kejuruan', jenjang: 'SMA', naungan: 'Kementerian Pendidikan' },
];
const peristiwa = { preventDefault: () => {} };

/** Formulir ubah dengan mutasi tiruan yang mencatat kiriman. `server` meniru isi cache detail sesudah muat ulang. */
function pasangForm(awal = sekolah()) {
  const keadaan = { opsi: null, kiriman: [], server: awal, aksi: [] };
  globalThis.__uji = {
    dispatch: (aksi) => keadaan.aksi.push(aksi),
    queryClient: qc,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'statusPendaftaran') return { data: STATUS };
      if (opsi.queryKey[0] === 'bentukPendidikanDropdown') return { data: BENTUK };
      return { data: keadaan.server };
    },
    useMutation: (opsi) => {
      keadaan.opsi = opsi;
      return { mutate: (isi) => keadaan.kiriman.push(isi), isPending: false };
    },
    state: { user: { userId: 1 } },
  };
  const r = renderDangkal(m.form.default, { id: String(awal.id), awal });
  const pohon = () => r.render();
  // CustomSelect ditiruan harness sebagai fungsi bernama CustomSelect; nama tampilannya bukan nama tipe, jadi dibaca dari type.name.
  const isian = (nama) => cariSemua(pohon(), (el) => el.type?.name === 'CustomSelect' && el.props.name === nama)[0].props;
  const form = {
    keadaan,
    pohon,
    isian,
    teks: () => teksPohon(pohon()),
    pilih: (nama, value) => { isian(nama).onChange({ target: { name: nama, value } }); },
    // `Button` langsung: `SubmitButton` bersama tidak meneruskan `disabled`.
    simpanMati: () => cariSemua(pohon(), (el, n) => n === 'Button' && el.props.type === 'submit')[0].props.disabled,
    simpan: () => cariSemua(pohon(), (el) => el.props.component === 'form')[0].props.onSubmit(peristiwa),
    dialog: () => cariNama(pohon(), 'DialogUbahBentuk')?.props ?? null,
    panel: () => cariNama(pohon(), 'PanelHasilTidakPasti').props,
    galat: () => cariNama(pohon(), 'PanelGalatSimpan')?.props.galat ?? null,
    /** Menjalankan kiriman terakhir seperti TanStack: mutationFn, onSuccess atau onError, lalu onSettled. */
    async jalankan() {
      pohon();
      const isi = keadaan.kiriman.at(-1);
      const konteks = keadaan.opsi.onMutate(isi);
      try {
        const hasil = await keadaan.opsi.mutationFn(isi);
        await keadaan.opsi.onSuccess(hasil, isi, konteks);
      } catch (err) {
        await keadaan.opsi.onError(err, isi, konteks);
      }
      keadaan.opsi.onSettled?.();
    },
    /** Menjalankan mutationFn atas kiriman terakhir dan mengembalikan badan PUT. */
    async badan() {
      const dikirim = [];
      globalThis.__klien.put = async (url, isi) => { dikirim.push([url, isi]); return { data: { msg: 'ok', data: { id: awal.id } } }; };
      await keadaan.opsi.mutationFn(keadaan.kiriman.at(-1));
      return dikirim[0];
    },
  };
  return form;
}

describe('isian dan kiriman', () => {
  it('nama dan NPSN sekolah tampil, bentuk kosong dinyatakan jelas, Simpan mati', () => {
    const f = pasangForm();
    assert.match(f.teks(), /MTs Contoh/);
    assert.match(f.teks(), /10800012/);
    assert.match(f.teks(), /Tersimpan: belum diisi; fitur tambahan tidak dapat dinyalakan/);
    assert.equal(f.isian('bentuk_pendidikan_kode').value, '');
    assert.equal(f.simpanMati(), true);
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 0);
  });

  it('bentuk tersimpan menjadi isi awal', () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    assert.equal(f.isian('bentuk_pendidikan_kode').value, 'MTs');
    assert.equal(f.isian('status_id').value, 3);
    assert.doesNotMatch(f.teks(), /belum diisi/i);
  });

  it('hanya status yang berubah: hanya status_id terkirim, tanpa konfirmasi', async () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    f.pilih('status_id', 1);
    f.simpan();
    assert.equal(f.dialog(), null);
    assert.deepEqual(await f.badan(), ['/api/v1/super-admin/pendaftaran/12', { status_id: 1 }]);
  });

  it('hanya bentuk yang berubah: konfirmasi menyebut sekolah, bentuk lama dan baru, lalu hanya bentuk terkirim', async () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'SMK' }));
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 0);
    const { namaSekolah, bentukLama, bentukBaru, onKonfirmasi } = f.dialog();
    assert.deepEqual([namaSekolah, bentukLama, bentukBaru], [
      'MTs Contoh', 'Sekolah Menengah Kejuruan (SMK)', 'Madrasah Tsanawiyah (MTs)',
    ]);
    onKonfirmasi();
    assert.equal(f.dialog(), null);
    assert.deepEqual((await f.badan())[1], { bentuk_pendidikan_kode: 'MTs' });
  });

  it('bentuk pertama kali: bentuk lama disebut belum diisi; batal tidak mengirim', () => {
    const f = pasangForm();
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    assert.equal(f.dialog().bentukLama, 'Belum diisi');
    f.dialog().onBatal();
    assert.equal(f.dialog(), null);
    assert.equal(f.keadaan.kiriman.length, 0);
  });

  it('status dan bentuk berubah: keduanya terkirim', async () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    f.dialog().onKonfirmasi();
    assert.deepEqual((await f.badan())[1], { status_id: 1, bentuk_pendidikan_kode: 'MTs' });
  });

  it('kembali ke nilai tersimpan mematikan Simpan', () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    f.pilih('bentuk_pendidikan_kode', 'SMK');
    assert.equal(f.simpanMati(), false);
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    assert.equal(f.simpanMati(), true);
  });

  it('bidang yang tidak disentuh mengikuti nilai server terbaru dan tidak ikut terkirim', async () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    f.keadaan.server = sekolah({ bentuk_pendidikan_kode: 'MTs' });
    assert.equal(f.isian('bentuk_pendidikan_kode').value, 'MTs');
    f.simpan();
    assert.deepEqual((await f.badan())[1], { status_id: 1 });
  });
});

const MSG_BENTROK = 'Bentuk pendidikan MTs tidak mendukung fitur yang sedang aktif: jurusan_kompetensi, sga. Nonaktifkan fitur itu lebih dulu.';

const tolak = (status, data) => { globalThis.__klien.put = async () => { throw gagalHttp(status, data); }; };

function kirimStatus(f) {
  f.pilih('status_id', 1);
  f.simpan();
  return f.jalankan();
}

describe('galat dan kunci kirim', () => {
  it('409 bentrok fitur menetap dengan pesan, daftar fitur, dan bentuk yang diminta', async () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'SMK' }));
    tolak(409, { msg: MSG_BENTROK, kode: 'BENTUK_PENDIDIKAN_BENTROK_FITUR', fitur_bentrok: ['jurusan_kompetensi', 'sga'] });
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    f.dialog().onKonfirmasi();
    await f.jalankan();
    assert.deepEqual(f.galat(), {
      pesan: MSG_BENTROK, bentrok: { fitur: ['jurusan_kompetensi', 'sga'], bentuk: 'Madrasah Tsanawiyah (MTs)' },
    });
    // Isian tidak dibuang: sesudah fitur dimatikan, simpan dapat ditekan lagi.
    assert.equal(f.isian('bentuk_pendidikan_kode').value, 'MTs');
    assert.equal(f.simpanMati(), false);
  });

  it('panel bentrok memuat langkah dan tautan ke Fitur Tambahan Sekolah; yang bergantung disebut lebih dulu', () => {
    const r = renderDangkal(m.panelGalat.default, {
      galat: { pesan: MSG_BENTROK, bentrok: { fitur: ['jurusan_kompetensi', 'sga'], bentuk: 'MTs' } },
      onTutup: () => {},
    });
    const pohon = r.render();
    const semua = cariSemua(pohon, () => true).map((el) => teksPohon(el)).join('\n');
    assert.match(semua, /tidak mendukung fitur/);
    assert.ok(semua.indexOf('Sga (sga)') < semua.indexOf('Jurusan Kompetensi (jurusan_kompetensi)'));
    assert.match(semua, /jangan matikan fitur/);
    assert.match(semua, /Matikan hanya fitur yang disebut/);
    assert.match(semua, /Jangan mengganti bentuk sementara/);
    assert.doesNotMatch(semua, /\bAnda\b|siswa/i);
    assert.equal(cariSemua(pohon, (el) => el.props.href === '/dashboard/super-admin/fitur-tambahan').length, 1);
  });

  for (const [status, kode, msg] of [
    [422, 'BENTUK_PENDIDIKAN_TIDAK_VALID', 'Bentuk pendidikan harus salah satu dari: SD, MI'],
    [409, 'SEKOLAH_MANDIRI', 'Sekolah ini berjenis LAD mandiri dan tidak memakai pendaftaran sekolah.'],
    [422, 'STATUS_PENDAFTARAN_TIDAK_VALID', 'Status pendaftaran tidak terdaftar.'],
  ]) {
    it(`${kode}: pesan server menetap sampai ditutup atau dikirim lagi`, async () => {
      const f = pasangForm();
      tolak(status, { msg, kode });
      await kirimStatus(f);
      assert.deepEqual(f.galat(), { pesan: msg, bentrok: null });
      assert.equal(f.panel().entri, null);
      f.simpan();
      assert.equal(f.galat(), null);
    });
  }

  it('dua kali simpan atau konfirmasi dalam satu tik hanya mengirim sekali', () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    const kirim = cariSemua(f.pohon(), (el) => el.props.component === 'form')[0].props.onSubmit;
    kirim(peristiwa);
    kirim(peristiwa);
    assert.equal(f.keadaan.kiriman.length, 1);

    const g = pasangForm();
    g.pilih('bentuk_pendidikan_kode', 'MTs');
    g.simpan();
    const { onKonfirmasi } = g.dialog();
    onKonfirmasi();
    onKonfirmasi();
    assert.equal(g.keadaan.kiriman.length, 1);
  });

  it('putus jaringan: terkunci tanpa kirim ulang; terbuka sesudah muat ulang, dan yang sudah tersimpan tidak dikirim lagi', async () => {
    const f = pasangForm();
    const lepas = new QueryObserver(qc, {
      queryKey: ['pendaftaran-sekolah-detail', '12'],
      queryFn: async () => { f.keadaan.server = sekolah({ status_id: 1 }); return f.keadaan.server; },
      initialData: sekolah(),
      staleTime: Infinity,
    }).subscribe(() => {});
    globalThis.__klien.put = async () => { throw new Error('Network Error'); };
    await kirimStatus(f);
    assert.equal(f.keadaan.opsi.networkMode, 'always');
    assert.equal(f.keadaan.opsi.retry, false);
    assert.match(f.panel().entri.pesan, /belum dapat dipastikan/);
    assert.equal(f.simpanMati(), true);
    assert.equal(f.isian('status_id').disabled, true);
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 1);

    await f.panel().onMuatUlang();
    assert.equal(f.panel().entri, null);
    assert.equal(f.simpanMati(), true);
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 1);
    lepas();
  });

  it('200 tanpa data sekolah ini dianggap belum pasti', async () => {
    const f = pasangForm();
    globalThis.__klien.put = async () => ({ data: '<html>portal</html>' });
    await kirimStatus(f);
    assert.match(f.panel().entri.pesan, /belum dapat dipastikan/);
  });

  it('sesudah berhasil, formulir terkunci', async () => {
    const f = pasangForm();
    globalThis.__klien.put = async () => ({ data: { msg: 'Berhasil diperbarui', data: { id: 12 } } });
    await kirimStatus(f);
    assert.equal(f.simpanMati(), true);
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 1);
  });
});

describe('data server berganti selagi dialog terbuka', () => {
  const bukaDialog = (f) => {
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    assert.notEqual(f.dialog(), null);
  };

  it('bentuk berganti: konfirmasi dibuang, pengguna diberi tahu, tanpa kiriman; Simpan membuka konfirmasi baru', () => {
    const f = pasangForm();
    bukaDialog(f);
    f.keadaan.server = sekolah({ bentuk_pendidikan_kode: 'SMK' });
    assert.equal(f.dialog(), null);
    assert.match(f.teks(), /Data server berubah/);
    assert.match(f.teks(), /tekan Simpan lagi/);
    assert.equal(f.keadaan.kiriman.length, 0);
    assert.equal(f.simpanMati(), false);
    f.simpan();
    assert.equal(f.dialog().bentukLama, 'Sekolah Menengah Kejuruan (SMK)');
    assert.doesNotMatch(f.teks(), /Data server berubah/);
    f.dialog().onKonfirmasi();
    assert.equal(f.keadaan.kiriman.length, 1);
  });

  it('nilai server kembali ke semula sesudah dibatalkan: dialog lama tidak muncul lagi sendiri', () => {
    const f = pasangForm();
    bukaDialog(f);
    f.keadaan.server = sekolah({ bentuk_pendidikan_kode: 'SMK' });
    f.pohon();
    f.keadaan.server = sekolah();
    assert.equal(f.dialog(), null);
  });

  it('bentuk server sudah sama dengan pilihan: dinyatakan tidak ada yang perlu disimpan', () => {
    const f = pasangForm();
    bukaDialog(f);
    f.keadaan.server = sekolah({ bentuk_pendidikan_kode: 'MTs' });
    assert.equal(f.dialog(), null);
    assert.match(f.teks(), /Data server berubah/);
    assert.match(f.teks(), /tidak ada yang perlu disimpan/);
    assert.equal(f.simpanMati(), true);
  });

  it('status berganti saat kiriman memuat status: konfirmasi dibuang', () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    bukaDialog(f);
    f.keadaan.server = sekolah({ status_id: 2 });
    assert.equal(f.dialog(), null);
    assert.match(f.teks(), /Data server berubah/);
    assert.equal(f.keadaan.kiriman.length, 0);
  });

  it('status berganti saat kiriman tidak memuat status: konfirmasi tetap berlaku', () => {
    const f = pasangForm();
    bukaDialog(f);
    f.keadaan.server = sekolah({ status_id: 1 });
    assert.notEqual(f.dialog(), null);
    assert.doesNotMatch(f.teks(), /Data server berubah/);
  });
});

describe('keterangan nilai tersimpan', () => {
  it('pilihan belum disimpan: nilai tersimpan tetap disebut, disertai ajakan menekan Simpan', () => {
    const f = pasangForm();
    assert.match(f.teks(), /Tersimpan: belum diisi; fitur tambahan tidak dapat dinyalakan/);
    assert.doesNotMatch(f.teks(), /belum disimpan/);
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    assert.match(f.teks(), /Tersimpan: belum diisi.*Pilihan belum disimpan; tekan Simpan/);

    const g = pasangForm(sekolah({ bentuk_pendidikan_kode: 'SMK' }));
    g.pilih('bentuk_pendidikan_kode', 'MTs');
    assert.match(g.teks(), /Tersimpan: Sekolah Menengah Kejuruan \(SMK\).*Pilihan belum disimpan; tekan Simpan/);
  });

  it('sesudah berhasil, nilai lama tidak disebut tersimpan', async () => {
    const f = pasangForm();
    globalThis.__klien.put = async () => ({ data: { msg: 'ok', data: { id: 12 } } });
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    f.dialog().onKonfirmasi();
    await f.jalankan();
    assert.doesNotMatch(f.teks(), /Tersimpan:|belum disimpan/);
  });
});

describe('403, 404, dan 5xx', () => {
  it('GET detail 403: teks sendiri tanpa sapaan, dan tidak diulang otomatis', async () => {
    const h = pasangHalaman('12');
    globalThis.__klien.get = async () => {
      throw gagalHttp(403, { msg: 'Forbidden: Anda tidak memiliki akses yang diperlukan' });
    };
    const galat = await h.opsi().queryFn().catch((e) => e);
    assert.equal(galat.pesanPengguna, 'Hanya akun super admin yang dapat mengubah pendaftaran sekolah.');
    assert.equal(h.opsi().retry(0, galat), false);
  });

  for (const [status, msg, pesan] of [
    [403, 'Forbidden: Anda tidak memiliki akses yang diperlukan',
      'Hanya akun super admin yang dapat mengubah pendaftaran sekolah.'],
    [404, 'Sekolah tidak ditemukan', 'Sekolah tidak ditemukan'],
  ]) {
    it(`PUT ${status}: galat menetap tanpa mengunci formulir`, async () => {
      const f = pasangForm();
      tolak(status, { msg });
      await kirimStatus(f);
      assert.deepEqual(f.galat(), { pesan, bentrok: null });
      assert.equal(f.panel().entri, null);
      assert.equal(f.simpanMati(), false);
    });
  }

  for (const status of [500, 502]) {
    it(`PUT ${status}: hasil belum pasti, formulir terkunci, tanpa kirim ulang`, async () => {
      const f = pasangForm();
      tolak(status, { msg: 'Internal Server Error' });
      await kirimStatus(f);
      assert.match(f.panel().entri.pesan, /belum dapat dipastikan/);
      assert.equal(f.galat(), null);
      assert.equal(f.simpanMati(), true);
      f.simpan();
      assert.equal(f.keadaan.kiriman.length, 1);
    });
  }
});

describe('sesudah berhasil tidak ada daftar lama', () => {
  const isiCache = () => {
    qc.setQueryData(['fitur-tambahan-sekolah-list'], [{ id: 12, bentuk_pendidikan: null }]);
    qc.setQueryData(['fitur-sekolah', 12], { data: [] });
  };
  const cacheFitur = () => [qc.getQueryData(['fitur-tambahan-sekolah-list']), qc.getQueryData(['fitur-sekolah', 12])];
  const daftarDikosongkanLaluDimuat = (aksi) => {
    assert.deepEqual(aksi[0], { type: 'pendaftaranSekolah/getPendaftaranSekolah', payload: [] });
    assert.equal(typeof aksi[1], 'function');
  };

  it('berhasil: cache fitur tambahan dibuang, daftar pendaftaran dikosongkan lalu dimuat ulang', async () => {
    const f = pasangForm();
    isiCache();
    globalThis.__klien.put = async () => ({ data: { msg: 'ok', data: { id: 12 } } });
    await kirimStatus(f);
    assert.deepEqual(cacheFitur(), [undefined, undefined]);
    daftarDikosongkanLaluDimuat(f.keadaan.aksi);
  });

  it('hasil belum pasti: daftar juga dianggap usang', async () => {
    const f = pasangForm();
    isiCache();
    globalThis.__klien.put = async () => { throw new Error('Network Error'); };
    await kirimStatus(f);
    assert.deepEqual(cacheFitur(), [undefined, undefined]);
    daftarDikosongkanLaluDimuat(f.keadaan.aksi);
  });

  it('ditolak server: tidak ada yang dibuang', async () => {
    const f = pasangForm();
    isiCache();
    tolak(422, { msg: 'Status pendaftaran tidak terdaftar.', kode: 'STATUS_PENDAFTARAN_TIDAK_VALID' });
    await kirimStatus(f);
    assert.notEqual(cacheFitur()[0], undefined);
    assert.equal(f.keadaan.aksi.length, 0);
  });
});
