// Sambungan dialog unggah, dialog lampiran Word, dan kartu penugasan: komponen dijalankan sungguhan sampai
// `kirimUnggah`, dengan mutasi TanStack sungguhan dan server tiruan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const MIB = 1024 * 1024;
const berkasPdf = (ukuran = 500, nama = 'modul.pdf') =>
  new File([new Uint8Array(ukuran)], nama, { type: 'application/pdf' });
const berkasWord = (ukuran = 500, nama = 'modul.docx') => new File([new Uint8Array(ukuran)], nama);

const URL_UNGGAH = '/api/v1/guru/perangkat-ajar/unggah';
const URL_SUMBER = '/api/v1/guru/perangkat-ajar/dokumen/d-1/sumber';
const DOKUMEN_TERSIMPAN = { id: 'd-1', versi_terakhir: 3, status: 'menunggu_validasi' };

const galatServer = (status, kode, msg = 'Ditolak server') =>
  Object.assign(new Error(msg), { response: { status, data: { kode, msg }, headers: {} } });
const galatJaringan = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });

let m;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', search: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({
    kunci: 'src/utils/hasilTidakPasti.js',
    unggah: 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog.jsx',
    lampiran: 'src/apps/guru-sekolah/perangkat-ajar/LampiranWordDialog.jsx',
    lembar: 'src/apps/guru-sekolah/perangkat-ajar/LembarRincian.jsx',
    halaman: 'src/views/apps/guru-sekolah/perangkat-ajar/PerangkatAjarSaya.jsx',
    pemilihBerkas: 'src/components/perangkat-ajar/PilihBerkas.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { request: (c) => globalThis.__uji.server(c) };',
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => ({ options: [], semesterId: "s-1" });'
        + 'export const labelSemester = () => "";',
      'usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(PdfPreviewDialog|RiwayatVersiDialog)$': 'export default function Tiruan() { return null; }',
      'useRiwayatDokumen$': 'export const useRiwayatDokumen = () => ({ isLoading: false, isError: false, data: [] });',
    },
  });
});

beforeEach(() => m.kunci.penyimpanKunciHasilTidakPasti.bersihkan());

const tunggu = async () => {
  for (let i = 0; i < 10; i += 1) await giliranBerikut();
};

/**
 * Merender dialog. `jawaban` dipakai berurutan oleh server tiruan: galat dilempar, fungsi dipanggil (boleh
 * mengembalikan janji), selain itu menjadi badan jawaban.
 */
function pasang(komponen, props, ...jawaban) {
  const queryClient = new QueryClient();
  const kiriman = [];
  const sukses = [];
  const usang = [];
  const invalidasiAsli = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = (saring, opsi) => {
    usang.push(saring?.queryKey?.[0]);
    return invalidasiAsli(saring, opsi);
  };
  let pengamat = null;
  globalThis.__uji = {
    queryClient,
    useMutation: (opsi) => {
      if (pengamat) pengamat.setOptions(opsi);
      else pengamat = new MutationObserver(queryClient, opsi);
      const hasil = pengamat.getCurrentResult();
      return {
        mutate: (isi) => { pengamat.mutate(isi).catch(() => {}); },
        reset: () => pengamat.reset(),
        isPending: hasil.isPending,
        isSuccess: hasil.isSuccess,
      };
    },
    server: async (config) => {
      kiriman.push({ url: config.url, isi: Object.fromEntries(config.data.entries()) });
      let hasil = jawaban[kiriman.length - 1];
      if (typeof hasil === 'function') hasil = await hasil();
      if (hasil instanceof Error) throw hasil;
      return { data: hasil ?? { msg: 'ok' } };
    },
  };

  const dangkal = renderDangkal(komponen, { onClose: () => {}, onSuccess: (p) => sukses.push(p), ...props });
  const pohon = () => dangkal.render();
  const semua = (nama) => cariSemua(pohon(), (_e, n) => n === nama);
  const tombol = (label) => semua('Button').find((t) => teksPohon(t) === label) ?? null;
  const pemilih = () => semua('PilihBerkas').map((e) => e.props);

  return {
    kiriman,
    sukses,
    usang,
    pemilih,
    tombol,
    ubahProps: (baru) => dangkal.render({ onClose: () => {}, onSuccess: (p) => sukses.push(p), ...props, ...baru }),
    status: () => semua('AlertStatusUnggah')[0]?.props ?? null,
    peringatan: () => semua('Alert').map((a) => teksPohon(a)).join('\n'),
    teks: () => teksPohon(pohon()),
    pilihPdf: (berkas = berkasPdf()) => pemilih()[0].onPilih(berkas),
    pilihWord: (berkas = berkasWord()) => pemilih().at(-1).onPilih(berkas),
    /** Tekan tombol seperti pengguna: tombol nonaktif tidak bereaksi. */
    async tekan(label) {
      const sasaran = tombol(label);
      assert.ok(sasaran, `tombol "${label}" tidak tampil`);
      assert.ok(!sasaran.props.disabled, `tombol "${label}" nonaktif`);
      sasaran.props.onClick();
      await tunggu();
    },
  };
}

