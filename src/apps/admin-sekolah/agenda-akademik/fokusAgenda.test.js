// FIT-W butir 8: fokus cadangan Agenda saat pemicu lenyap sesudah hapus atau pindah, timer pemulihan dibersihkan saat
// halaman dilepas, dan tabel agenda 360 px punya wilayah gulir bernama yang dapat difokuskan serta galat berperan alert.
// DOM mini (ujiDom) memasang baris tabel SUNGGUHAN: melepas node yang berfokus mengembalikan fokus ke <body> seperti peramban.
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { pasangDomUji } from '../../../utils/ujiDom.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import {
  cadanganFokusBaris, elemenNonaktif, fokusTerlepas, penandaBaris, pulihkanFokus,
} from './Kalender/fokus.js';

let m;
before(async () => {
  m = await muatModulUji({
    daftar: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
    tabel: 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable.jsx',
    kunci: 'src/utils/hasilTidakPasti.js',
  }, {
    tiruan: {
      'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: [] } }) };',
    },
  });
});

const hariIni = hariIniDiZona('Asia/Jakarta');
const jauh = geserHari(hariIni, 10);
const agenda = (id) => ({
  id, jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: `Agenda ${id}`, keterangan: null,
  tanggal_mulai: jauh, tanggal_selesai: jauh, diperbarui_pada: '2026-12-01T00:00:00.000Z',
});

let dom;
beforeEach(() => { dom = pasangDomUji(); });
afterEach(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); dom.lepas(); });
after(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); });

/** Tabel mini: wadah > tbody > baris `data-baris-agenda`, tiap baris berisi tombol edit dan hapus. */
function buatTabel(jumlah) {
  const wadah = dom.dokumen.createElement('div');
  const badan = dom.dokumen.createElement('tbody');
  wadah.appendChild(badan);
  dom.akar.appendChild(wadah);
  const baris = [];
  const tambah = () => {
    const tr = dom.dokumen.createElement('tr');
    tr.setAttribute('data-baris-agenda', '');
    const edit = dom.dokumen.createElement('button');
    edit.setAttribute('data-aksi', 'edit');
    const hapus = dom.dokumen.createElement('button');
    hapus.setAttribute('data-aksi', 'hapus');
    tr.appendChild(edit);
    tr.appendChild(hapus);
    badan.appendChild(tr);
    baris.push({ tr, edit, hapus });
  };
  for (let i = 0; i < jumlah; i += 1) tambah();
  const judul = dom.dokumen.createElement('h2');
  judul.setAttribute('tabindex', '-1');
  dom.akar.appendChild(judul);
  const lepas = (i) => { baris[i].tr.parentNode.removeChild(baris[i].tr); };
  return { wadah, badan, baris, judul, lepas };
}

