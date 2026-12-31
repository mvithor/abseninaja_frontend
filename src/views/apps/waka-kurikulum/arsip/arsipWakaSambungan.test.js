// Sambungan halaman Arsip Perangkat Ajar Waka: satu permintaan daftar tanpa `limit`, parameter unduhan, folder, dan
// pop up dokumen. Hook data dan unduhan diganti tiruan; komponen anak tidak dijalankan.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/waka-kurikulum/arsip/ArsipPerangkatAjarList.jsx',
    dialog: 'src/apps/waka-kurikulum/arsip/DialogDokumen.jsx',
  }, {
    tiruan: {
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester; export const labelSemester = (s) => s.label;',
      'useJenisPerangkat$': 'export const useJenisPerangkat = () => ({ data: globalThis.__uji.jenis });',
      'useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      'konteksToast$': 'export const useToast = () => (t) => globalThis.__uji.toast.push(t);',
      'perangkatAjarApi(\\.js)?$':'export const unduhFile = async (url, nama) => { globalThis.__uji.unduh.push([url, nama]); if (globalThis.__uji.gagal) throw new Error("x"); }; export const pesanGalatFile = async (_e, f) => f; export const ambilPdfUntukPratinjau = async () => ({});',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (url, opsi) => { globalThis.__uji.panggil.push([url, opsi?.params]); return { data: { data: [], meta: {} } }; } };',
    },
  });
});

const smt = (id, label, aktif = false) => ({ id, label, tahun_ajaran: { id: 'ta-1', nama: '2025/2026' }, is_aktif: aktif });
const dok = (id, lebih = {}) => ({
  dokumen_id: id, jenis: { kode: 'modul_ajar', label: 'Modul Ajar' }, guru: { id: 1, nama: 'Sari' }, status: 'disetujui',
  file: { nama: `${id}.pdf`, ukuran: 1024 }, semester: { id: 's-1', label: 'Ganjil 2025/2026' }, ...lebih,
});
const LIST = [dok('a'), dok('b', { status: 'menunggu_validasi' })];

const dibuka = [];
after(() => dibuka.forEach((d) => d.bongkar()));

function render(list = LIST, { semester = {}, hasil = {} } = {}) {
  const kueri = [];
  globalThis.__uji = {
    semester: {
      options: [smt('s-1', 'Ganjil 2025/2026', true), smt('s-0', 'Genap 2025/2026')], semesterId: 's-1', isLoading: false, isError: false, ...semester,
    },
    jenis: [{ kode: 'modul_ajar', label: 'Modul Ajar' }],
    toast: [], unduh: [], panggil: [],
    useQuery: (opsi) => {
      kueri.push(opsi);
      return { data: { list, ringkasan: null }, isLoading: false, isError: false, isPlaceholderData: false, ...hasil };
    },
  };
  const luar = m.halaman.default();
  const [isi] = cariSemua(luar, (_e, n) => n === 'IsiArsip');
  let pohon;
  const dangkal = renderDangkal(() => { pohon = isi.type(); return pohon; });
  dibuka.push(dangkal);
  const semua = (nama) => cariSemua(pohon, (_e, n) => n === nama);
  const menu = () => semua('MenuUnduh')[0].props;
  const jalankan = async (kunci) => {
    await menu().butir.find((b) => b.kunci === kunci).jalankan();
    await new Promise((r) => { setTimeout(r, 0); });
  };
  const perbarui = () => dangkal.render();
  return { kueri, semua, menu, jalankan, perbarui, pohon: () => pohon };
}

const alamat = () => globalThis.__uji.unduh.map(([url]) => url.replace('/api/v1/waka-kurikulum/perangkat-ajar/arsip/', ''));