const target = (dokumen = {}) => ({
  penugasan: { id: 7 },
  dokumen: { jenis: { kode: 'kktp', label: 'KKTP' }, ...dokumen },
});

const pasangUnggah = (opsi, ...jawaban) =>
  pasang(m.unggah.default, { target: target(opsi.dokumen), lampiranWord: opsi.lampiranWord ?? true }, ...jawaban);

const dokumenLampiran = { id: 'd-1', versi_terakhir: 3, status: 'menunggu_validasi' };
const pasangLampiran = (...jawaban) =>
  pasang(m.lampiran.default, { target: target(dokumenLampiran), lampiranWord: true }, ...jawaban);

/** Dialog unggah dengan PDF dan Word yang bersama-sama melewati batas satu permintaan. */
const pasangDuaLangkah = (...jawaban) => {
  const dialog = pasangUnggah({}, ...jawaban);
  dialog.pilihPdf(berkasPdf(6 * MIB));
  dialog.pilihWord(berkasWord(5 * MIB));
  return dialog;
};

describe('UnggahPerangkatAjarDialog: kemampuan lampiran_word', () => {
  it('tanpa kemampuan: satu pemilih berkas dan field sumber tidak dikirim', async () => {
    const dialog = pasangUnggah({ lampiranWord: false }, { msg: 'ok' });
    assert.equal(dialog.pemilih().length, 1);
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    assert.deepEqual(dialog.kiriman.map((k) => Object.keys(k.isi)), [['penugasan_id', 'jenis', 'file']]);
  });

  it('dengan kemampuan: PDF dan Word dikirim dalam satu permintaan', async () => {
    const dialog = pasangUnggah({}, { msg: 'ok' });
    dialog.pilihPdf();
    dialog.pilihWord();
    await dialog.tekan('Unggah');
    assert.deepEqual(dialog.kiriman.map((k) => Object.keys(k.isi)), [['penugasan_id', 'jenis', 'file', 'sumber']]);
    assert.deepEqual(dialog.sukses, ['ok']);
  });

  it('kemampuan hilang sesudah Word dipilih: Word tidak ikut terkirim', async () => {
    const dialog = pasangUnggah({}, { msg: 'ok' });
    dialog.pilihPdf();
    dialog.pilihWord();
    dialog.ubahProps({ lampiranWord: false });
    assert.equal(dialog.pemilih().length, 1);
    await dialog.tekan('Unggah');
    assert.deepEqual(dialog.kiriman.map((k) => Object.keys(k.isi)), [['penugasan_id', 'jenis', 'file']]);
  });
});

describe('UnggahPerangkatAjarDialog: dua langkah', () => {
  it('Word gagal sesudah PDF: kiriman berikutnya hanya Word', async () => {
    const dialog = pasangDuaLangkah(
      { data: DOKUMEN_TERSIMPAN }, galatServer(502, 'PENYIMPANAN_GAGAL'), { data: {} },
    );
    assert.match(dialog.peringatan(), /dikirim dua langkah/);
    await dialog.tekan('Unggah');
    assert.match(dialog.peringatan(), /PDF sudah tersimpan sebagai versi 3/);
    assert.equal(dialog.pemilih()[0].terkunci, true);
    await dialog.tekan('Kirim Word');
    assert.deepEqual(dialog.kiriman.map((k) => k.url), [URL_UNGGAH, URL_SUMBER, URL_SUMBER]);
    assert.deepEqual(Object.keys(dialog.kiriman[2].isi), ['file', 'versi']);
    assert.match(dialog.sukses[0], /Word terlampir pada versi 3/);
  });
});

