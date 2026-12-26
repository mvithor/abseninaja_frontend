// Penjaga jaringan (tanpa peramban), varian tanggal, rencana klik, menu, dan konfigurasi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { polaJalur, rencanaAksi } from './aksi.mjs';
import { Gudang } from './format.mjs';
import { ORIGIN_CORS, alamatPerekam, bolehSoket, pasangJaringan, putuskan, adalahTerputus } from './jaringan.mjs';
import { pilihOpsi } from './jelajah.mjs';
import { bacaArgumen, ceritaPeran, susunPeran } from './konfigurasi.mjs';
import { ambilLangsung, ambilTautanLuar, tanpaProxy } from './rekam.mjs';
import { susulan, tajukUntuk } from './susulan.mjs';
import { layarTurunan, ratakanMenu, susunLayar } from './menu.mjs';
import { buatVarian, daftarTanggal, tautanBerkas, pasanganRentang, varianGagal } from './varian.mjs';

const PORT = { portApi: 5135, portWeb: 5190 };
const API = 'http://localhost:5135/api/v1';

test('hanya GET dan masuk/keluar yang diteruskan', () => {
  assert.equal(putuskan('GET', `${API}/siswa`, PORT), 'rekam');
  assert.equal(putuskan('POST', `${API}/login`, PORT), 'auth');
  assert.equal(putuskan('POST', `${API}/mobile/auth/login`, PORT), 'auth');
  assert.equal(putuskan('DELETE', `${API}/mobile/auth/logout`, PORT), 'auth');
  for (const [m, j] of [['POST', '/absensi'], ['PUT', '/izin/1'], ['PATCH', '/x'], ['DELETE', '/siswa/1'], ['POST', '/whatsapp/logout'],
    ['POST', '/guru/perangkat-ajar/arsip/zip'], ['DELETE', '/login']]) {
    assert.equal(putuskan(m, `${API}${j}`, PORT), 'blokir', `${m} ${j}`);
  }
  assert.equal(putuskan('POST', 'https://contoh.example.com/x', PORT), 'blokir');
  assert.equal(putuskan('GET', 'http://localhost:5190/src/index.jsx', PORT), 'web');
  assert.equal(putuskan('GET', 'http://localhost:5190/api/v1/x', PORT), 'putus');
  assert.equal(putuskan('POST', 'http://localhost:5135/socket.io/?EIO=4', PORT), 'putus');
  assert.equal(putuskan('GET', 'http://localhost:5136/lama/a.pdf', PORT), 'lokal');
  assert.equal(putuskan('GET', 'data:text/plain,a', PORT), 'lanjut');
  for (const luar of ['https://fonts.example.com/a.css', 'http://localhost:4000/api/v1/x', 'http://localhost:5174/a', 'https://localhost:5136/a.pdf']) {
    assert.equal(putuskan('GET', luar, PORT), 'tolak', luar);
  }
  assert.equal(alamatPerekam('http://127.0.0.1:5135/uploads/a.png'), true);
  assert.equal(alamatPerekam('http://localhost.example.com:5136/a'), false);
  assert.equal(alamatPerekam('http://'), false);
});

test('tautan berkas dari data: hanya server perekam yang dihubungi, tanpa mengikuti pengalihan', async () => {
  const diminta = [];
  const context = { request: { get: async (alamat, opsi) => {
    diminta.push([alamat, opsi.maxRedirects]);
    return { status: () => 200, headers: () => ({ 'content-type': 'image/png' }), body: async () => Buffer.from([1]) };
  } } };
  const gudang = new Gudang();
  await ambilTautanLuar({ context, gudang }, ['https://cdn.example.com/logo.png', 'http://localhost:5136/f.png', 'http://localhost:4000/x']);
  assert.deepEqual(diminta, [['http://localhost:5136/f.png', 0]]);
  assert.deepEqual(gudang.ditolak, ['tautan luar tidak diambil: cdn.example.com', 'tautan luar tidak diambil: localhost:4000']);
});

test('host luar dibatalkan tanpa diteruskan; pengalihan tidak sampai ke peramban', async () => {
  const terkirim = [];
  const { keadaan, gudang, kirim } = await penjaga(async (route, opsi) => {
    terkirim.push(opsi.maxRedirects);
    return tiruan(302, {});
  });
  const luar = await kirim('GET', 'https://fonts.example.com/a.css');
  assert.deepEqual(luar, { abort: true });
  assert.deepEqual([...keadaan.hostLuar], ['fonts.example.com']);
  assert.deepEqual(terkirim, []);
  assert.deepEqual(await kirim('GET', `${API}/berkas/1`), { abort: true });
  assert.deepEqual(terkirim, [0]);
  assert.equal(gudang.daftarJawaban().length, 0);
});