describe('fungsi fokus murni pada DOM nyata', () => {
  it('penandaBaris: urutan baris dan jenis aksi; null di luar baris tabel', () => {
    const t = buatTabel(3);
    assert.deepEqual(penandaBaris(t.baris[1].hapus), { indeks: 1, aksi: 'hapus' });
    assert.deepEqual(penandaBaris(t.baris[2].edit), { indeks: 2, aksi: 'edit' });
    assert.equal(penandaBaris(t.judul), null);
    assert.equal(penandaBaris(null), null);
  });

  it('cadanganFokusBaris: baris berikutnya, baris terakhir bila melewati ujung, judul bila kosong', () => {
    const t = buatTabel(3);
    const penanda = penandaBaris(t.baris[1].hapus);
    t.lepas(1);
    assert.equal(cadanganFokusBaris(t.wadah, penanda, t.judul), t.baris[2].hapus, 'baris yang tadinya berikutnya');
    const akhir = penandaBaris(t.baris[2].hapus);
    t.lepas(2);
    assert.equal(cadanganFokusBaris(t.wadah, akhir, t.judul), t.baris[0].hapus, 'baris terakhir yang tersisa');
    t.lepas(0);
    assert.equal(cadanganFokusBaris(t.wadah, penanda, t.judul), t.judul, 'tanpa baris: judul daftar');
    assert.equal(cadanganFokusBaris(null, null, t.judul), t.judul);
    assert.equal(cadanganFokusBaris(null, null, undefined), null);
  });

  it('pulihkanFokus: pemicu hidup diutamakan; pemicu lepas memakai cadangan berurutan (elemen atau fungsi)', () => {
    const t = buatTabel(2);
    t.baris[0].hapus.focus();
    assert.equal(pulihkanFokus(t.baris[1].hapus, t.judul), true);
    assert.equal(dom.dokumen.activeElement, t.baris[1].hapus);
    const lepasEl = t.baris[1].hapus;
    t.lepas(1);
    assert.equal(pulihkanFokus(lepasEl, () => null, () => t.baris[0].edit, t.judul), true);
    assert.equal(dom.dokumen.activeElement, t.baris[0].edit);
    t.lepas(0);
    assert.equal(pulihkanFokus(lepasEl, () => null, null), false);
  });

  it('elemen nonaktif tidak dianggap dapat difokuskan: pemicu atau cadangan nonaktif jatuh ke judul', () => {
    const t = buatTabel(2);
    assert.equal(elemenNonaktif(t.baris[0].hapus), false);
    t.baris[0].hapus.setAttribute('disabled', '');
    t.baris[1].hapus.disabled = true;
    assert.equal(elemenNonaktif(t.baris[0].hapus), true);
    assert.equal(elemenNonaktif(t.baris[1].hapus), true);
    t.baris[1].edit.setAttribute('aria-disabled', 'true');
    assert.equal(elemenNonaktif(t.baris[1].edit), true);
    assert.equal(elemenNonaktif(null), false);
    const penanda = { indeks: 0, aksi: 'hapus' };
    assert.equal(cadanganFokusBaris(t.wadah, penanda, t.judul), t.judul, 'tombol baris berikutnya masih nonaktif: judul');
    assert.equal(pulihkanFokus(t.baris[0].hapus, t.judul), true);
    assert.equal(dom.dokumen.activeElement, t.judul, 'pemicu nonaktif tidak difokuskan; cadangan dipakai');
    assert.equal(pulihkanFokus(t.baris[0].hapus), false, 'tanpa cadangan: tidak ada yang difokuskan');
  });

  it('fokusTerlepas: body, kosong, dan elemen lepas; elemen sah tidak', () => {
    const t = buatTabel(1);
    assert.equal(fokusTerlepas(dom.dokumen), true);
    t.baris[0].hapus.focus();
    assert.equal(fokusTerlepas(dom.dokumen), false);
    t.lepas(0);
    assert.equal(fokusTerlepas(dom.dokumen), true);
    assert.equal(fokusTerlepas(undefined), true);
  });
});