describe('UnggahPerangkatAjarDialog: paksaan dua langkah', () => {
  const GANTI = [
    ['PDF diganti', (dialog) => dialog.pilihPdf(berkasPdf(600))],
    ['Word diganti', (dialog) => dialog.pilihWord(berkasWord(600))],
    ['Word dihapus lalu dipilih lagi', (dialog) => {
      dialog.tombol('Hapus pilihan Word').props.onClick();
      dialog.pilihWord();
    }],
  ];
  for (const [nama, gantiBerkas] of GANTI) {
    it(`${nama}: berkas yang muat kembali dikirim satu permintaan`, async () => {
      const dialog = pasangUnggah(
        {},
        galatServer(413, 'UKURAN_TOTAL_MELEBIHI_BATAS'), galatServer(422, 'BERKAS_RUSAK'), { msg: 'ok' },
      );
      dialog.pilihPdf();
      dialog.pilihWord();
      await dialog.tekan('Unggah');
      await dialog.tekan('Kirim dua langkah (PDF dulu, lalu Word)');
      assert.match(dialog.peringatan(), /dikirim dua langkah/);
      gantiBerkas(dialog);
      assert.doesNotMatch(dialog.peringatan(), /dikirim dua langkah/);
      await dialog.tekan('Unggah');
      assert.deepEqual(Object.keys(dialog.kiriman[2].isi), ['penugasan_id', 'jenis', 'file', 'sumber']);
    });
  }
});

describe('UnggahPerangkatAjarDialog: pesan lama dan petunjuk pemulihan', () => {
  const HALAMAN = /Lampirkan Word pada daftar di halaman Perangkat Ajar Saya/;

  it('galat pilihan Word lama dibersihkan saat PDF saja dikirim', async () => {
    const dialog = pasangUnggah({}, galatServer(422, 'BERKAS_RUSAK'));
    dialog.pilihPdf();
    dialog.pilihWord(berkasWord(10, 'lama.doc'));
    assert.match(dialog.peringatan(), /harus berformat \.docx/);
    await dialog.tekan('Unggah');
    assert.doesNotMatch(dialog.peringatan(), /harus berformat \.docx/);
  });

  it('hasil belum pasti pada dua langkah: menyebut halaman Perangkat Ajar Saya', async () => {
    const dialog = pasangDuaLangkah(galatJaringan());
    await dialog.tekan('Unggah');
    assert.match(dialog.peringatan(), HALAMAN);
  });

  it('PDF tersimpan, Word gagal: menyebut halaman Perangkat Ajar Saya', async () => {
    const dialog = pasangDuaLangkah({ data: DOKUMEN_TERSIMPAN }, galatServer(502, 'PENYIMPANAN_GAGAL'));
    await dialog.tekan('Unggah');
    assert.match(dialog.peringatan(), HALAMAN);
  });

  it('jawaban tanpa sasaran lampiran: pesan sukses menyebut halaman Perangkat Ajar Saya', async () => {
    const dialog = pasangDuaLangkah({ msg: 'Tersimpan' });
    await dialog.tekan('Unggah');
    assert.match(dialog.sukses[0], HALAMAN);
  });
});

