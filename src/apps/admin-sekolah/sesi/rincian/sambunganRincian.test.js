// Sambungan panel rincian: satu permintaan per sesi yang dibuka, isi per status, memuat dan gagal di dalam panel,
// isi yang bertahan selama transisi tutup, dan penjagaan privasi.
import { readdirSync, readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;

let m;
before(async () => {
  m = await muatModulUji({
    panel: 'src/apps/admin-sekolah/sesi/PanelRincian.jsx',
    lembar: 'src/apps/admin-sekolah/sesi/rincian/LembarRincian.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }), post: async () => ({ data: {} }) };',
      'umum/layar\\.js$': `
        export const PONSEL = '@media ponsel';
        export const useSekarang = () => globalThis.__uji.sekarang;`,
    },
  });
});

const pasang = (hasil = {}) => {
  const kueri = [];
  globalThis.__uji = {
    sekarang: new Date('2027-01-25T04:30:00.000Z'),
    state: { user: { role: 'admin sekolah', accessToken: token, userId: 7, sekolahId: 's-1', timezone_sekolah: 'Asia/Jakarta' } },
    hasil: { data: undefined, isError: false, error: null, isFetching: false, refetch: () => {}, ...hasil },
    useQuery: (opsi) => { kueri.push(opsi); return globalThis.__uji.hasil; },
  };
  return { kueri };
};

// Komponen lokal diperluas agar teksnya terbaca; dua komponen bersama diperiksa lewat propnya saja.
const TETAP = new Set(['TombolIngatkan', 'PenandaStatus', 'IkonBerlangsung', 'IkonBerhalangan']);
function bentang(n) {
  if (Array.isArray(n)) return n.map(bentang);
  if (!n?.$$typeof) return n;
  const nama = namaElemen(n);
  if (typeof n.type === 'function' && !globalThis.__ujiKomponen.has(nama) && !TETAP.has(nama)) {
    return bentang(renderDangkal(n.type, n.props).render());
  }
  return { ...n, props: Object.fromEntries(Object.entries(n.props).map(([k, v]) => [k, bentang(v)])) };
}

const meta = { tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', jamServer: '11:30', keadaan: 'ada', jeda: [] };
const sesi = (ubah = {}) => ({
  sesiId: 's1', jamMulai: '07:00', jamSelesai: '08:30', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawaiId: 9, nama: 'Sri Wahyuni, S.Pd.', alasan: null }, status: 'belum_diisi', hadir: null, total: null,
  bisaDiingatkan: true, diingatkanPada: null, bolehLagiPada: null, ...ubah,
});
const rincian = (ubah = {}) => ({
  ...sesi(), diisiPada: null, diisiOleh: null, terlambat: null, tidakHadir: [], jurnal: null, pengingat: [], ...ubah,
});
const terisi = (ubah = {}) => rincian({
  status: 'sudah_diisi', hadir: 29, total: 31, diisiPada: '2027-01-25T00:09:00.000Z', diisiOleh: 'Maya Safitri, S.E.',
  bisaDiingatkan: false, jurnal: { materi: '<b>Aljabar</b>', catatan: 'Latihan' },
  tidakHadir: [{ nama: 'Bunga Lestari', status: 'sakit' }, { nama: 'Hafiz', status: 'lainnya', keterangan: 'Dispensasi' }],
  ...ubah,
});

const buka = (hasil, props = {}) => {
  const catatan = pasang(hasil);
  let ditutup = 0;
  const layar = renderDangkal(m.lembar.default, {
    sesiId: 's1', tanggal: '2027-01-25', sesiAwal: sesi(), meta, onTutup: () => { ditutup += 1; }, ...props,
  });
  const pohon = bentang(layar.render());
  return { ...catatan, pohon, teks: teksPohon(pohon), ditutup: () => ditutup };
};
const sukses = (r, props) => buka({ data: { rincian: r, meta: null } }, props);
const tombol = (pohon) => cariNama(pohon, 'TombolIngatkan');
const tombolTeks = (pohon, teks) => cariSemua(pohon, (el, n) => n === 'ButtonBase' && teksPohon(el) === teks)[0];

