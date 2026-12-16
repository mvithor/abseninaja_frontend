// Sambungan layar "Isi absensi": pemilihan sesi, keadaan tanpa formulir, tanggal dan akses, kirim ganda, isian sesudah
// gagal, dan jeda 429. Nama murid di sini karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
    panel: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
    jurnal: 'src/apps/guru-sekolah/isi-absensi/PanelJurnal.jsx',
  });
});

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

const segar = (b, tanggal = '2026-12-16') => ({ isFetchedAfterMount: true, isSuccess: true, data: { data: [b], meta: { tanggal } } });

/** Halaman yang dapat digambar ulang dengan jawaban jadwal baru. */
const halamanHidup = (keadaan) => {
  globalThis.__uji = {
    location: { pathname: '/x', search: '?sesi=j1' },
    state: { user: { userId: 7, timezone: 'Asia/Jakarta' } },
    useQuery: () => ({ refetch: () => {}, ...keadaan.jadwal }),
  };
  let pohon;
  const layar = renderDangkal(() => { pohon = m.halaman.default({}); return pohon; });
  return { pohon: () => pohon, gambar: () => layar.render() };
};

describe('tanggal dan akses', () => {
  it('tanggal server berganti: sesi tetap, tidak tersambung ke data hari baru, dan tidak bisa dikirim', () => {
    const keadaan = { jadwal: segar(BLOK) };
    const h = halamanHidup(keadaan);
    const kunciLama = h.pohon().key;
    keadaan.jadwal = segar({ ...BLOK, jurnal_id: 'u-baru', jurnal_sudah_diisi: true }, '2026-12-23');
    h.gambar();
    assert.equal(h.pohon().props.blok.jurnal_id, null);
    assert.equal(h.pohon().key, kunciLama);
    assert.match(h.pohon().props.kunci, /Tanggal sudah berganti/);
  });

  it('cache dengan pengambilan ulang yang gagal tidak membuka formulir', () => {
    const galat = Object.assign(new Error('x'), { response: { status: 500 } });
    const h = halamanHidup({ jadwal: { ...segar(BLOK), isSuccess: false, isError: true, error: galat } });
    assert.notEqual(h.pohon().type.name, 'LayarSesi');
  });

  it('akses dicabut sesudah sesi dibuka (403 pada jadwal): data murid tidak ditampilkan lagi', () => {
    const keadaan = { jadwal: segar(BLOK) };
    const h = halamanHidup(keadaan);
    assert.equal(h.pohon().type.name, 'LayarSesi');
    keadaan.jadwal = { isFetchedAfterMount: true, isSuccess: true, data: null };
    h.gambar();
    assert.notEqual(h.pohon().type.name, 'LayarSesi');
    assert.notEqual(cariNama(h.pohon(), 'TanpaAkses'), null);
  });

  it('403 dari layar sesi: halaman melepas layar itu', () => {
    const h = halamanHidup({ jadwal: segar(BLOK) });
    h.pohon().props.onDicabut();
    h.gambar();
    assert.notEqual(h.pohon().type.name, 'LayarSesi');
  });
});