describe('UnggahPerangkatAjarDialog: kemampuan hilang di tengah jalan', () => {
  const hanyaTutup = (dialog) => {
    assert.equal(dialog.pemilih().length, 1);
    assert.equal(dialog.tombol('Kirim Word'), null);
    assert.equal(dialog.tombol('Unggah'), null);
    assert.ok(dialog.tombol('Tutup'));
    assert.match(dialog.peringatan(), /PDF sudah tersimpan sebagai versi 3/);
    assert.match(dialog.peringatan(), /Lampiran Word tidak tersedia/);
    assert.doesNotMatch(dialog.peringatan(), /Lampirkan Word|Kirim Word/);
    assert.equal(dialog.status().galatUnggah, null);
  };

  it('keadaan tersimpan: keterangan jujur, tanpa tombol kirim, tanpa permintaan lanjutan', async () => {
    const dialog = pasangDuaLangkah({ data: DOKUMEN_TERSIMPAN }, galatServer(409, 'FITUR_TIDAK_TERSEDIA'));
    await dialog.tekan('Unggah');
    dialog.ubahProps({ lampiranWord: false });
    hanyaTutup(dialog);
    assert.match(dialog.peringatan(), /Word tidak dikirim/);
    dialog.status().onCobaLagi();
    await tunggu();
    assert.equal(dialog.kiriman.length, 2);
  });

  it('keadaan tersimpan sesudah putus jaringan: Word disebut belum dapat dipastikan', async () => {
    const dialog = pasangDuaLangkah({ data: DOKUMEN_TERSIMPAN }, galatJaringan());
    await dialog.tekan('Unggah');
    dialog.ubahProps({ lampiranWord: false });
    hanyaTutup(dialog);
    assert.match(dialog.peringatan(), /belum dapat dipastikan/);
  });

  it('hilang selagi PDF terkirim: Word tidak menyusul', async () => {
    let selesai;
    const dialog = pasangDuaLangkah(() => new Promise((jawab) => { selesai = jawab; }), { data: {} });
    await dialog.tekan('Unggah');
    dialog.ubahProps({ lampiranWord: false });
    selesai({ data: DOKUMEN_TERSIMPAN });
    await tunggu();
    assert.deepEqual(dialog.kiriman.map((k) => k.url), [URL_UNGGAH]);
    assert.deepEqual(dialog.sukses, []);
    hanyaTutup(dialog);
  });

  it('sebelum langkah pertama: tanpa peringatan 10 MiB', () => {
    const dialog = pasangDuaLangkah();
    dialog.ubahProps({ lampiranWord: false });
    assert.doesNotMatch(dialog.peringatan(), /10 MiB|dua langkah|Word/);
  });

  it('tawaran dua langkah dan pesan batas gabungan ikut hilang', async () => {
    const tawaran = 'Kirim dua langkah (PDF dulu, lalu Word)';
    const dialog = pasangUnggah({}, galatServer(413, 'UKURAN_TOTAL_MELEBIHI_BATAS'), { msg: 'ok' });
    dialog.pilihPdf();
    dialog.pilihWord();
    await dialog.tekan('Unggah');
    assert.ok(dialog.tombol(tawaran));
    dialog.ubahProps({ lampiranWord: false });
    assert.equal(dialog.tombol(tawaran), null);
    assert.equal(dialog.status().galatUnggah, null);
    await dialog.tekan('Unggah');
    assert.deepEqual(Object.keys(dialog.kiriman[1].isi), ['penugasan_id', 'jenis', 'file']);
  });

  it('keterangan tidak_berubah tidak lagi menyebut Word', async () => {
    const dialog = pasangUnggah(
      { dokumen: { status: 'perlu_revisi' } },
      { tidak_berubah: true, msg: 'Berkas sama', data: { status: 'perlu_revisi' } },
    );
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    dialog.ubahProps({ lampiranWord: false });
    assert.match(dialog.peringatan(), /Status tetap Perlu Revisi/);
    assert.doesNotMatch(dialog.peringatan(), /Word/);
  });
});

describe('UnggahPerangkatAjarDialog: jawaban server', () => {
  it('tidak_berubah: dialog tetap terbuka, status asli ditampilkan, kirim ulang terkunci', async () => {
    const dialog = pasangUnggah(
      { dokumen: { status: 'perlu_revisi' } },
      { tidak_berubah: true, msg: 'Berkas sama', data: { status: 'perlu_revisi' } },
    );
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    assert.deepEqual(dialog.sukses, []);
    assert.match(dialog.peringatan(), /Status tetap Perlu Revisi/);
    assert.equal(dialog.tombol('Unggah').props.disabled, true);
  });

  it('409 yang menghentikan kirim: tombol terkunci dan daftar dimuat ulang', async () => {
    const dialog = pasangUnggah({}, galatServer(409, 'SUDAH_DIUNGGAH'));
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    assert.equal(dialog.tombol('Unggah').props.disabled, true);
    assert.ok(dialog.usang.includes('guru-perangkat-saya'));
    assert.equal(dialog.status().galatUnggah.kode, 'SUDAH_DIUNGGAH');
  });
});

