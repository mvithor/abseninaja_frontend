// Temuan uji peramban portal Waka (putaran 2): pindah jam, kepala halaman ponsel, tombol nonaktif, konfirmasi hapus,
// urutan kelas, teks terpotong, mapel pada baris lewat tenggat, halaman akses ditolak, kunci kueri semester, dan
// pemeriksaan dokumen tanpa berkas.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QueryClient } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../utils/ujiKomponen.js';

const AKAR = new URL('../../', import.meta.url);
const sumber = (jalur) => readFileSync(new URL(jalur, AKAR), 'utf8');
/** Isi semua blok `@media` dengan syarat itu, dijadikan satu teks. */
const blokMedia = (css, syarat) => css.split('@media ').filter((b) => b.startsWith(syarat)).map((b) => b.slice(0, b.indexOf('\n}') + 1 || undefined)).join('\n');

let m;
before(async () => {
  m = await muatModulUji({
    ubah: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelEdit.jsx',
    formulir: 'src/apps/admin-sekolah/jadwal-mapel/Edit/JadwalMapelEditForm.jsx',
    daftarJadwal: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelList.jsx',
    cakupan: 'src/apps/waka-kurikulum/cakupan-tp/HalamanCakupanTp.jsx',
    gayaSesi: 'src/apps/admin-sekolah/sesi/daftar/gayaTabel.js',
    kerja: 'src/apps/waka-kurikulum/dasbor/KartuKerja.jsx',
    akses: 'src/views/authentication/Forbidden.jsx',
    ruang: 'src/apps/waka-kurikulum/akses/RuangSemester.jsx',
    semester: 'src/components/perangkat-ajar/useSemesterTerpilih.js',
    validasi: 'src/apps/waka-kurikulum/validasi/DialogValidasi.jsx',
    isian: 'src/apps/waka-kurikulum/validasi/FormValidasi.jsx',
    kait: 'src/components/perangkat-ajar/usePdfObjectUrl.js',
    penampil: 'src/components/perangkat-ajar/PdfViewer.jsx',
    tabel: 'src/apps/admin-sekolah/guru-piket/TabelPenggantian.jsx',
    ganti: 'src/apps/admin-sekolah/guru-piket/DialogGantiPengganti.jsx',
    batal: 'src/apps/admin-sekolah/guru-piket/DialogBatalPenggantian.jsx',
    rinci: 'src/apps/admin-sekolah/guru-piket/DialogRincianPenggantian.jsx',
    hapusMapel: 'src/apps/admin-sekolah/penyusunan-jadwal/DialogHapusMapel.jsx',
    tulis: 'src/apps/admin-sekolah/penyusunan-jadwal/tulisMapel.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `
        export default Object.fromEntries(['get', 'post', 'put', 'delete'].map((k) => [k, (...a) => globalThis.__api[k](...a)]));
      `,
      '^src/components/container/PageContainer$': 'export default function PageContainer() { return null; }',
      '^react-router$': 'export const useNavigate = () => () => {}; export const useLocation = () => globalThis.__uji.location;',
    },
  });
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });

// ---------------------------------------------------------------- P2-1 lepas kelas tanpa ganti kode

describe('P2-1 lepas kelas tanpa ganti kode pada data bawaan', () => {
  it('format kode mapel kelas ditulis ulang oleh PUT: hapus memakai versi yang dibaca sesudahnya', async () => {
    let versiKelas = 'format-lama';
    const dihapus = [];
    const jawab = (data) => async () => ({ data });
    globalThis.__api = {
      put: async () => { versiKelas = 'format-baru'; return { data: {} }; },
      get: async () => jawab({ data: { versi: 'm2', kelas_terdaftar: [{ offering_id: 'o1', kelas_id: 1, versi: versiKelas }] } })(),
      delete: async (url) => { dihapus.push(url); return { data: {} }; },
    };
    const hasil = await m.tulis.ubahMapel(
      { id: 5, versi: 'm1' }, { kode: 'SB', nama: 'Seni Budaya', kelasIds: [] }, [{ id: 'o1', kelas_id: 1, nama_kelas: 'VII A', versi: 'format-lama' }], {},
    );
    assert.deepEqual([hasil.terhapus, hasil.gagal], [1, []]);
    assert.match(dihapus[0], /versi=format-baru$/);
  });
});

// ---------------------------------------------------------------- P2-2 pindah jam

const WAKTU = [
  { id: 1, hari_id: 1, kategori_waktu: 'KBM', jam_mulai: '07:00', jam_selesai: '08:00' },
  { id: 2, hari_id: 1, kategori_waktu: 'KBM', jam_mulai: '08:00', jam_selesai: '09:00' },
  { id: 3, hari_id: 1, kategori_waktu: 'Istirahat', jam_mulai: '09:00', jam_selesai: '09:15' },
  { id: 4, hari_id: 2, kategori_waktu: 'KBM', jam_mulai: '07:00', jam_selesai: '08:00' },
  { id: 5, hari_id: 2, kategori_waktu: 'KBM', jam_mulai: '10:00', jam_selesai: '11:00' },
  { id: 6, hari_id: 3, kategori_waktu: 'KBM', jam_mulai: '13:00', jam_selesai: '14:00' },
];
const HARI = [{ id: 1, nama_hari: 'Senin' }, { id: 2, nama_hari: 'Selasa' }, { id: 3, nama_hari: 'Rabu' }, { id: 4, nama_hari: 'Kamis' }];

const layarUbah = () => {
  const data = {
    'jadwal-mapel': {
      id: 5, hari_id: 1, waktu_id: 1, kelas_id: 9, offering_id: 'of-1', guru_id: 'g-1', kategori: 'KBM', hari: 'Senin',
      waktu: '07:00:00 - 08:00:00', nama_mapel: 'Matematika', nama_kelas: 'VII A', nama_guru: 'Guru Uji', kode_offering: 'MTK-7A',
    },
    waktuOptions: WAKTU,
    hariOptions: HARI,
    kelasOptions: [{ id: 9, nama_kelas: 'VII A' }],
    offeringOptions: [{ id: 'of-1', label: 'Matematika' }],
    guruOptions: [{ id: 'g-1', offering_id: 'of-1', nama_guru: 'Guru Uji' }],
  };
  const kirim = [];
  globalThis.__uji = {
    params: { id: '5' },
    queryClient: { invalidateQueries() {} },
    useQuery: ({ queryKey, enabled }) => ({ data: enabled === false ? undefined : data[queryKey[0]], isLoading: false, isError: false }),
    useMutation: () => ({ mutate: (isi) => kirim.push(isi), isPending: false }),
  };
  let pohon;
  const r = renderDangkal(() => {
    const layar = m.ubah.default({});
    pohon = m.formulir.default(cariNama(layar, 'JadwalMapelEditForm').props);
    return pohon;
  });
  const pilihan = (nama) => cariSemua(pohon, (el) => el.props?.name === nama)[0];
  return {
    pilihan,
    nilai: (nama) => cariSemua(pilihan(nama), (_el, n) => n === 'MenuItem').map((el) => el.props.value).filter((v) => v !== ''),
    pilih: (nama, nilai) => { pilihan(nama).props.onChange({ target: { name: nama, value: nilai } }); r.render(); },
    terkunci: () => { const p = cariNama(pohon, 'SubmitButton').props; return Boolean(p.isLoading || p.disabled); },
    pesan: () => cariNama(pohon, 'Alert')?.props.children,
    simpan: () => {
      cariSemua(pohon, (el) => el.props?.onSubmit !== undefined)[0].props.onSubmit({ preventDefault() {} });
      return kirim.at(-1).body;
    },
  };
};

describe('P2-2 pindahkan jam', () => {
  it('hari dan waktu bisa diganti; mapel dan guru tetap, jam yang sama di hari tujuan langsung terpilih', () => {
    const f = layarUbah();
    assert.deepEqual(f.nilai('hari_id'), [1, 2, 3], 'hanya hari yang punya jam pelajaran');
    f.pilih('hari_id', 2);
    assert.deepEqual(f.simpan(), { hari_id: 2, waktu_id: 4, offering_id: 'of-1', guru_id: 'g-1' });
    f.pilih('waktu_id', 5);
    assert.deepEqual(f.simpan(), { hari_id: 2, waktu_id: 5, offering_id: 'of-1', guru_id: 'g-1' });
  });

  it('jam pelajaran tidak bisa dipindah ke jam istirahat', () => {
    const f = layarUbah();
    assert.deepEqual(f.nilai('waktu_id'), [1, 2]);
  });

  it('hari tujuan tanpa jam yang sama: waktu harus dipilih dulu, isian lain tidak hilang', () => {
    const f = layarUbah();
    f.pilih('hari_id', 3);
    assert.equal(f.terkunci(), true);
    assert.equal(f.pesan(), undefined);
    assert.ok(f.pilihan('offering_id'), 'isian mapel tetap tampil');
    f.pilih('waktu_id', 6);
    assert.equal(f.terkunci(), false);
    assert.deepEqual(f.simpan(), { hari_id: 3, waktu_id: 6, offering_id: 'of-1', guru_id: 'g-1' });
  });
});

// ---------------------------------------------------------------- gaya

describe('gaya temuan uji peramban', () => {
  it('P2-4: kepala halaman di ponsel meregang, tidak dipusatkan', () => {
    const css = sumber('components/ui/ui.css');
    assert.match(css, /\.ui \.kepala\{flex-direction:column;align-items:stretch;/);
    assert.doesNotMatch(css, /\.ui \.kepala\{flex-direction:column;align-items:center/);
  });

  it('P3-1: tombol bahaya yang nonaktif berbeda rupa', () => {
    assert.match(sumber('apps/admin-sekolah/penyusunan-jadwal/jadwal.css'), /\.dabt\.tg-bahaya:disabled[^{]*\{background:var\(--kb\);color:var\(--t7\)\}/);
  });

  it('P3-4: tab notifikasi tidak melewati tepi layar ponsel', () => {
    const css = sumber('apps/guru-sekolah/notifikasi/notifikasi.css');
    assert.match(blokMedia(css, '(max-width:720px)'), /\.gn-alat \.tabs\{margin:0 -8px;padding:0\}/);
  });

  it('P3-5: nama mapel dan guru di Sesi Mengajar turun baris, tidak dipotong', () => {
    const warna = new Proxy({}, { get: () => '#000' });
    const gaya = m.gayaSesi.gayaTabel({ admin: { warna, merek: warna, status: warna } });
    const nama = gaya['& .sx-t td.sx-mp .sx-potong, & .sx-t td.sx-gr .sx-potong'];
    assert.equal(nama?.whiteSpace, 'normal');
    const sel = gaya['& .sx-t tr.sx-r td'];
    assert.equal(sel.height, undefined);
    assert.equal(sel.minHeight, 60);
  });

  it('P3-5: nama mapel di Beban Mengajar utuh di 768 ke bawah, rupa lebar lain tetap', () => {
    const css = sumber('apps/waka-kurikulum/beban/beban.css');
    const sempit = css.slice(css.lastIndexOf('@media (max-width:900px){'));
    assert.match(sempit, /\.bm-potong\{display:inline;max-width:none;[^}]*white-space:normal/);
    assert.match(css, /\.wk \.bm-potong\{display:inline-block;max-width:200px/);
  });

  it('nama guru panjang boleh turun baris di semua lebar, supaya tabel tidak melebarkan halaman', () => {
    const css = sumber('apps/waka-kurikulum/beban/beban.css');
    assert.match(css, /\.wk \.bm-org b\{font-weight:600\}/);
    assert.doesNotMatch(css, /\.bm-org b\{[^}]*nowrap/);
  });

  it('P3-7: di ponsel keterangan hari pada kalender agenda punya baris sendiri', () => {
    const kode = sumber('apps/admin-sekolah/agenda-akademik/Kalender/KalenderAgenda.jsx');
    assert.match(kode, /@media \(max-width:599\.95px\)/);
    assert.match(kode, /flexDirection: 'column-reverse'/);
  });
});

// ---------------------------------------------------------------- P3-2 konfirmasi hapus

describe('P3-2 hapus di Jadwal tampilan Daftar', () => {
  const ID = '3f0c2b1a-1111-4222-8333-944455556666';
  const baris = { id: ID, kategori: 'KBM', kelas: 'VII A', hari: 'Senin', waktu: '07:00:00 - 08:00:00', mata_pelajaran: 'Matematika', versi: 'v1' };

  it('menekan ikon hapus membuka konfirmasi; baru terhapus sesudah disetujui', () => {
    const dihapus = [];
    globalThis.__uji = {
      queryClient: { invalidateQueries() {}, prefetchQuery() {} },
      useQuery: ({ queryKey }) => (queryKey[0] === 'jadwal-mapel-paged' && typeof queryKey[1] === 'object'
        ? { data: { rows: [baris], meta: { total: 1 } }, isLoading: false, isError: false }
        : { data: undefined, isLoading: false, isError: false }),
      useMutation: () => ({ mutate: (id) => dihapus.push(id), isPending: false }),
    };
    const r = renderDangkal(m.daftarJadwal.default);
    let pohon = r.render();
    cariSemua(pohon, (el) => el.props?.role === 'tab' || el.props?.onPilih)
      .find((el) => el.props.opsi?.some((o) => o.nilai === 'daftar')).props.onPilih('daftar');
    pohon = r.render();
    cariNama(pohon, 'JadwalMapelTable').props.handleDelete(ID);
    pohon = r.render();
    assert.deepEqual(dihapus, []);
    const tanya = cariNama(pohon, 'DialogJadwal');
    assert.ok(tanya, 'dialog konfirmasi tampil');
    assert.match(teksPohon(tanya.props.children), /Matematika/);
    tanya.props.kaki.props.onSimpan();
    assert.deepEqual(dihapus, [ID]);
  });
});

// ---------------------------------------------------------------- P3-3 urutan kelas

describe('P3-3 Cakupan TP', () => {
  const offering = (kelas, id) => ({
    offering_id: id, kelas: { nama: kelas }, mapel: { nama: 'IPA' }, pengampu: [{ guru_id: id, nama: 'G', jumlah_tp: 0, tp: [] }],
  });
  const kelasTampil = (total) => {
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      useQuery: ({ queryKey }) => (queryKey[0] === 'waka-cakupan-tp' && queryKey[2] === 'daftar'
        ? {
          data: { data: [offering('IX A', 1), offering('IX B', 2), offering('VII A', 3), offering('VIII A', 4)], meta: { total, semester: { id: 's', is_aktif: true }, ringkasan: {} } },
          isError: false,
        }
        : { data: undefined, isError: false }),
    };
    const pohon = renderDangkal(m.cakupan.IsiCakupanTp, { userId: 1 }).render();
    return cariNama(pohon, 'DaftarMapel').props.baris.map((b) => b.kelas);
  };

  it('satu halaman: kelas diurutkan VII, VIII, IX', () => {
    assert.deepEqual(kelasTampil(4), ['VII A', 'VIII A', 'IX A', 'IX B']);
  });

  it('lebih dari satu halaman: urutan server dipertahankan supaya halaman tidak meloncat', () => {
    assert.deepEqual(kelasTampil(120), ['IX A', 'IX B', 'VII A', 'VIII A']);
  });
});

// ---------------------------------------------------------------- P3-6, P3-8, P3-9

describe('P3-6 Lewat tenggat di dasbor', () => {
  it('tiap dokumen menyebut mapel dan kelasnya', () => {
    globalThis.__uji = { useQuery: () => ({ data: undefined }) };
    const data = {
      rute: 'lewat', total: 1,
      data: [{
        guru: { id: 1, nama: 'Guru Satu' }, belum_unggah: 2, dokumen: [
          { jenis: { kode: 'cp', label: 'CP' }, mapel: { nama: 'IPA' }, kelas: { nama: 'VII A' } },
          { jenis: { kode: 'cp', label: 'CP' }, mapel: { nama: 'Matematika' }, kelas: { nama: 'VII A' } },
        ],
      }],
    };
    const pohon = renderDangkal(m.kerja.default, {
      tab: 'L', onTab() {}, ringkasan: {}, daftar: [{ kode: 'cp', singkat: 'CP' }], antrean: {}, kunci: {},
      guruLewat: { data }, guruRevisi: {}, arsip: false, onPeriksa() {}, onSetujui() {}, onTolak() {}, onGuru() {},
      onBukaStatus() {}, onBukaKunci() {},
    }).render();
    const lewat = cariNama(pohon, 'LewatTenggat');
    const panel = lewat.type(lewat.props);
    const isi = panel.props.children(data.data, 1, { rute: 'lewat' });
    assert.equal(cariSemua(isi, (el) => el.props?.keterangan)[0].props.keterangan, 'CP IPA VII A, CP Matematika VII A');
  });
});

describe('P3-8 halaman akses ditolak', () => {
  for (const role of ['super admin', 'admin sekolah', 'guru']) {
    it(`pesan untuk ${role} tanpa kata ganti`, () => {
      globalThis.__uji = { state: { user: { role } }, location: { state: null } };
      const teks = teksPohon(renderDangkal(m.akses.default).render());
      assert.doesNotMatch(teks, /\bAnda\b/);
      assert.match(teks, /tidak memiliki izin/);
    });
  }
});

describe('P3-9 daftar semester diminta sekali', () => {
  it('ruang semester memakai kunci yang sama dengan lencana menu dan halaman perangkat ajar', () => {
    const kunci = [];
    globalThis.__uji = {
      queryClient: new QueryClient(),
      useQuery: (o) => { kunci.push(o.queryKey); return { data: undefined, isError: false }; },
    };
    renderDangkal(m.ruang.default, { kunci: 'jadwal-mapel', userId: 1, semesterDidukung: true, children: 'isi' }).render();
    assert.deepEqual(kunci[0], m.semester.opsiSemester('/api/v1/waka-kurikulum').queryKey);
  });
});

// ---------------------------------------------------------------- butir 12

describe('butir 12: penolakan hapus karena riwayat', () => {
  it('pesan server tampil di dialog bersama nama kelasnya', () => {
    const tampil = [];
    globalThis.__uji = {
      queryClient: { invalidateQueries() {} },
      useQuery: () => ({ data: [{ id: 'o1', nama_kelas: 'VII A', kode_offering: 'K', guru: [] }], isError: false }),
      useMutation: (o) => { tampil.push(o); return { mutate() {}, isPending: false }; },
    };
    const r = renderDangkal(m.hapusMapel.default, { mapel: { id: 1, nama_mapel: 'IPA', kode_mapel: 'IPA' }, onTutup() {} });
    const pesan = 'VII A: Offering tidak dapat dihapus karena sudah memiliki riwayat pertemuan mengajar.';
    tampil.at(-1).onSuccess({ terhapus: 0, gagal: [pesan] });
    assert.equal(cariNama(r.render(), 'GalatDialog').props.pesan, pesan);
  });
});

// ---------------------------------------------------------------- butir 14 penggantian dua kelas

const SATU = {
  kelompok_id: 'k1', tanggal: '2026-12-28', jam_mulai: '07:15:00', jam_selesai: '09:55:00', kelas: 'VII A', mata_pelajaran: 'IPA',
  guru_asal: { nama: 'Siti' }, pengganti: { nama: 'Budi', pegawai_id: 2 }, jadwal_ids: ['a', 'b'], status: 'DIKONFIRMASI',
};
const DUA = {
  ...SATU,
  jam: [
    { jadwal_id: 'a', jam_mulai: '07:15:00', jam_selesai: '07:55:00', kelas: 'VII A', mata_pelajaran: 'IPA', terisi: false },
    { jadwal_id: 'b', jam_mulai: '08:35:00', jam_selesai: '09:15:00', kelas: 'IX A', mata_pelajaran: 'IPA', terisi: false },
    { jadwal_id: 'c', jam_mulai: '09:15:00', jam_selesai: '09:55:00', kelas: 'IX A', mata_pelajaran: 'IPA', terisi: false },
  ],
};

describe('butir 14: penggantian lebih dari satu kelas', () => {
  const RINCI = 'VII A (07:15 sampai 07:55) dan IX A (08:35 sampai 09:55)';
  const siap = () => {
    globalThis.__uji = {
      state: { user: { userId: 1 } }, queryClient: { invalidateQueries() {} },
      useQuery: () => ({ data: undefined, isLoading: false }),
      useMutation: () => ({ mutate() {}, isPending: false, reset() {} }),
    };
  };
  const teksDom = (pohon) => teksPohon(cariSemua(pohon, (el) => ['p', 'b', 'small'].includes(el.type)));
  const selKelas = (p) => {
    siap();
    const pohon = renderDangkal(m.tabel.default, {
      baris: [p], perTanggal: false, hariIni: '2026-12-25', status: () => 'Belum mulai', aksi: () => null, onRinci() {},
    }).render();
    return teksPohon(cariSemua(pohon, (el) => el.props?.className === 'c-kl'));
  };

  it('baris daftar menyebut kedua kelas; tanpa `jam` memakai `kelas`', () => {
    assert.equal(selKelas(DUA), 'VII A, IX A');
    assert.equal(selKelas(SATU), 'VII A');
  });

  for (const [nama, modul, props] of [
    ['Ganti', 'ganti', (p) => ({ sasaran: p, onTutup() {}, onBerhasil() {} })],
    ['Batalkan', 'batal', (p) => ({ sasaran: p, onTutup() {}, onBerhasil() {} })],
    ['Rincian', 'rinci', (p) => ({ baris: p, status: 'Belum mulai', onTutup() {} })],
  ]) {
    it(`dialog ${nama} menyebut tiap kelas beserta jamnya`, () => {
      siap();
      const dua = teksDom(renderDangkal(m[modul].default, props(DUA)).render());
      assert.ok(dua.includes(RINCI), dua);
      siap();
      const satu = teksDom(renderDangkal(m[modul].default, props(SATU)).render());
      assert.match(satu, /VII A/);
      assert.doesNotMatch(satu, /IX A/);
      assert.match(satu, /07:15 sampai 09:55/);
    });
  }
});

// ---------------------------------------------------------------- butir 15 dokumen tanpa berkas

describe('butir 15: dokumen yang berkasnya tidak ada', () => {
  const asli = { buat: URL.createObjectURL };
  after(() => { URL.createObjectURL = asli.buat; });
  const dokumen = { id: 'd1', status: 'menunggu_validasi', versi_terakhir: 1, jenis: { label: 'CP' }, file: { nama: 'cp.pdf' } };

  it('kait pratinjau meneruskan status 404 dari server', async () => {
    globalThis.__api = { get: async () => { throw Object.assign(new Error('404'), { response: { status: 404, data: { msg: 'Versi tidak ditemukan' } } }); } };
    globalThis.__uji = {};
    const r = renderDangkal(() => m.kait.usePdfObjectUrl('/x/file', true));
    await tunggu();
    assert.equal(r.render().statusGalat, 404);
  });

  const isian = (tanpaBerkas, keputusan) => {
    globalThis.__uji = { queryClient: {}, useMutation: () => ({ mutate() {}, isPending: false }) };
    const r = renderDangkal(m.isian.default, { dokumen, tanpaBerkas, onSuccess() {}, onBatal() {} });
    if (keputusan) {
      cariSemua(r.render(), (el) => el.type === 'input' && el.props.value === keputusan)[0].props.onChange({ target: { value: keputusan } });
    }
    const pohon = r.render();
    return { kirim: cariSemua(pohon, (el) => el.type === 'button' && el.props.className === 'dabt utama')[0], teks: teksPohon(cariSemua(pohon, (el) => el.type === 'p')) };
  };

  it('Setujui dokumen nonaktif dengan keterangan; minta revisi tetap bisa', () => {
    const setuju = isian(true, 'disetujui');
    assert.equal(setuju.kirim.props.disabled, true);
    assert.match(setuju.teks, /tidak bisa disetujui/);
    assert.equal(isian(true, 'perlu_revisi').kirim.props.disabled, false);
    const biasa = isian(false, 'disetujui');
    assert.equal(biasa.kirim.props.disabled, false);
    assert.doesNotMatch(biasa.teks, /tidak bisa disetujui/);
  });

  it('dialog validasi meneruskan temuan pratinjau ke isian keputusan', () => {
    globalThis.__uji = {
      state: { user: {} },
      useQuery: () => ({ data: { guru: { nama: 'G' }, penugasan: [{ dokumen: [dokumen] }] }, isLoading: false, isError: false }),
    };
    const r = renderDangkal(m.validasi.default, { guruId: '3', dokumenId: 'd1', semesterId: 's1', isArsip: false, onTutup() {} });
    const isianKini = () => cariNama(r.render(), 'FormValidasi').props;
    assert.equal(isianKini().tanpaBerkas, false);
    cariNama(r.render(), 'Lembar').props.onTanpaBerkas('d1');
    assert.equal(isianKini().tanpaBerkas, true);
  });
});

// ---------------------------------------------------------------- temuan tinjauan calon rilis: Setujui menunggu pratinjau

describe('Setujui menunggu pratinjau berkas', () => {
  const asli = { buat: URL.createObjectURL, cabut: URL.revokeObjectURL };
  before(() => { URL.createObjectURL = () => 'blob:uji/1'; URL.revokeObjectURL = () => {}; });
  after(() => { URL.createObjectURL = asli.buat; URL.revokeObjectURL = asli.cabut; });
  const dokumen = { id: 'd1', status: 'menunggu_validasi', versi_terakhir: 1, jenis: { label: 'CP' }, file: { nama: 'cp.pdf' } };

  const dialog = (ubah = {}) => {
    globalThis.__uji = {
      state: { user: {} },
      useQuery: () => ({ data: { guru: { nama: 'G' }, penugasan: [{ dokumen: [{ ...dokumen, ...ubah }] }] }, isLoading: false, isError: false }),
    };
    const r = renderDangkal(m.validasi.default, { guruId: '3', dokumenId: 'd1', semesterId: 's1', isArsip: false, onTutup() {} });
    const lembar = () => cariNama(r.render(), 'Lembar');
    return {
      lembar,
      isian: () => cariNama(r.render(), 'FormValidasi').props,
      penampil: () => cariNama(renderDangkal(lembar().type, lembar().props).render(), 'PdfViewer').props,
    };
  };

  it('belum pasti sampai pratinjau tampil', () => {
    const d = dialog();
    assert.equal(d.isian().pratinjau, 'memuat');
    d.penampil().onAda();
    assert.equal(d.isian().pratinjau, 'ada');
  });

  it('gagal selain 404: bisa dimuat ulang, penampilnya dipasang dari awal', () => {
    const d = dialog();
    d.penampil().onGagal();
    assert.equal(d.isian().pratinjau, 'gagal');
    const sebelum = d.lembar().key;
    d.isian().onUlangPratinjau();
    assert.equal(d.isian().pratinjau, 'memuat');
    assert.notEqual(d.lembar().key, sebelum);
  });

  it('dokumen tanpa versi berkas tidak bisa disetujui', () => {
    assert.equal(dialog({ versi_terakhir: 0 }).isian().tanpaBerkas, true);
  });

  const isian = (awal) => {
    let kiriman = 0;
    const ulang = [];
    globalThis.__uji = { queryClient: {}, useMutation: () => ({ mutate() { kiriman += 1; }, isPending: false }) };
    const r = renderDangkal(m.isian.default, {
      dokumen, onSuccess() {}, onBatal() {}, onUlangPratinjau: () => ulang.push(true), ...awal,
    });
    const pohon = () => r.render();
    const kirim = () => cariSemua(pohon(), (el) => el.type === 'button' && el.props.className === 'dabt utama')[0];
    return {
      ulang,
      kiriman: () => kiriman,
      kirim,
      ubah: (baru) => r.render({ dokumen, onSuccess() {}, onBatal() {}, onUlangPratinjau: () => ulang.push(true), ...baru }),
      pilih: (nilai) => cariSemua(pohon(), (el) => el.type === 'input' && el.props.value === nilai)[0].props.onChange({ target: { value: nilai } }),
      teks: () => teksPohon(cariSemua(pohon(), (el) => el.type === 'p')),
      tombol: (teks) => cariSemua(pohon(), (el) => el.type === 'button' && teksPohon(el) === teks)[0] ?? null,
    };
  };

  for (const [pratinjau, keterangan] of [['memuat', /masih dimuat/], ['gagal', /gagal dimuat/]]) {
    it(`pratinjau ${pratinjau}: Setujui tidak bisa dikirim, minta revisi tetap bisa`, () => {
      const f = isian({ pratinjau });
      f.pilih('disetujui');
      assert.equal(f.kirim().props.disabled, true);
      assert.match(f.teks(), keterangan);
      f.kirim().props.onClick();
      f.kirim().props.onClick();
      assert.equal(f.kiriman(), 0);
      assert.doesNotMatch(f.teks(), /Ya, setujui/);
      f.pilih('perlu_revisi');
      assert.equal(f.kirim().props.disabled, false);
    });
  }

  it('muat ulang pratinjau hanya ditawarkan saat gagal', () => {
    const f = isian({ pratinjau: 'gagal' });
    f.tombol('Muat ulang pratinjau').props.onClick();
    assert.equal(f.ulang.length, 1);
    f.ubah({ pratinjau: 'memuat' });
    assert.equal(f.tombol('Muat ulang pratinjau'), null);
  });

  it('keterangan tidak bisa disetujui tidak tampil bersama ajakan Ya, setujui', () => {
    const f = isian({ pratinjau: 'ada' });
    f.pilih('disetujui');
    f.kirim().props.onClick();
    assert.match(f.teks(), /Ya, setujui/);
    f.ubah({ pratinjau: 'ada', tanpaBerkas: true });
    assert.match(f.teks(), /tidak bisa disetujui/);
    assert.doesNotMatch(f.teks(), /Ya, setujui/);
    assert.equal(teksPohon(f.kirim()), 'Setujui dokumen');
    assert.equal(f.kirim().props.disabled, true);
    f.kirim().props.onClick();
    assert.equal(f.kiriman(), 0);
  });

  const lihat = async (jawab) => {
    const catat = { ada: 0, gagal: 0, tidakAda: 0, permintaan: 0 };
    globalThis.__api = { get: async () => { catat.permintaan += 1; return jawab(); } };
    globalThis.__uji = {};
    const r = renderDangkal(m.penampil.default, {
      fileUrl: '/x/file',
      onAda: () => { catat.ada += 1; },
      onGagal: () => { catat.gagal += 1; },
      onTidakAda: () => { catat.tidakAda += 1; },
    });
    for (let i = 0; i < 12; i += 1) await tunggu();
    r.render();
    r.bongkar();
    return catat;
  };
  const tolakStatus = (status) => () => { throw Object.assign(new Error(String(status)), { response: status && { status, data: {} } }); };
  const berkas = (isi, type) => () => ({ data: new Blob([isi], { type }), headers: {} });

  for (const [nama, jawab, hasil] of [
    ['PDF', berkas('%PDF-1.7', 'application/pdf'), { ada: 1, gagal: 0, tidakAda: 0 }],
    ['404', tolakStatus(404), { ada: 0, gagal: 0, tidakAda: 1 }],
    ['500', tolakStatus(500), { ada: 0, gagal: 1, tidakAda: 0 }],
    ['jaringan putus', tolakStatus(null), { ada: 0, gagal: 1, tidakAda: 0 }],
    ['bukan PDF', berkas('<html>x</html>', 'text/html'), { ada: 0, gagal: 1, tidakAda: 0 }],
  ]) {
    it(`penampil melaporkan hasil pratinjau: ${nama}, dengan satu permintaan`, async () => {
      assert.deepEqual(await lihat(jawab), { ...hasil, permintaan: 1 });
    });
  }
});
