// Sambungan Minta buka kunci pada Perangkat Ajar guru: catatan atas, lembar rincian, dialog alasan, kirim dan batalkan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', search: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-sekolah/perangkat-ajar/PerangkatAjarSaya.jsx',
    lembar: 'src/apps/guru-sekolah/perangkat-ajar/LembarRincian.jsx',
    catatan: 'src/apps/guru-sekolah/perangkat-ajar/CatatanPerangkat.jsx',
    dialog: 'src/apps/guru-sekolah/perangkat-ajar/DialogMintaBukaKunci.jsx',
    kait: 'src/apps/guru-sekolah/perangkat-ajar/useBukaKunci.js',
  }, {
    tiruan: {
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
      'useRiwayatDokumen$': 'export const useRiwayatDokumen = () => ({ data: [] });',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(^|/)axiosInstance(\\.js)?$': 'export default { post: (...a) => globalThis.__uji.post(...a), delete: (...a) => globalThis.__uji.hapus(...a) };',
    },
  });
});

const LEWAT = new Date(Date.now() - 86400_000).toISOString();
const dok = (lain = {}) => ({
  id: 'd-cp', jenis: { kode: 'cp', label: 'Capaian Pembelajaran' }, status: 'belum_unggah', terkunci: true, kunci_dibuka: null,
  draf: null, deadline: LEWAT, versi_terakhir: 0, permintaan_buka_kunci: null, ...lain,
});
const tanpaPenanda = () => { const d = dok(); delete d.permintaan_buka_kunci; return d; };
const MENUNGGU = { id: 'p-1', status: 'MENUNGGU', alasan: 'Berkas selesai', catatan_keputusan: null, ditutup_sistem: null };
const penugasan = (dokumen) => ({ id: 1, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen });

const tombol = (pohon, teks) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === teks)[0] ?? null;

const lembar = (dokumen, lain = {}) => {
  globalThis.__uji = {};
  const panggil = { minta: [], batal: [] };
  let pohon;
  const d = renderDangkal(() => {
    pohon = m.lembar.default({
      buka: true, onTutup: () => {}, penugasan: penugasan([dokumen]), dokumen, semesterLabel: 'Ganjil', arsip: false,
      timezone: 'Asia/Jakarta', now: new Date(), onUnggah: () => {}, onLampirkan: () => {}, onLihat: () => {},
      onMinta: (...a) => panggil.minta.push(a), onBatalMinta: (...a) => panggil.batal.push(a), ...lain,
    });
    return pohon;
  });
  d.bongkar();
  const tag = () => cariSemua(pohon, (_e, n) => n === 'Tag').map((t) => t.props.teks);
  return { pohon, panggil, tag };
};

describe('lembar rincian', () => {
  it('server lama: tanpa tombol dan tanpa tag permintaan', () => {
    const r = lembar(tanpaPenanda());
    assert.equal(tombol(r.pohon, 'Minta buka kunci'), null);
    assert.equal(tombol(r.pohon, 'Batalkan permintaan'), null);
    assert.deepEqual(r.tag(), ['Terkunci']);
  });

  it('terkunci: tombol Minta buka kunci memanggil induk dengan dokumen itu', () => {
    const r = lembar(dok());
    tombol(r.pohon, 'Minta buka kunci').props.onClick();
    assert.equal(r.panggil.minta[0][1].id, 'd-cp');
  });

  it('menunggu: tag "Permintaan dikirim" dan tombol Batalkan permintaan', () => {
    const r = lembar(dok({ permintaan_buka_kunci: MENUNGGU }));
    assert.deepEqual(r.tag(), ['Terkunci', 'Permintaan dikirim']);
    assert.equal(tombol(r.pohon, 'Minta buka kunci'), null);
    tombol(r.pohon, 'Batalkan permintaan').props.onClick();
    assert.equal(r.panggil.batal[0][0].id, 'd-cp');
  });

  it('ditolak: keterangan Waka tampil dan boleh meminta lagi', () => {
    const r = lembar(dok({ permintaan_buka_kunci: { ...MENUNGGU, status: 'DITOLAK', catatan_keputusan: 'Belum bisa' } }));
    assert.match(teksPohon(r.pohon), /Permintaan ditolak\. Catatan Waka: Belum bisa/);
    assert.ok(tombol(r.pohon, 'Minta buka kunci'));
  });

  it('semester arsip: tanpa tombol', () => {
    const r = lembar(dok(), { arsip: true });
    assert.equal(tombol(r.pohon, 'Minta buka kunci'), null);
  });
});