describe('LampiranWordDialog', () => {
  it('mengirim Word dan versi ke dokumen itu lalu melapor selesai', async () => {
    const dialog = pasangLampiran({ data: {} });
    assert.equal(dialog.tombol('Lampirkan').props.disabled, true);
    dialog.pilihWord();
    await dialog.tekan('Lampirkan');
    assert.deepEqual(dialog.kiriman.map((k) => [k.url, Object.keys(k.isi), k.isi.versi]), [
      [URL_SUMBER, ['file', 'versi'], '3'],
    ]);
    assert.deepEqual(dialog.sukses, ['Word KKTP terlampir pada versi 3.']);
  });

  it('berkas bukan .docx ditolak tanpa permintaan', () => {
    const dialog = pasangLampiran();
    dialog.pilihWord(berkasWord(10, 'lama.doc'));
    assert.match(dialog.peringatan(), /\.docx/);
    assert.equal(dialog.tombol('Lampirkan').props.disabled, true);
    assert.equal(dialog.kiriman.length, 0);
  });

  it('409 yang menghentikan kirim: tombol terkunci dan daftar dimuat ulang', async () => {
    const dialog = pasangLampiran(galatServer(409, 'VERSI_BERUBAH'));
    dialog.pilihWord();
    await dialog.tekan('Lampirkan');
    assert.equal(dialog.tombol('Lampirkan').props.disabled, true);
    assert.ok(dialog.usang.includes('guru-perangkat-saya'));
    assert.deepEqual(dialog.sukses, []);
  });
});

describe('LampiranWordDialog: kemampuan hilang saat terbuka', () => {
  it('pemilih, tombol kirim, dan permintaan mati; PDF disebut tetap tersimpan', async () => {
    const dialog = pasangLampiran(galatServer(502, 'PENYIMPANAN_GAGAL'), { data: {} });
    dialog.pilihWord();
    await dialog.tekan('Lampirkan');
    dialog.ubahProps({ lampiranWord: false });
    assert.equal(dialog.pemilih().length, 0);
    assert.equal(dialog.tombol('Lampirkan'), null);
    assert.ok(dialog.tombol('Tutup'));
    assert.match(dialog.peringatan(), /Lampiran Word tidak tersedia/);
    assert.match(dialog.peringatan(), /PDF versi 3 tetap tersimpan/);
    assert.equal(dialog.status().galatUnggah, null);
    dialog.status().onCobaLagi();
    await tunggu();
    assert.equal(dialog.kiriman.length, 1);
  });

  it('halaman meneruskan kemampuan terkini ke dialog lampiran', () => {
    const perangkat = { penugasanList: [{ id: 7, dokumen: [] }], lampiranWord: true, isLoading: false };
    globalThis.__uji = { perangkat, queryClient: { invalidateQueries: () => {} }, useMutation: () => ({ mutate: () => {}, isPending: false }) };
    let pohon;
    const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
    const cari = (nama) => cariSemua(pohon, (_e, n) => n === nama)[0]?.props;
    cari('LembarRincian').onLampirkan({ id: 7 }, { id: 'd-1' });
    dangkal.render();
    assert.equal(cari('LampiranWordDialog').lampiranWord, true);
    globalThis.__uji.perangkat = { ...perangkat, lampiranWord: false };
    dangkal.render();
    assert.equal(cari('LampiranWordDialog').lampiranWord, false);
  });
});

