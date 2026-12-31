// Gerbang UI isi saldo tunai: saat `topup_tunai_ditutup` aktif untuk sekolah, tombol Top-Up loket
// disembunyikan di Admin Kantin maupun Admin Sekolah dan diganti pemberitahuan Payment Gateway aktif.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { ISI_SALDO_DARING_DIRILIS, ISI_SALDO_WALI_DEMO } from './isiSaldoDaring.js';
import { TIRUAN_KANTIN, mutasiTiruan } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    hasil: 'src/utils/hasilTidakPasti.js',
    dompetKantin: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    pencairanKantin: 'src/views/apps/admin-kantin/PencairanKantinPage.jsx',
    keuanganSekolah: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
    dialogCair: 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs.jsx',
    menuKantin: 'src/views/apps/admin-kantin/MenuKantinPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const SATU_SISWA = {
  id: 's-1',
  nama: 'Budi Wijaya',
  nis: '20260001',
  kelas: 'X IPA 1',
  dompet: { saldo: 50000, limit_harian: 100000, is_aktif: true, punya_pin: true },
};

const tombolTopup = (pohon) =>
  cariSemua(pohon, (el, n) => n === 'Button' && [].concat(el.props.children).includes('Top-Up'));

test('Admin Kantin (DompetSiswaPage): tombol Top-Up hilang dan banner muncul saat topup_tunai_ditutup = true', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') {
        return { data: { topup_tunai_ditutup: true }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetKantin.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 0);
  const alerts = cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'info');
  assert.ok(alerts.some((a) => /Isi saldo tunai ditutup/i.test(teksPohon(a))));
});

test('Admin Kantin (DompetSiswaPage): tombol Top-Up tetap tampil saat topup_tunai_ditutup = false', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') {
        return { data: { topup_tunai_ditutup: false }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetKantin.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 1);
});

test('Admin Sekolah (DompetSekolahPage): tombol Top-Up hilang dan banner muncul saat topup_tunai_ditutup = true', () => {
  globalThis.__uji = {
    state: { user: { userId: 2 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan') {
        return { data: { topup_tunai_ditutup: true }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetSekolah.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 0);
  const alerts = cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'info');
  assert.ok(alerts.some((a) => /Isi saldo tunai sekolah ini sedang ditutup/i.test(teksPohon(a))));
});

test('Admin Kantin & Admin Sekolah: tombol Top-Up sembunyi selama pengaturan masih memuat atau gagal dimuat', () => {
  for (const statusPengaturan of [
    { data: undefined, isLoading: true, isError: false },
    { data: undefined, isLoading: false, isError: true, error: { response: { status: 500 } }, refetch: () => {} },
  ]) {
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      outlet: { unitAktif: true },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') return statusPengaturan;
        if (opsi.queryKey[0] === 'kantin-siswa') {
          return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false, isError: false };
        }
        return { data: undefined, isLoading: false, isError: false };
      },
    };
    assert.equal(tombolTopup(renderDangkal(m.dompetKantin.default, {}).render()).length, 0);

    globalThis.__uji = {
      state: { user: { userId: 2 } },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan') return statusPengaturan;
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa') {
          return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false, isError: false };
        }
        return { data: undefined, isLoading: false, isError: false };
      },
    };
    assert.equal(tombolTopup(renderDangkal(m.dompetSekolah.default, {}).render()).length, 0);
  }
});

