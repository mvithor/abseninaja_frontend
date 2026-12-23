// Sambungan layar guru Waka: daftar, rincian, pop up validasi, dan rute validasi.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    daftar: 'src/views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruList.jsx',
    rincian: 'src/views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruDetail.jsx',
    antrean: 'src/apps/waka-kurikulum/perangkat-ajar/Detail/AntreanDokumen.jsx',
    dialog: 'src/apps/waka-kurikulum/validasi/DialogValidasi.jsx',
    form: 'src/apps/waka-kurikulum/validasi/FormValidasi.jsx',
    rute: 'src/views/apps/waka-kurikulum/validasi/ValidasiPerangkatAjar.jsx',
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

const pasang = (komponen, { data, props = {}, semester = {}, search = '', params = {}, post } = {}) => {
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
    useQuery: (opsi) => { r.kueri.push(opsi); return { data, isLoading: false, isError: false, refetch: () => {} }; },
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
      const r = pasang(m.daftar.default, { data: Array.from({ length: n }, (_, i) => guru(i + 1)) });
      assert.equal(r.kueri.length, 1);
      await r.kueri[0].queryFn();
      assert.deepEqual(r.get, [[`${BASIS}/guru`, { params: { semester_ajaran_id: 's-1' } }]]);
      assert.equal(bernama(r.pohon(), 'KartuGuru').length, n);
    }
  });

  it('membuka rincian membawa semester', () => {
    const r = pasang(m.daftar.default, { data: [guru(7)] });
    bernama(r.pohon(), 'KartuGuru')[0].props.onBuka(7);
    assert.deepEqual(r.navigasi, [['/dashboard/waka-kurikulum/perangkat-ajar/guru/7?semester=s-1']]);
  });

  it('?status= dari dashboard memilih saringan', () => {
    const r = pasang(m.daftar.default, { data: [guru(1)], search: 'status=perlu_revisi' });
    const tekan = kelas(r.pohon(), 'wchip').filter((e) => e.props['aria-pressed']);
    assert.match(teksPohon(tekan), /^Perlu revisi/);
    assert.equal(bernama(r.pohon(), 'KartuGuru').length, 0);
    assert.equal(bernama(r.pohon(), 'KeadaanKosong')[0].props.judul, 'Tidak ada guru yang cocok');
  });

  it('semester arsip: banner dan kartu tanpa validasi', () => {
    const r = pasang(m.daftar.default, { data: [guru(1)], semester: { isArsip: true } });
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
