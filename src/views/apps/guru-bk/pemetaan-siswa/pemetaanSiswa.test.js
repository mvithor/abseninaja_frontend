// Pemetaan Murid: muat bertahap tidak melewati batas API, klik ulang tidak menumpuk permintaan, galat tidak
// tampil sebagai nol, dan profil dibuka tanpa id di query string.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const uji = globalThis;
let halaman;
let tabel;
before(async () => {
  halaman = await muatModulUji(
    { m: 'src/views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };' } },
  );
  tabel = await muatModulUji(
    { m: 'src/apps/guru-bk/pemetaan/TabelPemetaan.jsx' },
    {
      tiruan: {
        '^@mui/material$': `
          const buat = (nama) => ({ [nama]: function () { return null; } })[nama];
          export const Box = buat('Box'), ButtonBase = buat('ButtonBase'), InputBase = buat('InputBase'),
            MenuItem = buat('MenuItem'), Popover = buat('Popover'), Skeleton = buat('Skeleton');
          export const useMediaQuery = () => false;
          export const useTheme = () => ({ palette: { mode: 'light' }, breakpoints: { down: () => '' } });`,
      },
    },
  );
});

const TOTAL = 2500;
const render = ({ placeholder = false, ringkasanGagal = false, isiRingkasan, search = '', kelas = [] } = {}) => {
  const permintaan = [];
  const navigasi = [];
  let opsi;
  uji.__uji = {
    state: { user: { userId: 'u1' } },
    navigate: (...a) => navigasi.push(a),
    searchParams: [new URLSearchParams(search), () => {}],
    // Server tiruan menolak limit di luar 1..1000 seperti src/guru-bk/skema.js.
    get: async (_url, { params }) => {
      permintaan.push(params);
      if (params.limit < 1 || params.limit > 1000) throw new Error('Parameter limit tidak valid');
      const awal = (params.page - 1) * params.limit;
      const jumlah = Math.max(0, Math.min(params.limit, TOTAL - awal));
      return { data: { data: Array.from({ length: jumlah }, (_, i) => ({ id: awal + i })), meta: { total: TOTAL } } };
    },
    useQuery: (o) => {
      const dasar = { isLoading: false, isError: false, error: null, refetch: () => {} };
      if (o.queryKey[0] === 'bk-konteks') return { ...dasar, data: { aktif: true, kelas } };
      if (o.queryKey[0] === 'bk-pemetaan-ringkasan') {
        return ringkasanGagal
          ? { ...dasar, data: undefined, isError: true, error: { response: { status: 500, data: {} } } }
          : { ...dasar, data: isiRingkasan || { total_siswa: TOTAL, per_kelas: [], dimensi: [] } };
      }
      opsi = o;
      return { ...dasar, data: { list: [{ id: 0 }], total: TOTAL }, isPlaceholderData: placeholder };
    },
  };
  const { render: gambar } = renderDangkal(halaman.m.default);
  const pohon = gambar();
  return { pohon, gambar, permintaan, navigasi, opsi: () => opsi };
};
const isiTabel = (pohon) => cariNama(pohon, 'TabelPemetaan').props;

