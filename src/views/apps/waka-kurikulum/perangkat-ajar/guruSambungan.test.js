// Sambungan layar guru Waka: daftar, rincian, pop up validasi, dan rute validasi.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, pilihButirDropdown, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    daftar: 'src/views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruList.jsx',
    rincian: 'src/views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruDetail.jsx',
    antrean: 'src/apps/waka-kurikulum/perangkat-ajar/Detail/AntreanDokumen.jsx',
    dialog: 'src/apps/waka-kurikulum/validasi/DialogValidasi.jsx',
    form: 'src/apps/waka-kurikulum/validasi/FormValidasi.jsx',
    rute: 'src/views/apps/waka-kurikulum/validasi/ValidasiPerangkatAjar.jsx',
    riwayat: 'src/apps/waka-kurikulum/perangkat-ajar/Detail/RiwayatWaka.jsx',
  }, {
    tiruan: {
      'useSemesterTerpilih(\\.js)?$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'useJenisPerangkat$': 'export const useJenisPerangkat = () => ({ data: [{ kode: "cp", label: "Capaian Pembelajaran", label_singkat: "CP" }] });',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a), post: (...a) => globalThis.__uji.post(...a) };',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
      'pemilih/PemilihJam$': 'export default function PemilihJam() { return null; }',
      'konteksToast$': 'export const useToast = () => globalThis.__uji.toast || (() => {});',
    },
  });
});

// Membongkar komponen menutup kanal validasi (BroadcastChannel); bila terbuka, proses uji tidak pernah selesai.
const terpasang = [];
afterEach(() => { terpasang.splice(0).forEach((d) => d.bongkar()); });

const BASIS = '/api/v1/waka-kurikulum/perangkat-ajar';
const SEMESTER = {
  options: [{ id: 's-1', label: 'Ganjil', is_aktif: true }], semesterId: 's-1', semesterTerpilih: { id: 's-1', label: 'Ganjil' },
  isArsip: false, isLoading: false, setSemesterId: () => {},
};
const bernama = (pohon, nama) => cariSemua(pohon, (_e, n) => n === nama);
const kelas = (pohon, nama) => cariSemua(pohon, (e) => String(e.props.className ?? '').split(' ').includes(nama));

const pasang = (komponen, { data, props = {}, semester = {}, search = '', params = {}, post, kueri = {} } = {}) => {
  const r = { get: [], post: [], navigasi: [], kueri: [], toast: [] };
  globalThis.__uji = {
    semester: { ...SEMESTER, ...semester },
    params,
    searchParams: [new URLSearchParams(search), () => {}],
    navigate: (...a) => r.navigasi.push(a),
    toast: (t) => r.toast.push(t),
    get: async (...a) => { r.get.push(a); return { data: { data: [] } }; },
    post: async (...a) => { r.post.push(a); return post ? post() : { data: { msg: 'Silabus berhasil disetujui' } }; },
    queryClient: { invalidateQueries: () => {} },
    useQuery: (opsi) => { r.kueri.push(opsi); return { data, isLoading: false, isError: false, refetch: () => {}, ...kueri }; },
    useMutation: (opsi) => ({
      isPending: false,
      mutate: async (v) => { opsi.onSuccess?.(await opsi.mutationFn(v), v); opsi.onSettled?.(); },
    }),
  };
  let pohon;
  const d = renderDangkal(() => { pohon = komponen(props); return pohon; });
  terpasang.push(d);
  r.pohon = () => pohon;
  r.render = () => d.render();
  return r;
};

const guru = (i) => ({
  guru_id: i, nama: `Guru ${i}`, nip: '', mapel: ['Informatika (X TKJ 1)'], kelengkapan_persen: 50,
  ringkasan_jenis: { cp: { total: 2, disetujui: 0, menunggu_validasi: 1, perlu_revisi: 0, belum_unggah: 1, terlambat: 0 } },
});