const MURID = [
  { id: 'a', nama: 'Murid A', statusId: null, catatan: '', terkunci: false },
  { id: 'b', nama: 'Murid B', statusId: 3, catatan: '', terkunci: true },
];
const STATUS = [
  { id: 1, nama_status: 'Hadir', is_global: true }, { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
  { id: 4, nama_status: 'Terlambat', is_global: true },
];

describe('PanelAbsensi', () => {
  const dasar = async (lain) => {
    const { petaStatus } = await import('./aturanAbsensi.js');
    return {
      siap: true, mode: 'isi', status: {}, data: {}, peta: petaStatus(STATUS), murid: MURID, draf: {}, kotor: false,
      mengirim: false, hasil: null, ditahan: false, jamIds: [], keJam: (id) => Number(id.slice(1)), ...lain,
    };
  };
  const gambar = (a) => {
    globalThis.__uji = {};
    let pohon;
    const layar = renderDangkal(() => { pohon = m.panel.default({ a }); return pohon; });
    layar.bongkar(); // menghentikan pewaktu hitung mundur, supaya proses uji selesai
    return pohon;
  };
  const simpan = (pohon) => cariSemua(pohon, (e) => e.type === 'button' && e.props.className === 'btn-p');

  it('murid terkunci absensi harian tidak bisa diganti', async () => {
    const status = cariSemua(gambar(await dasar()), (e) => e.type === 'button' && /^ia-(H|I|S|TK)$/.test(e.props.className));
    assert.deepEqual(status.map((b) => b.props.disabled), [false, false, false, false, true, true, true, true]);
    assert.deepEqual(status.map((b) => b.props['aria-pressed']), [false, false, false, false, false, false, true, false]);
  });

  it('tombol simpan mati selama mengirim, saat guru izin, dan selama jeda server', async () => {
    const mati = async (lain) => simpan(gambar(await dasar(lain)))[0].props.disabled;
    assert.equal(await mati(), false);
    assert.equal(await mati({ mengirim: true }), true);
    assert.equal(await mati({ ditahan: true }), true);
    assert.equal(await mati({ tertutupKarena: 'Lewat ponsel.' }), true);
    assert.equal(await mati({ hasil: { jenis: 'galat', pesan: 'Sibuk', detik: 5 } }), true);
  });

  it('sudah tersimpan: tanpa tombol simpan, tanpa isian; jam kosong dan nama status asli ditampilkan', async () => {
    const baris = (jam, statusId, catatan) => ({ jam, id: `m-${jam}`, statusId, catatan, terkunci: false });
    const murid = [{ id: 'a', nama: 'Murid A', statusId: 4, catatan: 'pagi', terkunci: false, baris: [baris('j1', 4, 'pagi')] }];
    const pohon = gambar(await dasar({ mode: 'lihat', bacaSaja: true, jamIds: ['j1', 'j2'], murid }));
    assert.equal(simpan(pohon).length, 0);
    assert.equal(cariSemua(pohon, (e) => e.type === 'input' && e.props.className === 'inp ia-cat').length, 0);
    assert.match(teksPohon(pohon), /Jam ke 2 belum berisi absensi.*aplikasi ponsel/);
    assert.equal(cariNama(pohon, 'TagGuru').props.teks, 'Terlambat');
    assert.match(teksPohon(pohon), /pagi/);
  });

  it('daftar gagal dimuat ulang sesudah simpan: hasil simpan tetap ditampilkan', async () => {
    const pohon = gambar(await dasar({ siap: false, data: { error: new Error('x'), refetch: () => {} }, hasil: { jenis: 'berhasil', pesan: 'Absensi tersimpan.' } }));
    assert.equal(cariNama(pohon, 'PesanSimpan').props.hasil.pesan, 'Absensi tersimpan.');
  });

  it('teks layar tanpa kata Anda dan tanpa em dash', async () => {
    assert.doesNotMatch(teksPohon(gambar(await dasar({ mode: 'lihat', bacaSaja: true, jamIds: ['j1'] }))), /Anda|—/);
  });
});

describe('PanelJurnal', () => {
  const dasar = (lain) => ({
    pilihan: { data: { bab: [], kegiatan: [{ kode: 'diskusi', label: 'Diskusi' }], maksTp: 3 } }, detail: {}, hasil: null, siap: true,
    isi: { materi: '', catatan: '', tp: [], kegiatan: [], lainnya: '' }, tpBasi: [], mengirim: false, bacaSaja: false,
    sudahAda: false, tidakTerkirim: null, ...lain,
  });
  const gambar = (j, edit = false) => {
    globalThis.__uji = {};
    let pohon;
    const layar = renderDangkal(() => { pohon = m.jurnal.default({ j, edit }); return pohon; });
    layar.bongkar();
    return pohon;
  };
  const tombolSimpan = (pohon) => cariSemua(pohon, (e) => e.type === 'button' && e.props.className === 'btn-p' && teksPohon(e) !== 'Selesai');

  it('yang tersimpan hanya dilihat: tanpa tombol simpan dan isian mati', () => {
    const pohon = gambar(dasar({ bacaSaja: true }), true);
    assert.equal(tombolSimpan(pohon).length, 0);
    assert.deepEqual(cariSemua(pohon, (e) => e.type === 'textarea').map((e) => e.props.disabled), [true, true]);
    assert.equal(tombolSimpan(gambar(dasar())).length, 1);
  });

  it('isian yang tidak terkirim tetap terbaca, tanpa tombol kirim ulang', () => {
    const pohon = gambar(dasar({ sudahAda: true, bacaSaja: true, tidakTerkirim: { materi: 'Materi web', tp: [], kegiatan: ['diskusi'] } }));
    assert.match(teksPohon(pohon), /Isian yang tidak terkirim.*Materi: Materi web.*Kegiatan: Diskusi/);
    assert.doesNotMatch(teksPohon(pohon), /Tujuan pembelajaran:/);
    assert.equal(cariSemua(pohon, (e) => e.type === 'button').length, 0);
  });
});