test('proxy Vite dibuang, dan jalur yang bisa memakainya diputus', () => {
  const konfigurasi = { server: { port: 1, proxy: { '/api': { target: 'http://localhost:4000' } } } };
  tanpaProxy.config(konfigurasi);
  assert.deepEqual(konfigurasi.server, { port: 1 });
  for (const j of ['/api', '/api?foo=1', '/api/v1/x', '/api-extra/x']) {
    assert.equal(putuskan('GET', `http://localhost:5190${j}`, PORT), 'putus', j);
  }
  assert.equal(putuskan('GET', 'http://localhost:5190/src/apiMobile.js', PORT), 'web');
});

test('soket hanya milik server web perekam', () => {
  assert.equal(bolehSoket(new URL('ws://localhost:5190/?token=a'), 5190), true);
  for (const a of ['ws://192.0.2.1:5190/', 'wss://192.0.2.1:5190/', 'wss://localhost:5190/', 'ws://localhost:5135/socket.io/',
    'ws://localhost:5190/api/x', 'ws://localhost:5190/socket.io/', 'ws://a:b@localhost:5190/']) {
    assert.equal(bolehSoket(new URL(a), 5190), false, a);
  }
});

test('alamat ber-userinfo atau bukan http ditolak; token tidak dikirim ke penyaji berkas', async () => {
  for (const a of ['http://u:p@localhost:5136/f.pdf', 'http://u@localhost:5135/api/v1/x', 'https://localhost:5135/api/v1/x',
    'https://localhost:5190/src/a.js']) {
    assert.equal(putuskan('GET', a, PORT), 'tolak', a);
  }
  assert.equal(alamatPerekam('http://u:p@localhost:5136/f.pdf'), false);
  const terkirim = [];
  const { kirim } = await penjaga(async (route, opsi) => {
    terkirim.push(opsi.headers);
    return tiruan(200, {});
  });
  await kirim('GET', 'http://localhost:5136/a.pdf');
  assert.equal(terkirim[0].authorization, undefined);
});

test('pengambilan langsung tidak mengirim token ke luar server perekam', async () => {
  const diminta = [];
  const context = { request: { get: async (alamat) => {
    diminta.push(alamat);
    return { status: () => 200, headers: () => ({}), body: async () => Buffer.from('{}') };
  } } };
  const alat = { context, gudang: new Gudang(), jaringan: {} };
  const tajuk = { authorization: 'Bearer t' };
  assert.equal(await ambilLangsung(alat, 'http://localhost:5135@evil.example.com/api/v1/x', tajuk), false);
  assert.equal(await ambilLangsung(alat, 'http://localhost:4000/api/v1/x', tajuk), false);
  assert.deepEqual(diminta, []);
  assert.equal(await ambilLangsung(alat, `${API}/siswa`, tajuk), true);
  assert.deepEqual(diminta, [`${API}/siswa`]);
});

/** Konteks tiruan: cukup `route`, `routeWebSocket`, dan `on`. */
async function penjaga(ambil) {
  let tangani;
  const context = { on() {}, routeWebSocket() {}, route: (_, fn) => { tangani = fn; } };
  const gudang = new Gudang({ rahasia: ['Sandi-Uji-1'] });
  const keadaan = await pasangJaringan(context, { ...PORT, gudang, ambil });
  const kirim = async (metode, url, data) => {
    const jejak = {};
    await tangani({
      request: () => ({ method: () => metode, url: () => url, allHeaders: async () => ({ authorization: 'Bearer t', host: 'x' }), postData: () => data }),
      abort: async () => { jejak.abort = true; },
      continue: async () => { jejak.lanjut = true; },
      fulfill: async (o) => { jejak.jawab = o; },
    });
    return jejak;
  };
  return { keadaan, gudang, kirim };
}

const tiruan = (status, badan) => ({
  status: () => status,
  headers: () => ({ 'content-type': 'application/json', 'content-encoding': 'gzip' }),
  body: async () => Buffer.from(JSON.stringify(badan)),
});