describe('peringatan yang mengunci kirim', () => {
  const KUNCI = [
    ['hasil belum pasti', galatJaringan],
    ['409 menghentikan kirim', () => galatServer(409, 'SUDAH_DIUNGGAH')],
  ];
  const masihTerkunci = (dialog, label) => {
    assert.equal(dialog.tombol(label).props.disabled, true);
    assert.ok(dialog.status().galatUnggah);
  };

  for (const [nama, galat] of KUNCI) {
    for (const lampiranWord of [true, false]) {
      it(`unggah (${lampiranWord ? 'dengan' : 'tanpa'} Word), ${nama}: tidak dapat ditutup atau dibuka`, async () => {
        const dialog = pasangUnggah({ lampiranWord }, galat());
        dialog.pilihPdf();
        if (lampiranWord) dialog.pilihWord();
        await dialog.tekan('Unggah');
        assert.equal(dialog.status().onTutup, undefined);
        dialog.pilihPdf(berkasPdf(600, 'lain.pdf'));
        masihTerkunci(dialog, 'Unggah');
        dialog.pilihPdf(berkasPdf(10, 'salah.txt'));
        assert.ok(dialog.status().galatUnggah);
        dialog.pilihPdf();
        if (lampiranWord) {
          dialog.pilihWord(berkasWord(600, 'lain.docx'));
          masihTerkunci(dialog, 'Unggah');
          dialog.tombol('Hapus pilihan Word').props.onClick();
          masihTerkunci(dialog, 'Unggah');
        }
        assert.ok(dialog.tombol('Batal') && !dialog.tombol('Batal').props.disabled, 'dialog tetap dapat ditutup');
        assert.equal(typeof dialog.status().onMuatUlang, 'function');
      });
    }

    it(`lampiran, ${nama}: tidak dapat ditutup atau dibuka`, async () => {
      const dialog = pasangLampiran(galat());
      dialog.pilihWord();
      await dialog.tekan('Lampirkan');
      assert.equal(dialog.status().onTutup, undefined);
      dialog.pilihWord(berkasWord(600, 'lain.docx'));
      masihTerkunci(dialog, 'Lampirkan');
      dialog.pilihWord(berkasWord(10, 'lama.doc'));
      assert.ok(dialog.status().galatUnggah);
      assert.equal(dialog.tombol('Batal').props.disabled, false);
    });
  }

  it('hasil belum pasti terbuka hanya sesudah daftar diperiksa, juga sesudah berkas diganti', async () => {
    const dialog = pasangUnggah({}, galatJaringan(), { msg: 'ok' });
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    dialog.status().onStatusPeriksaBerubah(true);
    dialog.pilihPdf(berkasPdf(600, 'lain.pdf'));
    await dialog.tekan('Unggah');
    assert.equal(dialog.kiriman.length, 2);
  });

  it('galat biasa tetap dapat ditutup', async () => {
    for (const dialog of [pasangUnggah({}, galatServer(422, 'BERKAS_RUSAK'))]) {
      dialog.pilihPdf();
      await dialog.tekan('Unggah');
      assert.equal(typeof dialog.status().onTutup, 'function');
      dialog.status().onTutup();
      assert.equal(dialog.status().galatUnggah, null);
    }
    const lampiran = pasangLampiran(galatServer(422, 'BERKAS_RUSAK'));
    lampiran.pilihWord();
    await lampiran.tekan('Lampirkan');
    assert.equal(typeof lampiran.status().onTutup, 'function');
  });

  it('petunjuk pemulihan dua langkah bertahan walau berkas diganti', async () => {
    const dialog = pasangDuaLangkah(galatJaringan());
    await dialog.tekan('Unggah');
    dialog.pilihPdf();
    dialog.pilihWord();
    assert.match(dialog.peringatan(), /PDF tidak perlu diunggah lagi/);
  });
});

describe('klik ganda sebelum render ulang', () => {
  /** Dua klik pada elemen yang sama: React belum sempat menonaktifkan tombol. */
  const klikGanda = async (dialog, label) => {
    const { onClick } = dialog.tombol(label).props;
    onClick();
    onClick();
    await tunggu();
  };

  it('unggah: satu permintaan; sesudah gagal dapat dikirim lagi', async () => {
    const dialog = pasangUnggah({}, galatServer(502, 'PENYIMPANAN_GAGAL'), { msg: 'ok' });
    dialog.pilihPdf();
    await klikGanda(dialog, 'Unggah');
    assert.equal(dialog.kiriman.length, 1);
    await klikGanda(dialog, 'Unggah');
    assert.equal(dialog.kiriman.length, 2);
    assert.deepEqual(dialog.sukses, ['ok']);
  });

  it('unggah: sesudah tidak_berubah, berkas lain dapat dikirim', async () => {
    const dialog = pasangUnggah(
      {}, { tidak_berubah: true, msg: 'Sama', data: { status: 'perlu_revisi' } }, { msg: 'ok' },
    );
    dialog.pilihPdf();
    await dialog.tekan('Unggah');
    dialog.pilihPdf(berkasPdf(700));
    await dialog.tekan('Unggah');
    assert.equal(dialog.kiriman.length, 2);
  });

  it('lampiran: satu permintaan; sesudah gagal dapat dikirim lagi', async () => {
    const dialog = pasangLampiran(galatServer(502, 'PENYIMPANAN_GAGAL'), { data: {} });
    dialog.pilihWord();
    await klikGanda(dialog, 'Lampirkan');
    assert.equal(dialog.kiriman.length, 1);
    await klikGanda(dialog, 'Lampirkan');
    assert.equal(dialog.kiriman.length, 2);
    assert.equal(dialog.sukses.length, 1);
  });
});