describe('daftar guru', () => {
  it('satu permintaan tanpa limit berapa pun jumlah guru', async () => {
    for (const n of [1, 40]) {
      const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: Array.from({ length: n }, (_, i) => guru(i + 1)) } });
      assert.equal(r.kueri.length, 1);
      await r.kueri[0].queryFn();
      assert.deepEqual(r.get, [[`${BASIS}/guru`, { params: { semester_ajaran_id: 's-1', hitungan: 1 } }]]);
      assert.equal(bernama(r.pohon(), 'KartuGuru').length, n);
    }
  });

  it('membuka rincian membawa semester', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: [guru(7)] } });
    bernama(r.pohon(), 'KartuGuru')[0].props.onBuka(7);
    assert.deepEqual(r.navigasi, [['/dashboard/waka-kurikulum/perangkat-ajar/guru/7?semester=s-1']]);
  });

  it('?status= dari dashboard memilih saringan', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: [guru(1)] }, search: 'status=perlu_revisi' });
    const tekan = kelas(r.pohon(), 'wchip').filter((e) => e.props['aria-pressed']);
    assert.match(teksPohon(tekan), /^Perlu revisi/);
    assert.equal(bernama(r.pohon(), 'KartuGuru').length, 0);
    assert.equal(bernama(r.pohon(), 'KeadaanKosong')[0].props.judul, 'Tidak ada guru yang cocok');
  });

  it('semester arsip: banner dan kartu tanpa validasi', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: [guru(1)] }, semester: { isArsip: true } });
    assert.equal(bernama(r.pohon(), 'BannerArsip').length, 1);
    assert.equal(bernama(r.pohon(), 'KartuGuru')[0].props.bisaValidasi, false);
  });
});

const dok = (id, status, lain = {}) => ({
  id, status, jenis: { kode: 'cp', label: 'CP' }, versi_terakhir: status === 'belum_unggah' ? null : 1, deadline: null,
  diunggah_pada: null, file: { nama: 'a.pdf' }, terkunci: false, kunci_dibuka: null, terlambat: false, ...lain,
});
const PENUGASAN = { id: 5, mapel: { nama: 'Informatika' }, kelas: { nama: 'X TKJ 1' } };
const DETAIL = {
  guru: { id: 7, nama: 'Guru 7', nip: '' }, kelengkapan_persen: 50,
  ringkasan: { total: 2, disetujui: 0, menunggu_validasi: 1, perlu_revisi: 0, belum_unggah: 1, terlambat: 0 },
  penugasan: [{ ...PENUGASAN, dokumen: [dok('d-1', 'menunggu_validasi'), dok('d-2', 'belum_unggah', { terkunci: true })] }],
};

const isiRincian = (opsi = {}) => {
  const halaman = pasang(m.rincian.default, { data: DETAIL, params: { guruId: '7' }, ...opsi });
  const Isi = bernama(halaman.pohon(), 'IsiDetailGuru')[0].type;
  return pasang(Isi, { data: DETAIL, params: { guruId: '7' }, ...opsi });
};

const antrean = (huruf, butir, lain = {}) => {
  globalThis.__uji = {};
  const panggil = [];
  let pohon;
  renderDangkal(() => {
    pohon = m.antrean.default({
      grup: { huruf, judul: 'J', ket: 'K', butir: butir.map((d) => ({ penugasan: PENUGASAN, dok: d })) },
      denganKelas: false, terbuka: false, onBuka: () => {}, bacaSaja: false, timezone: 'Asia/Jakarta',
      onPeriksa: (id) => panggil.push(['periksa', id]), onRiwayat: () => panggil.push(['riwayat']),
      onBukaKunci: (_p, d) => panggil.push(['buka', d.id]), onKunciKembali: (_p, d) => panggil.push(['kunci', d.id]), ...lain,
    });
    return pohon;
  });
  const anak = (nama) => bernama(pohon, nama).map((e) => {
    let isi;
    renderDangkal(() => { isi = e.type(e.props); return isi; });
    return isi;
  });
  return { pohon, panggil, anak };
};