test('tulisan dicegat tanpa diteruskan; GET diteruskan dengan Origin yang diizinkan dan direkam', async () => {
  const terkirim = [];
  const { keadaan, gudang, kirim } = await penjaga(async (route, opsi) => {
    terkirim.push(opsi.headers);
    return tiruan(200, { data: [1] });
  });
  assert.equal((await kirim('POST', `${API}/absensi`)).abort, true);
  assert.equal(terkirim.length, 0);
  assert.deepEqual([...keadaan.diblokir], [['POST localhost:5135/api/v1/absensi', 1]]);
  const { jawab } = await kirim('GET', `${API}/siswa?b=1&a=2`);
  assert.equal(terkirim[0].origin, ORIGIN_CORS);
  assert.equal(terkirim[0].host, undefined);
  assert.equal(jawab.headers['access-control-allow-origin'], 'http://localhost:5190');
  assert.equal(jawab.headers['content-encoding'], undefined);
  assert.equal(gudang.daftarJawaban()[0].query, 'a=2&b=1');
  assert.equal(keadaan.tajuk.get(`${API}/siswa?b=1&a=2`).authorization, 'Bearer t');
});

test('jawaban masuk ditangkap terpisah dan tidak masuk daftar jawaban', async () => {
  const { keadaan, gudang, kirim } = await penjaga(async () => tiruan(200, { accessToken: 'a.b.c' }));
  await kirim('POST', `${API}/login`, JSON.stringify({ email: 'g@demo.example.com', password: 'Sandi-Uji-1' }));
  assert.deepEqual(keadaan.login, { status: 200, email: 'g@demo.example.com', badan: { accessToken: 'a.b.c' } });
  assert.equal(gudang.daftarJawaban().length, 0);
  assert.equal(JSON.stringify(keadaan.login).includes('Sandi-Uji-1'), false);
});

test('varian: satu tanggal, rentang, bulan, dan jalur bertanggal', () => {
  assert.deepEqual(daftarTanggal().slice(0, 2), ['2026-12-16', '2026-12-15']);
  assert.equal(daftarTanggal().length, 8);
  assert.equal(daftarTanggal(['2026-11-02', '2026-12-16', 'x']).length, 9);
  const satu = buatVarian(`${API}/sesi?tanggal=2026-12-16&kelas=1`);
  assert.equal(satu.length, 7);
  assert.ok(satu.every((u) => u.includes('kelas=1')));
  const rentang = buatVarian(`${API}/rekap?dari=2026-12-01&sampai=2026-12-16`);
  assert.ok(rentang.includes(`${API}/rekap?dari=2026-11-01&sampai=2026-11-30`));
  assert.ok(rentang.includes(`${API}/rekap?dari=2026-12-09&sampai=2026-12-09`));
  assert.ok(rentang.every((u) => { const q = new URL(u).searchParams; return q.get('dari') <= q.get('sampai'); }));
  assert.deepEqual(buatVarian(`${API}/a?bulan=2026-12`), [`${API}/a?bulan=2026-11`]);
  assert.deepEqual(buatVarian(`${API}/a?bulan=12&tahun=2026`), [`${API}/a?bulan=11&tahun=2026`]);
  assert.equal(buatVarian(`${API}/hari/2026-12-16`).length, 7);
  assert.deepEqual(buatVarian(`${API}/siswa?page=1`), []);
});

test('tautan berkas di dalam data', () => {
  const { api, luar } = tautanBerkas({
    data: [{ berkas: { unduh: '/api/v1/admin-sekolah/berkas/izin-siswa/3' }, foto_url: 'http://localhost:5136/f.jpg', nama: 'https://bukan-tautan' }],
    logo: { url: 'https://cdn.example.com/logo.png' },
  });
  assert.deepEqual(api, ['/api/v1/admin-sekolah/berkas/izin-siswa/3']);
  assert.deepEqual(luar, ['http://localhost:5136/f.jpg', 'https://cdn.example.com/logo.png']);
});

