// Sambungan kartu "Tanda tangan rekap per semester": komponen sungguhan dijalankan dengan hook tiruan, penyimpan
// kunci dan QueryClient sungguhan. Yang dijaga: apa yang tampil, apa yang terkirim, dan nasib jawaban.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx',
      kartu: 'src/apps/admin-sekolah/identitas-sekolah/Edit/KartuPotretSemester.jsx',
      dialog: 'src/apps/admin-sekolah/identitas-sekolah/Edit/DialogPotretSemester.jsx',
      potret: 'src/apps/admin-sekolah/identitas-sekolah/potretSemester.js',
      identitas: 'src/apps/admin-sekolah/identitas-sekolah/identitasSekolah.js',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('letak kartu di halaman identitas', () => {
  const halaman = () => {
    globalThis.__uji = {
      queryClient: qc,
      state: { user: { userId: 7 } },
      useQuery: () => ({ status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} }),
    };
    let elemen;
    renderDangkal(() => { elemen = m.halaman.default({}); return null; });
    let pohon;
    renderDangkal(() => { pohon = elemen.type(elemen.props); return null; });
    return pohon;
  };

  it('kartu terpisah berada di bawah kartu identitas dan memakai akun yang sama', () => {
    const urutan = cariSemua(halaman(), (_e, nama) => nama === 'ParentCard' || nama === 'KartuPotretSemester');
    assert.deepEqual(urutan.map((e) => e.type.name), ['ParentCard', 'KartuPotretSemester']);
    assert.equal(urutan[1].props.userId, 7);
    assert.equal(cariNama(urutan[0], 'KartuPotretSemester'), null);
  });

  it('kunci kueri potret berdiri sendiri sehingga muat ulang identitas tidak ikut menyentuhnya', () => {
    qc.setQueryData(m.potret.kunciKueriPotret(7), { daftar: [] });
    assert.equal(qc.getQueryCache().findAll({ queryKey: m.identitas.kunciKueriIdentitas(7) }).length, 0);
  });
});

const butir = (ubah = {}) => ({
  semester_ajaran_id: 's-lama',
  semester: 'ganjil',
  tahun_ajaran: '2025/2026',
  aktif: false,
  bisa_dikoreksi: true,
  potret: {
    nama_sekolah: 'SMA Contoh', kepala_sekolah: 'Bu Sari', nip_kepala_sekolah: '198001012005012001',
    dibuat_pada: '2026-01-01T00:00:00Z', diubah_pada: null,
  },
  ...ubah,
});

describe('ambil daftar potret', () => {
  it('memakai satu GET dan meneruskan urutan server', async () => {
    const panggilan = [];
    const daftar = [butir({ semester_ajaran_id: 'b' }), butir({ semester_ajaran_id: 'a', potret: null })];
    const hasil = await m.potret.ambilPotretSemester({ get: async (jalur) => { panggilan.push(jalur); return { data: { data: daftar } }; } });
    assert.deepEqual(panggilan, ['/api/v1/admin-sekolah/identitas-sekolah/potret-semester']);
    assert.deepEqual(hasil, { daftar });
  });

  it('server lama (404 umum) menjadi penanda belum tersedia, galat lain berpesan Indonesia', async () => {
    const tolak = (status, data) => ({ get: async () => { throw { response: { status, data } }; } });
    assert.deepEqual(await m.potret.ambilPotretSemester(tolak(404, { error: 'Endpoint not found' })), { belumTersedia: true });
    await assert.rejects(m.potret.ambilPotretSemester(tolak(500, { msg: 'Internal Server Error' })), (e) => /belum dapat dimuat/.test(e.pesanPengguna));
    await assert.rejects(
      m.potret.ambilPotretSemester(tolak(403, { msg: 'Anda tidak berhak (middleware)' })),
      (e) => e.pesanPengguna === 'Akun ini tidak memiliki akses ke daftar tanda tangan semester.',
    );
    await assert.rejects(m.potret.ambilPotretSemester({ get: async () => ({ data: '<html>' }) }), (e) => /tidak dikenali/.test(e.pesanPengguna));
  });
});