describe('rincian guru', () => {
  it('Periksa membuka pop up validasi di halaman yang sama, tanpa tab baru', () => {
    const r = isiRincian();
    assert.equal(bernama(r.pohon(), 'DialogValidasi').length, 0);
    bernama(r.pohon(), 'AntreanDokumen')[0].props.onPeriksa('d-1');
    r.render();
    const [dialog] = bernama(r.pohon(), 'DialogValidasi');
    assert.deepEqual(
      [dialog.props.guruId, dialog.props.dokumenId, dialog.props.semesterId], ['7', 'd-1', 's-1'],
    );
    dialog.props.onSelesai('Silabus berhasil disetujui', 'disetujui');
    r.render();
    assert.equal(bernama(r.pohon(), 'DialogValidasi').length, 0);
    assert.deepEqual(r.toast, [{ judul: 'Dokumen disetujui', teks: 'Silabus berhasil disetujui' }]);
  });

  it('keputusan dari pop up dikabarkan ke tab lain, tanpa pesan ganda di halaman ini', async (t) => {
    const tabLain = new BroadcastChannel('abseninaja-validasi-perangkat-ajar');
    t.after(() => tabLain.close());
    const diterima = new Promise((ok) => { tabLain.onmessage = (e) => ok(e.data); });
    const r = isiRincian();
    bernama(r.pohon(), 'AntreanDokumen')[0].props.onPeriksa('d-1');
    r.render();
    bernama(r.pohon(), 'DialogValidasi')[0].props.onSelesai('CP disetujui', 'disetujui');
    assert.deepEqual(await diterima, { pesan: 'CP disetujui' });
    await new Promise((lanjut) => { setTimeout(lanjut, 20); });
    assert.equal(r.toast.length, 1);
  });

  it('menunggu: Periksa dan Riwayat; arsip: hanya Lihat', () => {
    const [aktif] = antrean('M', [dok('d-1', 'menunggu_validasi')]).anak('Baris');
    assert.match(teksPohon(kelas(aktif, 'wqa-b')), /Periksa/);
    assert.equal(kelas(aktif, 'wib').length, 1);
    const [arsip] = antrean('M', [dok('d-1', 'menunggu_validasi')], { bacaSaja: true }).anak('Baris');
    assert.match(teksPohon(kelas(arsip, 'wqa-b')), /Lihat/);
  });

  it('belum diunggah: buka kunci bila terkunci, kunci kembali bila dibuka, tidak ada di arsip', () => {
    const dibuka = dok('d-3', 'belum_unggah', { kunci_dibuka: { sampai: '2999-01-01T00:00:00Z', alasan: 'sakit' } });
    const butir = [dok('d-2', 'belum_unggah', { terkunci: true }), dibuka];
    const a = antrean('B', butir);
    const tombol = a.anak('Belum').flatMap((li) => kelas(li, 'wqb-t'));
    assert.equal(tombol.length, 2);
    tombol.forEach((t) => t.props.onClick());
    assert.deepEqual(a.panggil, [['buka', 'd-2'], ['kunci', 'd-3']]);
    assert.deepEqual(antrean('B', butir, { bacaSaja: true }).anak('Belum').flatMap((li) => kelas(li, 'wqb-t')), []);
  });
});

const dialog = (status, props = {}, opsi = {}) => pasang(m.dialog.default, {
  data: { guru: { nama: 'Guru 7' }, penugasan: [{ ...PENUGASAN, dokumen: [dok('d-1', status, { feedback_terakhir: { catatan: 'Lengkapi' } })] }] },
  props: {
    guruId: '7', dokumenId: 'd-1', semesterId: 's-1', isArsip: false, onTutup: () => {}, onSelesai: () => {}, ...props,
  },
  ...opsi,
});

describe('pop up validasi', () => {
  it('menunggu: form keputusan; arsip dan status lain: hanya baca', () => {
    assert.equal(bernama(dialog('menunggu_validasi').pohon(), 'FormValidasi').length, 1);
    assert.equal(bernama(dialog('menunggu_validasi', { isArsip: true }).pohon(), 'FormValidasi').length, 0);
    const r = dialog('perlu_revisi');
    assert.equal(bernama(r.pohon(), 'FormValidasi').length, 0);
    assert.match(teksPohon(r.pohon()), /Catatan untuk guru.*Lengkapi/);
  });

  it('memakai kunci kueri rincian guru', () => {
    assert.deepEqual(dialog('disetujui').kueri[0].queryKey, ['waka-perangkat-guru-detail', '7', 's-1']);
  });

  it('dokumen tidak ditemukan', () => {
    assert.match(teksPohon(dialog('disetujui', { dokumenId: 'lain' }).pohon()), /tidak ditemukan pada semester ini/);
  });
});