test('rencana klik: tiga baris pertama, tanpa tombol berbahaya atau paginasi', () => {
  const e = (peran, label, baris = -1, lain = {}) => ({ peran, label, baris, ...lain });
  const rencana = rencanaAksi([
    e('tab', 'Ringkasan', -1, { terpilih: true }), e('tab', 'Riwayat'),
    e('tombol', 'Detail', 0), e('tombol', 'Hapus', 0), e('baris', 'baris', 0),
    e('tombol', 'Detail', 1), e('tombol', 'Edit', 1),
    e('baris', 'baris', 2), e('tombol', 'Detail', 3),
    e('tombol', 'Unduh'), e('tombol', 'Tambah Murid'), e('tombol', 'Keluar'), e('tombol', 'Halaman berikutnya'),
    e('tombol', 'Lihat semua'), e('tombol', '30 hari', -1, { pilihan: true }),
  ]);
  assert.deepEqual(rencana.tab, ['tab|Riwayat|0']);
  assert.deepEqual(rencana.rincian, ['tombol|Detail|0', 'tombol|Detail|1', 'baris|baris|1', 'tombol|Lihat semua|0']);
  assert.deepEqual(rencana.ubah, ['tombol|Edit|0']);
  const izin = rencanaAksi([0, 1, 2, 3].map((b) => e('tombol', 'Edit Perizinan Murid', b)));
  assert.equal(izin.ubah.length, 3);
  assert.equal(rencana.tambah, 'tombol|Tambah Murid|0');
  assert.deepEqual(rencana.unduh, ['tombol|Unduh|0']);
  assert.deepEqual(rencana.pilih, ['tombol|30 hari|0']);
});

test('pola jalur dan pilihan saringan', () => {
  assert.equal(polaJalur('/dashboard/admin-sekolah/siswa/edit/12?x=1'), '/dashboard/admin-sekolah/siswa/edit/:id');
  assert.equal(polaJalur('/dashboard/guru-bk/riwayat-siswa/3f2a0812-3456-7890-abcd-000000000000'), '/dashboard/guru-bk/riwayat-siswa/:id');
  assert.deepEqual(pilihOpsi(['Oktober', 'November', 'Desember']), [1, 2]);
  assert.deepEqual(pilihOpsi(['Pilih kelas', 'VII A', 'VII B', 'VIII A']), [1, 2]);
});

test('menu: butir bertingkat diratakan, href # dilewati, tautan kembar sekali', () => {
  const menu = [{ navlabel: true, subheader: 'x' }, { title: 'A', href: '', children: [{ title: 'B', href: '/dashboard/p/b' }, { title: 'C', href: '#' }] }];
  assert.deepEqual(ratakanMenu(menu, 'p'), [{ portal: 'p', judul: 'A > B', jalur: '/dashboard/p/b' }]);
  const layar = susunLayar({
    portals: [{ key: 'p', label: 'P', path: '/dashboard/p' }, { key: 'wali', label: 'W', path: '/dashboard/wali' }],
    menuByPortal: { p: menu }, susun: (_, m) => m, menuWali: [{ label: 'Beranda', path: '/dashboard/wali' }, { label: 'Nilai', path: '/dashboard/wali/nilai' }],
    menuLad: [{ title: 'Kelas Saya', href: '/dashboard/guru-lad' }], bolehLad: true,
  });
  assert.deepEqual(layar.map((l) => l.jalur), ['/dashboard/p', '/dashboard/p/b', '/dashboard/wali', '/dashboard/wali/nilai',
    '/dashboard/wali/notifikasi', '/dashboard/wali/profil', '/dashboard/guru-lad']);
});

test('peran: urutan pemilik, super admin dibuang, cerita per peran', () => {
  const daftar = [
    { peran: 'kantin', akun: 'kantin' }, { peran: 'guru', akun: 'g', masuk: '/login' }, { peran: 'super-admin', akun: 'superadmin' },
    { peran: 'baru', akun: 'b' }, { peran: 'kepala-sekolah', akun: 'k' }, { peran: 'admin-sekolah', akun: 'admin' },
  ];
  assert.deepEqual(susunPeran(daftar).map((p) => p.peran), ['kepala-sekolah', 'admin-sekolah', 'guru', 'kantin', 'baru']);
  assert.deepEqual(susunPeran(daftar, ['guru'], new Map([['guru', 'lain']])), [{ peran: 'guru', akun: 'lain', masuk: '/login' }]);
  assert.throws(() => susunPeran(daftar, ['tidak-ada']));
  assert.throws(() => susunPeran([{ peran: '../x' }]));
  assert.throws(() => susunPeran([{ peran: 'a', masuk: 'https://x' }]));
  assert.deepEqual(ceritaPeran([{ peran: 'guru', jalur: '/dashboard/g' }, { peran: 'guru', jalur: 'http://x' }, { peran: 'x', jalur: '/dashboard/x' }], 'guru'),
    [{ peran: 'guru', jalur: '/dashboard/g' }]);
});

