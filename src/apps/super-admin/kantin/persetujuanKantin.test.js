// Uji halaman PersetujuanKantinPage Super Admin: galat API tidak boleh tampil sebagai "tidak ada antrean" (Web #2),
// pengajuan ditahan chargeback menonaktifkan tombol setujui, serta tab PERLU_REFUND dan penutupan tunai saldo kecil.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { mutasiTiruan, tunggu } from '../../admin-kantin/ujiKantin.js';

let m;

before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/super-admin/kantin/PersetujuanKantinPage.jsx',
    },
    {
      tiruan: {
        'utils/axiosInstance$': 'export default { get: async () => ({ data: {} }), post: async (url, badan) => (globalThis.__uji.kirim ? globalThis.__uji.kirim(url, badan) : { data: {} }) };',
        'components/alerts/Alerts$': 'export default function Alerts() { return null; }',
        'components/container/PageContainer$': 'export default function PageContainer({ children }) { return children; }',
        'components/forms/theme-elements/CustomSelect$': 'export default function CustomSelect(props) { return null; }',
        'components/ui/Bingkai$': 'export default function Bingkai({ children }) { return children; }',
        'components/ui/KepalaHalaman$': 'export default function KepalaHalaman({ children }) { return children || null; }',
        'components/ui/KartuAngka$': 'export default function KartuAngka() { return null; }',
        'kantinDesain\\.css$': 'export default {};',
      },
    },
  );
});

const siapkanHalaman = (hasilPerKunci) => {
  const refetchLog = [];
  globalThis.__uji = {
    state: { user: { userId: 1, role: 'super admin' } },
    queryClient: { invalidateQueries: () => {} },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
    useQuery: (opsi) => {
      const kunci = opsi.queryKey[0];
      const base = hasilPerKunci[kunci] || { data: { items: [] }, isLoading: false, isError: false };
      return { ...base, refetch: () => refetchLog.push(kunci) };
    },
  };
  const r = renderDangkal(m.halaman.default, {});
  return { r, refetchLog };
};

const pindahTab = (r, indeks) => {
  const tabs = cariSemua(r.render(), (_el, n) => n === 'Tabs')[0];
  tabs.props.onChange(null, indeks);
};