const form = (opsi) => {
  const selesai = [];
  const r = pasang(m.form.default, {
    props: { dokumen: dok('d-1', 'menunggu_validasi'), onSuccess: (...a) => selesai.push(a), onBatal: () => {} },
    ...opsi,
  });
  const pilih = (nilai) => {
    cariSemua(r.pohon(), (e) => e.props.type === 'radio' && e.props.value === nilai)[0].props.onChange({ target: { value: nilai } });
    r.render();
  };
  const kirim = async () => {
    await kelas(r.pohon(), 'utama')[0].props.onClick();
    await new Promise((lanjut) => { setTimeout(lanjut, 0); });
    r.render();
  };
  const tulis = (teks) => { cariSemua(r.pohon(), (e) => e.type === 'textarea')[0].props.onChange({ target: { value: teks } }); r.render(); };
  return { ...r, selesai, pilih, kirim, tulis };
};

describe('form validasi', () => {
  it('setujui butuh konfirmasi kedua lalu satu POST', async () => {
    const r = form();
    assert.equal(kelas(r.pohon(), 'utama')[0].props.disabled, true);
    r.pilih('disetujui');
    await r.kirim();
    assert.equal(r.post.length, 0);
    assert.equal(teksPohon(kelas(r.pohon(), 'utama')[0]), 'Ya, setujui');
    await r.kirim();
    assert.deepEqual(r.post, [[`${BASIS}/dokumen/d-1/validasi`, { keputusan: 'disetujui', catatan: null }]]);
    assert.deepEqual(r.selesai, [['Silabus berhasil disetujui', 'disetujui']]);
  });

  it('revisi: catatan minimal 10 karakter', async () => {
    const r = form();
    r.pilih('perlu_revisi');
    r.tulis('pendek');
    await r.kirim();
    assert.equal(r.post.length, 0);
    assert.match(teksPohon(kelas(r.pohon(), 'werr')), /minimal 10 karakter/);
    r.tulis('  Lengkapi asesmen  ');
    await r.kirim();
    assert.deepEqual(r.post[0][1], { keputusan: 'perlu_revisi', catatan: 'Lengkapi asesmen' });
  });
});

describe('konflik saat menyimpan', () => {
  it('409: pesan server dititipkan ke pop up dan tetap tampil sesudah form hilang', () => {
    const galat = { response: { status: 409, data: { msg: 'Dokumen sudah divalidasi' } } };
    const titipan = [];
    const r = pasang(m.form.default, {
      props: { dokumen: dok('d-1', 'menunggu_validasi'), onSuccess: () => {}, onBatal: () => {}, onKonflik: (p) => titipan.push(p) },
    });
    let opsiMutasi;
    globalThis.__uji.useMutation = (opsi) => { opsiMutasi = opsi; return { isPending: false, mutate: () => {} }; };
    r.render();
    opsiMutasi.onError(galat);
    assert.deepEqual(titipan, ['Dokumen sudah divalidasi']);

    const d = dialog('menunggu_validasi');
    bernama(d.pohon(), 'FormValidasi')[0].props.onKonflik('Dokumen sudah divalidasi');
    globalThis.__uji.useQuery = () => ({
      data: { guru: { nama: 'Guru 7' }, penugasan: [{ ...PENUGASAN, dokumen: [dok('d-1', 'disetujui')] }] },
      isLoading: false, isError: false,
    });
    d.render();
    assert.equal(bernama(d.pohon(), 'FormValidasi').length, 0);
    assert.match(teksPohon(d.pohon()), /Dokumen sudah divalidasi/);
  });
});

const judulGagal = (pohon) => bernama(pohon, 'KeadaanGagal').map((e) => e.props.judul);
const LURING = { data: undefined, isError: false, isLoading: false, fetchStatus: 'paused' };