test('argumen: akun dan playwright wajib, port terlarang ditolak', () => {
  const env = { PLAYWRIGHT_DIR: '/p' };
  const a = bacaArgumen(['--akun', '/a.txt', '--peran', 'guru,wali'], env);
  assert.deepEqual([a.port, a.batasMenit, a.peran], [5190, 45, ['guru', 'wali']]);
  assert.throws(() => bacaArgumen([], env));
  assert.throws(() => bacaArgumen(['--akun', '/a'], {}));
  for (const port of ['5173', '5175', '5135', 'abc']) assert.throws(() => bacaArgumen(['--akun', '/a', '--port', port], env));
});

test('satu layar per sesi mengajar hari ini', () => {
  const jawaban = [
    { status: 200, jalur: '/api/v1/guru/jadwal-hari-ini', data: { data: [{ id: 'a 1' }, { id: 7 }, {}] } },
    { status: 404, jalur: '/api/v1/guru/jadwal-hari-ini', data: { data: [{ id: 'x' }] } },
  ];
  assert.deepEqual(layarTurunan(jawaban).map((l) => l.jalur), [
    '/dashboard/guru-sekolah/isi-absensi?sesi=a%201', '/dashboard/guru-sekolah/isi-absensi?sesi=7',
  ]);
});

test('susulan: riwayat jurnal dan perangkat ajar', () => {
  const j = (jalur, data, query = '') => ({ status: 200, jalur, query, data });
  const hasil = susulan([
    j('/api/v1/guru/jadwal-hari-ini', { meta: { tanggal: '2026-12-16' }, data: [{ id: 'a', jadwal_ids: ['a', 'b'] }] }),
    j('/api/v1/guru/jurnal-harian/history', { data: [{ jurnal_ids: ['j1'] }] }),
    j('/api/v1/guru/jurnal-harian/j1', { data: { jadwal_pelajaran_id: 'z', tanggal: '2026-12-09' } }),
    j('/api/v1/waka-kurikulum/referensi/semester', { data: [{ id: 's0' }, { id: 's1', is_aktif: true }] }),
    j('/api/v1/waka-kurikulum/perangkat-ajar/guru', { data: [{ guru_id: 7 }] }),
    j('/api/v1/waka-kurikulum/perangkat-ajar/guru/7', { data: { penugasan: [{ dokumen: [{ id: 'd1', versi_terakhir: 2 }, { id: 'd2' }] }] } }),
  ], { tanggal: ['2026-12-16'] });
  for (const rute of [
    '/api/v1/guru/jurnal-harian/j1',
    '/api/v1/guru/jurnal-harian/pilihan?jurnal_id=j1',
    '/api/v1/guru/absensi-mapel/id-list?jadwal_pelajaran_id=z&tanggal=2026-12-09',
    '/api/v1/guru/jurnal-harian/history?month=11&year=2026',
    '/api/v1/waka-kurikulum/perangkat-ajar/guru/7?semester_ajaran_id=s1',
    '/api/v1/waka-kurikulum/perangkat-ajar/dokumen/d1/file',
  ]) assert.ok(hasil.includes(rute), rute);
  assert.ok(!hasil.some((r) => r.includes('/dokumen/d2/')));
});

test('susulan memakai tajuk permintaan yang paling mirip', () => {
  const tajuk = new Map([
    ['http://localhost:5135/api/v1/guru/jadwal-hari-ini', { a: 1 }],
    ['http://localhost:5135/api/v1/guru/perangkat-ajar?x=1', { a: 2 }],
  ]);
  assert.deepEqual(tajukUntuk(tajuk, 'http://localhost:5135/api/v1/guru/perangkat-ajar/dokumen/1/riwayat'), { a: 2 });
  assert.deepEqual(tajukUntuk(new Map(), 'http://localhost:5135/api/v1/x'), {});
});

test('server mati dibedakan dari galat lain', () => {
  assert.ok(adalahTerputus('route.fetch: connect ECONNREFUSED 127.0.0.1:5135'));
  assert.ok(adalahTerputus('apiRequestContext.get: socket hang up'));
  assert.ok(!adalahTerputus('route.fetch: Timeout 30000ms exceeded'));
  assert.ok(!adalahTerputus('Target page, context or browser has been closed'));
});