test('PencairanKantinPage: kirim ulang nominal sama sesudah timeout tetap lolos meski saldo siap cair tersegar jadi Rp 0, dan profil ikut diinvalidasi', async () => {
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
  const diinvalidasi = [];
  const panggilan = [];
  let saldoSiapCair = 100000;
  let tanggapan = () => Promise.reject(Object.assign(new Error('504'), { response: { status: 504 } }));

  const qc = new m.rq.QueryClient();
  qc.invalidateQueries = (arg) => diinvalidasi.push(arg.queryKey[0]);

  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: { id: 9, nama_kantin: 'Kantin A' } }, unitAktif: true },
    queryClient: qc,
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') {
        return {
          isSuccess: true,
          isLoading: false,
          isError: false,
          data: {
            topup_tunai_ditutup: true,
            punya_rekening_disetujui: true,
            saldo_siap_cair: saldoSiapCair,
            minimal_tarik: 50000,
            biaya_transfer: 2500,
            batas_harian_otomatis: 5000000,
          },
        };
      }
      return { data: { items: [] }, isLoading: false, isError: false, isSuccess: true };
    },
    http: async ({ data }) => {
      panggilan.push(data);
      return tanggapan();
    },
  };

  const r = renderDangkal(m.pencairanKantin.default, {});
  // Buka dialog tarik dana lalu kirim 100.000 -> kena 504 (belum pasti)
  cariSemua(r.render(), (el, n) => n === 'Button' && /Tarik Dana ke Rekening/.test(teksPohon(el)))[0].props.onClick();
  const dialog1 = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
  cariSemua(dialog1, (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
  await new Promise((res) => setTimeout(res, 15));

  assert.equal(panggilan.length, 1);
  assert.ok(diinvalidasi.includes('kantin-profil'), 'segarkanSemua harus menginvalidasi kantin-profil');

  // Simulasikan saldo_siap_cair tersegar jadi Rp 0 sesudah timeout, lalu kirim ulang nominal yang sama
  saldoSiapCair = 0;
  tanggapan = () => Promise.resolve({ data: { msg: 'Sudah tercatat', data: { idempotent_replay: true } } });
  const dialog2 = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
  cariSemua(dialog2, (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
  await new Promise((res) => setTimeout(res, 15));

  assert.equal(panggilan.length, 2, 'kirim ulang dengan kunci terkunci tidak boleh diblokir validasi klien');
  assert.equal(panggilan[1].idempotency_key, panggilan[0].idempotency_key);
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
});

test('KeuanganSekolahPage: tampilkan kartu koreksi/pengembalian/pemulihan dan dialog tolak rekening menampilkan galat di dalam dialog + segarkan data', async () => {
  const diinvalidasi = [];
  const opsiMutasi = [];
  globalThis.__uji = {
    state: { user: { userId: 2 } },
    queryClient: { invalidateQueries: (q) => diinvalidasi.push(q.queryKey[0]) },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: () => {}, isPending: false };
    },
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'admin-sekolah-kantin-rekonsiliasi') {
        return {
          isLoading: false,
          isError: false,
          data: {
            seimbang: true,
            dana_penampung_tercatat: 100000,
            dana_penampung_seharusnya: 100000,
            dompet_saldo_tercatat: 60000,
            kantin_saldo_mengendap_tercatat: 40000,
            total_topup: 150000,
            total_koreksi_topup: 10000,
            total_refund: 30000,
            total_pemulihan_refund: 5000,
            total_pencairan_aktif: 15000,
          },
        };
      }
      if (opsi.queryKey[2] === 'rekening-sekolah') {
        return {
          isLoading: false,
          isError: false,
          data: {
            items: [{ id: 5, kantin_id: 1, nama_bank: 'BCA', nomor_rekening: '123456', nama_pemilik: 'Budi', status: 'MENUNGGU_PERSETUJUAN' }],
          },
        };
      }
      return { isLoading: false, isError: false, data: { items: [] } };
    },
  };

  const r = renderDangkal(m.keuanganSekolah.default, {});
  const kartu = cariSemua(r.render(), (_el, n) => n === 'KartuAngka').map((el) => `${el.props.label}: ${el.props.angka}`);
  assert.ok(kartu.some((t) => /Koreksi isi saldo: Rp 10\.000/.test(t)));
  assert.ok(kartu.some((t) => /Pengembalian saldo murid: Rp 30\.000/.test(t)));
  assert.ok(kartu.some((t) => /Pemulihan pengembalian: Rp 5\.000/.test(t)));

  // Buka dialog tolak rekening lalu simulasikan galat API -> galat tampil di dalam dialog & segarkan dipanggil
  cariSemua(r.render(), (el, n) => n === 'Button' && /^Tolak$/.test(teksPohon(el).trim()))[0].props.onClick();
  r.render();
  const mutasiRekening = opsiMutasi.at(-1);
  const ctx = await mutasiRekening.onMutate({});
  mutasiRekening.onError(
    { response: { status: 409, data: { msg: 'Rekening sudah diputuskan petugas lain' } } },
    { id: 5, payload: { keputusan: 'TOLAK', alasan_tolak: 'Tidak sesuai' } },
    ctx,
  );
  assert.ok(diinvalidasi.includes('admin-sekolah-kantin-pencairan'));
  const dialogTolak = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
  assert.match(teksPohon(dialogTolak), /Rekening sudah diputuskan petugas lain/);
});

test('MenuKantinPage: tidak menampilkan "0 menu terdaftar" saat galat dan meneruskan onCobaLagi ke MenuTable', () => {
  let refetchDipanggil = 0;
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: () => ({
      data: undefined,
      isLoading: false,
      isError: true,
      error: { response: { status: 500, data: { msg: 'Server sibuk' } } },
      refetch: () => { refetchDipanggil += 1; },
    }),
  };

  const pohon = renderDangkal(m.menuKantin.default, {}).render();
  const kepala = cariSemua(pohon, (_el, n) => n === 'KepalaHalaman')[0];
  assert.doesNotMatch(kepala.props.sub.join(' '), /0 menu terdaftar/);
  const tabel = cariSemua(pohon, (_el, n) => n === 'MenuTable')[0];
  tabel.props.onCobaLagi();
  assert.equal(refetchDipanggil, 1);
});

// ---------------- Sakelar isi saldo daring (payment gateway) ----------------