describe('daftar guru: pengingat', () => {
  // guru(i) punya satu dokumen belum diunggah dan satu menunggu; `tanpaAntre` hanya yang belum diunggah.
  const tanpaAntre = (i, lain = {}) => ({
    ...guru(i), ringkasan_jenis: { cp: { total: 2, disetujui: 1, menunggu_validasi: 0, perlu_revisi: 0, belum_unggah: 1, terlambat: 0 } },
    diingatkan_pada: null, ...lain,
  });
  const tombol = (r) => bernama(r.pohon(), 'TombolIngatkan')[0]?.props;
  const kartu = (r) => bernama(r.pohon(), 'KartuGuru').map((e) => e.props);
  const BARU = { list: [tanpaAntre(1), tanpaAntre(2)], belumDiingatkan: 2 };
  const jawab = (terkirim, dilewati = []) => () => ({ data: { data: { terkirim, dilewati } } });
  const tunggu = () => new Promise((ok) => { setTimeout(ok, 0); });

  it('server lama: tanpa tombol pengingat di kepala maupun kartu', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: [guru(1)] } });
    assert.equal(tombol(r), undefined);
    assert.equal(kartu(r)[0].onIngatkan, undefined);
  });

  it('semester arsip: tanpa tombol pengingat', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: BARU, semester: { isArsip: true } });
    assert.equal(tombol(r), undefined);
    assert.equal(kartu(r)[0].onIngatkan, undefined);
  });

  it('hitungan 0 (POST akan ditolak): tombol tidak ditawarkan; yang sudah diingatkan tetap bertanda', () => {
    const list = [tanpaAntre(1), tanpaAntre(2, { diingatkan_pada: '2026-12-24T08:00:00+07:00', diingatkanPada: '2026-12-24T08:00:00+07:00' })];
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list, belumDiingatkan: 0 } });
    assert.equal(tombol(r), undefined);
    assert.deepEqual(kartu(r).map((k) => [Boolean(k.onIngatkan), k.terkirim]), [[false, false], [true, true]]);
  });

  it('semua: satu kiriman dengan `semua`, lalu semua tombol terkirim', async () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: BARU, post: jawab([1, 2]) });
    assert.equal(tombol(r).teks, 'Ingatkan 2 guru');
    await Promise.all([tombol(r).onKirim(), tombol(r).onKirim()]);
    await tunggu();
    r.render();
    assert.deepEqual(r.post, [[`${BASIS}/ingatkan`, { semester_ajaran_id: 's-1', semua: true }]]);
    assert.equal(tombol(r).terkirim, true);
    assert.deepEqual(kartu(r).map((k) => k.terkirim), [true, true]);
    assert.deepEqual(r.toast, [{ judul: 'Pengingat terkirim', teks: '2 guru diberi tahu.' }]);
  });

  it('satu guru: kiriman berisi id-nya dan hitungan kepala berkurang', async () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: BARU, post: jawab([1]) });
    await kartu(r)[0].onIngatkan(kartu(r)[0].guru);
    r.render();
    assert.deepEqual(r.post, [[`${BASIS}/ingatkan`, { semester_ajaran_id: 's-1', guru_ids: [1] }]]);
    assert.deepEqual(kartu(r).map((k) => k.terkirim), [true, false]);
    assert.equal(tombol(r).teks, 'Ingatkan 1 guru');
  });

  it('dilewati dan gagal: pemberitahuan jelas, tombol tetap aktif', async () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: BARU, post: jawab([], [{ guru_id: 1, sebab: 'AKUN_TIDAK_AKTIF' }]) });
    await kartu(r)[0].onIngatkan(kartu(r)[0].guru);
    r.render();
    assert.deepEqual(r.toast, [{ judul: 'Pengingat tidak dikirim', teks: 'Guru 1 akunnya tidak aktif.', jenis: 'galat' }]);
    globalThis.__uji.post = async () => { throw { response: { status: 409, data: { msg: 'Pengingat dimatikan' } } }; };
    await kartu(r)[0].onIngatkan(kartu(r)[0].guru);
    r.render();
    assert.equal(r.toast[1].judul, 'Pengingat belum terkirim');
    assert.equal(kartu(r)[0].terkirim, false);
  });
});