test('wali dengan dua anak: permintaan per anak diulang untuk anak lainnya', () => {
  const jawaban = [
    { status: 200, jalur: '/api/v1/mobile/wali-siswa/profile/nama-anak', query: '', data: { data: [{ siswa_id: 'a' }, { siswa_id: 'b' }] } },
    { status: 200, jalur: '/api/v1/wali/beranda', query: 'siswa_id=a', data: {} },
    { status: 200, jalur: '/api/v1/wali/anak/a/perizinan', query: '', data: {} },
  ];
  const hasil = susulan(jawaban);
  assert.ok(hasil.includes('/api/v1/wali/beranda?siswa_id=b'));
  assert.ok(hasil.includes('/api/v1/wali/beranda'));
  assert.ok(hasil.includes('/api/v1/wali/anak/b/perizinan'));
  const izin = susulan([jawaban[0], { status: 200, jalur: '/api/v1/wali/anak/a/perizinan/5', query: '', data: {} }]);
  assert.ok(!izin.some((r) => r.includes('/anak/b/perizinan/5')));
  assert.ok(varianGagal({ jalur: '/api/v1/wali/anak/b/perizinan/5', query: '', status: 404 }));
  assert.deepEqual(layarTurunan(jawaban).map((l) => l.jalur), ['/dashboard/wali/kehadiran?anak=a', '/dashboard/wali/kehadiran?anak=b']);
});

test('varian tidak berujung di masa depan; jawaban gagal buatan perekam dikenali', () => {
  assert.ok(pasanganRentang(['2026-12-16', '2026-12-18']).every(([, akhir]) => akhir <= '2026-12-16'));
  const g = (jalur, query, status = 400) => varianGagal({ jalur, query, status });
  assert.ok(g('/api/v1/k/murid/perlu-perhatian', 'dari=2026-12-01&sampai=2026-12-31'));
  assert.ok(g('/api/v1/k/sesi/a', 'tanggal=2026-12-10', 404));
  assert.ok(g('/api/v1/k/laporan/kehadiran-semester', 'kelas_id=3&tingkat_id=2'));
  assert.ok(!g('/api/v1/k/sesi/a', 'tanggal=2026-12-16', 404));
  assert.ok(!g('/api/v1/k/x', 'tanggal=2026-12-10', 200));
});

test('susulan laporan kehadiran: tanpa dan dengan semester, seluruhnya, per tingkat, dan per kelas; tidak untuk guru', () => {
  const j = (jalur) => ({ status: 200, jalur, query: 'rincian=kelas', data: { semester: { id: 's1', aktif: true }, kelas: [{ kelas_id: 3 }] } });
  const tingkat = { status: 200, jalur: '/api/v1/admin-sekolah/tingkat', query: '', data: { data: [{ id: 2 }] } };
  const dasar = '/api/v1/admin-sekolah/laporan/kehadiran-semester';
  const hasil = susulan([tingkat, j(dasar), j('/api/v1/guru/laporan/kehadiran-semester')])
    .filter((r) => r.includes('kehadiran-semester'));
  for (const q of [
    'rincian=kelas', 'rincian=kelas&tingkat_id=2', 'rincian=murid&halaman=1&per_halaman=25',
    'rincian=murid&halaman=1&per_halaman=25&tingkat_id=2', 'rincian=murid&halaman=1&per_halaman=25&kelas_id=3',
  ]) {
    assert.ok(hasil.includes(`${dasar}?${q}`), q);
    assert.ok(hasil.includes(`${dasar}?semester_id=s1&${q}`), `semester ${q}`);
  }
  assert.equal(hasil.length, 10);
});

test('layar turunan BK: profil dan riwayat paling banyak tiga murid yang perlu perhatian', () => {
  const murid = ['a', 'b', 'c', 'd'].map((siswa_id) => ({ siswa_id }));
  const layar = layarTurunan([{ status: 200, jalur: '/api/v1/guru-bk/perlu-perhatian', data: { data: { murid } } }]);
  assert.equal(layar.length, 6);
  assert.deepEqual(layar.slice(0, 2).map((l) => l.jalur), ['/dashboard/guru-bk/murid/a', '/dashboard/guru-bk/murid/a?tab=riwayat']);
});