describe('Arsip Waka', () => {
  it('satu permintaan daftar untuk semester terpilih, tanpa page dan limit', async () => {
    const r = render();
    const [kueri] = r.kueri;
    await kueri.queryFn();
    assert.deepEqual(globalThis.__uji.panggil, [['/api/v1/waka-kurikulum/perangkat-ajar/arsip', {
      semester_ajaran_id: 's-1', jenis: undefined, status: undefined, q: undefined,
    }]]);
    assert.equal(new Set(r.kueri.map((k) => String(k.queryKey[0]))).size, 1);
  });

  it('"Semua semester" mengirim tahun ajaran', () => {
    const r = render();
    const [dropdown] = r.semua('Dropdown');
    assert.deepEqual(dropdown.props.opsi.map((o) => o.nilai), ['s:s-1', 's:s-0', 't:ta-1']);
    dropdown.props.onPilih('t:ta-1');
    r.perbarui();
    assert.deepEqual(r.kueri.at(-1).queryKey[1], { tahun_ajaran_id: 'ta-1', jenis: undefined, status: undefined, q: undefined });
  });

  it('menu unduh: ZIP bawaan hanya disetujui, ZIP semua status dan rekap tetap ada', async () => {
    const r = render();
    assert.deepEqual(r.menu().butir.map((b) => [b.kunci, b.nonaktif]), [['zip', false], ['zip-semua', false], ['xlsx', false], ['pdf', false]]);
    assert.equal(r.menu().butir[0].ket, '1 dokumen · 1 KB');
    for (const kunci of ['zip', 'zip-semua', 'xlsx', 'pdf']) await r.jalankan(kunci);
    assert.deepEqual(alamat(), [
      'unduh-zip?semester_ajaran_id=s-1&status=disetujui',
      'unduh-zip?semester_ajaran_id=s-1',
      'rekap?semester_ajaran_id=s-1&format=xlsx',
      'rekap?semester_ajaran_id=s-1&format=pdf',
    ]);
    assert.deepEqual(globalThis.__uji.toast.map((t) => t.judul), ['Unduhan disiapkan', 'Unduhan disiapkan', 'Rekap disiapkan', 'Rekap disiapkan']);
  });

  it('unduhan gagal memberi tahu lewat toast galat', async () => {
    const r = render();
    globalThis.__uji.gagal = true;
    await r.jalankan('xlsx');
    assert.deepEqual(globalThis.__uji.toast, [{ judul: 'Ekspor gagal', teks: 'Silakan coba lagi.', jenis: 'galat' }]);
  });

  it('luring: kartu gagal, bukan arsip kosong atau hasil saringan lama', () => {
    for (const hasil of [{ data: undefined, fetchStatus: 'paused' }, { fetchStatus: 'paused', isPlaceholderData: true }]) {
      const r = render(LIST, { hasil });
      assert.equal(cariNama(r.pohon(), 'KeadaanGagal')?.props.judul, 'Arsip belum bisa dimuat');
      assert.equal(cariNama(r.pohon(), 'KeadaanKosong'), null);
      assert.equal(r.semua('DaftarFolder').length, 0);
    }
  });

  it('daftar semester tertahan karena luring: kartu gagal dengan coba lagi', () => {
    let diulang = 0;
    const r = render(LIST, { semester: { options: [], semesterId: null, luring: true, refetch: () => { diulang += 1; } } });
    const gagal = cariNama(r.pohon(), 'KeadaanGagal');
    assert.equal(gagal?.props.judul, 'Daftar semester belum bisa dimuat');
    gagal.props.onUlang();
    assert.equal(diulang, 1);
  });

  it('klik ganda unduhan sebelum render ulang hanya satu unduhan', async () => {
    const r = render();
    const jalankan = r.menu().butir.find((b) => b.kunci === 'xlsx').jalankan;
    await Promise.all([jalankan(), jalankan()]);
    assert.equal(globalThis.__uji.unduh.length, 1);
    await jalankan();
    assert.equal(globalThis.__uji.unduh.length, 2);
  });

  it('pop up dokumen: unduhan ganda dicegah, dan riwayat yang tertahan karena luring tidak disebut kosong', async () => {
    render();
    let diulang = 0;
    globalThis.__uji.useQuery = () => ({
      data: undefined, isLoading: false, isError: false, fetchStatus: 'paused', refetch: () => { diulang += 1; },
    });
    let pohon;
    const d = renderDangkal(() => { pohon = m.dialog.default({ dokumen: LIST[0], zona: 'Asia/Jakarta', onTutup: () => {} }); return pohon; });
    dibuka.push(d);
    const unduhPdf = cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e).includes('Unduh PDF'))[0].props.onClick;
    await Promise.all([unduhPdf(), unduhPdf()]);
    assert.equal(globalThis.__uji.unduh.length, 1);

    const riwayat = cariNama(pohon, 'Riwayat');
    let isi;
    renderDangkal(() => { isi = riwayat.type(riwayat.props); return isi; });
    assert.equal(cariNama(isi, 'KeadaanGagal')?.props.judul ?? isi.props.judul, 'Riwayat gagal dimuat');
    (cariNama(isi, 'KeadaanGagal') ?? isi).props.onUlang();
    assert.equal(diulang, 1);
  });

  it('tanpa dokumen semua unduhan mati dan keadaan kosong tampil', () => {
    const r = render([]);
    assert.ok(r.menu().butir.every((b) => b.nonaktif));
    assert.equal(r.semua('DaftarFolder').length, 0);
    assert.equal(cariNama(r.pohon(), 'KeadaanKosong').props.judul, 'Belum ada dokumen di arsip ini');
  });

  it('folder jenis punya tombol ZIP folder; folder guru tidak, karena rute ZIP tidak menyaring per guru', async () => {
    const r = render();
    const tombolZip = () => cariSemua(r.pohon(), (e) => e.type === 'button' && teksPohon(e).includes('Unduh folder (ZIP)'));

    r.semua('DaftarFolder')[0].props.onBuka('j:modul_ajar');
    r.perbarui();
    assert.deepEqual(r.semua('DaftarBerkas')[0].props.dokumen.map((d) => d.dokumen_id), ['a', 'b']);
    await tombolZip()[0].props.onClick();
    assert.deepEqual(alamat(), ['unduh-zip?semester_ajaran_id=s-1&jenis=modul_ajar']);

    cariSemua(r.pohon(), (e) => e.type === 'button' && teksPohon(e) === 'Per guru')[0].props.onClick();
    r.perbarui();
    r.semua('DaftarFolder')[0].props.onBuka('g:1');
    r.perbarui();
    assert.equal(r.semua('DaftarBerkas')[0].props.denganJenis, true);
    assert.equal(tombolZip().length, 0);
  });

  it('"Lihat" membuka pop up dokumen itu dan menutupnya kembali', () => {
    const r = render();
    r.semua('DaftarFolder')[0].props.onBuka('j:modul_ajar');
    r.perbarui();
    assert.equal(r.semua('DialogDokumen').length, 0);
    r.semua('DaftarBerkas')[0].props.onLihat(LIST[1]);
    r.perbarui();
    assert.equal(r.semua('DialogDokumen')[0].props.dokumen, LIST[1]);
    r.semua('DialogDokumen')[0].props.onTutup();
    r.perbarui();
    assert.equal(r.semua('DialogDokumen').length, 0);
  });
});