describe('daftar guru: gagal dan luring', () => {
  it('daftar semester gagal atau luring: kartu gagal dengan coba lagi, bukan "belum ada semester"', () => {
    for (const keadaan of [{ isError: true }, { luring: true }]) {
      let diulang = 0;
      const r = pasang(m.daftar.IsiDaftarGuru, {
        semester: { semesterId: null, semesterTerpilih: null, refetch: () => { diulang += 1; }, ...keadaan },
      });
      assert.deepEqual(judulGagal(r.pohon()), ['Daftar semester belum bisa dimuat']);
      assert.equal(bernama(r.pohon(), 'KeadaanKosong').length, 0);
      bernama(r.pohon(), 'KeadaanGagal')[0].props.onUlang();
      assert.equal(diulang, 1);
    }
  });

  it('luring: kartu gagal, bukan "belum ada penugasan"', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { kueri: LURING });
    assert.deepEqual(judulGagal(r.pohon()), ['Ringkasan perangkat ajar belum bisa dimuat']);
    assert.equal(bernama(r.pohon(), 'KartuTanpaPenugasan').length, 0);
  });

  it('?status= yang berganti sesudah halaman terpasang mengganti saringan', () => {
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: [guru(1)] }, search: 'status=perlu_revisi' });
    globalThis.__uji.searchParams = [new URLSearchParams(''), () => {}];
    r.render();
    assert.match(teksPohon(kelas(r.pohon(), 'wchip').filter((e) => e.props['aria-pressed'])), /^Semua/);
    assert.equal(bernama(r.pohon(), 'KartuGuru').length, 1);
  });

  it('urutan memakai pemilih bersama, bukan select peramban', () => {
    const data = [{ ...guru(1), nama: 'Zaki' }, { ...guru(2), nama: 'Ani' }];
    const r = pasang(m.daftar.IsiDaftarGuru, { data: { list: data } });
    const nama = () => bernama(r.pohon(), 'KartuGuru').map((e) => e.props.guru.nama);
    assert.equal(cariSemua(r.pohon(), (e) => e.type === 'select').length, 0);
    pilihButirDropdown(bernama(r.pohon(), 'Dropdown')[0], 'nama');
    r.render();
    assert.deepEqual(nama(), ['Ani', 'Zaki']);
  });
});

describe('rincian guru: gagal, luring, dan kunci kembali', () => {
  it('daftar semester gagal atau luring: kartu gagal, bukan "belum ada semester"', () => {
    for (const keadaan of [{ isError: true }, { luring: true }]) {
      const r = isiRincian({ semester: { semesterId: null, semesterTerpilih: null, refetch: () => {}, ...keadaan } });
      assert.deepEqual(judulGagal(r.pohon()), ['Daftar semester belum bisa dimuat']);
      assert.equal(bernama(r.pohon(), 'KeadaanKosong').length, 0);
    }
  });

  it('luring: kartu gagal, bukan halaman kosong', () => {
    const r = isiRincian({ kueri: LURING });
    assert.deepEqual(judulGagal(r.pohon()), ['Ringkasan perangkat ajar belum bisa dimuat']);
  });

  it('riwayat versi yang tertahan karena luring: gagal dengan coba lagi, bukan "belum ada versi"', () => {
    const r = pasang(m.riwayat.default, { props: { dokumenId: 'd-1', sub: 'CP', onTutup: () => {} }, kueri: LURING });
    assert.deepEqual(judulGagal(r.pohon()), ['Riwayat gagal dimuat']);
    assert.equal(bernama(r.pohon(), 'KeadaanKosong').length, 0);
  });

  it('unduh versi: klik ganda sebelum render ulang satu unduhan; versi lain tetap bisa bersamaan', async () => {
    const versi = (n) => ({ versi: n, diunggah_pada: '2026-12-01T08:00:00+07:00', nama_file: `v${n}.pdf`, ukuran: 1024 });
    const r = pasang(m.riwayat.default, { data: [versi(2), versi(1)], props: { dokumenId: 'd-1', sub: 'CP', onTutup: () => {} } });
    const unduh = (n) => cariSemua(r.pohon(), (e) => e.props['aria-label'] === `Unduh versi ${n}`)[0].props.onClick;
    const diminta = () => r.get.map(([url]) => url.split('?versi=')[1]);

    const [dua, satu] = [unduh(2), unduh(1)];
    await Promise.all([dua(), dua(), satu()]);
    assert.deepEqual(diminta(), ['2', '1']);
    // Sesudah selesai (berhasil atau gagal) versi yang sama bisa diunduh lagi.
    r.render();
    await unduh(2)();
    assert.deepEqual(diminta(), ['2', '1', '2']);
  });

  it('kunci kembali: klik ganda satu permintaan, dialog tertahan selama diproses, luring tidak menunda', () => {
    const r = isiRincian();
    const dikirim = [];
    let opsi;
    let sedang = false;
    globalThis.__uji.useMutation = (o) => {
      opsi = o;
      return { isPending: sedang, mutate: (v) => dikirim.push(v) };
    };
    bernama(r.pohon(), 'AntreanDokumen')[0].props.onKunciKembali(PENUGASAN, dok('d-3', 'belum_unggah'));
    r.render();
    const tombol = (teks) => cariSemua(r.pohon(), (e, n) => n === 'Button' && teksPohon(e) === teks)[0].props;
    const kirim = tombol('Kunci Kembali').onClick;
    kirim();
    kirim();
    assert.deepEqual(dikirim, ['d-3']);
    assert.equal(opsi.networkMode, 'always');
    sedang = true;
    r.render();
    assert.equal(bernama(r.pohon(), 'Dialog')[0].props.onClose, undefined);
    assert.equal(tombol('Batal').disabled, true);
    // Sesudah selesai (berhasil atau gagal) penjaga terbuka lagi.
    sedang = false;
    opsi.onSettled();
    r.render();
    tombol('Kunci Kembali').onClick();
    assert.equal(dikirim.length, 2);
  });
});