describe('Pemetaan Murid: muat bertahap', () => {
  it('melewati 1000 baris tanpa pernah mengirim limit di atas 1000', async () => {
    const layar = render();
    let pohon = layar.pohon;
    for (let i = 0; i < 90; i += 1) {
      isiTabel(pohon).onMuatLagi();
      pohon = layar.gambar();
    }
    const { list, total } = await layar.opsi().queryFn();
    assert.equal(list.length, 12 + 90 * 12);
    assert.equal(new Set(list.map((s) => s.id)).size, list.length);
    assert.equal(total, TOTAL);
    assert.deepEqual(layar.permintaan.map((p) => [p.page, p.limit]), [[1, 1000], [2, 1000]]);
  });

  it('sampai 1000 baris tetap satu permintaan', async () => {
    const layar = render();
    await layar.opsi().queryFn();
    assert.deepEqual(layar.permintaan.map((p) => [p.page, p.limit]), [[1, 12]]);
  });

  it('klik ulang selagi hasil berikutnya belum tiba tidak menambah permintaan', () => {
    const layar = render({ placeholder: true });
    assert.equal(isiTabel(layar.pohon).memuatLagi, true);
    isiTabel(layar.pohon).onMuatLagi();
    layar.gambar();
    assert.equal(layar.opsi().queryKey[1].limit, 12);
  });

  it('profil murid dibuka tanpa query string', () => {
    const layar = render();
    isiTabel(layar.pohon).onDetail({ id: 'm-1' });
    // Asal dibawa lewat state router (jejak halaman di profil), alamat tetap tanpa query.
    assert.deepEqual(layar.navigasi, [['/dashboard/guru-bk/murid/m-1', { state: { dari: 'pemetaan' } }]]);
  });

  it('ringkasan yang gagal tidak tampil sebagai nol murid', () => {
    const { pohon } = render({ ringkasanGagal: true });
    assert.equal(cariNama(pohon, 'StripSaring'), null);
    assert.equal(cariNama(pohon, 'SebaranDimensi'), null);
    assert.equal(cariNama(pohon, 'GalatPanel').props.pesan, 'Data pemetaan gagal dimuat.');
  });
});

describe('Pemetaan Murid: sebelum pemetaan terisi', () => {
  const semuaKosong = (total) => ({
    total_siswa: total,
    total_perhatian: 0,
    total_prioritas: 0,
    per_kelas: [{ kelas: { id: 'k-1', nama: 'X 1' }, jumlah_siswa: total }],
    dimensi: [
      ...['ekonomi', 'geografis', 'kesehatan', 'kendaraan'].map((kode) => (
        { kode, jumlah_perhatian: 0, kategori: [{ kode: 'belum_diisi', jumlah: total }] })),
      { kode: 'ekskul', kategori: [{ kode: 'tidak_ikut', jumlah: total }] },
    ],
  });
  const keterangan = (pohon) => cariNama(pohon, 'CatatanHalaman');
  const tampil = (opsi) => render({ kelas: [{ id: 'k-1' }], ...opsi }).pohon;

  it('murid ada: daftar, pencarian, dan pilihan kelas tetap tersedia, dengan keterangan di atasnya', () => {
    const pohon = tampil({ isiRingkasan: semuaKosong(30) });
    assert.equal(cariNama(pohon, 'KosongPemetaan'), null);
    const tabelMurid = isiTabel(pohon);
    assert.equal(typeof tabelMurid.onCari, 'function');
    assert.deepEqual(tabelMurid.daftarKelas, [{ id: 'k-1', nama: 'X 1', jumlah: 30 }]);
    assert.ok(cariNama(pohon, 'StripSaring'));
    assert.ok(cariNama(pohon, 'SebaranDimensi'));
    assert.match(teksPohon(keterangan(pohon)), /^Pemetaan belum terisi/);
    const urutan = cariSemua(pohon, (_e, n) => n === 'CatatanHalaman' || n === 'TabelPemetaan').map(namaElemen);
    assert.deepEqual(urutan, ['CatatanHalaman', 'TabelPemetaan'], 'keterangan berada di atas daftar');
  });

  it('tidak ada murid: keadaan kosong penuh, tanpa daftar dan tanpa keterangan', () => {
    const pohon = tampil({ isiRingkasan: { ...semuaKosong(0), per_kelas: [] } });
    assert.ok(cariNama(pohon, 'KosongPemetaan'));
    assert.equal(cariNama(pohon, 'TabelPemetaan'), null);
    assert.equal(keterangan(pohon), null);
  });

  it('kelas terpilih tanpa murid: daftar dan pilihan kelas tetap ada untuk kembali', () => {
    const pohon = tampil({ isiRingkasan: semuaKosong(0), search: 'kelas=k-1' });
    assert.equal(cariNama(pohon, 'KosongPemetaan'), null);
    assert.equal(isiTabel(pohon).kelasId, 'k-1');
  });

  it('pemetaan sudah terisi: tanpa keterangan', () => {
    const isi = semuaKosong(30);
    isi.dimensi[0] = { kode: 'ekonomi', jumlah_perhatian: 1, kategori: [{ kode: 'belum_diisi', jumlah: 29 }] };
    assert.equal(keterangan(tampil({ isiRingkasan: isi })), null);
  });
});

