// Sambungan layar "Isi absensi": pemilihan sesi, keadaan tanpa formulir, kirim ganda, isian sesudah gagal, dan jeda 429.
// Nama murid di sini karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
    panel: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
    absensi: 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi.js',
  });
});

const tombol = (pohon, teks) => cariSemua(pohon, (e) => e.type === 'button' && (!teks || teksPohon(e) === teks));

const BLOK = {
  id: 'j1', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10', jam_selesai: '08:40', mapel: 'Matematika', kelas: 'X A',
  keadaan: 'dapat_diisi', izin_guru: false, absensi_sudah_diisi: false, jurnal_sudah_diisi: false, jurnal_id: null,
};

const halaman = ({ cari = '?sesi=j1', jadwal }) => {
  globalThis.__uji = {
    location: { pathname: '/dashboard/guru-sekolah/isi-absensi', search: cari },
    state: { user: { userId: 7, timezone: 'Asia/Jakarta' } },
    useQuery: () => ({ refetch: () => {}, ...jadwal }),
  };
  let pohon;
  renderDangkal(() => { pohon = m.halaman.default({}); return pohon; });
  return pohon;
};

describe('halaman Isi absensi', () => {
  const siap = (blok) => ({ isFetchedAfterMount: true, isSuccess: true, data: { data: [blok], meta: { tanggal: '2026-12-16' } } });

  it('sesi yang dipilih membuka formulir', () => {
    const pohon = halaman({ jadwal: siap(BLOK) });
    assert.equal(pohon.type.name, 'LayarSesi');
    assert.equal(pohon.props.blok.id, 'j1');
    assert.equal(pohon.props.tanggal, '2026-12-16');
  });

  it('server tanpa rute isian atau tanpa akses: keterangan lama', () => {
    const { jadwal_ids: _buang, ...lama } = BLOK;
    for (const jadwal of [siap(lama), { isFetchedAfterMount: true, isSuccess: true, data: null }]) {
      assert.equal(cariNama(halaman({ jadwal }), 'KeteranganPonsel') !== null, true);
    }
  });

  it('sesi tidak ada di jadwal hari ini', () => {
    const kosong = cariNama(halaman({ cari: '?sesi=zz', jadwal: siap(BLOK) }), 'Kosong');
    assert.match(kosong.props.pesan, /tidak ada di jadwal hari ini/);
  });

  it('belum dibaca segar dari server: tidak memakai salinan lama', () => {
    const pohon = halaman({ jadwal: { isFetchedAfterMount: false, data: siap(BLOK).data } });
    assert.notEqual(pohon.type.name, 'LayarSesi');
  });
});