describe('pop up validasi dan form: gagal, luring, kirim ganda', () => {
  it('luring: kartu gagal dengan coba lagi, bukan "dokumen tidak ditemukan"', () => {
    let diulang = 0;
    const r = pasang(m.dialog.default, {
      props: { guruId: '7', dokumenId: 'd-1', semesterId: 's-1', onTutup: () => {}, onSelesai: () => {} },
      kueri: { ...LURING, refetch: () => { diulang += 1; } },
    });
    assert.deepEqual(judulGagal(r.pohon()), ['Data dokumen belum bisa dimuat']);
    assert.doesNotMatch(teksPohon(r.pohon()), /tidak ditemukan/);
    bernama(r.pohon(), 'KeadaanGagal')[0].props.onUlang();
    assert.equal(diulang, 1);
  });

  it('rute validasi: daftar semester gagal diteruskan ke pop up, bukan "dokumen tidak ditemukan"', () => {
    let diulang = 0;
    const r = pasang(m.rute.default, {
      params: { guruId: '7', dokumenId: 'd-1' },
      semester: { semesterId: null, semesterTerpilih: null, isError: true, refetch: () => { diulang += 1; } },
    });
    const [d] = bernama(r.pohon(), 'DialogValidasi');
    assert.equal(d.props.semesterGagal, true);
    const isi = pasang(m.dialog.default, { props: d.props });
    assert.deepEqual(judulGagal(isi.pohon()), ['Daftar semester belum bisa dimuat']);
    assert.doesNotMatch(teksPohon(isi.pohon()), /tidak ditemukan/);
    bernama(isi.pohon(), 'KeadaanGagal')[0].props.onUlang();
    assert.equal(diulang, 1);
  });

  it('dua klik sebelum render ulang hanya satu POST; luring tidak menunda kiriman', () => {
    const r = form();
    const dikirim = [];
    let opsi;
    globalThis.__uji.useMutation = (o) => { opsi = o; return { isPending: false, mutate: (v) => dikirim.push(v) }; };
    r.pilih('perlu_revisi');
    r.tulis('Lengkapi asesmen');
    const klik = kelas(r.pohon(), 'utama')[0].props.onClick;
    klik();
    klik();
    assert.equal(dikirim.length, 1);
    assert.equal(opsi.networkMode, 'always');
    opsi.onSettled();
    klik();
    assert.equal(dikirim.length, 2);
  });

  it('409 juga menyegarkan ringkasan; tanpa kata serapan "feedback"', () => {
    const r = form();
    const disegarkan = [];
    let opsi;
    globalThis.__uji.queryClient = { invalidateQueries: ({ queryKey }) => disegarkan.push(queryKey[0]) };
    globalThis.__uji.useMutation = (o) => { opsi = o; return { isPending: false, mutate: () => {} }; };
    r.pilih('perlu_revisi');
    opsi.onError({ response: { status: 409, data: {} } });
    assert.ok(disegarkan.includes('waka-perangkat-ringkasan'));
    assert.match(teksPohon(r.pohon()), /setelah catatan dikirim/);
    assert.doesNotMatch(teksPohon(r.pohon()), /feedback/);
  });
});