describe('TabelPemetaan', () => {
  const kosong = () => {};
  const gambar = (props) => {
    uji.__uji = {};
    return renderDangkal(tabel.m.default, {
      siswaList: [], total: 30, tampil: 0, onCari: kosong, onKelas: kosong, onUrut: kosong, onHapusSaringan: kosong,
      onDetail: kosong, onMuatLagi: kosong, saringan: [], daftarKelas: [], kelasId: '', urut: 'kelas', cari: '', ...props,
    }).render();
  };
  const tombolMuat = (pohon) => cariSemua(pohon, (e) => e.props.onClick === kosong && /murid/i.test(teksPohon(e)))[0];

  const bagianTabel = () => {
    const pohon = gambar({ siswaList: [{ id: 'm-1', nama: 'Dimas', perhatian: [] }], tampil: 1 });
    const sx = cariSemua(pohon, (e) => e.props.component === 'table')[0].props.sx;
    const pembungkus = cariSemua(pohon, (e) => e.props.sx?.overflowX === 'auto')[0];
    return { sx, pembungkus };
  };

  // Di sx MUI, `width: 1` berarti 100%: teks tersembunyi selebar pembungkus ini dulu melebarkan area geser.
  it('teks tersembunyi kepala tabel berukuran 1px, bukan 100%', () => {
    const vh = bagianTabel().sx['& .vh'];
    assert.equal(vh.position, 'absolute');
    assert.deepEqual([vh.width, vh.height], ['1px', '1px']);
  });

  it('kolom nama menempel di atas 720px saja, dan tarikan berlebih tidak diteruskan ke halaman', () => {
    const { sx, pembungkus } = bagianTabel();
    const lebar = sx['@media (min-width:721px)'];
    assert.deepEqual(lebar['& thead th:first-of-type, & tbody td:first-of-type'], { position: 'sticky', left: 0, zIndex: 1 });
    assert.ok(lebar['& tbody td:first-of-type'].background, 'latar kolom menempel harus pekat');
    assert.doesNotMatch(JSON.stringify(sx['@media (max-width:720px)']), /sticky/);
    assert.equal(pembungkus.props.sx.overscrollBehaviorX, 'none');
  });

  it('garis pemisah kolom nama hanya selagi tabel tergeser', () => {
    const { pembungkus } = bagianTabel();
    const tanda = [];
    const geser = (scrollLeft) => pembungkus.props.onScroll({ currentTarget: { scrollLeft, toggleAttribute: (...a) => tanda.push(a) } });
    geser(40);
    geser(0);
    assert.deepEqual(tanda, [['data-geser', true], ['data-geser', false]]);
  });

  it('tombol muat lanjut terkunci dan menyebut statusnya', () => {
    assert.equal(tombolMuat(gambar({})).props.disabled, undefined);
    const sibuk = tombolMuat(gambar({ memuatLagi: true }));
    assert.equal(sibuk.props.disabled, true);
    assert.equal(teksPohon(sibuk), 'Memuat murid...');
  });

  it('galat: tidak ada hitungan "0 dari", ada coba lagi', () => {
    const cobaLagi = () => {};
    const pohon = gambar({ isError: true, total: 0, pesanGalat: 'x', onCobaLagi: cobaLagi });
    assert.doesNotMatch(teksPohon(pohon), /Menampilkan/);
    assert.equal(cariNama(pohon, 'KeadaanKosongBk').props.onAksi, cobaLagi);
  });
});
