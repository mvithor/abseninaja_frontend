// Layar sambung kembali yang sungguhan dijalankan dengan hook tiruan: kapan GET dipanggil, apa yang tampil sebelum
// guru setuju, bahwa tidak ada centang bawaan, dan apa yang terjadi sesudah tiap jawaban POST.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { CONTOH_SAMBUNGAN, CONTOH_TANPA_BEDA } from './contohKontrak.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/apps/guru-lad/sambungan/SambunganKelas.jsx',
      halaman: 'src/apps/guru-lad/sambungan/DaftarBerhalaman.jsx',
      dialog: 'src/apps/guru-lad/sambungan/DialogSambungan.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      sinkron: 'src/apps/guru-lad/sinkron/sinkron.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async (url) => ({ data: { url } }),
          post: async (url, badan) => { globalThis.__kiriman.push([url, badan]); const j = globalThis.__jawaban.shift();
            if (j instanceof Error) throw j; return { data: await j }; },
        };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;`,
      },
    },
  );
});

const PENANDA = 'k1:7f3a9c0e5b2d4f6a8c1e3b5d7f9a0c2e';
const PERBEDAAN = {
  identitas: [{ kolom: 'nama_kelas', lad: '7A', absenin: 'VII A' }],
  murid: {
    ditambah: 1, diubah: 0, keluar: 1,
    daftar: [{ jenis: 'ditambah', siswa_id: null, nama: 'Citra', nis: '3' }, { jenis: 'keluar', siswa_id: 1 }],
  },
  kehadiran: {
    diubah: 1,
    diisi: 1,
    jumlah: {
      ditimpa: 1, disamakan: 0, dipertahankan: 0, ditambah: 1, salinan_diubah: 0, salinan_dihapus: 0, tanggal_dipulihkan: 0,
    },
    murid: [{ siswa_id: 1, nama: 'Ahmad', nis: '1' }],
    pertemuan: [{ pertemuan_id: 10, nomor: 1, tanggal: '2027-01-04', tanggal_baru: null, jam_mulai: null, jam_selesai: null, buatan_guru: false }],
    isian_guru: [{ murid: 0, pertemuan: 0, jenis: 'ditimpa', lad: 'I', absenin: 'H', alasan: null, dapat_diganti_kelak: false }],
    perubahan: [{ murid: 0, pertemuan: 0, jenis: 'ditambah', lad: null, absenin: 'H' }],
  },
  sumber_berubah: true,
};
const BISA = { bisa_disambung: true, tersambung: false, penanda: PENANDA, perbedaan: PERBEDAAN };
const KELAS = {
  id: 31, nama_kelas: '7A', mapel: 'Fikih', jenis: 'NYATA', sumber: 'ABSENIN',
  sambungan: { disinkron_pada: '2027-01-04T07:15:00+07:00', lepas_pada: '2027-01-10T06:00:00+07:00' },
};
const SISWA = [{ id: 1, urutan: 1, nama: 'Ahmad', nis: '1' }];
const galat = (status, kode, headers = {}) => Object.assign(new Error('x'), {
  isAxiosError: true, response: { status, headers, data: { msg: 'pesan server', ...(kode ? { kode } : {}) } },
});

/** Pasang layar; `pratinjau` menjadi hasil kueri GET dan dapat diganti di tengah uji. */
function pasang({
  pratinjau = { data: BISA }, kelas = KELAS, jawaban = [], queryClient = null,
} = {}) {
  const catatan = {
    reset: [], hapus: [], berubah: 0, opsi: null, ulang: 0, akses: [], keDaftar: 0,
    // Jawaban sinkron yang tersimpan untuk akun 7: dua kelas menunggu persetujuan (31 ini dan 32).
    sinkron: { dilewati: false, menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: '7A' }, { kelas_mapel_id: 32, nama_kelas: '7B' }] },
    tulisSinkron: 0,
  };
  globalThis.__kiriman = [];
  globalThis.__jawaban = [...jawaban];
  let kini = pratinjau;
  let waktu = 1;
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    queryClient: queryClient ?? {
      resetQueries: (f) => { catatan.reset.push(f.queryKey); },
      removeQueries: (f) => { catatan.hapus.push(f.queryKey); },
      invalidateQueries: (f) => { catatan.akses.push(f.queryKey); },
      setQueryData: (kunci, ubah) => {
        assert.deepEqual(kunci, ['lad', 'sinkron', 7]);
        catatan.tulisSinkron += 1;
        catatan.sinkron = ubah(catatan.sinkron);
      },
    },
    useQuery: (opsi) => {
      catatan.opsi = opsi;
      return {
        data: undefined, error: null, isFetching: false, refetch: () => { catatan.ulang += 1; }, dataUpdatedAt: waktu, ...kini,
      };
    },
  };
  const props = {
    kelasId: '31', kelas, siswa: SISWA, onBerubah: () => { catatan.berubah += 1; }, onKelasHilang: () => { catatan.keDaftar += 1; },
  };
  const r = renderDangkal(m.layar.default, props);
  const pohon = () => r.render();
  const dialog = () => cariNama(pohon(), 'DialogSambungan')?.props;
  const alert = () => cariSemua(pohon(), (_e, n) => n === 'AlertOtomatis' || n === 'Alert');
  return {
    catatan,
    pohon,
    dialog,
    alert,
    teks: () => alert().map((a) => `${a.props.severity}: ${teksPohon(a.props.children)}`).join(' | '),
    ganti: (baru) => { kini = baru; waktu += 1; },
    gantiKelas: (baru) => r.render({ ...props, kelas: baru }),
    buka: () => {
      const tombol = cariSemua(pohon(), (_e, n) => n === 'Button').find((b) => /Periksa perbedaan/.test(teksPohon(b)));
      tombol.props.onClick();
    },
    /** Centang lalu tekan Sambungkan kembali, dan tunggu sampai prosesnya selesai. */
    setujui: async () => {
      dialog().onCentang(true);
      await dialog().onSetuju();
    },
  };
}

describe('Kelas terputus', () => {
  it('membaca sambungan saat kelas dibuka, tanpa menulis, dan memberi keterangan terputus', () => {
    const p = pasang();
    p.pohon();
    assert.equal(p.catatan.opsi.enabled, true);
    assert.deepEqual(p.catatan.opsi.queryKey, ['lad', 'sambungan', 7, '31']);
    assert.match(p.teks(), /terputus dari Abseninaja sejak Minggu, 10 Januari 2027/);
    assert.equal(globalThis.__kiriman.length, 0);
    assert.equal(p.dialog().buka, false);
  });

  it('kelas tersambung tidak membaca apa pun dan tidak menampilkan apa pun', () => {
    const p = pasang({ kelas: { ...KELAS, sambungan: { disinkron_pada: null, lepas_pada: null } }, pratinjau: {} });
    p.pohon();
    assert.equal(p.catatan.opsi.enabled, false);
    assert.equal(p.alert().length, 0);
    assert.equal(p.dialog(), undefined);
  });

  it('belum dapat disambung: keterangan tanpa tombol persetujuan', () => {
    const p = pasang({ pratinjau: { data: { bisa_disambung: false, tersambung: false, penanda: null, perbedaan: null } } });
    assert.match(p.teks(), /Belum dapat disambung kembali/);
    assert.equal(cariSemua(p.pohon(), (_e, n) => n === 'Button').some((b) => /Periksa perbedaan/.test(teksPohon(b))), false);
  });

  it('pratinjau gagal: pesan dan Coba lagi, tanpa tombol persetujuan', () => {
    const p = pasang({ pratinjau: { error: Object.assign(new Error('Network Error'), { isAxiosError: true }) } });
    assert.match(p.teks(), /Tidak dapat terhubung/);
    const coba = p.alert().find((a) => a.props.action).props.action;
    assert.equal(teksPohon(coba), 'Coba lagi');
    coba.props.onClick();
    assert.equal(p.catatan.ulang, 1);
  });

  it('server menyatakan sudah tersambung: data kelas dimuat ulang sekali, bukan pesan berhasil', () => {
    const p = pasang({ pratinjau: { data: { bisa_disambung: false, tersambung: true, penanda: null, perbedaan: null } } });
    p.pohon();
    p.pohon();
    assert.equal(p.catatan.berubah, 1);
    assert.match(p.teks(), /info: Menurut server, kelas ini sudah tersambung/);
    assert.doesNotMatch(p.teks(), /success/);
  });
});

describe('Daftar menunggu persetujuan pada jawaban sinkron', () => {
  const menunggu = (p) => p.catatan.sinkron.menunggu_konfirmasi.map((k) => k.kelas_mapel_id);
  const KELAS_HILANG = Object.assign(galat(404), { response: { status: 404, headers: {}, data: { msg: 'Kelas tidak ditemukan' } } });

  it('kelas terputus yang belum disetujui tetap tercatat menunggu', () => {
    const p = pasang();
    p.pohon();
    assert.deepEqual(menunggu(p), [31, 32]);
    assert.equal(p.catatan.tulisSinkron, 0);
  });

  it('persetujuan berhasil: kelas ini keluar dari daftar menunggu, kelas lain tetap, tanpa permintaan tambahan', async () => {
    const p = pasang({ jawaban: [{ tersambung: true }] });
    p.buka();
    await p.setujui();
    p.pohon();
    assert.deepEqual(menunggu(p), [32]);
    assert.equal(p.catatan.tulisSinkron, 1);
    assert.equal(globalThis.__kiriman.length, 1, 'hanya POST persetujuan');
    assert.equal(p.catatan.akses.some((k) => k.includes('sinkron')), false, 'sinkron tidak dipicu ulang');
    assert.deepEqual(p.catatan.reset, [], 'tanpa muat ulang pratinjau');
  });

  it('sinkron yang sudah berjalan dan jawabannya tiba sesudah persetujuan tidak menghidupkan lagi banner kelas ini', async () => {
    const qc = new QueryClient();
    let lepas;
    const tertahan = new Promise((selesai) => { lepas = selesai; });
    const jawabanSinkron = () => ({
      dilewati: false, selesai: true, terhubung: true, menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: '7A' }, { kelas_mapel_id: 32, nama_kelas: '7B' }],
    });
    const berjalan = qc.fetchQuery(m.sinkron.opsiSinkron({
      qc, userId: 7, kirim: async () => { await tertahan; return jawabanSinkron(); }, sesi: () => 1,
    }));
    const p = pasang({ jawaban: [{ tersambung: true }], queryClient: qc });
    p.buka();
    await p.setujui();
    lepas();
    await berjalan;
    const sisa = m.sinkron.ringkasHasil(qc.getQueryData(m.sinkron.kunciSinkron(7))).menunggu.map((k) => k.id);
    assert.deepEqual(sisa, [32], 'kelas 31 tidak muncul lagi, kelas 32 tetap menunggu');
    assert.equal(globalThis.__kiriman.length, 1, 'hanya POST persetujuan');
    // Sinkron baru sesudahnya yang memuat kelas itu lagi (terputus lagi) tampil.
    await qc.fetchQuery(m.sinkron.opsiSinkron({ qc, userId: 7, kirim: async () => jawabanSinkron(), sesi: () => 1, paksa: true }));
    assert.deepEqual(m.sinkron.ringkasHasil(qc.getQueryData(m.sinkron.kunciSinkron(7))).menunggu.map((k) => k.id), [31, 32]);
  });

  it('jawaban sinkron lain pada kelas yang sama tidak diubah dua kali', async () => {
    const p = pasang({ jawaban: [{ tersambung: true }] });
    p.buka();
    await p.setujui();
    p.pohon();
    p.pohon();
    assert.equal(p.catatan.tulisSinkron, 1);
  });

  it('server menyatakan sudah tersambung: kelas ini keluar dari daftar menunggu', () => {
    const p = pasang({ pratinjau: { data: { bisa_disambung: false, tersambung: true, penanda: null, perbedaan: null } } });
    p.pohon();
    assert.deepEqual(menunggu(p), [32]);
  });

  it('hasil belum pasti yang ternyata tersambung: kelas ini keluar dari daftar menunggu', async () => {
    const p = pasang({ jawaban: [galat(502)] });
    p.buka();
    await p.setujui();
    p.pohon();
    assert.deepEqual(menunggu(p), [31, 32], 'belum pasti: masih tercatat menunggu');
    p.gantiKelas({ ...KELAS, sambungan: { lepas_pada: null } });
    assert.deepEqual(menunggu(p), [32]);
  });

  for (const [nama, kasus] of [
    ['kelas tidak ditemukan (POST 404)', { jawaban: [KELAS_HILANG] }],
    ['kelas manual (POST 409 KELAS_MANUAL)', { jawaban: [galat(409, 'KELAS_MANUAL')] }],
    ['kelas tidak ditemukan (GET 404)', { pratinjau: { error: KELAS_HILANG } }],
    ['kelas manual (GET 409 KELAS_MANUAL)', { pratinjau: { error: galat(409, 'KELAS_MANUAL') } }],
  ]) {
    it(`${nama}: kelas ini keluar dari daftar menunggu karena tidak dapat disambung`, async () => {
      const p = pasang(kasus);
      if (kasus.jawaban) { p.buka(); await p.setujui(); }
      p.pohon();
      assert.deepEqual(menunggu(p), [32]);
    });
  }

  for (const [nama, error] of [
    ['SAMBUNGAN_BERUBAH', galat(409, 'SAMBUNGAN_BERUBAH')], ['KELAS_LEPAS', galat(409, 'KELAS_LEPAS')], ['422', galat(422, 'ISIAN_TIDAK_SAH')],
    ['500', galat(500)],
  ]) {
    it(`${nama}: kelas belum tersambung, jadi tetap tercatat menunggu`, async () => {
      const p = pasang({ jawaban: [error] });
      p.buka();
      await p.setujui();
      p.pohon();
      assert.deepEqual(menunggu(p), [31, 32]);
      assert.equal(p.catatan.tulisSinkron, 0);
    });
  }

  it('sesi berganti selagi persetujuan dikirim: cache sinkron tidak ditulis', async () => {
    const p = pasang({ jawaban: [{ tersambung: true }] });
    p.buka();
    p.dialog().onCentang(true);
    const jalan = p.dialog().onSetuju();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    await jalan;
    p.pohon();
    assert.deepEqual(menunggu(p), [31, 32]);
    assert.equal(p.catatan.tulisSinkron, 0);
  });
});

describe('Jawaban yang mengakhiri sambung kembali', () => {
  const tombolBuka = (p) => cariSemua(p.pohon(), (_e, n) => n === 'Button').some((b) => /Periksa perbedaan/.test(teksPohon(b)));
  const KASUS = Object.assign(galat(409), { response: { status: 409, headers: {}, data: { msg: 'Kelas kasus tidak dapat diubah' } } });
  const KELAS_HILANG = Object.assign(galat(404), { response: { status: 404, headers: {}, data: { msg: 'Kelas tidak ditemukan' } } });

  it('GET 404 kelas tidak ditemukan: kembali ke daftar kelas, sekali', () => {
    const p = pasang({ pratinjau: { error: KELAS_HILANG } });
    p.pohon();
    p.pohon();
    assert.equal(p.catatan.keDaftar, 1);
  });

  it('POST 404 kelas tidak ditemukan: kembali ke daftar kelas', async () => {
    const p = pasang({ jawaban: [KELAS_HILANG] });
    p.buka();
    await p.setujui();
    p.pohon();
    assert.equal(p.catatan.keDaftar, 1);
  });

  it('GET TIDAK_DITEMUKAN: sambung kembali disembunyikan, keterangan terputus tetap', () => {
    const p = pasang({ pratinjau: { error: galat(404, 'TIDAK_DITEMUKAN') } });
    assert.match(p.teks(), /terputus dari Abseninaja sejak/);
    assert.doesNotMatch(p.teks(), /sambung|Perbedaan|Memeriksa/i);
    assert.equal(p.alert().some((a) => a.props.action), false);
    assert.equal(tombolBuka(p), false);
    assert.equal(p.dialog(), undefined);
    assert.equal(p.catatan.keDaftar, 0);
  });

  it('POST TIDAK_DITEMUKAN: layar ditutup dan sambung kembali disembunyikan', async () => {
    const p = pasang({ jawaban: [galat(404, 'TIDAK_DITEMUKAN')] });
    p.buka();
    await p.setujui();
    assert.equal(p.dialog(), undefined);
    assert.equal(tombolBuka(p), false);
    assert.match(p.teks(), /terputus dari Abseninaja sejak/);
    assert.doesNotMatch(p.teks(), /success/);
  });

  for (const [nama, error] of [['KELAS_MANUAL', galat(409, 'KELAS_MANUAL')], ['kelas kasus', KASUS]]) {
    it(`${nama}: sambungan tidak ditampilkan sama sekali`, async () => {
      assert.equal(pasang({ pratinjau: { error } }).pohon(), null);
      const p = pasang({ jawaban: [error] });
      p.buka();
      await p.setujui();
      assert.equal(p.pohon(), null);
      assert.equal(p.catatan.berubah, 1, 'data kelas dimuat ulang');
    });
  }

  it('GET 429: Coba lagi baru aktif sesudah jeda dari server', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const p = pasang({ pratinjau: { error: galat(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '5' }), errorUpdatedAt: 5 } });
    const coba = () => p.alert().find((a) => a.props.action).props.action.props;
    assert.equal(coba().disabled, true);
    assert.equal(p.dialog().cobaDitunda, true);
    t.mock.timers.tick(4999);
    assert.equal(coba().disabled, true);
    t.mock.timers.tick(1);
    assert.equal(coba().disabled, false);
    assert.equal(p.dialog().cobaDitunda, false);
    // Jawaban 429 berikutnya menunggu lagi.
    p.ganti({ error: galat(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '5' }), errorUpdatedAt: 9 });
    assert.equal(coba().disabled, true);
  });

  it('GET 403 dan 500: pesan dan Coba lagi yang langsung aktif', () => {
    for (const status of [403, 500]) {
      const p = pasang({ pratinjau: { error: galat(status) } });
      assert.match(p.teks(), /pesan server/);
      assert.equal(p.alert().find((a) => a.props.action).props.action.props.disabled, false);
    }
  });
});

describe('Persetujuan', () => {
  it('tombol membuka layar tanpa centang bawaan dan membaca ulang perbedaannya', () => {
    const p = pasang();
    p.buka();
    assert.equal(p.dialog().buka, true);
    assert.equal(p.dialog().setuju, false);
    assert.equal(p.catatan.ulang, 1);
  });

  it('tanpa beda apa pun: tombol tetap ditawarkan dan persetujuan mengirim penandanya', async () => {
    const p = pasang({ pratinjau: { data: CONTOH_TANPA_BEDA }, jawaban: [{ tersambung: true }] });
    p.buka();
    assert.equal(p.dialog().buka, true);
    await p.setujui();
    assert.deepEqual(globalThis.__kiriman, [['/api/v1/lad/kelas/31/sambungan', { penanda: CONTOH_TANPA_BEDA.penanda, setuju: true }]]);
  });

  it('jumlah permintaan tidak bertambah mengikuti jumlah baris: satu baca saat dibuka, satu kirim, satu muat ulang', async () => {
    for (const baris of [1, 30000]) {
      const k = PERBEDAAN.kehadiran;
      const kehadiran = {
        ...k, jumlah: { ...k.jumlah, ditimpa: baris, pertemuan_dibuat: baris },
        isian_guru: Array.from({ length: baris }, () => k.isian_guru[0]),
        pertemuan: [...k.pertemuan, ...Array.from({ length: baris }, () => ({ ...k.pertemuan[0], pertemuan_id: null, nomor: null }))],
      };
      const p = pasang({ pratinjau: { data: { ...BISA, perbedaan: { ...PERBEDAAN, kehadiran } } }, jawaban: [{ tersambung: true }] });
      p.buka();
      await p.setujui();
      assert.equal(p.catatan.ulang, 1, `${baris}: satu GET saat layar dibuka`);
      assert.equal(globalThis.__kiriman.length, 1, `${baris}: satu POST`);
      assert.equal(p.catatan.berubah, 1, `${baris}: satu muat ulang`);
    }
  });

  it('tanpa centang, persetujuan tidak dikirim', async () => {
    const p = pasang();
    p.buka();
    await p.dialog().onSetuju();
    assert.equal(globalThis.__kiriman.length, 0);
  });

  it('centang berlaku untuk perbedaan yang tampil saja: penanda baru mengosongkannya', () => {
    const p = pasang();
    p.buka();
    p.dialog().onCentang(true);
    assert.equal(p.dialog().setuju, true);
    p.ganti({ data: { ...BISA, penanda: `k1:${'0'.repeat(32)}` } });
    assert.equal(p.dialog().setuju, false);
  });

  for (const [nama, penanda] of [['tidak ada', undefined], ['teks kosong', ''], ['bukan teks', 7], ['null', null]]) {
    it(`penanda ${nama}: tidak dapat disetujui dan tidak ada yang dikirim`, async () => {
      const p = pasang({ pratinjau: { data: { ...BISA, penanda } } });
      p.buka();
      await p.setujui();
      assert.equal(p.dialog().setuju, false);
      assert.equal(globalThis.__kiriman.length, 0);
    });
  }

  it('menutup layar mengosongkan centang', () => {
    const p = pasang();
    p.buka();
    p.dialog().onCentang(true);
    p.dialog().onTutup();
    p.buka();
    assert.equal(p.dialog().setuju, false);
  });

  it('selama perbedaan dibaca ulang persetujuan tidak dikirim', async () => {
    const p = pasang();
    p.buka();
    p.dialog().onCentang(true);
    p.ganti({ data: BISA, isFetching: true });
    await p.dialog().onSetuju();
    assert.equal(globalThis.__kiriman.length, 0);
  });

  it('berhasil: kirim penanda dan setuju true sekali, muat ulang kelas, pesan menetap', async () => {
    const p = pasang({
      jawaban: [{
        msg: 'Kelas tersambung kembali', tersambung: true, murid: { ditambah: 1, diubah: 0, keluar: 1 },
        peringatan: [{ kode: 'NIS_GANDA', pesan: 'NIS ganda dikosongkan', jumlah: 2 }],
      }],
    });
    p.buka();
    p.dialog().onCentang(true);
    const pertama = p.dialog().onSetuju();
    const kedua = p.dialog().onSetuju();
    await Promise.all([pertama, kedua]);
    assert.deepEqual(globalThis.__kiriman, [['/api/v1/lad/kelas/31/sambungan', { penanda: PENANDA, setuju: true }]]);
    assert.equal(p.catatan.berubah, 1);
    assert.equal(p.dialog(), undefined, 'layar persetujuan dilepas bersama keterangan terputus');
    const sukses = p.alert().find((a) => a.props.severity === 'success');
    assert.equal(sukses.props.durasi, 0);
    assert.match(teksPohon(sukses.props.children), /Kelas tersambung kembali.*1 ditambah, 0 diubah, 1 keluar.*NIS ganda dikosongkan \(2\)/);
    // Pesan berhasil bertahan sesudah data kelas yang dimuat ulang tidak lagi terputus.
    p.gantiKelas({ ...KELAS, sambungan: { lepas_pada: null } });
    assert.match(p.teks(), /success: Kelas tersambung kembali/);
    assert.doesNotMatch(p.teks(), /terputus dari Abseninaja sejak/);
  });

  it('berhasil: pratinjau tidak dibaca lagi selagi data kelas lama masih tampil, jadi pesan dan peringatan bertahan', async () => {
    const p = pasang({ jawaban: [{ tersambung: true, peringatan: [{ kode: 'NIS_GANDA', pesan: 'NIS ganda dikosongkan', jumlah: 2 }] }] });
    p.buka();
    await p.setujui();
    p.pohon();
    assert.equal(p.catatan.opsi.enabled, false, 'GET sambungan dimatikan sebelum data kelas yang baru tiba');
    // Jawaban GET susulan, bila sampai terkirim, tidak boleh menggantikan hasil persetujuan atau memuat ulang lagi.
    p.ganti({ data: { bisa_disambung: false, tersambung: true, penanda: null, perbedaan: null } });
    assert.match(p.teks(), /success: Kelas tersambung kembali.*NIS ganda dikosongkan \(2\)/);
    assert.doesNotMatch(p.teks(), /Menurut server|terputus dari Abseninaja sejak/);
    assert.equal(p.catatan.berubah, 1);
    // Terputus lagi sesudahnya adalah keadaan baru dan dibaca seperti biasa.
    p.ganti({ data: BISA });
    p.gantiKelas({ ...KELAS, sambungan: { lepas_pada: '2027-02-01T06:00:00+07:00' } });
    assert.equal(p.catatan.opsi.enabled, true);
    assert.match(p.teks(), /terputus dari Abseninaja sejak Senin, 1 Februari 2027/);
  });

  for (const [nama, error, pesan] of [
    ['SAMBUNGAN_BERUBAH', galat(409, 'SAMBUNGAN_BERUBAH'), /Data berubah sejak perbedaan dibaca/],
    ['KELAS_LEPAS', galat(409, 'KELAS_LEPAS'), /Penugasan kelas ini belum kembali/],
    ['422', galat(422, 'ISIAN_TIDAK_SAH'), /pesan server/],
    ['403', galat(403), /pesan server/],
    ['400', galat(400), /pesan server/],
    ['502', galat(502), /Belum pasti apakah kelas sudah tersambung/],
    ['putus jaringan', Object.assign(new Error('Network Error'), { isAxiosError: true }), /Belum pasti/],
  ]) {
    it(`${nama}: perbedaan dibaca ulang, centang kosong, tanpa pesan berhasil`, async () => {
      const p = pasang({ jawaban: [error] });
      p.buka();
      await p.setujui();
      assert.equal(globalThis.__kiriman.length, 1);
      assert.deepEqual(p.catatan.reset, [['lad', 'sambungan', 7, '31']]);
      assert.equal(p.dialog().setuju, false);
      assert.equal(p.dialog().buka, true);
      assert.match(p.dialog().catatan.teks, pesan);
      assert.doesNotMatch(p.teks(), /success/);
    });
  }

  it('hasil belum pasti dan 404 juga memuat ulang data kelas; 403 membaca ulang akses', async () => {
    const putus = pasang({ jawaban: [galat(502)] });
    putus.buka();
    await putus.setujui();
    assert.equal(putus.catatan.berubah, 1);
    const ditolak = pasang({ jawaban: [galat(403)] });
    ditolak.buka();
    await ditolak.setujui();
    assert.deepEqual(ditolak.catatan.akses, [['lad', 'akses']]);
  });

  const PULIH = { ...KELAS, sambungan: { disinkron_pada: null, lepas_pada: null } };
  const SUDAH = /info: Menurut server, kelas ini sudah tersambung/;

  it('hasil belum pasti lalu data kelas lebih dulu menyatakan tersambung: dialog ditutup dengan keterangan menetap', async () => {
    const p = pasang({ jawaban: [galat(502)] });
    p.buka();
    await p.setujui();
    // GET sambungan belum menjawab, tetapi data kelas sudah dimuat ulang tanpa `lepas_pada`.
    p.ganti({ data: undefined, isFetching: false });
    p.gantiKelas(PULIH);
    assert.match(p.teks(), SUDAH);
    assert.doesNotMatch(p.teks(), /success|terputus dari Abseninaja sejak/);
    const keterangan = p.alert().find((a) => SUDAH.test(`info: ${teksPohon(a.props.children)}`));
    assert.equal(keterangan.props.durasi, 0);
    assert.equal(p.dialog(), undefined);
    assert.equal(globalThis.__kiriman.length, 1, 'tidak dikirim ulang');
  });

  it('data kelas sudah menyatakan tersambung sebelum jawaban POST yang hilang tiba: tetap diberi keterangan', async () => {
    let tolak;
    const p = pasang({ jawaban: [new Promise((_s, t) => { tolak = t; })] });
    p.buka();
    p.dialog().onCentang(true);
    const jalan = p.dialog().onSetuju();
    p.gantiKelas(PULIH);
    tolak(galat(502));
    await jalan;
    assert.match(p.teks(), SUDAH);
  });

  it('terputus lagi sesudahnya: layar persetujuan tidak terbuka sendiri', async () => {
    const p = pasang({ jawaban: [galat(502)] });
    p.buka();
    await p.setujui();
    p.gantiKelas(PULIH);
    p.gantiKelas(KELAS);
    assert.equal(p.dialog().buka, false);
    assert.equal(p.dialog().catatan, null);
  });

  it('berhasil pada percobaan sesudah hasil belum pasti tidak ditimpa keterangan itu', async () => {
    const p = pasang({ jawaban: [galat(502), { tersambung: true }] });
    p.buka();
    await p.setujui();
    await p.setujui();
    p.gantiKelas(PULIH);
    assert.match(p.teks(), /success: Kelas tersambung kembali/);
    assert.doesNotMatch(p.teks(), SUDAH);
  });

  it('data kelas tersambung tanpa hasil belum pasti tidak memunculkan keterangan', async () => {
    const p = pasang({ jawaban: [galat(409, 'SAMBUNGAN_BERUBAH')] });
    p.buka();
    await p.setujui();
    p.gantiKelas(PULIH);
    assert.equal(p.alert().length, 0);
  });

  for (const [nama, error, pesan] of [
    ['SAMBUNGAN_SIBUK', galat(409, 'SAMBUNGAN_SIBUK', { 'retry-after': '0.01' }), /Data kelas sedang diubah, jadi belum ada yang berubah/],
    ['429', galat(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '0.01' }), /Server sedang sibuk, jadi belum ada yang berubah/],
    ['500', galat(500), /pesan server\. Belum ada yang berubah/],
  ]) {
    it(`${nama}: centang bertahan, Coba lagi mengirim badan yang sama tanpa membaca ulang perbedaan`, async () => {
      const p = pasang({ jawaban: [error, { tersambung: true }] });
      p.buka();
      await p.setujui();
      assert.equal(globalThis.__kiriman.length, 1, 'tidak dikirim ulang sendiri');
      assert.match(p.dialog().catatan.teks, pesan);
      assert.equal(p.dialog().catatan.ulang, true);
      assert.equal(p.dialog().setuju, true);
      assert.equal(p.dialog().proses, null);
      assert.deepEqual(p.catatan.reset, []);
      assert.equal(p.catatan.ulang, 1, 'hanya saat layar dibuka');
      await p.dialog().onSetuju();
      assert.deepEqual(globalThis.__kiriman[1], globalThis.__kiriman[0]);
      assert.match(p.teks(), /success: Kelas tersambung kembali/);
    });
  }

  it('SAMBUNGAN_SIBUK: layar menyebut jeda dan Batalkan menghentikannya', async () => {
    const p = pasang({ jawaban: [galat(409, 'SAMBUNGAN_SIBUK', { 'retry-after': '30' }), { tersambung: true }] });
    p.buka();
    p.dialog().onCentang(true);
    const jalan = p.dialog().onSetuju();
    await new Promise((selesai) => { setTimeout(selesai, 0); });
    assert.deepEqual(p.dialog().proses.tunggu, { alasan: 'sibuk', detik: 30 });
    p.dialog().onBatalkan();
    await jalan;
    assert.equal(globalThis.__kiriman.length, 1);
    assert.equal(p.dialog().proses, null);
    assert.match(p.dialog().catatan.teks, /Dibatalkan.*belum dijalankan/);
    assert.equal(p.dialog().setuju, false);
  });

  it('akun berganti selagi dikirim: jawaban diabaikan', async () => {
    let lepas;
    const p = pasang({ jawaban: [new Promise((selesai) => { lepas = selesai; })] });
    p.buka();
    p.dialog().onCentang(true);
    const jalan = p.dialog().onSetuju();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    lepas({ tersambung: true });
    await jalan;
    assert.equal(p.catatan.berubah, 0);
    assert.doesNotMatch(p.teks(), /success/);
  });
});

describe('Isi layar persetujuan', () => {
  const layar = (ubah = {}) => {
    globalThis.__uji = { state: { user: {} } };
    const panggil = { centang: [], setuju: 0 };
    const pohon = renderDangkal(m.dialog.default, {
      buka: true, kelas: KELAS, siswa: SISWA, pratinjau: BISA, memuat: false, galatBaca: null, setuju: false, proses: null,
      catatan: null, onCentang: (v) => panggil.centang.push(v), onSetuju: () => { panggil.setuju += 1; }, onTutup: () => {},
      onBatalkan: () => {}, onCobaLagi: () => {}, onTutupCatatan: () => {}, ...ubah,
    }).render();
    const tombol = cariSemua(pohon, (_e, n) => n === 'Button');
    return {
      pohon,
      panggil,
      teks: semuaTeks(pohon),
      kirim: tombol.find((b) => /Sambungkan kembali|Menyambungkan|^Coba lagi$/.test(teksPohon(b)) && b.props.variant === 'contained')?.props,
      tombol: tombol.map((b) => teksPohon(b)),
      centang: cariNama(pohon, 'FormControlLabel')?.props.control.props,
    };
  };

  it('memuat identitas, murid, kehadiran, sumber berubah, dan yang tidak berubah', () => {
    const { teks } = layar();
    assert.match(teks, /Kelas atau semester sumber mapel ini di Abseninaja sudah berubah; menyetujui berarti kelas LAD ini mengikuti sumber yang sekarang/);
    assert.match(teks, /Nama kelas.*7A.*VII A/);
    assert.match(teks, /1 ditambah, 0 diubah, 1 keluar/);
    assert.match(teks, /Citra \(NISN 3\)/);
    assert.match(teks, /Ahmad \(NISN 1\)/);
    assert.match(teks, /Diganti nilai Abseninaja \(1 isian\).*tidak dapat dikembalikan/);
    assert.match(teks, /Ahmad \(NISN 1\) · P1, Senin, 4 Januari 2027: Izin menjadi Hadir/);
    assert.match(teks, /1 isian ditambahkan\./);
    assert.match(teks, /Yang tidak berubah.*Nilai.*lingkup materi.*Pertemuan buatan guru.*juga bila tanggalnya sama.*tidak punya padanan/);
    assert.match(teks, /hanya dapat dilihat/);
  });

  it('hitungan tiap kelompok dari `jumlah` tampil pada layar', () => {
    const { teks } = layar({ pratinjau: CONTOH_SAMBUNGAN });
    for (const butir of [
      'Diganti: 1', 'Mulai mengikuti Abseninaja: 1', 'Dihapus: 1', 'Disimpan: 4', 'Ditambahkan: 3', 'Salinan diperbarui: 1',
      'Salinan dihapus: 1', 'Tanggal dipulihkan: 1', 'Dibuat: 1', 'Bentrok tanggal: 1',
    ]) assert.ok(teks.includes(butir), butir);
  });

  it('bisa_disambung tanpa beda apa pun: layar persetujuan tetap tampil lengkap dan dapat disetujui', () => {
    const l = layar({ pratinjau: CONTOH_TANPA_BEDA });
    assert.match(l.teks, /Tidak ada perbedaan yang tercatat\. Kelas tetap terputus sampai disambungkan\./);
    assert.match(l.teks, /Tidak ada perbedaan identitas/);
    assert.match(l.teks, /0 ditambah, 0 diubah, 0 keluar/);
    assert.match(l.teks, /Diganti: 0.*Bentrok tanggal: 0/);
    assert.match(l.teks, /Tidak ada perbedaan kehadiran/);
    assert.equal(l.centang.disabled, false);
    assert.equal(layar({ pratinjau: CONTOH_TANPA_BEDA, setuju: true }).kirim.disabled, false);
    assert.doesNotMatch(layar().teks, /Tidak ada perbedaan yang tercatat/);
    // Sumber yang berubah adalah perbedaan, walau daftar lainnya kosong.
    const sumber = layar({ pratinjau: { ...CONTOH_TANPA_BEDA, perbedaan: { ...CONTOH_TANPA_BEDA.perbedaan, sumber_berubah: true } } });
    assert.doesNotMatch(sumber.teks, /Tidak ada perbedaan yang tercatat/);
  });

  it('isian yang akan dihapus tampil sebagai kelompok sendiri, disebut pada persetujuan, dan tidak diaku tetap', () => {
    const l = layar({ pratinjau: CONTOH_SAMBUNGAN });
    assert.match(l.teks, /Dihapus karena Libur di Abseninaja \(1 isian\).*hilang saat disetujui/);
    assert.match(cariNama(l.pohon, 'FormControlLabel').props.label, /dihapus karena hari itu Libur di Abseninaja: 1/);
    assert.match(l.teks, /tidak punya padanan di Abseninaja: tidak dihapus dan tidak diubah saat disetujui, kecuali pada hari yang di Abseninaja Libur/);
    // Server tanpa rincian: kalimatnya tetap seperti sekarang.
    assert.doesNotMatch(layar({ pratinjau: { ...BISA, perbedaan: { ...PERBEDAAN, kehadiran: { diubah: 0, diisi: 0 } } } }).teks, /kecuali pada hari/);
  });

  it('pertemuan dipulihkan, dibuat, dan bentrok terjangkau; bentrok disertai akibat persetujuannya', () => {
    const { teks, pohon } = layar({ pratinjau: CONTOH_SAMBUNGAN });
    assert.match(teks, /Tanggal pertemuan dipulihkan \(1\).*P3: Selasa, 18 Agustus 2026 kembali menjadi Senin, 17 Agustus 2026/);
    assert.match(teks, /Pertemuan yang dibuat dari Abseninaja \(1\).*Senin, 24 Agustus 2026, 07\.00 sampai 08\.20/);
    assert.match(teks, /Bentrok tanggal \(1 tanggal\)/);
    assert.match(teks, /Menyetujui tidak menghapus atau mengubah pertemuan buatan guru.*keduanya dihitung rekap dan evaluasi sampai pertemuan buatan guru dihapus/);
    assert.match(teks, /P2 dari Abseninaja, 07\.00 sampai 08\.20; P4 buatan guru/);
    assert.doesNotMatch(layar({ pratinjau: CONTOH_TANPA_BEDA }).teks, /Bentrok tanggal \(|Pertemuan yang dibuat dari/);
    assert.ok(pohon);
  });

  it('isian yang disamakan, yang dapat diganti kelak, dan milik murid keluar masing-masing diberi keterangan', () => {
    const { teks, pohon } = layar({ pratinjau: CONTOH_SAMBUNGAN });
    assert.match(teks, /Mulai mengikuti Abseninaja \(1 isian\).*ikut terhapus kelak/);
    assert.match(teks, /Disimpan, dapat diganti kelak \(2 isian\).*akan diganti tanpa persetujuan lagi/);
    assert.match(teks, /1 isian milik murid yang keluar tetap disimpan, tetapi murid itu tidak ikut rekap dan evaluasi/);
    assert.match(teks, /Titipan Contoh · P2.*murid keluar, tidak ikut rekap dan evaluasi/);
    assert.ok(pohon);
  });

  it('daftar pertemuan yang kurang dari hitungannya: persetujuan ditahan dan keadaannya disebut', () => {
    const k = CONTOH_SAMBUNGAN.perbedaan.kehadiran;
    const l = layar({ setuju: true, pratinjau: { ...CONTOH_SAMBUNGAN, perbedaan: { ...CONTOH_SAMBUNGAN.perbedaan, kehadiran: { ...k, pertemuan: k.pertemuan.slice(0, 4) } } } });
    assert.match(l.teks, /Daftar isian guru atau pertemuan dari server tidak lengkap/);
    assert.equal(l.centang.disabled, true);
    assert.equal(l.centang.checked, false);
    assert.equal(l.kirim.disabled, true);
    assert.equal(layar({ setuju: true, pratinjau: CONTOH_SAMBUNGAN }).kirim.disabled, false);
  });

  it('daftar murid yang panjang ditampilkan per halaman dan semuanya terjangkau', () => {
    const daftar = Array.from({ length: 30000 }, (_x, i) => ({ jenis: 'ditambah', siswa_id: null, nama: `Murid ${i + 1}`, nis: null }));
    const { teks, pohon } = layar({ pratinjau: { ...BISA, perbedaan: { ...PERBEDAAN, murid: { ditambah: 30000, diubah: 0, keluar: 0, daftar } } } });
    assert.match(teks, /Ditambah: Murid 1D/);
    assert.match(teks, /Baris 1 sampai 100 dari 30000 \(halaman 1 dari 300\)/);
    assert.doesNotMatch(teks, /Murid 101D|Menampilkan 30000 dari/);
    assert.ok(pohon);
  });

  it('perubahan lain yang dipotong server disebut: 200 dari 540, dan menyetujui menerapkan semuanya', () => {
    const k = CONTOH_SAMBUNGAN.perbedaan.kehadiran;
    const kehadiran = {
      ...k,
      jumlah: { ...k.jumlah, salinan_dihapus: 40, salinan_diubah: 200, ditambah: 300 },
      perubahan: Array.from({ length: 200 }, () => k.perubahan[0]),
    };
    const { teks } = layar({ pratinjau: { ...CONTOH_SAMBUNGAN, perbedaan: { ...CONTOH_SAMBUNGAN.perbedaan, kehadiran } } });
    assert.match(teks, /Menampilkan 200 dari 540 perubahan; menyetujui berarti menerapkan semuanya\./);
    assert.match(teks, /Baris 1 sampai 100 dari 200/);
    assert.doesNotMatch(layar({ pratinjau: CONTOH_SAMBUNGAN }).teks, /perubahan; menyetujui/);
  });

  it('sesudah tersambung: penghapusan isian tersimpan disebut hanya bila server berincian', () => {
    assert.match(layar({ pratinjau: CONTOH_SAMBUNGAN }).teks, /Sesudah tersambung.*isian kehadiran manual atau impor yang disimpan dapat dihapus per sel/);
    const lama = layar({ pratinjau: { ...BISA, perbedaan: { ...PERBEDAAN, kehadiran: { diubah: 0, diisi: 0 } } } }).teks;
    assert.match(lama, /Ketiganya hanya dapat dilihat di sini; kaitan lingkup materi/);
    assert.doesNotMatch(lama, /dapat dihapus per sel/);
  });

  it('backend lama (tanpa `jumlah`, daftar murid dipotong 100): layar tetap seperti sebelumnya', () => {
    const daftar = Array.from({ length: 100 }, (_x, i) => ({ jenis: 'ditambah', siswa_id: null, nama: `Murid ${i + 1}`, nis: null }));
    const pratinjau = {
      ...BISA,
      perbedaan: {
        identitas: [], sumber_berubah: false, murid: { ditambah: 240, diubah: 0, keluar: 0, daftar }, kehadiran: { diubah: 0, diisi: 0 },
      },
    };
    const l = layar({ setuju: true, pratinjau });
    assert.match(l.teks, /Menampilkan 100 dari 240 perubahan; menyetujui berarti menerapkan semuanya\./);
    assert.match(l.teks, /Tidak ada perbedaan kehadiran/);
    assert.match(l.teks, /Pertemuan buatan guru: tetap ada.*tidak punya padanan di Abseninaja: tidak dihapus dan tidak diubah saat disetujui\.Urutan murid/);
    assert.match(l.teks, /Ketiganya hanya dapat dilihat di sini; kaitan lingkup materi/);
    assert.doesNotMatch(l.teks, /Isian guru\.|Dihapus|Bentrok tanggal|Libur|dapat dihapus per sel|Tidak ada perbedaan yang tercatat|Baris 1 sampai/);
    assert.equal(l.centang.disabled, false);
    assert.equal(l.kirim.disabled, false);
    assert.equal(
      cariNama(l.pohon, 'FormControlLabel').props.label,
      'Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja. Isian kehadiran guru yang diganti: 0.',
    );
  });

  it('sel yang dikosongkan guru: layar menyebut bahwa isinya kembali terhitung ditambahkan', () => {
    const kalimat = /Sel yang dikosongkan selama kelas terputus tidak dapat dibedakan dari sel yang belum pernah diisi: isinya kembali dan terhitung ditambahkan\./;
    assert.match(layar({ pratinjau: CONTOH_SAMBUNGAN }).teks, kalimat);
    assert.doesNotMatch(layar({ pratinjau: CONTOH_TANPA_BEDA }).teks, kalimat);
  });

  it('kehadiran tanpa selisih disebut tanpa peringatan penggantian', () => {
    const { teks } = layar({ pratinjau: { ...BISA, perbedaan: { ...PERBEDAAN, kehadiran: { diubah: 0, diisi: 0 } } } });
    assert.match(teks, /Tidak ada perbedaan kehadiran/);
    assert.doesNotMatch(teks, /Diganti nilai Abseninaja/);
  });

  it('centang tidak terisi dan tombol mati sampai dicentang', () => {
    const awal = layar();
    assert.equal(awal.centang.checked, false);
    assert.equal(awal.kirim.disabled, true);
    awal.centang.onChange({ target: { checked: true } });
    assert.deepEqual(awal.panggil.centang, [true]);
    assert.equal(layar({ setuju: true }).kirim.disabled, false);
    assert.equal(layar({ setuju: true, memuat: true }).kirim, undefined);
  });

  it('selama menunggu: tombol Batalkan menggantikan Tutup dan centang terkunci', () => {
    const l = layar({ setuju: true, proses: { tunggu: { alasan: 'sibuk', detik: 5, percobaan: 1 } } });
    assert.match(l.teks, /Data kelas sedang diubah, jadi belum ada yang berubah\. Coba lagi dapat dipilih dalam 5 detik/);
    assert.ok(l.tombol.includes('Batalkan'));
    assert.equal(l.kirim.disabled, true);
    assert.equal(l.centang.disabled, true);
    const kirim = layar({ setuju: true, proses: { tunggu: null } });
    assert.equal(kirim.tombol.includes('Batalkan'), false);
    const jalan = layar({ setuju: true, proses: { tunggu: { alasan: 'berjalan', detik: 10, percobaan: 1 } } });
    assert.match(jalan.teks, /Persetujuan belum dijalankan.*10 detik/);
  });

  it('penanda yang tidak sah: disebut, dan centang serta tombol kirim mati', () => {
    const l = layar({ setuju: false, pratinjau: { ...BISA, penanda: '' } });
    assert.match(l.teks, /Server tidak mengirim penanda perbedaan, jadi sambung kembali belum dapat disetujui di sini/);
    assert.equal(l.centang.disabled, true);
    assert.equal(l.kirim.disabled, true);
    assert.doesNotMatch(layar().teks, /penanda perbedaan/);
    assert.equal(layar({ setuju: true, pratinjau: { ...BISA, penanda: '' } }).centang.checked, false);
    assert.equal(layar({ setuju: true }).centang.checked, true);
  });

  it('jeda dan pengiriman ulang pada tombol: Coba lagi sesudah SAMBUNGAN_SIBUK, 429, atau 500', () => {
    const catatan = { severity: 'warning', teks: 'x', ulang: true };
    const siap = layar({ setuju: true, catatan });
    assert.ok(siap.tombol.includes('Coba lagi'));
    assert.equal(siap.tombol.includes('Sambungkan kembali'), false);
    for (const alasan of ['sibuk', 'penuh']) {
      const l = layar({ setuju: true, proses: { tunggu: { alasan, detik: 7 } } });
      assert.match(l.teks, /belum ada yang berubah\. Coba lagi dapat dipilih dalam 7 detik/);
      assert.ok(l.tombol.includes('Coba lagi') && l.tombol.includes('Batalkan'));
    }
  });

  it('pratinjau yang ditunda: Coba lagi di layar persetujuan belum aktif', () => {
    const coba = (cobaDitunda) => cariSemua(layar({ galatBaca: 'x.', cobaDitunda }).pohon, (_e, n) => n === 'Alert')
      .find((a) => a.props.action).props.action.props.disabled;
    assert.equal(coba(true), true);
    assert.equal(coba(false), false);
  });

  it('selagi dikirim layar tidak dapat ditutup lewat Escape atau latar', () => {
    const onTutup = () => {};
    const tutup = (ubah) => cariNama(layar({ onTutup, ...ubah }).pohon, 'Dialog').props.onClose;
    assert.equal(tutup({}), onTutup);
    assert.equal(tutup({ setuju: true, proses: { tunggu: null } }), undefined);
  });

  it('belum dapat disambung di tengah jalan: tanpa centang dan tanpa tombol kirim', () => {
    const l = layar({ pratinjau: { bisa_disambung: false, tersambung: false, penanda: null, perbedaan: null } });
    assert.equal(l.centang, undefined);
    assert.equal(l.kirim, undefined);
    assert.match(l.teks, /Belum dapat disambung kembali/);
  });

  it('bisa_disambung tanpa perbedaan: layar tidak runtuh, persetujuan ditahan dengan peringatan', () => {
    for (const perbedaan of [null, undefined]) {
      const l = layar({ setuju: true, pratinjau: { ...BISA, perbedaan } });
      assert.equal(l.centang, undefined);
      assert.equal(l.kirim, undefined);
      assert.match(l.teks, /Server tidak mengirim rincian perbedaan, jadi sambung kembali belum dapat disetujui di sini/);
      assert.ok(cariSemua(l.pohon, (_e, n) => n === 'Alert').some((a) => a.props.severity === 'error'));
    }
  });

  const banyakIsian = (n) => ({
    ...BISA,
    perbedaan: {
      ...PERBEDAAN,
      kehadiran: {
        ...PERBEDAAN.kehadiran,
        jumlah: { ...PERBEDAAN.kehadiran.jumlah, ditimpa: n },
        isian_guru: Array.from({ length: n }, () => PERBEDAAN.kehadiran.isian_guru[0]),
      },
    },
  });

  const PROPS = {
    buka: true, kelas: KELAS, siswa: SISWA, memuat: false, galatBaca: null, setuju: true, proses: null, catatan: null,
    onCentang: () => {}, onSetuju: () => {}, onTutup: () => {}, onBatalkan: () => {}, onCobaLagi: () => {}, onTutupCatatan: () => {},
  };

  it('banyak isian guru: persetujuan tidak menunggu halaman dibuka, kalimatnya menyebut jumlah yang diganti', () => {
    const l = layar({ setuju: true, pratinjau: banyakIsian(30000) });
    assert.equal(l.centang.disabled, false);
    assert.equal(l.kirim.disabled, false);
    assert.match(l.teks, /Isian guru.*Diganti: 30000/);
    assert.match(l.teks, /Diganti nilai Abseninaja \(30000 isian\)/);
    assert.match(l.teks, /Baris 1 sampai 100 dari 30000 \(halaman 1 dari 300\)/);
    assert.match(cariNama(l.pohon, 'FormControlLabel').props.label, /yang diganti: 30000, tidak dapat dikembalikan/);
    assert.doesNotMatch(l.teks, /Tampilkan semua/);
  });

  it('centang dan proses kirim tidak merender ulang daftar: prop bagian perbedaan tidak berubah', () => {
    globalThis.__uji = { state: { user: {} } };
    const pratinjau = banyakIsian(230);
    const r = renderDangkal(m.dialog.default, { ...PROPS, pratinjau, setuju: false });
    const bagian = (ubah) => cariNama(r.render({ ...PROPS, pratinjau, ...ubah }), 'BagianPerbedaan');
    const awal = bagian({ setuju: false });
    assert.equal(awal.type.$$typeof, Symbol.for('react.memo'));
    for (const ubah of [{ setuju: true }, { setuju: true, proses: { tunggu: null } }, { catatan: { severity: 'warning', teks: 'x' } }]) {
      const kini = bagian({ onCentang: () => {}, onTutup: () => {}, ...ubah });
      assert.deepEqual(Object.keys(kini.props), Object.keys(awal.props));
      assert.ok(Object.keys(kini.props).every((k) => Object.is(kini.props[k], awal.props[k])), JSON.stringify(ubah));
      assert.equal(kini.key, awal.key);
    }
  });

  it('perbedaan dengan penanda baru memulai halaman dari awal', () => {
    globalThis.__uji = { state: { user: {} } };
    const r = renderDangkal(m.dialog.default, { ...PROPS, pratinjau: banyakIsian(230) });
    const kunci = (pratinjau) => cariNama(r.render({ ...PROPS, pratinjau }), 'BagianPerbedaan').key;
    const awal = kunci(banyakIsian(230));
    assert.notEqual(kunci({ ...banyakIsian(230), penanda: 'k1:ffffffffffffffffffffffffffffffff' }), awal);
  });

  it('server tanpa rincian isian yang diganti: persetujuan ditahan', () => {
    const l = layar({ setuju: true, pratinjau: { ...BISA, perbedaan: { ...PERBEDAAN, kehadiran: { diubah: 4, diisi: 12 } } } });
    assert.match(l.teks, /12 isian kehadiran ditambahkan dari Abseninaja dan 4 diganti/);
    assert.match(l.teks, /belum mengirim rincian/);
    assert.equal(l.centang.disabled, true);
    assert.equal(l.centang.checked, false, 'centang lama tidak tampil terisi selagi persetujuan ditahan');
    assert.equal(l.kirim.disabled, true);
  });

  /** Teks seluruh pohon, termasuk isi komponen bagian lokal. */
  function semuaTeks(pohon) {
    if (Array.isArray(pohon)) return pohon.map(semuaTeks).join('');
    if (typeof pohon === 'string' || typeof pohon === 'number') return String(pohon);
    if (!pohon?.$$typeof) return '';
    const tipe = pohon.type?.type ?? pohon.type;
    if (typeof tipe === 'function' && tipe.name === 'DaftarBerhalaman') return semuaTeks(renderDangkal(tipe, pohon.props).render());
    if (typeof tipe === 'function' && /^(Bagian|Daftar)/.test(tipe.name)) return semuaTeks(tipe(pohon.props));
    return `${semuaTeks(pohon.props.label)}${semuaTeks(pohon.props.children)}`;
  }
});

describe('Daftar berhalaman', () => {
  const baris = Array.from({ length: 30000 }, (_x, i) => ({ kunci: i, teks: `isian ${i + 1}` }));
  const pasangDaftar = (isi = baris) => {
    globalThis.__uji = { state: { user: {} } };
    const r = renderDangkal(m.halaman.default, { label: 'Diganti (30000 isian)', baris: isi });
    const pohon = () => r.render();
    const tombol = (teks) => cariSemua(pohon(), (_e, n) => n === 'Button').find((b) => teksPohon(b) === teks)?.props;
    return {
      tombol,
      baris: () => cariSemua(pohon(), (e) => e.type === 'li').map((e) => teksPohon(e)),
      teks: () => cariSemua(pohon(), (_e, n) => n === 'Typography').map((e) => teksPohon(e)).join(' '),
      isian: () => cariNama(pohon(), 'TextField').props,
      kirim: () => cariSemua(pohon(), (e) => e.props?.component === 'form')[0].props.onSubmit({ preventDefault: () => {} }),
      ganti: (lain) => r.render({ label: 'x', baris: lain }),
    };
  };

  it('hanya satu halaman yang dipasang, dengan baris polos', () => {
    const d = pasangDaftar();
    assert.equal(d.baris().length, 100);
    assert.deepEqual([d.baris()[0], d.baris().at(-1)], ['isian 1', 'isian 100']);
    assert.equal(d.tombol('Pertama').disabled, true);
    assert.equal(d.tombol('Sebelumnya').disabled, true);
    assert.equal(d.tombol('Terakhir').disabled, false);
  });

  it('berikutnya, terakhir, sebelumnya, dan pertama', () => {
    const d = pasangDaftar();
    d.tombol('Berikutnya').onClick();
    assert.equal(d.baris()[0], 'isian 101');
    d.tombol('Terakhir').onClick();
    assert.deepEqual([d.baris()[0], d.baris().at(-1)], ['isian 29901', 'isian 30000']);
    assert.equal(d.tombol('Berikutnya').disabled, true);
    d.tombol('Sebelumnya').onClick();
    assert.match(d.teks(), /halaman 299 dari 300/);
    d.tombol('Pertama').onClick();
    assert.equal(d.baris()[0], 'isian 1');
  });

  it('lompat ke halaman mana pun; isian di luar rentang dijepit, isian kosong diabaikan', () => {
    const d = pasangDaftar();
    const ke = (nilai) => { d.isian().onChange({ target: { value: nilai } }); d.kirim(); };
    ke('150');
    assert.equal(d.baris()[0], 'isian 14901');
    assert.equal(d.isian().value, '');
    ke('');
    assert.equal(d.baris()[0], 'isian 14901');
    ke('999');
    assert.match(d.teks(), /halaman 300 dari 300/);
    ke('-4');
    assert.match(d.teks(), /halaman 1 dari 300/);
  });

  it('daftar satu halaman tanpa tombol halaman; daftar yang menyusut dijepit', () => {
    const kecil = pasangDaftar(baris.slice(0, 3));
    assert.equal(kecil.baris().length, 3);
    assert.equal(kecil.tombol('Berikutnya'), undefined);
    const d = pasangDaftar();
    d.tombol('Terakhir').onClick();
    d.ganti(baris.slice(0, 150));
    assert.equal(d.baris()[0], 'isian 101');
  });
});