describe('AgendaList: fokus cadangan sesudah hapus dari Tabel', () => {
  const sesi = () => m.kunci.penyimpanKunciHasilTidakPasti.sesi();
  const tunggu = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });

  /** Halaman di tampilan Tabel dengan DOM nyata; `data` dapat diganti lalu `perbarui()` meniru muat ulang selesai. */
  function pasangTabel(t, awal) {
    const keadaan = { data: awal, diperbarui: 1 };
    const opsiMutasi = [];
    globalThis.document = dom.dokumen;
    globalThis.__uji = {
      queryClient: new QueryClient(),
      state: { user: { userId: 7 } },
      useQuery: (opsi) => ({
        isError: false,
        isFetching: false,
        dataUpdatedAt: keadaan.diperbarui,
        refetch: () => {},
        data: opsi.queryKey[0] === 'kalender-akademik' ? { hari: [], peringatan: [] } : keadaan.data,
      }),
      useMutation: (opsi) => { opsiMutasi.push(opsi); return { mutate: () => {}, isPending: false }; },
    };
    const layar = renderDangkal(m.daftar.DaftarAgenda, { userId: 7 });
    cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tabel');
    const pohon = layar.render();
    // Pada render nyata React mengisi ref; renderDangkal tidak, jadi ref diisi dengan elemen DOM uji.
    cariSemua(pohon, (el) => el.props?.ref && typeof el.props.ref === 'object' && el.props.component === undefined && cariNama(el, 'AgendaTable'))
      .forEach((el) => { el.props.ref.current = t.wadah; });
    cariNama(pohon, 'ToolbarKalender').props.refJudul.current = t.judul;
    return {
      layar,
      berhasil: (isi) => opsiMutasi.at(-1).onSuccess({ pesan: 'Agenda dihapus.', data: null, dampak: null }, isi, { sesiKunci: sesi() }),
      perbarui: (data) => { keadaan.data = data; keadaan.diperbarui += 1; layar.render(); },
      bongkar: () => layar.bongkar(),
    };
  }

  const hapusBaris = (halaman, butir, tombol) => {
    tombol.focus();
    cariNama(halaman.layar.render(), 'AgendaTable').props.handleDelete(butir);
    cariNama(halaman.layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
  };

  after(() => { delete globalThis.document; });

  it('baris tengah dihapus: fokus pindah ke tombol Hapus baris yang kini menempati urutan itu', async () => {
    const t = buatTabel(3);
    const a = [agenda('a1'), agenda('a2'), agenda('a3')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[1], t.baris[1].hapus);
    h.berhasil({ aksi: 'hapus', id: 'a2' });
    await tunggu();
    assert.equal(dom.dokumen.activeElement, t.baris[1].hapus, 'tahap 1: pemicu masih ada, fokus kembali ke sana');
    t.lepas(1); // muat ulang selesai: baris hilang dari DOM, fokus jatuh ke body
    assert.equal(fokusTerlepas(dom.dokumen), true);
    h.perbarui([a[0], a[2]]);
    assert.equal(dom.dokumen.activeElement, t.baris[2].hapus, 'tahap 2: baris berikutnya');
    h.bongkar();
  });

  it('baris terakhir dihapus: fokus ke baris sebelumnya; semua baris habis: fokus ke judul daftar', async () => {
    const t = buatTabel(2);
    const a = [agenda('a1'), agenda('a2')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[1], t.baris[1].hapus);
    h.berhasil({ aksi: 'hapus', id: 'a2' });
    await tunggu();
    t.lepas(1);
    h.perbarui([a[0]]);
    assert.equal(dom.dokumen.activeElement, t.baris[0].hapus);
    hapusBaris(h, a[0], t.baris[0].hapus);
    h.berhasil({ aksi: 'hapus', id: 'a1' });
    await tunggu();
    t.lepas(0);
    h.perbarui([]);
    assert.equal(dom.dokumen.activeElement, t.judul, 'tanpa baris tersisa: judul daftar');
    h.bongkar();
  });

  it('pemicu tetap ada sesudah muat ulang (mis. ubah agenda): fokus pengguna tidak disentuh lagi', async () => {
    const t = buatTabel(2);
    const a = [agenda('a1'), agenda('a2')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[0], t.baris[0].hapus);
    h.berhasil({ aksi: 'ubah', id: 'a1' });
    await tunggu();
    assert.equal(dom.dokumen.activeElement, t.baris[0].hapus);
    t.baris[1].edit.focus(); // pengguna pindah sendiri
    h.perbarui(a);
    assert.equal(dom.dokumen.activeElement, t.baris[1].edit);
    h.bongkar();
  });

  it('pemicu masih ada dan pengguna melepas fokus sendiri (klik di luar): fokus tidak dicuri sesudah muat ulang', async () => {
    const t = buatTabel(2);
    const a = [agenda('a1'), agenda('a2')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[0], t.baris[0].hapus);
    h.berhasil({ aksi: 'ubah', id: 'a1' });
    await tunggu();
    t.baris[0].hapus.blur();
    assert.equal(dom.dokumen.activeElement, dom.dokumen.body);
    h.perbarui(a);
    assert.equal(dom.dokumen.activeElement, dom.dokumen.body);
    h.bongkar();
  });

  it('halaman dilepas sebelum timer pemulihan berbunyi: timer dibersihkan dan fokus tidak berpindah', async () => {
    const t = buatTabel(2);
    const a = [agenda('a1'), agenda('a2')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[0], t.baris[0].hapus);
    t.baris[1].edit.focus();
    h.berhasil({ aksi: 'hapus', id: 'a1' });
    h.bongkar();
    await tunggu(20);
    assert.equal(dom.dokumen.activeElement, t.baris[1].edit, 'tidak ada pemulihan sesudah dilepas');
  });

  it('dilepas sesudah pemulihan: muat ulang yang terlambat tidak lagi memindahkan fokus', async () => {
    const t = buatTabel(3);
    const a = [agenda('a1'), agenda('a2'), agenda('a3')];
    const h = pasangTabel(t, a);
    hapusBaris(h, a[1], t.baris[1].hapus);
    h.berhasil({ aksi: 'hapus', id: 'a2' });
    await tunggu();
    h.bongkar();
    t.lepas(1);
    h.perbarui([a[0], a[2]]);
    assert.equal(dom.dokumen.activeElement, dom.dokumen.body);
  });
});