describe('rute validasi yang dibuka langsung', () => {
  it('memasang pop up yang sama dengan alamat kembali ke rincian guru', () => {
    const r = pasang(m.rute.default, { params: { guruId: '7', dokumenId: 'd-1' } });
    const [d] = bernama(r.pohon(), 'DialogValidasi');
    assert.deepEqual(
      [d.props.guruId, d.props.dokumenId, d.props.urlKembali],
      ['7', 'd-1', '/dashboard/waka-kurikulum/perangkat-ajar/guru/7?semester=s-1'],
    );
  });
});

describe('rincian guru: pengingat dan lampiran Word', () => {
  const tombol = (data, opsi = {}) => {
    const r = isiRincianDengan(data, opsi);
    return { r, aksi: () => bernama(r.pohon(), 'RingkasanGuru')[0].props.aksi };
  };
  const isiRincianDengan = (data, opsi) => isiRincian({ data, ...opsi });

  it('server lama, arsip, dan guru yang sudah lengkap: tanpa tombol', () => {
    assert.equal(tombol(DETAIL).aksi(), null);
    assert.equal(tombol({ ...DETAIL, diingatkan_pada: null }, { semester: { isArsip: true } }).aksi(), null);
    const lengkap = { ...DETAIL, diingatkan_pada: null, ringkasan: { ...DETAIL.ringkasan, belum_unggah: 0 } };
    assert.equal(tombol(lengkap).aksi(), null);
  });

  it('mengingatkan guru ini sekali, lalu tombolnya terkirim', async () => {
    const t = tombol({ ...DETAIL, diingatkan_pada: null }, { post: () => ({ data: { data: { terkirim: [7], dilewati: [] } } }) });
    assert.equal(t.aksi().props.terkirim, false);
    await t.aksi().props.onKirim();
    t.r.render();
    assert.deepEqual(t.r.post, [[`${BASIS}/ingatkan`, { semester_ajaran_id: 's-1', guru_ids: [7] }]]);
    assert.equal(t.aksi().props.terkirim, true);
    assert.deepEqual(t.r.toast, [{ judul: 'Pengingat terkirim', teks: 'Guru 7 diberi tahu.' }]);
  });

  it('sudah diingatkan hari ini menurut server: tombol mati', () => {
    assert.equal(tombol({ ...DETAIL, diingatkan_pada: '2026-12-24T01:00:00Z' }).aksi().props.terkirim, true);
  });

  it('pengingat_bisa: true dan tanpa kunci menawarkan tombol; false menyembunyikannya, tanpa permintaan tambahan', () => {
    const belum = { ...DETAIL, diingatkan_pada: null };
    assert.equal(tombol({ ...belum, pengingat_bisa: true }).aksi().props.terkirim, false);
    assert.equal(tombol(belum).aksi().props.terkirim, false);
    const mati = tombol({ ...belum, pengingat_bisa: false });
    assert.equal(mati.aksi(), null);
    assert.deepEqual(mati.r.post, []);
    // Sudah diingatkan hari ini tetap bertanda.
    assert.equal(tombol({ ...DETAIL, diingatkan_pada: '2026-12-24T01:00:00Z', pengingat_bisa: false }).aksi().props.terkirim, true);
  });

  it('riwayat: baris Word hanya bila server mengirimnya', () => {
    const versi = { versi: 1, nama_file: 'a.pdf', ukuran: 10, diunggah_pada: null, keputusan: null };
    const label = (data) => {
      const r = pasang(m.riwayat.default, { data, props: { dokumenId: 'd-1', sub: 'CP', onTutup: () => {} } });
      return cariSemua(r.pohon(), (e) => String(e.props['aria-label'] ?? '').startsWith('Unduh')).map((e) => e.props['aria-label']);
    };
    assert.deepEqual(label([versi]), ['Unduh versi 1']);
    assert.deepEqual(label([{ ...versi, word: null }]), ['Unduh versi 1']);
    assert.deepEqual(label([{ ...versi, word: { nama: 'a.docx', ukuran: 20 } }]), ['Unduh versi 1', 'Unduh Word versi 1']);
  });
});