describe('LembarRincian', () => {
  it('satu permintaan untuk sesi dan tanggal yang dibuka', () => {
    const { kueri } = buka();
    // Penggambaran ulang memanggil hook lagi dengan kunci yang sama: tetap satu permintaan.
    assert.deepEqual([...new Set(kueri.map((k) => JSON.stringify(k.queryKey)))], ['["sesi-mengajar",7,"s-1","rincian","2027-01-25","s1"]']);
  });

  it('memuat: kepala dari baris daftar, rangka di dalam panel, tombol sudah tersedia', () => {
    const { pohon, teks } = buka();
    assert.match(teks, /Rincian sesiX RPL 1 · Senin, 25 Jan 2027/);
    assert.match(teks, /SWSri Wahyuni, S\.Pd\.Matematika · 07:00 sampai 08:30/);
    assert.equal(cariSemua(pohon, (el) => el.props['aria-label'] === 'Memuat rincian sesi').length, 1);
    assert.doesNotMatch(teks, /belum mengisi/);
    assert.equal(tombol(pohon).props.sesi.sesiId, 's1');
  });

  it('belum diisi: keterangan, data kosong, riwayat, dan petunjuk kaki', () => {
    const { teks, pohon } = sukses(rincian({
      diingatkanPada: '2027-01-25T02:12:00.000Z', pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }],
    }));
    assert.match(teks, /Sesi berakhir pukul 08\.30, sudah 3 jam lalu\./);
    assert.match(teks, /Kehadiran murid dan jurnalBelum ada dataMurid yang tidak hadir, materi, dan catatan jurnal muncul setelah/);
    assert.match(teks, /Riwayat pengingat09\.12 · diingatkan oleh Ratna/);
    assert.match(teks, /Terakhir diingatkan pukul 09:12\./);
    assert.equal(tombol(pohon).props.besar, true);
    assert.equal(cariNama(pohon, 'PenandaStatus').props.status, 'belum_diisi');
  });

  it('baru diingatkan: riwayat menyebut "diantrekan", bukan belum pernah diingatkan', () => {
    const { teks } = sukses(rincian({ bisaDiingatkan: false, pengingatAntre: { pada: '2027-01-25T04:30:00.000Z' } }));
    assert.match(teks, /Riwayat pengingat11\.30 · pengingat diantrekan/);
    assert.doesNotMatch(teks, /Belum pernah diingatkan/);
    const tanpaJam = sukses(rincian({ pengingatAntre: { pada: null } })).teks;
    assert.match(tanpaJam, /Riwayat pengingatPengingat diantrekan\./);
  });

  it('sudah diisi: kehadiran, daftar tidak hadir, jurnal sebagai teks biasa, tanpa riwayat kosong', () => {
    const { teks, pohon } = sukses(terisi());
    assert.match(teks, /Diisi pukul 07\.09 oleh Maya Safitri, 9 menit sesudah jam mulai\./);
    assert.match(teks, /Kehadiran murid29 dari 31 murid hadir\.Bunga LestariSakitHafizDispensasi/);
    assert.match(teks, /Jurnal mengajarMateri<b>Aljabar<\/b>CatatanLatihan/);
    assert.doesNotMatch(teks, /Riwayat pengingat/);
    const kirim = tombol(pohon).props.sesi;
    assert.deepEqual(['tidakHadir', 'jurnal', 'pengingat', 'diisiOleh'].filter((k) => k in kirim), []);
  });

  it('jurnal kosong dan semua hadir', () => {
    const { teks } = sukses(terisi({ jurnal: null, tidakHadir: [], hadir: 31 }));
    assert.match(teks, /31 dari 31 murid hadir\.Semua murid hadir\./);
    assert.match(teks, /Jurnal belum ditulisGuru sudah mengisi absensi, tetapi materi dan catatan jurnal masih kosong\./);
  });

  it('guru berhalangan: keterangan, riwayat kosong, dan petunjuk kaki rancangan', () => {
    const { teks } = sukses(rincian({ status: 'guru_berhalangan', guru: { nama: 'Sri', alasan: 'sakit' }, bisaDiingatkan: false }));
    assert.match(teks, /Guru sedang izin atau sakit, jadi sesi menunggu pengganti\. Ini bukan kelalaian guru\./);
    assert.match(teks, /Tidak ada pengingat untuk guru izin atau sakit\./);
    assert.match(teks, /Pengingat tidak tersedia untuk guru izin atau sakit\./);
    assert.doesNotMatch(teks, /Kehadiran guru/);
  });

  it('ikon kotak keterangan: berlangsung dan berhalangan memakai gambar yang sama dengan lencana', () => {
    assert.ok(cariNama(sukses(rincian({ status: 'berlangsung' })).pohon, 'IkonBerlangsung'));
    const halangan = sukses(rincian({ status: 'guru_berhalangan', bisaDiingatkan: false })).pohon;
    assert.ok(cariNama(halangan, 'IkonBerhalangan'));
    assert.equal(cariNama(halangan, 'IconUserX'), null);
  });

  it('meta rincian menang atas meta daftar', () => {
    const { teks } = buka({ data: { rincian: rincian(), meta: { ...meta, jamServer: '08:42' } } });
    assert.match(teks, /sudah 12 menit lalu/);
  });

  it('404: sesi tidak ada pada tanggal itu, tanpa data lama dan tanpa tombol pengingat', () => {
    const { teks, pohon } = buka({
      data: { rincian: terisi(), meta: null }, isError: true,
      error: { response: { status: 404, data: { kode: 'TIDAK_DITEMUKAN' }, headers: {} } },
    });
    assert.match(teks, /Sesi tidak ditemukanSesi ini tidak ada pada tanggal tersebut\./);
    assert.match(teks, /Senin, 25 Jan 2027/);
    assert.doesNotMatch(teks, /Sri Wahyuni|Bunga|X RPL 1|Coba lagi/);
    assert.equal(tombol(pohon), null);
  });

  it('422 ISIAN_TIDAK_SAH: tanpa data lama, tanpa kepala sesi, tanpa tombol pengingat', () => {
    const { teks, pohon } = buka({
      data: { rincian: terisi(), meta: null }, isError: true,
      error: { response: { status: 422, data: { kode: 'ISIAN_TIDAK_SAH' }, headers: {} } },
    });
    assert.match(teks, /Tanggal atau sesi yang diminta tidak sah\./);
    assert.doesNotMatch(teks, /Sri Wahyuni|Bunga|X RPL 1|Coba lagi/);
    assert.equal(tombol(pohon), null);
  });

  it('gagal tanpa data: kepala tetap, "Coba lagi" memuat ulang', () => {
    let diulang = 0;
    const { teks, pohon } = buka({ isError: true, error: new Error('jaringan'), refetch: () => { diulang += 1; } });
    assert.match(teks, /Sri Wahyuni.*Rincian belum bisa dimuatKoneksi terputus\./);
    tombolTeks(pohon, 'Coba lagi').props.onClick();
    assert.equal(diulang, 1);
    assert.ok(tombol(pohon));
  });

  it('penyegaran gagal: data tetap tampil dengan pemberitahuan', () => {
    const { teks, pohon } = buka({
      data: { rincian: terisi(), meta: null }, isError: true, error: { response: { status: 500, data: {}, headers: {} } },
    });
    assert.match(teks, /Data tidak berubah/);
    assert.match(teks, /Bunga Lestari/);
    assert.equal(cariSemua(pohon, (el) => el.props.role === 'alert').length, 1);
  });

  it('tombol silang dan "Tutup" menutup; judul menamai dialog', () => {
    const { pohon, ditutup } = buka();
    const silang = cariSemua(pohon, (el) => el.props['aria-label'] === 'Tutup rincian')[0];
    assert.equal(silang.props.autoFocus, true);
    silang.props.onClick();
    tombolTeks(pohon, 'Tutup').props.onClick();
    assert.equal(ditutup(), 2);
    assert.equal(cariSemua(pohon, (el) => el.props.id === 'sesi-rincian-judul').length, 1);
  });
});