describe('PilihBerkas: papan ketik dan nama aksesibel', () => {
  const kotak = (props) => {
    let pohon;
    renderDangkal((p) => { pohon = m.pemilihBerkas.default(p); return pohon; }, {
      slot: 'Word', accept: '.docx', ajakan: 'Klik untuk memilih Word', keterangan: 'Hanya .docx',
      ikon: () => null, onPilih: () => {}, file: null, ...props,
    });
    return cariSemua(pohon, (_e, n) => n === 'ButtonBase')[0].props;
  };

  it('nama menyebut slot sebelum dan sesudah berkas dipilih', () => {
    assert.equal(kotak()['aria-label'], 'Berkas Word: Klik untuk memilih Word. Hanya .docx');
    assert.equal(
      kotak({ file: berkasWord(2048, 'rpp.docx') })['aria-label'],
      'Berkas Word: rpp.docx, 2 KB. Klik untuk ganti file',
    );
    assert.equal(
      kotak({ file: berkasPdf(2048, 'rpp.pdf'), slot: 'PDF', terkunci: true })['aria-label'],
      'Berkas PDF: rpp.pdf, 2 KB',
    );
  });

  it('fokus papan ketik dan keadaan nonaktif punya gaya tersendiri', () => {
    const { sx } = kotak();
    assert.equal(sx['&.Mui-focusVisible'].outline, '2px solid');
    assert.equal(sx['&.Mui-focusVisible'].outlineColor, 'primary.main');
    assert.ok(sx['&.Mui-disabled'].opacity < 1);
  });

  it('kedua dialog memberi slot pada setiap pemilih', () => {
    assert.deepEqual(pasangUnggah({}).pemilih().map((p) => p.slot), ['PDF', 'Word']);
    assert.deepEqual(pasangUnggah({ lampiranWord: false }).pemilih().map((p) => p.slot), ['PDF']);
    assert.deepEqual(pasangLampiran().pemilih().map((p) => p.slot), ['Word']);
  });
});

describe('LembarRincian: tombol Lampirkan Word', () => {
  const dokumen = { ...dokumenLampiran, jenis: { kode: 'kktp', label: 'KKTP' }, status: 'menunggu_validasi' };

  const lembar = (props = {}) => {
    const diminta = [];
    let pohon;
    const dangkal = renderDangkal((p) => { pohon = m.lembar.default(p); return pohon; }, {
      buka: true,
      onTutup: () => {},
      penugasan: { id: 7, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen: [dokumen] },
      dokumen,
      semesterLabel: 'Ganjil 2026/2027',
      timezone: 'Asia/Jakarta',
      now: new Date('2026-12-16T03:00:00Z'),
      lampiranWord: true,
      onUnggah: () => {},
      onLihat: () => {},
      onLampirkan: (p, d) => diminta.push([p.id, d.id]),
      ...props,
    });
    dangkal.render();
    const tombol = () => cariSemua(pohon, (e, n) => n === 'button' && e.props.className === 'gp-chp');
    return { tombol, diminta };
  };

  it('tampil pada versi ber-PDF yang belum punya Word, dan meminta lampiran untuk dokumen itu', () => {
    const { tombol, diminta } = lembar();
    assert.equal(tombol().length, 1);
    tombol()[0].props.onClick();
    assert.deepEqual(diminta, [[7, 'd-1']]);
  });

  it('tersembunyi bila Word sudah ada', () => {
    const ada = { ...dokumen, sumber_word: { nama: 'a.docx', ukuran: 10, versi: 3 } };
    assert.equal(lembar({ dokumen: ada }).tombol().length, 0);
  });

  it('tersembunyi pada semester arsip', () => {
    assert.equal(lembar({ arsip: true }).tombol().length, 0);
  });

  it('tanpa kemampuan: bagian Lampiran Word tidak ada sama sekali', () => {
    const { tombol } = lembar({ lampiranWord: false });
    assert.equal(tombol().length, 0);
  });
});