describe('catatan atas', () => {
  const catatan = (onMinta) => m.catatan.default({
    arsip: false, semesterLabel: 'Ganjil', terkunci: 2, kunciDibuka: 0, draf: 0, timezone: 'Asia/Jakarta', now: new Date(), onMinta,
  });
  const aksi = (pohon) => cariSemua(pohon, (_e, n) => n === 'Catatan').map((c) => c.props.aksi).filter(Boolean);

  it('tombol pada catatan terkunci hanya bila ada yang bisa diminta', () => {
    assert.equal(aksi(catatan(undefined)).length, 0);
    let ditekan = 0;
    const [a] = aksi(catatan(() => { ditekan += 1; }));
    assert.equal(teksPohon(a), 'Minta buka kunci');
    a.props.onClick();
    assert.equal(ditekan, 1);
  });
});

describe('halaman', () => {
  const SEMESTER = { options: [], semesterId: 's-1', semesterTerpilih: { id: 's-1', label: 'Ganjil', is_aktif: true }, isArsip: false, isLoading: false, setSemesterId: () => {} };
  const render = (dokumen) => {
    globalThis.__uji = {
      semester: SEMESTER,
      perangkat: { penugasanList: [penugasan([dokumen])], isLoading: false, isError: false, refetch: () => {}, dataUpdatedAt: 1 },
      queryClient: { invalidateQueries: () => {} },
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
    let pohon;
    const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
    const cari = (nama) => cariSemua(pohon, (_e, n) => n === nama)[0]?.props;
    return { cari, dangkal };
  };

  it('catatan atas membuka dialog untuk dokumen terkunci itu', () => {
    const r = render(dok());
    assert.equal(r.cari('DialogMintaBukaKunci'), undefined);
    r.cari('CatatanPerangkat').onMinta();
    r.dangkal.render();
    assert.equal(r.cari('DialogMintaBukaKunci').target.dokumen.id, 'd-cp');
    assert.equal(r.cari('LembarRincian').buka, false);
  });

  it('server lama: catatan atas tanpa tombol', () => {
    assert.equal(render(tanpaPenanda()).cari('CatatanPerangkat').onMinta, undefined);
  });
});

// `useMutation` tiruan yang benar-benar menjalankan `mutationFn` dan panggilan baliknya.
const mutasiNyata = (catatan) => (opsi) => ({
  isPending: false,
  mutate: async (variabel, panggil = {}) => {
    try {
      const hasil = await opsi.mutationFn(variabel);
      opsi.onSuccess?.(hasil, variabel);
      panggil.onSuccess?.(hasil, variabel);
    } catch (e) {
      opsi.onError?.(e, variabel);
      panggil.onError?.(e, variabel);
    } finally {
      opsi.onSettled?.();
      catatan.push('selesai');
    }
  },
});
const tunggu = () => new Promise((a) => { setTimeout(a, 0); });

describe('dialog dan kiriman', () => {
  const pasang = (post = async () => ({ data: {} })) => {
    const kiriman = [];
    const dimuatUlang = [];
    const selesai = [];
    globalThis.__uji = {
      post: (...a) => { kiriman.push(['post', ...a]); return post(); },
      hapus: (...a) => { kiriman.push(['delete', ...a]); return Promise.resolve({ data: {} }); },
      queryClient: { invalidateQueries: (o) => dimuatUlang.push(o.queryKey[0]) },
      useMutation: mutasiNyata([]),
    };
    let pohon;
    const d = renderDangkal(() => {
      pohon = m.dialog.default({
        target: { penugasan: penugasan([dok()]), dokumen: dok() }, timezone: 'Asia/Jakarta',
        onClose: () => {}, onSelesai: (p) => selesai.push(p),
      });
      return pohon;
    });
    const isi = (nilai) => { cariSemua(pohon, (e) => e.type === 'textarea')[0].props.onChange({ target: { value: nilai } }); d.render(); };
    const kirim = () => { tombol(cariSemua(pohon, (_e, n) => n === 'DialogLaporan')[0].props.kaki, 'Kirim permintaan').props.onClick(); d.render(); };
    const galat = () => cariSemua(pohon, (e) => e.props.role === 'alert').map(teksPohon);
    return { kiriman, dimuatUlang, selesai, isi, kirim, galat, render: () => d.render() };
  };

  it('alasan pendek ditolak di layar tanpa permintaan', async () => {
    const r = pasang();
    r.isi('  ab ');
    r.kirim();
    await tunggu();
    assert.equal(r.kiriman.length, 0);
    assert.match(r.galat()[0], /5 sampai 500/);
  });

  it('kirim: POST ke dokumen itu dengan alasan yang sudah dipangkas, lalu daftar dimuat ulang', async () => {
    const r = pasang();
    r.isi('  Berkas baru selesai  ');
    r.kirim();
    await tunggu();
    assert.deepEqual(r.kiriman, [['post', '/api/v1/guru/perangkat-ajar/dokumen/d-cp/minta-buka-kunci', { alasan: 'Berkas baru selesai' }]]);
    assert.deepEqual(r.dimuatUlang, ['guru-perangkat-saya']);
    assert.match(r.selesai[0], /Permintaan dikirim ke Waka Kurikulum/);
  });

  it('galat server tampil di dialog dan daftar dimuat ulang pada 409', async () => {
    const r = pasang(async () => { throw Object.assign(new Error('409'), { response: { status: 409, data: { kode: 'PERMINTAAN_SUDAH_ADA' } } }); });
    r.isi('Berkas baru selesai');
    r.kirim();
    await tunggu();
    r.render();
    assert.match(r.galat()[0], /sudah ada/);
    assert.equal(r.selesai.length, 0);
    assert.deepEqual(r.dimuatUlang, ['guru-perangkat-saya']);
  });

  it('batalkan: DELETE pada dokumen itu', async () => {
    pasang();
    const kiriman = [];
    const pesan = [];
    globalThis.__uji.hapus = async (url) => { kiriman.push(url); return { data: {} }; };
    let batal;
    const d = renderDangkal(() => { batal = m.kait.useBatalBukaKunci((p) => pesan.push(p)); return null; });
    batal(dok({ permintaan_buka_kunci: MENUNGGU }));
    await tunggu();
    d.bongkar();
    assert.deepEqual(kiriman, ['/api/v1/guru/perangkat-ajar/dokumen/d-cp/minta-buka-kunci']);
    assert.match(pesan[0], /dibatalkan/);
  });
});

describe('tujuan dari notifikasi (?dokumen=)', () => {
  const buka = (search, perangkat = {}) => {
    const pindah = [];
    globalThis.__uji = {
      location: { pathname: '/dashboard/guru-sekolah/perangkat-ajar', search },
      navigate: (...a) => pindah.push(a),
      semester: {
        options: [{ id: 's1', label: 'Ganjil', is_aktif: true }], semesterId: 's1', setSemesterId: () => {},
        semesterTerpilih: { id: 's1', label: 'Ganjil' }, isArsip: false, isLoading: false,
      },
      perangkat: {
        penugasanList: [penugasan([dok()])], lampiranWord: false, finalisasi: false, isLoading: false, isFetching: false,
        isPending: false, isPaused: false, isError: false, error: null, refetch: () => {}, dataUpdatedAt: 1, errorUpdatedAt: 0, ...perangkat,
      },
      queryClient: { invalidateQueries: () => {} },
      useMutation: () => ({ mutate: () => {} }),
    };
    const d = renderDangkal(m.halaman.default);
    const pohon = d.render();
    d.bongkar();
    return { pindah, lembar: cariSemua(pohon, (_e, n) => n === 'LembarRincian')[0] };
  };
  const BERSIH = [['/dashboard/guru-sekolah/perangkat-ajar', { replace: true }]];

  it('membuka kartu dokumen itu lalu membersihkan alamat', () => {
    const r = buka('?dokumen=d-cp');
    assert.equal(r.lembar.props.buka, true);
    assert.equal(r.lembar.props.dokumen.id, 'd-cp');
    assert.deepEqual(r.pindah, BERSIH);
  });

  it('dokumen tidak ada lagi di daftar: cukup halamannya', () => {
    const r = buka('?dokumen=hilang');
    assert.equal(r.lembar.props.buka, false);
    assert.deepEqual(r.pindah, BERSIH);
  });

  it('hanya ?dokumen= yang dibuang; semester dan parameter lain tetap', () => {
    for (const search of ['?semester=s-arsip&dokumen=d-cp', '?dokumen=d-cp&semester=s-arsip']) {
      assert.deepEqual(buka(search).pindah, [['/dashboard/guru-sekolah/perangkat-ajar?semester=s-arsip', { replace: true }]]);
    }
  });

  it('daftar belum dijawab server (juga saat luring): tujuan ditahan, tidak dibuang', () => {
    for (const perangkat of [
      { isLoading: true, isPending: true, penugasanList: [] },
      // Luring tanpa cache: TanStack v5 pending dan terjeda, bukan loading.
      { isPending: true, isPaused: true, penugasanList: [] },
      { isFetching: true, penugasanList: [] },
      // Luring dengan cache lama yang belum memuat dokumennya.
      { isPaused: true, penugasanList: [] },
    ]) {
      assert.deepEqual(buka('?dokumen=d-cp', perangkat).pindah, []);
    }
  });

  it('tanpa parameter: tidak berpindah', () => {
    assert.deepEqual(buka('').pindah, []);
  });
});