describe('PanelRincian', () => {
  const pasangPanel = () => {
    pasang();
    const onTutup = () => {};
    const tutup = { sesiId: null, tanggal: '2027-01-25', sesiAwal: null, meta, onTutup };
    const layar = renderDangkal(m.panel.default, tutup);
    const isi = () => cariNama(layar.render(), 'LembarRincian');
    const dialog = () => cariNama(layar.render(), 'PanelSamping').props;
    return { layar, tutup, isi, dialog, onTutup };
  };

  it('tertutup tidak memuat apa pun; terbuka meneruskan sesi ke isinya', () => {
    const { layar, tutup, isi, dialog, onTutup } = pasangPanel();
    assert.equal(dialog().buka, false);
    assert.equal(isi(), null);
    layar.render({ ...tutup, sesiId: 's1', sesiAwal: sesi() });
    assert.equal(dialog().buka, true);
    assert.equal(dialog().onTutup, onTutup);
    assert.equal(dialog().labelledby, 'sesi-rincian-judul');
    assert.equal(isi().props.sesiId, 's1');
  });

  it('saat menutup isinya bertahan sampai transisi selesai', () => {
    const { layar, tutup, isi, dialog } = pasangPanel();
    const awal = sesi();
    layar.render({ ...tutup, sesiId: 's1', sesiAwal: awal });
    layar.render(tutup);
    assert.equal(dialog().buka, false);
    assert.equal(isi().props.sesiId, 's1');
    assert.equal(isi().props.sesiAwal, awal);
  });
});

describe('privasi', () => {
  it('berkas panel tidak menulis log, penyimpanan, URL, telemetri, atau HTML mentah', () => {
    const folder = new URL('./', import.meta.url);
    const berkas = readdirSync(folder).filter((n) => !n.endsWith('.test.js')).map((n) => new URL(n, folder));
    for (const url of [...berkas, new URL('../PanelRincian.jsx', import.meta.url)]) {
      assert.doesNotMatch(
        readFileSync(url, 'utf8'),
        /console\.|localStorage|sessionStorage|indexedDB|setSearchParams|history\.|telemetri\/|Sentry|dangerouslySetInnerHTML|innerHTML/,
        url.pathname,
      );
    }
  });
});

describe('pengganti yang ditunjuk pada rincian', () => {
  it('nama pengganti tampil di kepala panel', () => {
    pasang();
    const penggantian = { lengkap: true, pengganti: [{ pegawaiId: 1, nama: 'Budi' }, { pegawaiId: 2, nama: 'Sari' }] };
    const layar = renderDangkal(m.lembar.default, {
      sesiId: 's1', tanggal: '2027-01-25', sesiAwal: sesi({ status: 'guru_berhalangan', penggantian }), meta, onTutup: () => {},
    });
    assert.match(teksPohon(bentang(layar.render())), /Pengganti: Budi, Sari/);
  });
});