describe('AgendaList: respons yang tiba sesudah halaman dilepas', () => {
  it('callback hapus yang selesai sesudah bongkar tidak memasang timer pemulihan dan tidak memindahkan fokus', async () => {
    const t = buatTabel(2);
    const a = [agenda('a1'), agenda('a2')];
    globalThis.document = dom.dokumen;
    const opsiMutasi = [];
    globalThis.__uji = {
      queryClient: new QueryClient(),
      state: { user: { userId: 7 } },
      useQuery: (opsi) => ({ isError: false, isFetching: false, refetch: () => {}, data: opsi.queryKey[0] === 'kalender-akademik' ? { hari: [], peringatan: [] } : a }),
      useMutation: (opsi) => { opsiMutasi.push(opsi); return { mutate: () => {}, isPending: false }; },
    };
    const layar = renderDangkal(m.daftar.DaftarAgenda, { userId: 7 });
    cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tabel');
    layar.render();
    t.baris[0].hapus.focus();
    cariNama(layar.render(), 'AgendaTable').props.handleDelete(a[0]);
    t.baris[1].edit.focus();
    const setTimeoutAsli = globalThis.setTimeout;
    let terpasang = 0;
    layar.bongkar();
    globalThis.setTimeout = (...args) => { terpasang += 1; return setTimeoutAsli(...args); };
    try {
      opsiMutasi.at(-1).onSuccess({ pesan: 'Agenda dihapus.', data: null, dampak: null }, { aksi: 'hapus', id: 'a1' }, { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
      await new Promise((r) => { setTimeoutAsli(r, 15); });
    } finally {
      globalThis.setTimeout = setTimeoutAsli;
      delete globalThis.document;
    }
    assert.equal(terpasang, 0, 'tidak ada timer baru sesudah dilepas');
    assert.equal(dom.dokumen.activeElement, t.baris[1].edit);
  });
});

describe('AgendaTable: wilayah gulir dan galat (360 px)', () => {
  const props = (ubah = {}) => ({
    agenda: [agenda('a1')], page: 0, rowsPerPage: 10, handleChangePage() {}, handleChangeRowsPerPage() {},
    handleEdit() {}, handleDelete() {}, isLoading: false, onCobaLagi() {}, pesanKosong: 'Kosong', ...ubah,
  });

  it('TableContainer berperan region, bernama, dan dapat difokuskan papan ketik', () => {
    const pohon = renderDangkal(m.tabel.default, props()).render();
    const wilayah = cariNama(pohon, 'TableContainer');
    assert.equal(wilayah.props.role, 'region');
    assert.match(wilayah.props['aria-label'], /Tabel agenda/);
    assert.equal(wilayah.props.tabIndex, 0);
  });

  it('galat muat berperan alert; keadaan kosong dan memuat tidak', () => {
    const galat = renderDangkal(m.tabel.default, props({ agenda: [], errorMessage: 'Agenda belum dapat dimuat.' })).render();
    const teks = cariSemua(galat, (el) => el.props?.role === 'alert');
    assert.equal(teks.length, 1);
    assert.equal(teks[0].props.children, 'Agenda belum dapat dimuat.');
    const kosong = renderDangkal(m.tabel.default, props({ agenda: [] })).render();
    assert.equal(cariSemua(kosong, (el) => el.props?.role === 'alert').length, 0);
  });

  it('baris dan tombol aksi membawa penanda untuk fokus cadangan', () => {
    const pohon = renderDangkal(m.tabel.default, props({ agenda: [agenda('a1'), agenda('a2')] })).render();
    assert.equal(cariSemua(pohon, (el) => el.props && 'data-baris-agenda' in el.props).length, 2);
    const aksi = cariSemua(pohon, (el) => el.props?.['data-aksi']).map((el) => el.props['data-aksi']);
    assert.deepEqual(aksi, ['edit', 'hapus', 'edit', 'hapus']);
  });
});