const keuanganDengan = (pengaturan, prop) => {
  const terkirim = [];
  globalThis.__uji = {
    state: { user: { userId: 2 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan'
      ? { isLoading: false, isSuccess: true, isError: false, ...pengaturan }
      : { data: undefined, isLoading: false, isError: false }),
    http: async (permintaan) => { terkirim.push(permintaan); return { data: { msg: 'Tersimpan.' } }; },
  };
  const r = renderDangkal(m.keuanganSekolah.default, prop);
  const label = () => cariSemua(r.render(), (_el, n) => n === 'FormControlLabel')[0]?.props;
  const geser = async (checked) => {
    label().control.props.onChange({ target: { checked } });
    await new Promise((res) => setTimeout(res, 0));
  };
  return { r, label, geser, terkirim };
};

test('sakelar isi saldo daring mati (bawaan): admin sekolah tidak dapat menutup isi saldo tunai, hanya membukanya lagi', async () => {
  const terbuka = keuanganDengan({ data: { topup_tunai_ditutup: false } }, {});
  assert.equal(terbuka.label(), undefined);
  assert.doesNotMatch(teksPohon(terbuka.r.render()), /Pengaturan jalur isi saldo tunai/);

  const tertutup = keuanganDengan({ data: { topup_tunai_ditutup: true } }, {});
  assert.equal(tertutup.label().label, 'Tunai Ditutup');
  await tertutup.geser(true);
  assert.equal(tertutup.terkirim.length, 0);
  await tertutup.geser(false);
  assert.deepEqual(tertutup.terkirim.map((p) => p.data), [{ topup_tunai_ditutup: false }]);

  const galat = keuanganDengan({ isSuccess: false, isError: true, error: { response: { status: 500 } } }, {});
  assert.match(teksPohon(galat.r.render()), /Gagal memuat pengaturan jalur isi saldo tunai/);
});

test('sakelar isi saldo daring nyala: admin sekolah dapat menutup dan membuka isi saldo tunai', async () => {
  const f = keuanganDengan({ data: { topup_tunai_ditutup: false } }, { isiSaldoDaring: true });
  assert.equal(f.label().label, 'Tunai Masih Dibuka');
  await f.geser(true);
  assert.deepEqual(f.terkirim.map((p) => p.data), [{ topup_tunai_ditutup: true }]);
  assert.equal(
    keuanganDengan({ data: { topup_tunai_ditutup: true } }, { isiSaldoDaring: true }).label().label,
    'Tunai Ditutup (PG Aktif)',
  );
});

test('sakelar isi saldo daring: pemberitahuan tunai ditutup hanya mengarahkan ke wali bila isi saldo daring sudah dirilis', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: () => ({ data: { topup_tunai_ditutup: true, items: [] }, isLoading: false, isError: false }),
  };
  for (const [halaman, jalanKeluar] of [
    [m.dompetKantin.default, /Hubungi Admin Sekolah/],
    [m.dompetSekolah.default, /Buka lagi di halaman Pencairan & Rekonsiliasi/],
  ]) {
    const info = (prop) => cariSemua(renderDangkal(halaman, prop).render(), (el, n) => n === 'Alert' && el.props.severity === 'info')
      .map(teksPohon).join(' ');
    assert.match(info({}), jalanKeluar);
    assert.doesNotMatch(info({}), /Payment Gateway|Aplikasi Wali/);
    assert.match(info({ isiSaldoDaring: true }), /Aplikasi Wali/);
  }
});

test('demo isi saldo wali tidak membuka rilis umum atau mengubah pesan pencairan admin kantin', () => {
  assert.equal(ISI_SALDO_WALI_DEMO, true);
  assert.equal(ISI_SALDO_DARING_DIRILIS, false);

  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => ({
      data: opsi.queryKey[0] === 'kantin-pencairan-ringkasan' ? { topup_tunai_ditutup: false } : { items: [] },
      isLoading: false,
      isError: false,
      isSuccess: true,
    }),
  };
  const isi = (prop) => teksPohon(renderDangkal(m.pencairanKantin.default, prop).render());
  assert.match(isi({}), /Tarik dana mandiri belum dibuka untuk sekolah ini/);
  assert.doesNotMatch(isi({}), /baru aktif setelah Admin Sekolah menutup isi saldo tunai/);
  assert.match(isi({ isiSaldoDaring: true }), /baru aktif setelah Admin Sekolah menutup isi saldo tunai/);
});

test('dialog status pencairan menulis status dengan label baca, bukan kode', () => {
  const pohon = renderDangkal(m.dialogCair.UbahStatusPencairanDialog, {
    buka: true, pencairan: { id: 1, kode_pencairan: 'PCR-1', status: 'MENUNGGU', nominal: 1000 }, onKirim: () => {}, onTutup: () => {},
  }).render();
  assert.equal(cariSemua(pohon, (_el, n) => n === 'Chip')[0].props.label, 'Menunggu');
  assert.doesNotMatch(teksPohon(pohon), /MENUNGGU|SELESAI|DIBATALKAN/);
});