const kartu = (kueri) => {
  globalThis.__uji = {
    queryClient: qc,
    useQuery: () => ({ isError: false, error: null, isFetching: false, refetch: () => {}, ...kueri }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  const { render } = renderDangkal(m.kartu.default, { userId: 7 });
  return render();
};
const semuaTeks = (pohon) => cariSemua(pohon, (_e, nama) => nama === 'Typography' || nama === 'Alert' || nama === 'Chip')
  .map((e) => e.props.label ?? teksPohon(e)).join(' | ');

describe('daftar semester pada kartu', () => {
  it('memuat, kosong, server lama, dan galat dengan coba lagi', () => {
    assert.ok(cariNama(kartu({ data: undefined }), 'CircularProgress'));
    assert.match(semuaTeks(kartu({ data: { daftar: [] } })), /Belum ada semester/);
    assert.match(semuaTeks(kartu({ data: { belumTersedia: true } })), /belum tersedia di server/);
    let diulang = 0;
    const galat = kartu({ data: undefined, isError: true, error: { pesanPengguna: 'Daftar gagal.' }, refetch: () => { diulang += 1; } });
    const alert = cariNama(galat, 'Alert');
    assert.match(teksPohon(alert), /Daftar gagal/);
    alert.props.action.props.onClick();
    assert.equal(diulang, 1);
  });

  it('tiap semester menampilkan semester, tahun ajaran, nama, dan NIP', () => {
    const teks = semuaTeks(kartu({ data: { daftar: [butir()] } }));
    assert.match(teks, /Semester Ganjil 2025\/2026/);
    assert.match(teks, /Bu Sari/);
    assert.match(teks, /198001012005012001/);
    assert.doesNotMatch(teks, /Aktif/);
  });

  it('potret null dan nilai null diterangkan berbeda', () => {
    assert.match(semuaTeks(kartu({ data: { daftar: [butir({ potret: null })] } })), /Belum ada; kolom tanda tangan dikosongkan di rekap/);
    const kosong = butir({ potret: { ...butir().potret, kepala_sekolah: null, nip_kepala_sekolah: null } });
    assert.equal(semuaTeks(kartu({ data: { daftar: [kosong] } })).match(/Dikosongkan/g).length, 2);
  });

  it('semester aktif diberi penanda dan memakai identitas saat ini, bukan potret lama atau kalimat dikosongkan', () => {
    for (const potret of [null, butir().potret]) {
      const teks = semuaTeks(kartu({ data: { daftar: [butir({ aktif: true, bisa_dikoreksi: false, potret })] } }));
      assert.match(teks, /Aktif/);
      assert.match(teks, /Memakai identitas sekolah saat ini/);
      assert.doesNotMatch(teks, /Bu Sari|dikosongkan di rekap/);
    }
  });

  it('data lama tetap tampil bila muat ulang gagal, disertai peringatan', () => {
    const pohon = kartu({ data: { daftar: [butir()] }, isError: true, error: {} });
    assert.match(semuaTeks(pohon), /Bu Sari/);
    assert.match(semuaTeks(pohon), /belum dapat diperbarui/);
  });
});

const peristiwa = { preventDefault: () => {}, stopPropagation: () => {} };
const KUNCI = ['potret-semester-identitas', 7];

/** Kartu dengan cache sungguhan: `useQuery` membaca isi QueryClient. */
const pasang = (daftar = [butir()]) => {
  qc.setQueryData(KUNCI, { daftar });
  const u = { kiriman: [], opsi: null, isPending: false };
  globalThis.__uji = {
    queryClient: qc,
    useQuery: () => ({ data: qc.getQueryData(KUNCI), isError: false, error: null, isFetching: false, refetch: () => {} }),
    useMutation: (opsi) => {
      u.opsi = opsi;
      return { mutate: (isi) => u.kiriman.push(isi), isPending: u.isPending };
    },
  };
  const { render, bongkar } = renderDangkal(m.kartu.default, { userId: 7 });
  u.render = render;
  u.bongkar = bongkar;
  u.tombolUbah = () => cariSemua(render(), (e, nama) => nama === 'Button' && teksPohon(e) === 'Ubah');
  u.dialog = () => cariNama(render(), 'DialogPotretSemester')?.props;
  u.buka = () => u.tombolUbah()[0].props.onClick();
  u.isi = (bidang, nilai) => u.dialog().onUbah(bidang, nilai);
  u.kirim = () => u.dialog().onKirim(peristiwa);
  u.sesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
  return u;
};

describe('ubah tanda tangan semester', () => {
  it('tombol ubah hanya pada semester yang bisa dikoreksi', () => {
    const u = pasang([butir(), butir({ semester_ajaran_id: 'x', bisa_dikoreksi: false, potret: null })]);
    assert.equal(u.tombolUbah().length, 1);
    assert.equal(u.dialog(), undefined);
    u.buka();
    assert.equal(u.dialog().open, true);
    assert.match(u.dialog().judul, /Semester Ganjil 2025\/2026/);
    assert.deepEqual(u.dialog().isian, { kepala_sekolah: 'Bu Sari', nip_kepala_sekolah: '198001012005012001' });
  });

  it('badan hanya berisi bidang yang diubah; mengosongkan dikirim sebagai null', () => {
    for (const [bidang, nilai, badan] of [
      ['kepala_sekolah', ' Pak Budi ', { kepala_sekolah: 'Pak Budi' }],
      ['nip_kepala_sekolah', '', { nip_kepala_sekolah: null }],
    ]) {
      const u = pasang();
      u.buka();
      u.isi(bidang, nilai);
      u.kirim();
      assert.deepEqual(u.kiriman, [{ semesterId: 's-lama', label: 'Semester Ganjil 2025/2026', badan }]);
    }
  });

  it('tanpa perubahan tidak ada kiriman', () => {
    const u = pasang();
    u.buka();
    u.isi('kepala_sekolah', 'Bu Sari ');
    assert.equal(u.dialog().adaPerubahan, false);
    u.kirim();
    assert.equal(u.kiriman.length, 0);
  });

  it('nama di atas 100 karakter, karakter kontrol, dan NIP tidak sah tidak dikirim', () => {
    for (const [bidang, nilai, pesan] of [
      ['kepala_sekolah', 'a'.repeat(101), /100 karakter/],
      ['kepala_sekolah', 'Bu\u0007Sari', /karakter kontrol/],
      ['nip_kepala_sekolah', '123', /18 digit/],
    ]) {
      const u = pasang();
      u.buka();
      u.isi(bidang, nilai);
      u.kirim();
      assert.equal(u.kiriman.length, 0, bidang);
      assert.match(u.dialog().galat[bidang], pesan);
    }
  });

  it('nilai lama yang melewati batas tidak menghalangi perubahan bidang lain', () => {
    const u = pasang([butir({ potret: { ...butir().potret, kepala_sekolah: 'a'.repeat(150) } })]);
    u.buka();
    u.isi('nip_kepala_sekolah', '');
    u.kirim();
    assert.deepEqual(u.kiriman.map((isi) => isi.badan), [{ nip_kepala_sekolah: null }]);
  });

  it('PUT ke alamat semester; 200 tanpa butir semester yang sama bukan sukses', async () => {
    const panggilan = [];
    const klien = (data) => ({ put: async (...a) => { panggilan.push(a); return { data }; } });
    const hasil = await m.potret.simpanPotret(klien({ msg: 'Identitas semester berhasil disimpan.', data: butir() }), 's-lama', { kepala_sekolah: 'X' });
    assert.equal(hasil.pesan, 'Identitas semester berhasil disimpan.');
    assert.deepEqual(panggilan[0], ['/api/v1/admin-sekolah/identitas-sekolah/potret-semester/s-lama', { kepala_sekolah: 'X' }]);
    for (const data of ['<html>', { data: butir({ semester_ajaran_id: 'lain' }) }]) {
      await assert.rejects(m.potret.simpanPotret(klien(data), 's-lama', {}), (e) => e.response === undefined);
    }
  });

  it('nilai potret bukan teks dari jawaban rusak tidak menjatuhkan dialog', () => {
    const u = pasang([butir({ potret: { ...butir().potret, kepala_sekolah: 123, nip_kepala_sekolah: {} } })]);
    u.buka();
    assert.deepEqual(u.dialog().isian, { kepala_sekolah: '', nip_kepala_sekolah: '' });
  });

  it('dialog terikat ke id semester walau urutan daftar berubah selagi terbuka', () => {
    const u = pasang([butir({ semester_ajaran_id: 'x', bisa_dikoreksi: false, potret: null }), butir()]);
    u.buka();
    u.isi('kepala_sekolah', 'Pak Budi');
    const nipBaru = '197501012000121002';
    qc.setQueryData(KUNCI, { daftar: [
      butir({ semester_ajaran_id: 'y', potret: { ...butir().potret, kepala_sekolah: 'Pak Lain', nip_kepala_sekolah: '196001011990031003' } }),
      butir({ potret: { ...butir().potret, nip_kepala_sekolah: nipBaru } }),
    ] });
    assert.equal(u.dialog().adaPerubahan, true);
    assert.equal(u.dialog().isian.nip_kepala_sekolah, nipBaru);
    u.kirim();
    assert.deepEqual(u.kiriman, [{ semesterId: 's-lama', label: 'Semester Ganjil 2025/2026', badan: { kepala_sekolah: 'Pak Budi' } }]);
  });

  it('daftar dimuat ulang selagi mengetik: ketikan tetap, bidang yang tidak disentuh mengikuti server', () => {
    const u = pasang();
    u.buka();
    u.isi('kepala_sekolah', 'Pak Budi');
    qc.setQueryData(KUNCI, { daftar: [butir({ potret: { ...butir().potret, kepala_sekolah: 'Bu Rina', nip_kepala_sekolah: '197501012000121002' } })] });
    assert.deepEqual(u.dialog().isian, { kepala_sekolah: 'Pak Budi', nip_kepala_sekolah: '197501012000121002' });
    assert.equal(u.dialog().adaPerubahan, true);
  });

  it('sukses memperbarui butir di daftar dari jawaban, menutup dialog, dan menampilkan pesan menetap', async () => {
    const u = pasang([butir(), butir({ semester_ajaran_id: 'x' })]);
    u.buka();
    u.isi('kepala_sekolah', 'Pak Budi');
    u.kirim();
    const baru = butir({ potret: { ...butir().potret, kepala_sekolah: 'Pak Budi' } });
    await u.opsi.onSuccess({ pesan: 'Identitas semester berhasil disimpan.', data: baru }, u.kiriman[0], u.sesi());
    assert.deepEqual(qc.getQueryData(KUNCI).daftar.map((b) => b.potret.kepala_sekolah), ['Pak Budi', 'Bu Sari']);
    assert.equal(u.dialog().open, false);
    const alert = cariNama(u.render(), 'AlertOtomatis');
    assert.equal(alert.props.durasi, 0);
    assert.match(teksPohon(alert), /berhasil disimpan/);
    assert.equal(u.opsi.networkMode, 'always');
    assert.equal(u.opsi.retry, false);
    assert.deepEqual(u.opsi.mutationKey, ['simpan-edit', 'potret-semester', '7']);
  });
});

const jawaban = (status, kode, msg = 'x') => ({ response: { status, data: { msg, message: msg, kode } } });

/** Kueri aktif sungguhan supaya muat ulang benar-benar berjalan dan terhitung. */
const amati = (muat) => {
  const hitung = { muat: 0 };
  const pengamat = new QueryObserver(qc, {
    queryKey: KUNCI, queryFn: async () => { hitung.muat += 1; return muat(); }, staleTime: Infinity,
  });
  hitung.lepas = pengamat.subscribe(() => {});
  return hitung;
};
// Penantian berbasis sinyal, bukan jeda tetap: `sampai` menunggu kondisi tertentu; `tunggu` menunggu tak ada muat ulang yang
// berjalan, lalu beberapa putaran event loop tetap (notifikasi TanStack dijadwalkan lewat setTimeout 0). Putaran pengaman
// hanya mencegah gantung bila kondisi tak pernah tercapai.
const giliran = () => new Promise((r) => { setTimeout(r, 0); });
const sampai = async (kondisi, keterangan) => {
  for (let i = 0; i < 10_000 && !kondisi(); i += 1) await giliran();
  assert.ok(kondisi(), `kondisi tidak tercapai: ${keterangan}`);
};
const tunggu = async () => {
  await sampai(() => qc.isFetching() === 0, 'muat ulang selesai');
  for (let i = 0; i < 5; i += 1) await giliran();
};

const isiLaluKirim = () => {
  const u = pasang();
  u.buka();
  u.isi('kepala_sekolah', 'Pak Budi');
  u.kirim();
  u.gagal = async (err) => {
    await u.opsi.onError(err, u.kiriman.at(-1), u.sesi());
    u.opsi.onSettled?.();
    await tunggu();
  };
  return u;
};
const dalamDialog = (u, nama) => cariNama(u.dialog().children, nama)?.props;
const pesanDialog = (u) => {
  const alert = dalamDialog(u, 'AlertOtomatis');
  assert.equal(alert.durasi, 0);
  return alert.children;
};

describe('galat simpan tanda tangan', () => {
  for (const [nama, galat, pola, muat] of [
    ['404', jawaban(404, 'SEMESTER_TIDAK_DITEMUKAN'), /tidak ditemukan/, 1],
    ['409 aktif', jawaban(409, 'SEMESTER_AKTIF'), /sedang aktif/, 1],
    ['409 belum berjalan', jawaban(409, 'SEMESTER_BELUM_BERJALAN'), /belum pernah berjalan/, 1],
    ['409 nama kosong', jawaban(409, 'NAMA_SEKOLAH_KOSONG'), /Nama sekolah belum diisi/, 0],
    ['409 diproses', jawaban(409, 'SEMESTER_SEDANG_DIPROSES'), /lalu tekan Simpan lagi/, 0],
    ['403', jawaban(403, 'LINGKUP_SEKOLAH_WAJIB', 'Anda ditolak'), /tidak memiliki akses/, 0],
  ]) {
    it(`${nama}: isian utuh, pesan menetap, muat ulang ${muat} kali`, async () => {
      const u = isiLaluKirim();
      const h = amati(() => ({ daftar: [butir()] }));
      await u.gagal(galat);
      assert.equal(u.dialog().open, true);
      assert.equal(u.dialog().isian.kepala_sekolah, 'Pak Budi');
      assert.match(pesanDialog(u), pola);
      assert.doesNotMatch(pesanDialog(u), /Anda/);
      assert.equal(h.muat, muat);
      assert.equal(dalamDialog(u, 'PanelHasilTidakPasti').entri, null);
      h.lepas();
    });
  }

  for (const [bidang, msg] of [
    ['kepala_sekolah', 'Nama kepala sekolah harus berupa teks tanpa karakter kontrol dan maksimal 100 karakter.'],
    ['nip_kepala_sekolah', 'NIP kepala sekolah harus berupa 18 digit angka yang sah.'],
  ]) {
    it(`422 menaruh pesan pada bidangnya: ${bidang}`, async () => {
      const u = isiLaluKirim();
      await u.gagal(jawaban(422, 'MASUKAN_TIDAK_SAH', msg));
      assert.deepEqual(u.dialog().galat, { [bidang]: msg });
      assert.equal(pesanDialog(u), msg);
      assert.equal(u.dialog().isian.kepala_sekolah, 'Pak Budi');
    });
  }

  it('sesudah 409 aktif dan daftar segar, simpan tidak lagi tersedia dan isian tetap', async () => {
    const u = isiLaluKirim();
    const h = amati(() => ({ daftar: [butir({ aktif: true, bisa_dikoreksi: false })] }));
    await u.gagal(jawaban(409, 'SEMESTER_AKTIF'));
    assert.equal(u.dialog().adaPerubahan, false);
    assert.equal(u.dialog().isian.kepala_sekolah, 'Pak Budi');
    h.lepas();
  });

  for (const [nama, galat] of [['tanpa jawaban', new Error('Network Error')], ['500 IDENTITAS_GAGAL', jawaban(500, 'IDENTITAS_GAGAL')]]) {
    it(`${nama}: belum pasti, daftar dimuat ulang satu kali, tanpa klaim gagal atau berhasil`, async () => {
      const u = isiLaluKirim();
      const h = amati(() => ({ daftar: [butir()] }));
      await u.gagal(galat);
      assert.equal(h.muat, 1);
      assert.equal(u.dialog().open, true);
      assert.equal(u.dialog().isian.kepala_sekolah, 'Pak Budi');
      assert.equal(dalamDialog(u, 'AlertOtomatis'), undefined);
      const catatan = dalamDialog(u, 'CatatanSesudahMuatUlang');
      assert.ok(catatan.catatan);
      assert.match(teksPohon(catatan.children), /belum dapat dipastikan.*Bu Sari/);
      assert.doesNotMatch(teksPohon(catatan.children), /gagal|berhasil/);
      assert.equal(u.dialog().adaPerubahan, true);
      h.lepas();
    });
  }

  it('belum pasti padahal tersimpan: sesudah muat ulang tidak ada yang perlu dikirim lagi', async () => {
    const u = isiLaluKirim();
    const h = amati(() => ({ daftar: [butir({ potret: { ...butir().potret, kepala_sekolah: 'Pak Budi' } })] }));
    await u.gagal(new Error('Network Error'));
    assert.equal(u.dialog().adaPerubahan, false);
    u.kirim();
    assert.equal(u.kiriman.length, 1);
    h.lepas();
  });

  it('500 lalu muat ulang gagal: pesan tetap belum pasti, bukan teks mentah server', async () => {
    const u = isiLaluKirim();
    const h = amati(() => { throw new Error('putus'); });
    await u.gagal(jawaban(500, 'IDENTITAS_GAGAL', 'Internal Server Error'));
    assert.equal(dalamDialog(u, 'PanelHasilTidakPasti').entri.pesan, m.potret.PESAN_HASIL_TIDAK_PASTI_POTRET);
    h.lepas();
  });

  it('muat ulang gagal: kirim tetap terkunci, juga sesudah dialog ditutup lalu dibuka', async () => {
    const u = isiLaluKirim();
    const h = amati(() => { throw new Error('putus'); });
    await u.gagal(new Error('Network Error'));
    assert.match(dalamDialog(u, 'PanelHasilTidakPasti').entri.pesan, /belum dapat dipastikan/);
    u.kirim();
    u.dialog().onTutup();
    assert.ok(cariNama(u.render(), 'PanelHasilTidakPasti').props.entri);
    u.buka();
    u.isi('kepala_sekolah', 'Pak Lain');
    assert.equal(u.dialog().adaPerubahan, false);
    u.kirim();
    assert.equal(u.kiriman.length, 1);
    h.lepas();
  });
});

describe('satu kiriman, dialog, dan jawaban terlambat', () => {
  const baru = () => butir({ potret: { ...butir().potret, kepala_sekolah: 'Pak Budi' } });
  const sukses = (u, sesi) => u.opsi.onSuccess({ pesan: 'ok', data: baru() }, u.kiriman[0], sesi);

  it('kirim dua kali sebelum render ulang hanya mengirim sekali, dan terbuka lagi sesudah selesai', () => {
    const u = isiLaluKirim();
    u.kirim();
    assert.equal(u.kiriman.length, 1);
    u.opsi.onSettled();
    u.kirim();
    assert.equal(u.kiriman.length, 2);
  });

  it('selagi mengirim dialog tidak dapat ditutup', () => {
    const u = isiLaluKirim();
    u.dialog().onTutup();
    assert.equal(u.dialog().open, true);
    u.opsi.onSettled();
    u.dialog().onTutup();
    assert.equal(u.dialog().open, false);
  });

  it('sesudah Batal, selama animasi tutup, Simpan tidak tersedia dan tidak ada kiriman', () => {
    const u = pasang();
    u.buka();
    u.isi('kepala_sekolah', 'Pak Budi');
    u.dialog().onTutup();
    assert.equal(u.dialog().open, false);
    assert.equal(u.dialog().adaPerubahan, false);
    u.kirim();
    assert.equal(u.kiriman.length, 0);
  });

  it('selagi simpanan berjalan, tombol muat ulang hasil belum pasti dinonaktifkan', () => {
    m.kunci.penyimpanKunciHasilTidakPasti.pasang('potret-semester:7', { pesan: 'x', konteks: { semesterId: 's-lama', label: 'L' } });
    const u = pasang();
    assert.equal(cariNama(u.render(), 'PanelHasilTidakPasti').props.dinonaktifkan, false);
    globalThis.__uji.useIsMutating = () => 1;
    assert.equal(cariNama(u.render(), 'PanelHasilTidakPasti').props.dinonaktifkan, true);
    delete globalThis.__uji.useIsMutating;
  });

  it('simpanan dari kunjungan sebelumnya yang masih berjalan menutup jalan kirim', () => {
    const u = pasang();
    globalThis.__uji.useIsMutating = ({ mutationKey }) => (mutationKey[1] === 'potret-semester' ? 1 : 0);
    u.buka();
    u.isi('kepala_sekolah', 'Pak Budi');
    u.kirim();
    assert.equal(u.kiriman.length, 0);
    assert.equal(u.dialog().adaPerubahan, false);
  });

  it('muat ulang sesudah hasil belum pasti tidak menahan status mengirim', () => {
    const u = isiLaluKirim();
    const h = amati(() => new Promise(() => {}));
    assert.equal(u.opsi.onError(new Error('Network Error'), u.kiriman[0], u.sesi()), undefined);
    h.lepas();
  });

  it('jawaban dari sesi akun sebelumnya dibuang seluruhnya', async () => {
    const u = isiLaluKirim();
    const lama = u.sesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    const h = amati(() => ({ daftar: [butir()] }));
    await sukses(u, lama);
    u.opsi.onError(new Error('Network Error'), u.kiriman[0], lama);
    u.opsi.onError(jawaban(409, 'SEMESTER_AKTIF'), u.kiriman[0], lama);
    await tunggu();
    assert.equal(h.muat, 0);
    assert.equal(qc.getQueryData(KUNCI).daftar[0].potret.kepala_sekolah, 'Bu Sari');
    assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil('potret-semester:7'), null);
    assert.equal(u.dialog().galatSimpan, undefined);
    assert.equal(u.dialog().open, true);
    assert.equal(cariNama(u.render(), 'AlertOtomatis'), null);
    h.lepas();
  });

  it('muat ulang lama yang masih berjalan dibatalkan sehingga tidak menimpa jawaban simpan', async () => {
    const u = isiLaluKirim();
    let lepasLama;
    const h = amati(() => new Promise((r) => { lepasLama = () => r({ daftar: [butir()] }); }));
    qc.refetchQueries({ queryKey: KUNCI, exact: true }).catch(() => {});
    // Muat ulang lama sengaja ditahan: yang ditunggu adalah sinyal bahwa ia sudah mulai, bukan sampai selesai.
    await sampai(() => h.muat === 1, 'muat ulang lama dimulai');
    assert.equal(h.muat, 1);
    await sukses(u, u.sesi());
    lepasLama();
    await tunggu();
    assert.equal(qc.getQueryData(KUNCI).daftar[0].potret.kepala_sekolah, 'Pak Budi');
    h.lepas();
  });

  it('sesi berganti di tengah pembatalan muat ulang: cache akun berikutnya tidak ditulis', async () => {
    const u = isiLaluKirim();
    const lama = u.sesi();
    const janji = sukses(u, lama);
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    await janji;
    assert.equal(qc.getQueryData(KUNCI).daftar[0].potret.kepala_sekolah, 'Bu Sari');
  });

  it('sesudah pindah halaman: tidak ada muat ulang, tetapi hasil belum pasti tetap tercatat', async () => {
    const u = isiLaluKirim();
    const h = amati(() => ({ daftar: [butir()] }));
    u.bongkar();
    u.opsi.onError(jawaban(409, 'SEMESTER_AKTIF'), u.kiriman[0], u.sesi());
    u.opsi.onError(new Error('Network Error'), u.kiriman[0], u.sesi());
    await tunggu();
    assert.equal(h.muat, 0);
    assert.ok(m.kunci.penyimpanKunciHasilTidakPasti.ambil('potret-semester:7'));
    h.lepas();
  });
});

describe('fokus sesudah dialog keluar', () => {
  const fokus = (ada) => {
    const dituju = [];
    globalThis.document = {
      getElementById: (id) => (ada.includes(id) ? { focus: () => dituju.push(id) } : null),
    };
    return dituju;
  };

  it('kembali ke tombol pemicu, lalu isian dialog dibuang', () => {
    const u = pasang();
    u.buka();
    u.dialog().onTutup();
    const dituju = fokus(['potret-ubah-s-lama', 'potret-semester-keterangan']);
    u.dialog().onSelesaiTutup();
    assert.deepEqual(dituju, ['potret-ubah-s-lama']);
    assert.equal(u.dialog(), undefined);
  });

  it('bila tombolnya sudah tidak ada, fokus pindah ke keterangan kartu', () => {
    const u = pasang();
    u.buka();
    const dituju = fokus(['potret-semester-keterangan']);
    u.dialog().onSelesaiTutup();
    assert.deepEqual(dituju, ['potret-semester-keterangan']);
    assert.ok(cariSemua(u.render(), (e) => e.props.id === 'potret-semester-keterangan' && e.props.tabIndex === -1)[0]);
  });
});

describe('isian dialog tanda tangan', () => {
  const isian = (galat) => {
    const props = {
      open: true,
      isian: { kepala_sekolah: 'Pak Budi', nip_kepala_sekolah: '123' },
      galat,
      onUbah: () => {},
      onKirim: () => {},
      onTutup: () => {},
      onSelesaiTutup: () => {},
    };
    const pohon = renderDangkal(m.dialog.default, props).render();
    // Elemen tema tiruan dikenali dari nama fungsinya; displayName-nya milik proksi tiruan.
    const kolom = cariSemua(pohon, (e) => e.type?.name === 'CustomTextField').map((e) => e.props);
    const bantuan = cariSemua(pohon, (_e, nama) => nama === 'FormHelperText').map((e) => e.props);
    return { kolom, bantuan };
  };

  it('tanpa galat: bantuan menjadi helperText netral tanpa role alert', () => {
    const { kolom, bantuan } = isian({});
    assert.equal(kolom[1].helperText, '18 digit. Boleh dikosongkan.');
    assert.equal(kolom[1].error, false);
    assert.equal(kolom[1].slotProps.formHelperText.role, undefined);
    assert.equal('aria-describedby' in kolom[1].slotProps.htmlInput, false);
    assert.equal(bantuan.length, 0);
  });

  it('dengan galat: hanya galat yang diumumkan, bantuan tetap tampil terpisah dan menjelaskan isian', () => {
    const { kolom, bantuan } = isian({ nip_kepala_sekolah: 'NIP harus 18 digit.' });
    assert.equal(kolom[1].helperText, 'NIP harus 18 digit.');
    assert.equal(kolom[1].slotProps.formHelperText.role, 'alert');
    assert.equal(kolom[1].slotProps.htmlInput['aria-describedby'], 'potret-nip_kepala_sekolah-helper-text potret-nip_kepala_sekolah-bantuan');
    assert.equal(bantuan.length, 1);
    assert.equal(bantuan[0].id, 'potret-nip_kepala_sekolah-bantuan');
    assert.equal(teksPohon(bantuan[0].children), '18 digit. Boleh dikosongkan.');
    assert.equal('aria-describedby' in kolom[0].slotProps.htmlInput, false);
  });
});