const ROSTER = {
  murid: [
    { id: 'a', nama: 'Murid A', statusId: null, catatan: '', terkunci: false },
    { id: 'b', nama: 'Murid B', statusId: 3, catatan: '', terkunci: true },
  ],
  jamIds: ['j1', 'j2'], tanggal: '2026-12-16',
};
const STATUS = [
  { id: 1, nama_status: 'Hadir', is_global: true }, { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
];

describe('keadaan absensi', () => {
  let peta;
  before(async () => { peta = (await import('./aturanAbsensi.js')).petaStatus(STATUS); });

  const pakai = (api, tersimpan = []) => {
    globalThis.__uji = {
      queryClient: { setQueryData: () => {} },
      useQuery: (opsi) => ({ data: opsi.queryKey[0] === 'guru-isi-status' ? peta : ROSTER, refetch: async () => ({ data: ROSTER }) }),
    };
    let nilai;
    const layar = renderDangkal(() => {
      nilai = m.absensi.default({
        api, userId: 7, blok: BLOK, tanggal: '2026-12-16', modeAwal: 'masuk', onTersimpan: (...a) => tersimpan.push(a),
      });
      return null;
    });
    return { a: () => nilai, gambar: () => layar.render() };
  };

  it('simpan ditolak selama masih ada murid belum dipilih', async () => {
    const kiriman = [];
    const r = pakai({ submit: async (x) => { kiriman.push(x); return {}; } });
    await r.a().kirimPertama();
    r.gambar();
    assert.equal(kiriman.length, 0);
    assert.match(r.a().hasil.pesan, /1 murid yang belum dipilih/);
  });

  it('ketuk dua kali hanya satu kiriman; gagal tidak menghapus isian', async () => {
    let lepas;
    let kali = 0;
    const api = { submit: () => { kali += 1; return new Promise((_, tolak) => { lepas = tolak; }); } };
    const r = pakai(api);
    r.a().pilih(ROSTER.murid[0], 'TK');
    r.gambar();
    assert.equal(r.a().kotor, true);
    const satu = r.a().kirimPertama();
    const dua = r.a().kirimPertama();
    assert.equal(kali, 1);
    lepas(new Error('Network Error'));
    await Promise.all([satu, dua]);
    r.gambar();
    assert.equal(r.a().mengirim, false);
    assert.deepEqual(r.a().draf, { a: { label: 'TK' } });
    assert.match(r.a().hasil.pesan, /Isian masih ada/);
  });

  it('berhasil: satu kiriman, pindah ke mode ubah', async () => {
    const kiriman = [];
    const kabar = [];
    const r = pakai({ submit: async (x) => { kiriman.push(x); return { applied_to: ['j1', 'j2'] }; } }, kabar);
    r.a().pilih(ROSTER.murid[0], 'H');
    r.gambar();
    await r.a().kirimPertama();
    r.gambar();
    assert.deepEqual(kiriman[0].entries, [{ siswa_id: 'a', status_kehadiran_id: 1 }, { siswa_id: 'b', status_kehadiran_id: 3 }]);
    assert.equal(r.a().mode, 'ubah');
    assert.deepEqual(kabar, [[['j1', 'j2'], true]]);
  });

  it('409 sudah berbeda: tidak mengirim ulang, pilihan dipertahankan, murid yang berbeda disebut', async () => {
    let kali = 0;
    const r = pakai({
      submit: async () => {
        kali += 1;
        throw Object.assign(new Error('x'), { response: { status: 409, data: {
          kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sudah diisi.', konflik: [{ jadwal_pelajaran_id: 'j2', siswa_id: 'a', sebab: 'terisi' }],
        } } });
      },
      // Jam ke 1 masih kosong, jadi "Simpan murid lain" punya yang dikirim; tanpa itu layar langsung menampilkan yang tersimpan.
      idList: async (jam) => ({ data: [{ siswa_id: 'a', ...(jam === 'j2' ? { absensi_mapel_id: 'm', status_kehadiran_id: 2 } : {}) }] }),
    });
    r.a().pilih(ROSTER.murid[0], 'H');
    r.gambar();
    await r.a().kirimPertama();
    r.gambar();
    assert.equal(kali, 1);
    assert.equal(r.a().mode, 'masuk');
    assert.deepEqual(r.a().draf, { a: { label: 'H' } });
    assert.deepEqual(r.a().beda, [{ id: 'a', nama: 'Murid A', harian: false, jam: [{ ke: 2, nilai: 'Izin' }], isian: 'Hadir' }]);
    assert.match(r.a().hasil.pesan, /Tidak ada nilai yang ditimpa/);
  });
});

describe('PanelAbsensi', () => {
  const dasar = async (lain) => {
    const { petaStatus } = await import('./aturanAbsensi.js');
    return {
      siap: true, mode: 'masuk', status: {}, data: {}, peta: petaStatus(STATUS), murid: ROSTER.murid, draf: {}, kotor: false,
      mengirim: false, hasil: null, beda: null, ditahan: false, jamIds: [], ...lain,
    };
  };
  const gambar = (a) => {
    globalThis.__uji = {};
    let pohon;
    const layar = renderDangkal(() => { pohon = m.panel.default({ a }); return pohon; });
    layar.bongkar(); // menghentikan pewaktu hitung mundur, supaya proses uji selesai
    return pohon;
  };

  it('murid terkunci absensi harian tidak bisa diganti', async () => {
    const status = cariSemua(gambar(await dasar()), (e) => e.type === 'button' && /^ia-(H|I|S|TK)$/.test(e.props.className));
    assert.deepEqual(status.map((b) => b.props.disabled), [false, false, false, false, true, true, true, true]);
    assert.deepEqual(status.map((b) => b.props['aria-pressed']), [false, false, false, false, false, false, true, false]);
  });

  it('baris terkunci memesan tempat tombol Catatan tanpa tombol, supaya pilihan statusnya sejajar', async () => {
    const pohon = gambar(await dasar());
    const tombolCatatan = tombol(pohon, 'Catatan');
    const ganjal = cariSemua(pohon, (e) => e.type === 'span' && e.props.className === 'bt tolak ia-ganjal');
    assert.deepEqual([tombolCatatan.length, ganjal.length], [1, 1]);
    assert.deepEqual([ganjal[0].props['aria-hidden'], teksPohon(ganjal[0])], ['true', 'Catatan']);
  });

  it('tombol simpan mati selama mengirim, saat guru izin, dan selama jeda server', async () => {
    const mati = async (lain) => cariSemua(gambar(await dasar(lain)), (e) => e.type === 'button' && e.props.className === 'btn-p')[0].props.disabled;
    assert.equal(await mati(), false);
    assert.equal(await mati({ mengirim: true }), true);
    assert.equal(await mati({ ditahan: true }), true);
    assert.equal(await mati({ hasil: { jenis: 'galat', pesan: 'Sibuk', detik: 5 } }), true);
    assert.equal(await mati({ mode: 'ubah' }), true);
    assert.equal(await mati({ mode: 'ubah', kotor: true }), false);
  });

  it('daftar berbeda menggantikan tombol simpan dengan pilihan menyimpan murid lain', async () => {
    const pohon = gambar(await dasar({ beda: [{ id: 'a', nama: 'Murid A', harian: true, jam: [{ ke: 1, nilai: 'Sakit' }], isian: 'Hadir' }] }));
    assert.match(teksPohon(pohon), /Murid A · jam ke 1: tersimpan Sakit, isian Hadir\. Terkunci absensi harian/);
    assert.equal(tombol(pohon, 'Simpan absensi').length, 0);
    assert.equal(tombol(pohon, 'Simpan murid lain').length, 1);
  });

  it('mode ubah: jam tanpa absensi disebut, supaya tidak terbaca sudah lengkap', async () => {
    const murid = [{ id: 'a', nama: 'Murid A', statusId: 1, catatan: '', terkunci: false, baris: [{ jam: 'j1', id: 'm', statusId: 1, catatan: '' }] }];
    const pohon = gambar(await dasar({ mode: 'ubah', jamIds: ['j1', 'j2'], murid }));
    // Tanpa keadaan per jam dari server, jam kosong ditawarkan; bila isian baru tidak boleh, diarahkan ke ponsel.
    assert.match(teksPohon(pohon), /Jam ke 2 belum berisi absensi\.Lengkapi jam ke 2/);
    const tertutup = gambar(await dasar({ mode: 'ubah', jamIds: ['j1', 'j2'], murid, tanpaIsiBaru: true }));
    assert.match(teksPohon(tertutup), /Jam ke 2 belum berisi absensi.*aplikasi ponsel/);
    assert.doesNotMatch(teksPohon(gambar(await dasar({ mode: 'ubah', jamIds: ['j1'], murid }))), /belum berisi/);
  });

  it('nilai dan catatan yang berbeda antar jam ditampilkan sebelum diganti', async () => {
    const baris = (jam, statusId, catatan) => ({ jam, id: `m-${jam}`, statusId, catatan, terkunci: false });
    const murid = [{ id: 'a', nama: 'Murid A', statusId: 1, catatan: 'pagi', terkunci: false, berbedaAntarJam: false, baris: [baris('j1', 1, 'pagi'), baris('j2', 1, 'surat dokter')] }];
    const pohon = gambar(await dasar({ mode: 'ubah', jamIds: ['j1', 'j2'], murid }));
    assert.match(teksPohon(pohon), /jam ke 1: Hadir, catatan: pagi; jam ke 2: Hadir, catatan: surat dokter\. Mengubah di sini mengganti semua jam\./);
    const sama = [{ ...murid[0], baris: [baris('j1', 1, 'pagi'), baris('j2', 1, 'pagi')] }];
    assert.doesNotMatch(teksPohon(gambar(await dasar({ mode: 'ubah', jamIds: ['j1', 'j2'], murid: sama }))), /mengganti semua jam/);
  });
});