describe('Arsip Waka dengan lampiran Word', () => {
  const word = { nama: 'a.docx', ukuran: 1024 };
  const BARU = [dok('a', { word }), dok('b', { word: null })];

  it('ZIP memuat PDF dan Word; hitungan menyebut Word', async () => {
    const r = render(BARU);
    assert.equal(r.menu().butir[0].ket, '2 dokumen · 1 Word · 3 KB');
    await r.jalankan('zip');
    assert.deepEqual(alamat(), ['unduh-zip?semester_ajaran_id=s-1&status=disetujui&berkas=semua']);
  });

  it('folder guru punya ZIP yang menyaring guru itu', async () => {
    const r = render(BARU);
    cariSemua(r.pohon(), (e) => e.type === 'button' && teksPohon(e) === 'Per guru')[0].props.onClick();
    r.perbarui();
    r.semua('DaftarFolder')[0].props.onBuka('g:1');
    r.perbarui();
    cariSemua(r.pohon(), (e) => e.type === 'button' && teksPohon(e).includes('Unduh folder (ZIP)'))[0].props.onClick();
    await new Promise((ok) => { setTimeout(ok, 0); });
    assert.deepEqual(alamat(), ['unduh-zip?semester_ajaran_id=s-1&guru_id=1&berkas=semua']);
  });

  it('pop up dokumen: "Unduh keduanya" mengunduh PDF lalu Word', async () => {
    render(BARU);
    globalThis.__uji.useQuery = () => ({ data: [], isLoading: false, isError: false });
    let pohon;
    const d = renderDangkal(() => { pohon = m.dialog.default({ dokumen: BARU[0], zona: 'Asia/Jakarta', onTutup: () => {} }); return pohon; });
    dibuka.push(d);
    await cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e).includes('Unduh keduanya'))[0].props.onClick();
    assert.deepEqual(globalThis.__uji.unduh.map(([url]) => url.split('/dokumen/')[1]), ['a/file', 'a/file?berkas=word']);
  });
});