describe('PersetujuanKantinPage (Web #2 & aksi Super Admin)', () => {
  it('Web #2: kegagalan API pada tiap tab menampilkan Alert error + tombol Coba lagi, bukan "tidak ada antrean"', () => {
    const err = { response: { status: 500, data: { msg: 'Layanan database sedang sibuk' } } };
    const { r, refetchLog } = siapkanHalaman({
      'sa-kantin-pencairan': { isLoading: false, isError: true, error: err, data: undefined },
      'sa-kantin-refund': { isLoading: false, isError: true, error: err, data: undefined },
      'sa-kantin-perlu-refund': { isLoading: false, isError: true, error: err, data: undefined },
      'sa-kantin-saldo-kecil': { isLoading: false, isError: true, error: err, data: undefined },
    });

    const kasus = [
      [0, 'sa-kantin-pencairan', /Tidak ada antrean pencairan/],
      [1, 'sa-kantin-refund', /Tidak ada antrean pengembalian saldo/],
      [2, 'sa-kantin-perlu-refund', /Tidak ada dana top-up dalam antrean ini/],
      [3, 'sa-kantin-saldo-kecil', /Tidak ada murid lulus\/pindah dengan saldo kecil/],
    ];

    for (const [indeks, kunci, polaKosong] of kasus) {
      pindahTab(r, indeks);
      const pohon = r.render();
      const teks = teksPohon(pohon);
      assert.doesNotMatch(teks, polaKosong, `tab ${indeks} tidak boleh menampilkan teks kosong saat galat`);

      const barisGalat = cariSemua(pohon, (_el, n) => n === 'BarisGalatTabel');
      assert.equal(barisGalat.length, 1, `tab ${indeks} harus merender BarisGalatTabel`);
      const alertNode = renderDangkal(barisGalat[0].type, barisGalat[0].props).render();
      const alerts = cariSemua(alertNode, (_el, n) => n === 'Alert');
      assert.equal(alerts.length, 1);
      assert.equal(alerts[0].props.severity, 'error');
      assert.match(teksPohon(alerts[0]), /Layanan database sedang sibuk/);

      const tombolCobaLagi = alerts[0].props.action;
      assert.match(teksPohon(tombolCobaLagi), /Coba lagi/);
      tombolCobaLagi.props.onClick();
      assert.equal(refetchLog.at(-1), kunci);
    }
  });

  it('tab refund menonaktifkan tombol Setujui & Cairkan saat ditahan_chargeback = true dan menampilkan Selesaikan Manual untuk DIPROSES', () => {
    const { r } = siapkanHalaman({
      'sa-kantin-refund': {
        isLoading: false,
        isError: false,
        data: {
          items: [
            {
              id: 10,
              kode_pengembalian: 'RFD-CB-01',
              status: 'MENUNGGU_SUPER_ADMIN',
              ditahan_chargeback: true,
              alasan_tahan_chargeback: 'Chargeback top-up pada dompet',
              nominal: 40000,
              nominal_diterima: 37500,
              nama_pemohon_snapshot: 'Budi Wali',
              nama_bank: 'BCA',
              nomor_rekening: '1234567890',
              nama_pemilik_rekening: 'Budi Wali',
              sekolah: { nama: 'SMAN 1' },
              siswa: { nama: 'Raka', status: 'alumni' },
            },
            {
              id: 11,
              kode_pengembalian: 'RFD-PROC-02',
              status: 'DIPROSES',
              ditahan_chargeback: false,
              nominal: 50000,
              nominal_diterima: 47500,
              nama_pemohon_snapshot: 'Siti Wali',
              nama_bank: 'BNI',
              nomor_rekening: '9876543210',
              nama_pemilik_rekening: 'Siti Wali',
              sekolah: { nama: 'SMAN 1' },
              siswa: { nama: 'Salsa', status: 'alumni' },
            },
          ],
        },
      },
    });

    pindahTab(r, 1);
    const pohon = r.render();
    assert.match(teksPohon(pohon), /Chargeback top-up pada dompet/);
    const tombolSetujui = cariSemua(pohon, (el, n) => n === 'Button' && /Setujui & Cairkan/.test(teksPohon(el)))[0];
    assert.equal(tombolSetujui.props.disabled, true);
    const tombolTolak = cariSemua(pohon, (el, n) => n === 'Button' && /^Tolak$/.test(teksPohon(el).trim()))[0];
    assert.equal(tombolTolak.props.disabled, false);
    const tombolManual = cariSemua(pohon, (el, n) => n === 'Button' && /Selesaikan Manual/.test(teksPohon(el)));
    assert.equal(tombolManual.length, 1);
  });

  it('tab PERLU_REFUND dan Penutupan Tunai Saldo Kecil menampilkan baris dan tombol aksi', () => {
    const { r } = siapkanHalaman({
      'sa-kantin-perlu-refund': {
        isLoading: false,
        isError: false,
        data: {
          items: [
            {
              id: 31,
              kode_tagihan: 'TPG-PR-01',
              nama_sekolah: 'SMAN 1',
              nama_siswa: 'Raka Alumni',
              status_siswa: 'alumni',
              nama_wali: 'Budi Wali',
              alasan_gagal: 'Murid sudah keluar',
              nominal: 50000,
              status: 'PERLU_REFUND',
            },
          ],
        },
      },
      'sa-kantin-saldo-kecil': {
        isLoading: false,
        isError: false,
        data: {
          biaya_transfer: 2500,
          items: [
            {
              siswa_id: 's-kecil-1',
              nama_sekolah: 'SMAN 1',
              nama_siswa: 'Salsa Alumni',
              status: 'alumni',
              nis: '1009',
              saldo: 2000,
            },
          ],
        },
      },
    });

    pindahTab(r, 2);
    const pohonPerluRefund = r.render();
    assert.match(teksPohon(pohonPerluRefund), /TPG-PR-01/);
    assert.equal(cariSemua(pohonPerluRefund, (el, n) => n === 'Button' && /Catat Dikembalikan/.test(teksPohon(el))).length, 1);

    pindahTab(r, 3);
    const pohonTunai = r.render();
    assert.match(teksPohon(pohonTunai), /Salsa Alumni/);
    assert.equal(cariSemua(pohonTunai, (el, n) => n === 'Button' && /Catat Penutupan Tunai/.test(teksPohon(el))).length, 1);
  });

  it('Web #1 & #2 (putaran 3) + tinjauan terbaru: rumus dana penampung, galat dialog, hasil tak pasti, dan referensi_eksternal', async () => {
    const sumberKeuangan = readFileSync(
      new URL('../../../views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx', import.meta.url),
      'utf8',
    );
    assert.match(
      sumberKeuangan,
      /Persamaan penampung:[\s\S]*Koreksi Isi Saldo[\s\S]*Pengembalian Saldo[\s\S]*Pemulihan Pengembalian Saldo/,
    );

    const diinvalidasi = [];
    const opsiMutasi = [];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: (q) => diinvalidasi.push(q.queryKey[0]) },
      useMutation: (opsi) => {
        opsiMutasi.push(opsi);
        return { mutate: () => {}, isPending: false };
      },
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'sa-kantin-perlu-refund') {
          return {
            isLoading: false,
            isError: false,
            data: {
              items: [{
                id: 31,
                kode_tagihan: 'TPG-PR-ERR',
                nominal: 50000,
                biaya_layanan: 4000,
                total_bayar: 54000,
                status: 'PERLU_REFUND',
              }],
            },
            refetch: () => {},
          };
        }
        return { isLoading: false, isError: false, data: { items: [] }, refetch: () => {} };
      },
    };
    const r = renderDangkal(m.halaman.default, {});
    pindahTab(r, 2);
    // PERLU_REFUND menampilkan total bayar dan rincian biaya layanan
    assert.match(teksPohon(r.render()), /Rp 54\.000/);
    assert.match(teksPohon(r.render()), /Rp 4\.000/);

    // Buka dialog Catat Dikembalikan
    const btnBuka = cariSemua(r.render(), (el, n) => n === 'Button' && /Catat Dikembalikan/.test(teksPohon(el)))[0];
    btnBuka.props.onClick();
    // Simulasikan mutasi selesaikanPerluRefund gagal (indeks mutasi ke-5 dari 6)
    const mutasiPerluRefund = opsiMutasi.at(-2);
    const ctx = await mutasiPerluRefund.onMutate({});
    mutasiPerluRefund.onError(
      { response: { status: 409, data: { msg: 'Tagihan sudah diselesaikan petugas lain' } } },
      {},
      ctx,
    );

    assert.ok(diinvalidasi.includes('sa-kantin-perlu-refund'), 'data wajib disegarkan ulang saat mutasi gagal');
    const pohonSesudah = r.render();
    const dialogsTerbuka = cariSemua(pohonSesudah, (el, n) => n === 'Dialog' && el.props.open === true);
    assert.equal(dialogsTerbuka.length, 1);
    const alertDalamDialog = cariSemua(dialogsTerbuka[0], (_el, n) => n === 'Alert');
    assert.equal(alertDalamDialog.length, 1, 'galat wajib tampil di dalam Dialog, bukan tertutup Dialog');
    assert.match(teksPohon(alertDalamDialog[0]), /Tagihan sudah diselesaikan petugas lain/);

    // Hasil tidak pasti (504 / jaringan putus) menampilkan warning tanpa menyebut "gagal"
    const ctxTakPasti = await mutasiPerluRefund.onMutate({});
    mutasiPerluRefund.onError({ response: { status: 504 } }, {}, ctxTakPasti);
    const dialogTakPasti = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const peringatan = cariSemua(dialogTakPasti, (el, n) => n === 'Alert' && el.props.severity === 'warning');
    assert.equal(peringatan.length, 1);
    assert.match(teksPohon(peringatan[0]), /Belum dapat dipastikan|belum dapat dipastikan/i);
    assert.doesNotMatch(teksPohon(peringatan[0]), /gagal/i);
  });

  it('dialog Selesaikan Manual menyediakan isian referensi_eksternal dan mengirimkannya dalam payload', () => {
    const dikirim = [];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: () => {} },
      useMutation: (opsi) => ({
        mutate: (v) => dikirim.push({ fn: opsi.mutationFn?.name, v }),
        isPending: false,
      }),
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'sa-kantin-pencairan') {
          return {
            isLoading: false,
            isError: false,
            data: {
              items: [{
                id: 77,
                kode_pencairan: 'DISB-77',
                status: 'DIPROSES',
                nominal: 100000,
                biaya_transfer: 2500,
                nominal_diterima: 97500,
                kantin: { nama_kantin: 'Kantin A' },
                sekolah: { nama: 'SMAN 1' },
                referensi_eksternal: '',
              }],
            },
            refetch: () => {},
          };
        }
        return { isLoading: false, isError: false, data: { items: [] }, refetch: () => {} };
      },
    };
    const r = renderDangkal(m.halaman.default, {});
    const btnManual = cariSemua(r.render(), (el, n) => n === 'Button' && /Selesaikan Manual/.test(teksPohon(el)))[0];
    btnManual.props.onClick();

    const dialog = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const inputRef = cariSemua(dialog, (el, n) => n === 'TextField' && /Nomor Referensi Penyedia \/ IRIS/i.test(el.props.label || ''))[0];
    const inputBukti = cariSemua(dialog, (el, n) => n === 'TextField' && /Nomor Bukti/i.test(el.props.label || ''))[0];
    assert.ok(inputRef, 'dialog penyelesaian manual wajib memiliki isian Referensi IRIS');
    inputRef.props.onChange({ target: { value: 'IRIS-REF-991' } });
    inputBukti.props.onChange({ target: { value: 'Dashboard IRIS #991' } });

    const dialogBaru = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const btnSimpan = cariSemua(dialogBaru, (el, n) => n === 'Button' && /Simpan Keputusan Manual/.test(teksPohon(el)))[0];
    btnSimpan.props.onClick();

    assert.equal(dikirim.length, 1);
    assert.equal(dikirim[0].v.id, 77);
    assert.equal(dikirim[0].v.payload.referensi_eksternal, 'IRIS-REF-991');
    assert.equal(dikirim[0].v.payload.bukti_manual, 'Dashboard IRIS #991');
  });

  it('referensi_eksternal dibatasi 3-100 karakter, dikunci jika sudah terisi, status mentah tidak tampil, dan dialogTakPasti tidak bocor antar dialog', async () => {
    const opsiMutasi = [];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: () => {} },
      useMutation: (opsi) => {
        opsiMutasi.push(opsi);
        return { mutate: () => {}, isPending: false };
      },
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'sa-kantin-pencairan') {
          return {
            isLoading: false,
            isError: false,
            data: {
              items: [
                {
                  id: 81,
                  kode_pencairan: 'DISB-81',
                  status: 'DIPROSES',
                  nominal: 100000,
                  nominal_diterima: 97500,
                  kantin: { nama_kantin: 'Kantin A' },
                  sekolah: { nama: 'SMAN 1' },
                  referensi_eksternal: 'IRIS-SUDAH-ADA',
                },
                {
                  id: 82,
                  kode_pencairan: 'DISB-82',
                  status: 'DIPROSES',
                  nominal: 100000,
                  nominal_diterima: 97500,
                  kantin: { nama_kantin: 'Kantin B' },
                  sekolah: { nama: 'SMAN 1' },
                  referensi_eksternal: '',
                },
              ],
            },
            refetch: () => {},
          };
        }
        if (opsi.queryKey[0] === 'sa-kantin-saldo-kecil') {
          return {
            isLoading: false,
            isError: false,
            data: {
              biaya_transfer: 2500,
              items: [{ siswa_id: 's-1', nama_sekolah: 'SMAN 1', nama_siswa: 'Budi', status: 'mutasi_keluar', nis: '123', saldo: 1000 }],
            },
            refetch: () => {},
          };
        }
        return { isLoading: false, isError: false, data: { items: [] }, refetch: () => {} };
      },
    };
    const r = renderDangkal(m.halaman.default, {});

    // 1) Baris dengan referensi_eksternal tersimpan: field dikunci (disabled)
    const btnsManual = cariSemua(r.render(), (el, n) => n === 'Button' && /Selesaikan Manual/.test(teksPohon(el)));
    btnsManual[0].props.onClick();
    let dialog = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    let inputRef = cariSemua(dialog, (el, n) => n === 'TextField' && /Nomor Referensi Penyedia \/ IRIS/i.test(el.props.label || ''))[0];
    assert.equal(inputRef.props.disabled, true);

    // Simulasikan hasil tak pasti pada dialog 1, lalu tutup lewat Batal dan buka dialog baris 2 -> peringatan tidak bocor
    const mutasiManualPencairan = opsiMutasi[2];
    const ctx = await mutasiManualPencairan.onMutate({});
    mutasiManualPencairan.onError({ response: { status: 504 } }, {}, ctx);
    dialog = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    assert.equal(cariSemua(dialog, (el, n) => n === 'Alert' && el.props.severity === 'warning').length, 1);
    cariSemua(dialog, (el, n) => n === 'Button' && /^Batal$/.test(teksPohon(el).trim()))[0].props.onClick();

    // 2) Buka baris 2 tanpa referensi: peringatan bersih, input aktif, <3 karakter menonaktifkan tombol Simpan
    cariSemua(r.render(), (el, n) => n === 'Button' && /Selesaikan Manual/.test(teksPohon(el)))[1].props.onClick();
    dialog = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    assert.equal(cariSemua(dialog, (el, n) => n === 'Alert' && el.props.severity === 'warning').length, 0);
    inputRef = cariSemua(dialog, (el, n) => n === 'TextField' && /Nomor Referensi Penyedia \/ IRIS/i.test(el.props.label || ''))[0];
    const inputBukti = cariSemua(dialog, (el, n) => n === 'TextField' && /Nomor Bukti/i.test(el.props.label || ''))[0];
    assert.equal(inputRef.props.disabled, false);
    assert.equal(inputRef.props.inputProps.maxLength, 100);
    inputBukti.props.onChange({ target: { value: 'Bukti sah' } });
    inputRef.props.onChange({ target: { value: 'ab' } }); // < 3 karakter
    dialog = cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const btnSimpan = cariSemua(dialog, (el, n) => n === 'Button' && /Simpan Keputusan Manual/.test(teksPohon(el)))[0];
    assert.equal(btnSimpan.props.disabled, true);

    // 3) Tab saldo kecil memetakan mutasi_keluar -> Pindah / Keluar, tanpa status mentah
    pindahTab(r, 3);
    const teksTab3 = teksPohon(r.render());
    assert.match(teksTab3, /Pindah \/ Keluar/);
    assert.doesNotMatch(teksTab3, /mutasi_keluar/);
  });

  it('penutupan tunai mengirim saldo yang tampil; saldo yang berubah menutup dialog, memberi pesan, dan memuat ulang daftar', async () => {
    let saldo = 2000;
    const terkirim = [];
    const dimuatUlang = [];
    const jawab = [
      () => Promise.reject({ response: { status: 409, data: { kode: 'SALDO_BERUBAH', msg: 'Saldo dompet murid berubah.' } } }),
      () => Promise.resolve({ data: { msg: 'Tercatat.' } }),
    ];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: (q) => dimuatUlang.push(q.queryKey[0]) },
      useMutation: mutasiTiruan,
      kirim: (_url, badan) => { terkirim.push(badan); return jawab.shift()(); },
      useQuery: (opsi) => ({
        isLoading: false,
        isError: false,
        refetch: () => {},
        data: opsi.queryKey[0] === 'sa-kantin-saldo-kecil'
          ? { biaya_transfer: 2500, items: [{ siswa_id: 's-1', nama_siswa: 'Salsa', status: 'alumni', saldo }] }
          : { items: [] },
      }),
    };
    const r = renderDangkal(m.halaman.default, {});
    pindahTab(r, 3);
    const dialog = () => cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const catat = async () => {
      cariSemua(r.render(), (el, n) => n === 'Button' && /Catat Penutupan Tunai/.test(teksPohon(el)))[0].props.onClick();
      cariSemua(dialog(), (_el, n) => n === 'TextField')[0].props.onChange({ target: { value: 'KW-01' } });
      cariSemua(dialog(), (el, n) => n === 'Button' && /Catat & Tutup Saldo/.test(teksPohon(el)))[0].props.onClick();
      await tunggu();
    };
    const alerts = () => cariSemua(r.render(), (_el, n) => n === 'Alerts')[0].props;

    await catat();
    assert.deepEqual(terkirim[0], { siswa_id: 's-1', saldo_dikonfirmasi: 2000, bukti_penyerahan: 'KW-01' });
    assert.equal(dialog(), undefined, 'dialog yang memegang saldo lama wajib tertutup');
    assert.match(alerts().error, /Saldo Salsa bukan lagi Rp 2\.000.*belum dicatat/);
    assert.ok(dimuatUlang.includes('sa-kantin-saldo-kecil'));

    saldo = 1500;
    await catat();
    assert.equal(terkirim[1].saldo_dikonfirmasi, 1500);
    assert.equal(alerts().success, 'Tercatat.');
    assert.equal(alerts().error, '');
  });

  /** Halaman dengan satu baris DIPROSES pada tab pencairan dan tab pengembalian. */
  const bukaManual = ({ tab = 0, baris = {}, jawab = [] } = {}) => {
    const terkirim = [];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: () => {} },
      useMutation: mutasiTiruan,
      kirim: async (url, badan) => { terkirim.push({ url, badan }); return (jawab.shift() ?? (() => ({ data: { msg: 'Tercatat.' } })))(); },
      useQuery: (opsi) => ({
        isLoading: false,
        isError: false,
        refetch: () => {},
        data: {
          items: ['sa-kantin-pencairan', 'sa-kantin-refund'].includes(opsi.queryKey[0])
            ? [{ id: 5, kode_pencairan: 'PCR-5', kode_pengembalian: 'RFD-5', status: 'DIPROSES', nominal: 60000, referensi_eksternal: null, ...baris }]
            : [],
        },
      }),
    };
    const r = renderDangkal(m.halaman.default, {});
    pindahTab(r, tab);
    const dialog = () => cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const cari = (nama, pola = /./) => cariSemua(dialog(), (el, n) => n === nama && pola.test(el.props.label || teksPohon(el)))[0];
    return {
      r,
      terkirim,
      dialog,
      buka: () => cariSemua(r.render(), (el, n) => n === 'Button' && /Selesaikan Manual/.test(teksPohon(el)))[0].props.onClick(),
      batal: () => cari('Button', /^Batal$/).props.onClick(),
      isi: (pola, value) => cari('TextField', pola).props.onChange({ target: { value } }),
      keputusan: (value) => cari('CustomSelect').props.onChange({ target: { value } }),
      pernyataan: () => cari('FormControlLabel')?.props.control.props,
      simpan: () => cari('Button', /Simpan Keputusan Manual/).props,
    };
  };

  for (const [tab, jalur] of [[0, 'pencairan'], [1, 'pengembalian-saldo']]) {
    it(`selesaikan manual ${jalur}: SELESAI tanpa referensi menuntut centang sengaja yang kosong lagi tiap dialog dibuka`, async () => {
      const f = bukaManual({ tab });
      f.buka();
      f.isi(/Nomor Bukti/, 'MUTASI-BCA-01');
      assert.equal(f.pernyataan().checked, false);
      assert.equal(f.simpan().disabled, true);
      f.pernyataan().onChange({ target: { checked: true } });
      assert.equal(f.simpan().disabled, false);

      f.batal();
      f.buka();
      assert.equal(f.pernyataan().checked, false, 'centang tidak terbawa ke dialog berikutnya');
      f.isi(/Nomor Bukti/, 'MUTASI-BCA-01');
      f.isi(/^Catatan/, 'Transfer lewat teller');
      f.pernyataan().onChange({ target: { checked: true } });
      f.simpan().onClick();
      await tunggu();
      assert.match(f.terkirim[0].url, new RegExp(`/${jalur}/5/selesaikan-manual$`));
      assert.deepEqual(f.terkirim[0].badan, {
        keputusan: 'SELESAI', bukti_manual: 'MUTASI-BCA-01', dibayar_di_luar_penyedia: true, catatan: 'Transfer lewat teller',
      });
    });
  }

  it('selesaikan manual: pernyataan tidak diminta atau dikirim untuk GAGAL, baris berreferensi, atau kredensial PG ditolak', async () => {
    const kasus = [
      [{}, (f) => f.keputusan('GAGAL')],
      [{}, (f) => f.isi(/Referensi Penyedia/, 'IRIS-9')],
      [{ referensi_eksternal: 'IRIS-1' }],
      [{ tahap_pg: 'DITOLAK_AUTH_PG_401' }],
      [{ tahap_pg: 'DITOLAK_AUTH_PG_403' }],
    ];
    for (const [baris, ubah] of kasus) {
      const f = bukaManual({ baris });
      f.buka();
      f.pernyataan()?.onChange({ target: { checked: true } });
      ubah?.(f);
      f.isi(/Nomor Bukti/, 'Bukti sah');
      assert.equal(f.pernyataan(), undefined, JSON.stringify(baris));
      assert.equal(f.simpan().disabled, false);
      f.simpan().onClick();
      await tunggu();
      assert.equal('dibayar_di_luar_penyedia' in f.terkirim[0].badan, false);
    }
    // Centang lama tidak hidup lagi ketika keputusan dikembalikan ke SELESAI.
    const f = bukaManual();
    f.buka();
    f.pernyataan().onChange({ target: { checked: true } });
    f.keputusan('GAGAL');
    f.keputusan('SELESAI');
    assert.equal(f.pernyataan().checked, false);
  });

  it('selesaikan manual: bukti dan catatan dibatasi, dan pesan server 400, 404, 409, 422, 503 tampil di dialog', async () => {
    const f = bukaManual({
      baris: { referensi_eksternal: 'IRIS-1' },
      jawab: [400, 404, 409, 422, 503].map((status) => () => Promise.reject({
        response: { status, data: { kode: status === 503 ? 'PENYEDIA_PG_GALAT' : 'KONFLIK_DATA', msg: `Pesan server ${status}.` } },
      })),
    });
    f.buka();
    f.isi(/Nomor Bukti/, 'x'.repeat(151));
    assert.equal(f.simpan().disabled, true);
    f.isi(/Nomor Bukti/, 'x'.repeat(150));
    for (const [status, warna] of [[400, 'error'], [404, 'error'], [409, 'error'], [422, 'error'], [503, 'warning']]) {
      f.simpan().onClick();
      await tunggu();
      const alert = cariSemua(f.dialog(), (_el, n) => n === 'Alert');
      assert.equal(alert.length, 1);
      assert.equal(alert[0].props.severity, warna);
      assert.match(teksPohon(alert[0]), new RegExp(`Pesan server ${status}\\.`));
    }
  });

  it('tahap PG tampil dengan label baca di tab pencairan dan tab pengembalian, tanpa kode mentah', () => {
    const { r } = siapkanHalaman({
      'sa-kantin-pencairan': { data: { items: [{ id: 1, status: 'DIPROSES', tahap_pg: 'SEDANG_DIKIRIM_PG', nominal: 1 }] } },
      'sa-kantin-refund': {
        data: {
          items: [
            { id: 2, status: 'DIPROSES', tahap_pg: 'MENUNGGU_CEK_PG', nominal: 1 },
            { id: 3, status: 'MENUNGGU_SUPER_ADMIN', tahap_pg: 'DITAHAN_CHARGEBACK', ditahan_chargeback: true, nominal: 1 },
          ],
        },
      },
    });
    const isi = teksPohon(r.render());
    assert.match(isi, /Sedang dikirim ke PG/);
    assert.doesNotMatch(isi, /DIPROSES|SEDANG_|SEDANG DIKIRIM/);
    pindahTab(r, 1);
    const refund = teksPohon(r.render());
    assert.match(refund, /Menunggu pengecekan di PG/);
    assert.doesNotMatch(refund, /MENUNGGU|DITAHAN_/);
  });

  it('kirim ulang yang dijawab saldo sudah Rp0 menutup dialog, memuat ulang daftar, dan menunjuk riwayat', async () => {
    const terkirim = [];
    const dimuatUlang = [];
    const jawab = [
      () => Promise.reject({ response: { status: 504 } }),
      () => Promise.reject({ response: { status: 422, data: { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' } } }),
    ];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: (q) => dimuatUlang.push(q.queryKey[0]) },
      useMutation: mutasiTiruan,
      kirim: (_url, badan) => { terkirim.push(badan); return jawab.shift()(); },
      useQuery: (opsi) => ({
        isLoading: false,
        isError: false,
        refetch: () => {},
        data: opsi.queryKey[0] === 'sa-kantin-saldo-kecil'
          ? { biaya_transfer: 2500, items: [{ siswa_id: 's-1', nama_siswa: 'Salsa', status: 'alumni', saldo: 2000 }] }
          : { items: [] },
      }),
    };
    const r = renderDangkal(m.halaman.default, {});
    pindahTab(r, 3);
    const dialog = () => cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const simpan = async () => {
      cariSemua(dialog(), (el, n) => n === 'Button' && /Catat & Tutup Saldo/.test(teksPohon(el)))[0].props.onClick();
      await tunggu();
    };
    const peringatan = () => cariSemua(r.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning')
      .map((el) => teksPohon(el)).join(' ');

    cariSemua(r.render(), (el, n) => n === 'Button' && /Catat Penutupan Tunai/.test(teksPohon(el)))[0].props.onClick();
    cariSemua(dialog(), (_el, n) => n === 'TextField')[0].props.onChange({ target: { value: 'KW-01' } });
    await simpan();
    assert.ok(dialog(), 'hasil belum pasti: dialog tetap terbuka');
    dimuatUlang.length = 0;

    await simpan();
    assert.equal(terkirim.length, 2);
    assert.equal(dialog(), undefined, 'dialog ditutup');
    assert.ok(dimuatUlang.includes('sa-kantin-saldo-kecil'));
    assert.match(peringatan(), /Saldo Salsa sudah Rp0.*kemungkinan sudah tercatat.*periksa riwayatnya/);
    assert.equal(cariSemua(r.render(), (_el, n) => n === 'Alerts')[0].props.error, '');
  });

  it('penutupan tunai yang dijawab tanpa dompet atau bukan HTTP 422 menampilkan pesan server tanpa klaim sudah tercatat', async () => {
    const dimuatUlang = [];
    const jawab = [
      () => Promise.reject({ response: { status: 422, data: { kode: 'SALDO_KOSONG', msg: 'Murid tidak memiliki dompet kantin.' } } }),
      () => Promise.reject({ response: { status: 400, data: { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' } } }),
      () => Promise.reject({ response: { status: 500, data: { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' } } }),
    ];
    globalThis.__uji = {
      state: { user: { userId: 1, role: 'super admin' } },
      queryClient: { invalidateQueries: (q) => dimuatUlang.push(q.queryKey[0]) },
      useMutation: mutasiTiruan,
      kirim: () => jawab.shift()(),
      useQuery: (opsi) => ({
        isLoading: false,
        isError: false,
        refetch: () => {},
        data: opsi.queryKey[0] === 'sa-kantin-saldo-kecil'
          ? { biaya_transfer: 2500, items: [{ siswa_id: 's-1', nama_siswa: 'Salsa', status: 'alumni', saldo: 2000 }] }
          : { items: [] },
      }),
    };
    const r = renderDangkal(m.halaman.default, {});
    pindahTab(r, 3);
    const dialog = () => cariSemua(r.render(), (el, n) => n === 'Dialog' && el.props.open === true)[0];
    const simpan = async () => {
      cariSemua(dialog(), (el, n) => n === 'Button' && /Catat & Tutup Saldo/.test(teksPohon(el)))[0].props.onClick();
      await tunggu();
    };

    cariSemua(r.render(), (el, n) => n === 'Button' && /Catat Penutupan Tunai/.test(teksPohon(el)))[0].props.onClick();
    cariSemua(dialog(), (_el, n) => n === 'TextField')[0].props.onChange({ target: { value: 'KW-01' } });

    await simpan();
    assert.ok(dialog(), 'dialog tetap terbuka saat murid tidak memiliki dompet');
    assert.ok(dimuatUlang.includes('sa-kantin-saldo-kecil'));
    let alertDialog = cariSemua(dialog(), (_el, n) => n === 'Alert');
    assert.equal(alertDialog.length, 1);
    assert.equal(alertDialog[0].props.severity, 'error');
    assert.match(teksPohon(alertDialog[0]), /Murid tidak memiliki dompet kantin\./);
    assert.equal(cariSemua(r.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning').length, 0);
    assert.doesNotMatch(teksPohon(r.render()), /sudah Rp0|kemungkinan sudah tercatat/i);

    dimuatUlang.length = 0;
    await simpan();
    assert.ok(dialog(), 'dialog tetap terbuka bila status HTTP 400');
    assert.ok(dimuatUlang.includes('sa-kantin-saldo-kecil'));
    alertDialog = cariSemua(dialog(), (_el, n) => n === 'Alert');
    assert.equal(alertDialog.length, 1);
    assert.equal(alertDialog[0].props.severity, 'error');
    assert.match(teksPohon(alertDialog[0]), /Saldo dompet murid sudah Rp0\./);
    assert.equal(cariSemua(r.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning').length, 0);
    assert.doesNotMatch(teksPohon(r.render()), /kemungkinan sudah tercatat/i);

    dimuatUlang.length = 0;
    await simpan();
    assert.ok(dialog(), 'dialog tetap terbuka bila status HTTP 500');
    assert.ok(dimuatUlang.includes('sa-kantin-saldo-kecil'));
    alertDialog = cariSemua(dialog(), (_el, n) => n === 'Alert');
    assert.equal(alertDialog.length, 1);
    assert.equal(alertDialog[0].props.severity, 'warning');
    assert.match(teksPohon(alertDialog[0]), /belum dapat dipastikan/i);
    assert.doesNotMatch(teksPohon(r.render()), /sudah Rp0|kemungkinan sudah tercatat/i);
  });
});
