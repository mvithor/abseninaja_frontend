// Sambungan layar Agenda Akademik: apa yang terkirim, dan kapan alasan tanggal lampau diminta.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona, selisihHari } from '../../agenda-akademik/aturanAgenda.js';
import { PESAN_MUAT_GAGAL, kunciAgendaAdmin, kunciKalenderAdmin } from '../../agenda-akademik/apiAgendaAkademik.js';
import { rentangKisi } from './Kalender/susunKalender.js';
import { HARI_RENTANG_MAKS, jumlahHariRentang, rentangTahun } from './Kalender/susunTahun.js';
import { KUNCI_TAMPILAN } from './Kalender/tampilan.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      daftar: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
      tabel: 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable.jsx',
      dialog: 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgenda.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        // Klien tiruan: mencatat setiap panggilan agar jumlah dan rentangnya dapat diperiksa.
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async (jalur, opsi) => { (globalThis.__panggilan ||= []).push({ jalur, ...opsi.params }); return { data: { data: [] } }; },
        };`,
      },
    },
  );
});

const hariIni = hariIniDiZona('Asia/Jakarta');
const agenda = (mulai) => ({
  id: 'a1', jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', judul: 'Libur sekolah', keterangan: null,
  tanggal_mulai: mulai, tanggal_selesai: mulai, diperbarui_pada: '2026-12-01T00:00:00.000Z',
});

/** Render dengan mutasi tiruan yang mencatat kiriman dan opsi kueri. `kueri` bisa fungsi per opsi kueri. */
function pasang(komponen, props, kueri = { data: [] }, lingkungan = {}) {
  const kiriman = [];
  const opsiKueri = [];
  // Daftar tingkat dan kelas: satu kueri tetap per render, dicatat terpisah dari dua kueri rentang.
  const opsiSasaran = [];
  // Seperti useQuery sungguhan: data yang sama antar render.
  const dataSasaran = { tingkat: [] };
  const muatUlang = [];
  const opsiMutasi = [];
  let sedangKirim = false;
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { userId: 7 } },
    useQuery: (opsi) => {
      const sasaran = opsi.queryKey[0] === 'sasaran-agenda';
      (sasaran ? opsiSasaran : opsiKueri).push(opsi);
      const isi = sasaran ? { data: dataSasaran } : typeof kueri === 'function' ? kueri(opsi) : kueri;
      return { isError: false, refetch: () => { muatUlang.push(opsi.queryKey[0]); }, ...isi };
    },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: (isi) => kiriman.push(isi), isPending: sedangKirim };
    },
    // Terakhir: lingkungan uji boleh mengganti useQuery atau queryClient (mis. dengan observer nyata).
    ...lingkungan,
  };
  const r = renderDangkal(komponen, props);
  return {
    kiriman,
    opsiKueri,
    opsiSasaran,
    muatUlang,
    opsiMutasi,
    render: () => r.render(),
    setKirim: (nilai) => { sedangKirim = nilai; },
  };
}
// Halaman terbuka di tampilan Bulan; uji tabel berpindah dulu lewat kontrol segmen, seperti pengguna.
const keTabel = (layar) => cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tabel');
const dialogAlasan = (layar) => cariNama(layar.render(), 'DialogAlasanLampau');

describe('hapus dari daftar', () => {
  const tabel = (layar) => cariNama(layar.render(), 'AgendaTable').props;

  it('agenda mendatang memakai konfirmasi biasa', () => {
    const butir = agenda(geserHari(hariIni, 10));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    keTabel(layar);
    tabel(layar).handleDelete(butir);
    assert.equal(dialogAlasan(layar), null);
    cariNama(layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1' }]);
  });

  it('agenda lampau meminta alasan', () => {
    const butir = agenda(geserHari(hariIni, -3));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    keTabel(layar);
    tabel(layar).handleDelete(butir);
    assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
    dialogAlasan(layar).props.onKonfirmasi('dobel isi');
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1', alasan: 'dobel isi' }]);
  });
});

describe('tampilan Bulan', () => {
  const kalenderProps = (layar) => cariNama(layar.render(), 'KalenderAgenda').props;
  const dialogProps = (layar) => cariNama(layar.render(), 'DialogAgenda')?.props;
  const dialogLampau = (layar) => cariNama(layar.render(), 'DialogAlasanLampau');
  const isi = (ubah = {}) => ({ jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat guru', ...ubah });
  const slot = (mulai, selesai = mulai) => ({ tanggal_mulai: mulai, tanggal_selesai: selesai });

  it('terbuka di tampilan Bulan dengan kalender, bukan tabel', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    assert.ok(cariNama(layar.render(), 'KalenderAgenda'));
    assert.equal(cariNama(layar.render(), 'AgendaTable'), null);
    assert.equal(cariNama(layar.render(), 'ToolbarKalender').props.tampilan, 'bulan');
  });

  it('meminta seluruh kisi dengan tepat dua panggilan, berkunci bulan dan berawalan sama dengan tabel', async () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [] });
    const bulan = hariIni.slice(0, 7);
    assert.equal(layar.opsiKueri.length, 2);
    assert.deepEqual(layar.opsiKueri.map((o) => o.queryKey), [
      ['agenda-akademik', 7, bulan, 'kisi'], ['kalender-akademik', 7, bulan, 'kisi'],
    ]);
    globalThis.__panggilan = [];
    for (const opsi of layar.opsiKueri) await opsi.queryFn();
    const kisi = rentangKisi(bulan);
    assert.deepEqual(globalThis.__panggilan, [
      { jalur: '/api/v1/admin-sekolah/agenda-akademik', ...kisi },
      { jalur: '/api/v1/admin-sekolah/kalender-akademik', ...kisi },
    ]);
    assert.ok(selisihHari(kisi.dari, kisi.sampai) + 1 <= 42);
  });

  it('pindah ke Tabel memakai rentang bulan dan kunci lama; pilihan tidak menambah kueri per sel', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [] });
    layar.opsiKueri.length = 0;
    keTabel(layar);
    layar.render();
    const bulan = hariIni.slice(0, 7);
    assert.deepEqual(layar.opsiKueri.slice(-2).map((o) => o.queryKey), [
      ['agenda-akademik', 7, bulan], ['kalender-akademik', 7, bulan],
    ]);
    assert.equal(cariNama(layar.render(), 'KalenderAgenda'), null);
    assert.ok(cariNama(layar.render(), 'AgendaTable'));
  });

  it('klik tanggal membuka Tambah dengan rentang dari slot; simpan mengirim aksi tambah', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    const mulai = geserHari(hariIni, 10);
    const selesai = geserHari(hariIni, 12);
    kalenderProps(layar).onTambah(slot(mulai, selesai));
    const p = dialogProps(layar);
    assert.equal(p.agenda, null);
    assert.deepEqual(p.awal, slot(mulai, selesai));
    p.onSimpan({ aksi: 'tambah', badan: { ...isi(), keterangan: null, tanggal_mulai: mulai, tanggal_selesai: selesai } });
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].aksi, 'tambah');
    assert.equal(dialogLampau(layar), null);
  });

  it('simpan untuk tanggal lampau ditahan sampai alasan dikonfirmasi', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    const lampau = geserHari(hariIni, -3);
    kalenderProps(layar).onTambah(slot(lampau));
    const permintaan = { aksi: 'tambah', badan: { ...isi(), keterangan: null, ...slot(lampau) } };
    dialogProps(layar).onSimpan(permintaan);
    assert.equal(layar.kiriman.length, 0);
    dialogLampau(layar).props.onKonfirmasi('salah tanggal');
    assert.deepEqual(layar.kiriman, [{ ...permintaan, alasan: 'salah tanggal' }]);
  });

  it('klik batang agenda membuka Ubah dengan agenda utuh; Hapus menutup dialog dan memakai konfirmasi biasa', () => {
    const butir = agenda(geserHari(hariIni, 10));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    kalenderProps(layar).onPilihBatang({ terkunci: false, agenda: butir });
    assert.equal(dialogProps(layar).agenda, butir);
    dialogProps(layar).onHapus(butir);
    assert.equal(dialogProps(layar), undefined);
    cariNama(layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1' }]);
  });

  it('Hapus dari dialog untuk agenda lampau meminta alasan dengan teks hapus', () => {
    const butir = agenda(geserHari(hariIni, -3));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    kalenderProps(layar).onPilihBatang({ terkunci: false, agenda: butir });
    dialogProps(layar).onHapus(butir);
    assert.equal(dialogLampau(layar).props.hapus, true);
    dialogLampau(layar).props.onKonfirmasi('dobel isi');
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1', alasan: 'dobel isi' }]);
  });

  it('batang terkunci membuka detail hanya baca, dan jalan pintas Tetap masuk membuka Tambah satu tanggal', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    const batang = { terkunci: true, jenisBatang: 'LIBUR_NASIONAL', judul: 'Hari Raya Natal', mulai: '2026-12-25', selesai: '2026-12-25' };
    kalenderProps(layar).onPilihBatang(batang);
    assert.equal(dialogProps(layar), undefined);
    const detail = cariNama(layar.render(), 'DialogDetailKalender');
    assert.equal(detail.props.batang, batang);
    detail.props.onTetapMasuk('2026-12-25');
    assert.equal(cariNama(layar.render(), 'DialogDetailKalender'), null);
    assert.deepEqual(dialogProps(layar).awal, { jenis: 'TETAP_MASUK', ...slot('2026-12-25') });
    assert.equal(layar.kiriman.length, 0);
  });

  it('hasil belum pasti mengunci kalender: klik tanggal dan batang tidak membuka dialog apa pun', () => {
    const penyimpan = m.kunci.penyimpanKunciHasilTidakPasti;
    penyimpan.pasang('agenda-akademik:7', { pesan: 'Koneksi terputus.' });
    try {
      const butir = agenda(geserHari(hariIni, 10));
      const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
      assert.equal(kalenderProps(layar).terkunci, true);
      kalenderProps(layar).onTambah(slot('2026-12-14'));
      kalenderProps(layar).onPilihBatang({ terkunci: false, agenda: butir });
      assert.equal(dialogProps(layar), undefined);
      assert.equal(cariNama(layar.render(), 'AddButton').props.disabled, true);
    } finally {
      penyimpan.bersihkan();
    }
  });

  it('saat sedang menyimpan, klik tanggal tidak membuka dialog lain', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    layar.setKirim(true);
    layar.render();
    kalenderProps(layar).onTambah(slot('2026-12-14'));
    assert.equal(dialogProps(layar), undefined);
  });

  it('memuat: kalender menampilkan kerangka sampai agenda dan kalender tiba; galat agenda diteruskan', () => {
    const memuat = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: undefined });
    assert.equal(kalenderProps(memuat).memuat, true);
    const galat = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: undefined, isError: true, error: new Error('Data belum dapat dimuat.') });
    assert.equal(kalenderProps(galat).galat, 'Data belum dapat dimuat.');
  });

  it('galat kalender saja: agenda tetap tampil dan banner muncul', () => {
    const layar = pasang(
      m.daftar.DaftarAgenda,
      { userId: 7 },
      (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: undefined, isError: true } : { data: [agenda(geserHari(hariIni, 10))] }),
    );
    const props = kalenderProps(layar);
    assert.equal(props.galat, '');
    assert.equal(props.memuat, false);
    assert.equal(props.batang.length, 1);
  });

  it('cari menyaring batang menurut judul', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [agenda(geserHari(hariIni, 10))] });
    assert.equal(kalenderProps(layar).batang.length, 1);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak ada' } });
    assert.equal(kalenderProps(layar).batang.length, 0);
  });
});

describe('perbaikan hasil tinjauan', () => {
  const kalenderProps = (layar) => cariNama(layar.render(), 'KalenderAgenda').props;
  const dialogProps = (layar) => cariNama(layar.render(), 'DialogAgenda')?.props;
  const slot = (mulai) => ({ tanggal_mulai: mulai, tanggal_selesai: mulai });
  const gagalSimpan = (layar, pesan) => {
    const sesiKunci = m.kunci.penyimpanKunciHasilTidakPasti.sesi();
    layar.opsiMutasi.at(-1).onError(
      { response: { status: 400, data: { msg: pesan } } },
      { aksi: 'tambah', badan: {} },
      { sesiKunci },
    );
  };
  const galatHalaman = (layar) => cariNama(layar.render(), 'Alerts').props.error;

  it('galat simpan tampil di dialog, bukan di halaman, dan hilang saat dialog ditutup (Batal atau Escape)', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    kalenderProps(layar).onTambah(slot('2026-12-14'));
    gagalSimpan(layar, 'Judul bentrok');
    assert.equal(dialogProps(layar).galat, 'Judul bentrok');
    assert.equal(galatHalaman(layar), '');
    dialogProps(layar).onTutup();
    assert.equal(dialogProps(layar), undefined);
    assert.equal(galatHalaman(layar), '');
    // Kontrol positif: tanpa dialog, galat yang sama memang tampil di halaman (hapus dari tabel).
    gagalSimpan(layar, 'Judul bentrok');
    assert.equal(galatHalaman(layar), 'Judul bentrok');
  });

  it('Coba lagi memuat ulang agenda, dan kalender hanya bila kalender juga gagal', () => {
    const gagalAgenda = { data: undefined, isError: true, error: new Error('Data belum dapat dimuat.') };
    const keduanya = pasang(
      m.daftar.DaftarAgenda,
      { userId: 7 },
      (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: undefined, isError: true } : gagalAgenda),
    );
    kalenderProps(keduanya).onCobaLagi();
    assert.deepEqual(keduanya.muatUlang.sort(), ['agenda-akademik', 'kalender-akademik']);

    const hanyaAgenda = pasang(m.daftar.DaftarAgenda, { userId: 7 }, (opsi) => (
      opsi.queryKey[0] === 'agenda-akademik' ? gagalAgenda : { data: { hari: [], peringatan: [] } }
    ));
    kalenderProps(hanyaAgenda).onCobaLagi();
    assert.deepEqual(hanyaAgenda.muatUlang, ['agenda-akademik']);
  });

  it('Coba lagi di tampilan Tabel memakai aturan yang sama', () => {
    const layar = pasang(
      m.daftar.DaftarAgenda,
      { userId: 7 },
      { data: undefined, isError: true, error: new Error('x') },
    );
    keTabel(layar);
    cariNama(layar.render(), 'AgendaTable').props.onCobaLagi();
    assert.deepEqual(layar.muatUlang.sort(), ['agenda-akademik', 'kalender-akademik']);
  });

  it('saat sedang menyimpan: Tambah Agenda nonaktif dan klik batang (bisa diubah maupun terkunci) tidak membuka dialog', () => {
    const butir = agenda(geserHari(hariIni, 10));
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
    assert.equal(cariNama(layar.render(), 'AddButton').props.disabled, false);
    layar.setKirim(true);
    assert.equal(cariNama(layar.render(), 'AddButton').props.disabled, true);
    kalenderProps(layar).onPilihBatang({ terkunci: false, agenda: butir });
    kalenderProps(layar).onPilihBatang({ terkunci: true, jenisBatang: 'LIBUR_NASIONAL', judul: 'x', mulai: '2026-12-25' });
    assert.equal(dialogProps(layar), undefined);
    assert.equal(cariNama(layar.render(), 'DialogDetailKalender'), null);
  });

  it('kontrol segmen menerima Tahun dan Tabel, dan menolak nilai asing', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    const { onTampilan } = cariNama(layar.render(), 'ToolbarKalender').props;
    onTampilan('minggu');
    assert.equal(cariNama(layar.render(), 'ToolbarKalender').props.tampilan, 'bulan');
    onTampilan('tahun');
    assert.equal(cariNama(layar.render(), 'ToolbarKalender').props.tampilan, 'tahun');
    onTampilan('tabel');
    assert.equal(cariNama(layar.render(), 'ToolbarKalender').props.tampilan, 'tabel');
  });
});

describe('dialog Tambah dan Ubah', () => {
  const buka = (agendaDiubah = null, awal = null) => {
    const kirim = [];
    const layar = renderDangkal(m.dialog.default, { agenda: agendaDiubah, awal, onSimpan: (p) => kirim.push(p), onHapus: () => {}, onTutup: () => {} });
    const ajukan = () => cariNama(layar.render(), 'Dialog').props.slotProps.paper.onSubmit({ preventDefault: () => {} });
    const isian = () => cariNama(layar.render(), 'IsianAgenda').props;
    return { kirim, ajukan, isian };
  };

  it('Tambah dari slot: isian terisi tanggalnya; judul kosong ditolak tanpa mengirim', () => {
    const d = buka(null, { tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16' });
    assert.equal(d.isian().isian.tanggal_mulai, '2026-12-14');
    d.ajukan();
    assert.equal(d.kirim.length, 0);
    assert.ok(d.isian().galatBidang.judul);
  });

  it('Tambah yang sah mengirim aksi tambah dengan keterangan null dan tanpa diperbarui_pada', () => {
    const d = buka(null, { tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16' });
    d.isian().onUbahBidang('judul')('Rapat guru');
    d.isian().onUbahIsian((lama) => ({ ...lama, jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM' }));
    d.ajukan();
    assert.equal(d.kirim.length, 1);
    assert.deepEqual(d.kirim[0], {
      aksi: 'tambah',
      badan: {
        jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat guru', keterangan: null,
        tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16',
      },
    });
  });

  it('Ubah membawa diperbarui_pada dari agenda saat dialog dibuka', () => {
    const d = buka(agenda('2026-12-20'));
    d.ajukan();
    assert.equal(d.kirim[0].aksi, 'ubah');
    assert.equal(d.kirim[0].id, 'a1');
    assert.equal(d.kirim[0].badan.diperbarui_pada, '2026-12-01T00:00:00.000Z');
  });

  it('Tetap masuk lebih dari satu tanggal ditolak oleh aturan isian agenda', () => {
    const d = buka(null, { jenis: 'TETAP_MASUK', tanggal_mulai: '2026-12-24', tanggal_selesai: '2026-12-26' });
    d.isian().onUbahBidang('judul')('Tetap masuk');
    d.ajukan();
    assert.equal(d.kirim.length, 0);
    assert.match(d.isian().galatBidang.tanggal_selesai, /satu tanggal/);
  });
});

describe('tampilan Tahun', () => {
  const TAHUN = Number(hariIni.slice(0, 4));
  const tgl = (bulan, hari) => `${TAHUN}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`;
  const hariKalender = (tanggal, ubah = {}) => ({
    tanggal, sifat: 'MASUK_KBM', sumber: 'BAWAAN', judul: null, pola: 'BELAJAR', agenda_ids: [], ...ubah,
  });
  const butirAgenda = (mulai, selesai, ubah = {}) => ({
    id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Classmeeting', keterangan: null,
    tanggal_mulai: mulai, tanggal_selesai: selesai, diperbarui_pada: '2026-12-01T00:00:00.000Z', ...ubah,
  });
  /** Kueri per jenis: daftar agenda untuk 'agenda-akademik', { hari, peringatan } untuk 'kalender-akademik'. */
  const dataTahun = ({ agenda: a = [], hari: h = [] } = {}) => (opsi) => (
    opsi.queryKey[0] === 'kalender-akademik' ? { data: { hari: h, peringatan: [] } } : { data: a }
  );
  const halamanTahun = (kueri = dataTahun(), lingkungan = {}) => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueri, lingkungan);
    cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tahun');
    layar.render();
    return layar;
  };
  const toolbar = (layar) => cariNama(layar.render(), 'ToolbarKalender').props;
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const dialogAgenda = (layar) => cariNama(layar.render(), 'DialogAgenda')?.props;
  const dialogHari = (layar) => cariNama(layar.render(), 'DialogHariTahun')?.props;
  /** "Hari ini" tetap di 1 Juli tahun berjalan, untuk uji yang bergantung pada tanggal lampau atau belum. */
  const tetapkanPertengahanTahun = (t) => t.mock.timers.enable({ apis: ['Date'], now: Date.parse(`${tgl(7, 1)}T05:00:00Z`) });
  const dialogDetail = (layar) => cariNama(layar.render(), 'DialogDetailKalender')?.props;
  const teksAlert = (layar) => cariSemua(layar.render(), (_el, n) => n === 'Typography').map((el) => teksPohon(el));
  const penyimpanTiruan = (isi = {}) => ({
    isi, getItem: (k) => (k in isi ? isi[k] : null), setItem: (k, v) => { isi[k] = v; },
  });
  const denganPenyimpan = (penyimpan, jalankan) => {
    const asli = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { value: penyimpan, configurable: true, writable: true });
    try {
      return jalankan();
    } finally {
      if (asli) Object.defineProperty(globalThis, 'localStorage', asli);
      else delete globalThis.localStorage;
    }
  };

  it('Tahun dapat dipilih: kisi 12 kartu menggantikan kalender Bulan dan tabel, dengan legenda dan label tahun', () => {
    const layar = halamanTahun();
    assert.equal(toolbar(layar).tampilan, 'tahun');
    assert.ok(cariNama(layar.render(), 'KisiTahun'));
    assert.equal(cariNama(layar.render(), 'KalenderAgenda'), null);
    assert.equal(cariNama(layar.render(), 'AgendaTable'), null);
    assert.ok(cariNama(layar.render(), 'LegendaKalender'));
    assert.equal(toolbar(layar).label, String(TAHUN));
    assert.equal(toolbar(layar).namaRentang, 'Tahun');
    assert.equal(kisi(layar).tahun, TAHUN);
    assert.equal(kisi(layar).satuan, 'agenda');
    assert.equal(kisi(layar).labelMemuat, 'Memuat agenda');
  });

  it('pilihan Tahun diingat dan dibaca kembali saat halaman dibuka; nilai asing tersimpan diabaikan', () => {
    const isi = {};
    denganPenyimpan(penyimpanTiruan(isi), () => {
      halamanTahun();
      assert.equal(isi[KUNCI_TAMPILAN], 'tahun');
      const dibuka = pasang(m.daftar.DaftarAgenda, { userId: 7 });
      assert.equal(toolbar(dibuka).tampilan, 'tahun');
    });
    denganPenyimpan(penyimpanTiruan({ [KUNCI_TAMPILAN]: 'minggu' }), () => {
      assert.equal(toolbar(pasang(m.daftar.DaftarAgenda, { userId: 7 })).tampilan, 'bulan');
    });
  });

  it('tepat dua panggilan 1 Januari sampai 31 Desember (365 atau 366 hari, di bawah 400), kunci per tahun', async () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    layar.opsiKueri.length = 0;
    cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tahun');
    layar.render();
    const dua = layar.opsiKueri.slice(-2);
    assert.deepEqual(dua.map((o) => o.queryKey), [
      ['agenda-akademik', 7, 'tahun', TAHUN], ['kalender-akademik', 7, 'tahun', TAHUN],
    ]);
    globalThis.__panggilan = [];
    for (const opsi of dua) await opsi.queryFn();
    const tahun = rentangTahun(TAHUN);
    assert.deepEqual(tahun, { dari: `${TAHUN}-01-01`, sampai: `${TAHUN}-12-31` });
    assert.deepEqual(globalThis.__panggilan, [
      { jalur: '/api/v1/admin-sekolah/agenda-akademik', ...tahun },
      { jalur: '/api/v1/admin-sekolah/kalender-akademik', ...tahun },
    ]);
    assert.ok(jumlahHariRentang(tahun) <= HARI_RENTANG_MAKS);
  });

  it('jumlah kueri tidak naik mengikuti data: banyak agenda tetap dua kueri per render', () => {
    const banyak = Array.from({ length: 200 }, (_, i) => butirAgenda(tgl(1 + (i % 12), 1 + (i % 28)), tgl(1 + (i % 12), 1 + (i % 28)), { id: `a${i}` }));
    const layar = halamanTahun(dataTahun({ agenda: banyak }));
    const awal = layar.opsiKueri.length;
    const awalSasaran = layar.opsiSasaran.length;
    layar.render();
    assert.equal(layar.opsiKueri.length - awal, 2);
    assert.equal(layar.opsiSasaran.length - awalSasaran, 1);
    assert.equal(Object.keys(kisi(layar).hari).length > 0, true);
  });

  it('panah pindah satu tahun, Hari ini kembali ke tahun berjalan, dan nama panah memakai "Tahun"', () => {
    const layar = halamanTahun();
    toolbar(layar).onBerikutnya();
    assert.equal(toolbar(layar).label, String(TAHUN + 1));
    assert.equal(kisi(layar).tahun, TAHUN + 1);
    toolbar(layar).onBerikutnya();
    toolbar(layar).onSebelumnya();
    toolbar(layar).onSebelumnya();
    toolbar(layar).onSebelumnya();
    assert.equal(toolbar(layar).label, String(TAHUN - 1));
    assert.equal(layar.opsiKueri.at(-1).queryKey.join('/'), `kalender-akademik/7/tahun/${TAHUN - 1}`);
    toolbar(layar).onHariIni();
    assert.equal(toolbar(layar).label, String(TAHUN));
    assert.equal(toolbar(layar).namaRentang, 'Tahun');
  });

  it('penanda: agenda, libur nasional, dan baris lama bertanda; jumlah per bulan; libur mingguan bukan penanda agenda', () => {
    const layar = halamanTahun(dataTahun({
      agenda: [butirAgenda(tgl(3, 10), tgl(3, 12))],
      hari: [
        hariKalender(tgl(8, 17), { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Kemerdekaan' }),
        hariKalender(tgl(3, 15), { sifat: 'LIBUR', sumber: 'POLA_MINGGUAN' }),
      ],
    }));
    const p = kisi(layar);
    assert.deepEqual(Object.keys(p.hari).sort(), [tgl(3, 10), tgl(3, 11), tgl(3, 12), tgl(8, 17)]);
    assert.equal(p.hari[tgl(8, 17)].sifat, 'LIBUR');
    assert.equal(p.hari[tgl(3, 10)].sifat, 'MASUK_NON_KBM');
    assert.deepEqual(p.jumlahBulan, { [`${TAHUN}-03`]: 1, [`${TAHUN}-08`]: 1 });
    assert.equal(p.sel[tgl(3, 15)].libur, true);
    assert.equal(p.namaHari(tgl(3, 10)).endsWith(', 1 agenda'), true);
    assert.equal(p.namaHari(tgl(3, 14)).endsWith(', tidak ada agenda'), true);
    assert.match(p.namaHari(tgl(3, 15)), /tidak ada agenda\. Libur mingguan$/);
  });

  it('cari menyaring penanda menurut judul dan ikut menyaring hitungan', () => {
    const layar = halamanTahun(dataTahun({
      agenda: [butirAgenda(tgl(3, 10), tgl(3, 10)), butirAgenda(tgl(4, 1), tgl(4, 1), { id: 'a2', judul: 'Rapat guru' })],
    }));
    assert.deepEqual(Object.keys(kisi(layar).hari).sort(), [tgl(3, 10), tgl(4, 1)]);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'rapat' } });
    assert.deepEqual(Object.keys(kisi(layar).hari), [tgl(4, 1)]);
    assert.deepEqual(kisi(layar).jumlahBulan, { [`${TAHUN}-04`]: 1 });
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak ada' } });
    assert.deepEqual(kisi(layar).hari, {});
    assert.ok(teksAlert(layar).includes('Tidak ada agenda yang cocok.'));
  });

  it('klik judul kartu bulan membuka tampilan Bulan pada bulan itu dan menyimpannya', () => {
    const isi = {};
    denganPenyimpan(penyimpanTiruan(isi), () => {
      const layar = halamanTahun();
      kisi(layar).onBukaBulan(`${TAHUN}-05`);
      assert.equal(toolbar(layar).tampilan, 'bulan');
      assert.equal(toolbar(layar).label, `Mei ${TAHUN}`);
      assert.equal(cariNama(layar.render(), 'KalenderAgenda').props.bulan, `${TAHUN}-05`);
      assert.equal(cariNama(layar.render(), 'KisiTahun'), null);
      assert.equal(isi[KUNCI_TAMPILAN], 'bulan');
    });
  });

  it('klik hari kosong membuka Tambah (DialogAgenda) dengan tanggal itu; simpan mengirim aksi tambah', (t) => {
    tetapkanPertengahanTahun(t);
    const layar = halamanTahun();
    kisi(layar).onPilihHari(tgl(6, 9));
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogAgenda(layar).agenda, null);
    assert.deepEqual(dialogAgenda(layar).awal, { tanggal_mulai: tgl(6, 9), tanggal_selesai: tgl(6, 9) });
    const badan = { jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat', keterangan: null, tanggal_mulai: tgl(12, 30), tanggal_selesai: tgl(12, 30) };
    dialogAgenda(layar).onSimpan({ aksi: 'tambah', badan });
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].aksi, 'tambah');
  });

  it('klik hari berisi agenda membuka daftar hari itu; memilih agenda membuka Ubah dengan agenda utuh', (t) => {
    tetapkanPertengahanTahun(t);
    const butir = butirAgenda(tgl(3, 10), tgl(3, 12));
    const layar = halamanTahun(dataTahun({ agenda: [butir] }));
    kisi(layar).onPilihHari(tgl(3, 11));
    assert.equal(dialogAgenda(layar), undefined);
    const hari = dialogHari(layar);
    assert.equal(hari.ymd, tgl(3, 11));
    assert.equal(hari.butir.length, 1);
    assert.equal(hari.butir[0].judul, 'Classmeeting');
    assert.equal(hari.labelTambah, 'Tambah agenda');
    hari.onPilih(hari.butir[0]);
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogAgenda(layar).agenda, butir);
    // Hapus memakai alur K-A yang sama: dialog tertutup, lalu konfirmasi (agenda lampau: dengan alasan).
    dialogAgenda(layar).onHapus(butir);
    assert.equal(dialogAgenda(layar), undefined);
    cariNama(layar.render(), 'DialogAlasanLampau').props.onKonfirmasi('dobel isi');
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: 'a1', alasan: 'dobel isi' }]);
  });

  it('dari daftar hari, Tambah membuka dialog Tambah pada hari itu, dan Tutup menutup tanpa dialog lain', () => {
    const layar = halamanTahun(dataTahun({ agenda: [butirAgenda(tgl(3, 10), tgl(3, 12))] }));
    kisi(layar).onPilihHari(tgl(3, 11));
    dialogHari(layar).onTambah();
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogAgenda(layar).agenda, null);
    assert.deepEqual(dialogAgenda(layar).awal, { tanggal_mulai: tgl(3, 11), tanggal_selesai: tgl(3, 11) });
    dialogAgenda(layar).onTutup();
    kisi(layar).onPilihHari(tgl(3, 11));
    dialogHari(layar).onTutup();
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogAgenda(layar), undefined);
  });

  it('hari libur nasional membuka daftar; memilihnya membuka detail terkunci, bukan Ubah', () => {
    const layar = halamanTahun(dataTahun({
      hari: [hariKalender(tgl(8, 17), { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Kemerdekaan' })],
    }));
    kisi(layar).onPilihHari(tgl(8, 17));
    const hari = dialogHari(layar);
    assert.equal(hari.butir[0].judul, 'Hari Kemerdekaan');
    assert.match(hari.butir[0].keterangan, /terkunci$/);
    hari.onPilih(hari.butir[0]);
    assert.equal(dialogAgenda(layar), undefined);
    assert.equal(dialogDetail(layar).batang.judul, 'Hari Kemerdekaan');
    dialogDetail(layar).onTetapMasuk(tgl(8, 17));
    assert.deepEqual(dialogAgenda(layar).awal, { jenis: 'TETAP_MASUK', tanggal_mulai: tgl(8, 17), tanggal_selesai: tgl(8, 17) });
  });

  it('beberapa agenda pada satu hari semuanya tampil di daftar hari', () => {
    const layar = halamanTahun(dataTahun({
      agenda: [
        butirAgenda(tgl(3, 10), tgl(3, 10)),
        butirAgenda(tgl(3, 10), tgl(3, 11), { id: 'a2', judul: '   ', sifat_hari: 'LIBUR' }),
      ],
    }));
    assert.equal(kisi(layar).hari[tgl(3, 10)].sifat, 'LIBUR');
    kisi(layar).onPilihHari(tgl(3, 10));
    assert.deepEqual(dialogHari(layar).butir.map((b) => b.judul), ['Classmeeting', 'Agenda tanpa judul']);
  });

  it('tombol Tambah Agenda memakai dialog di Tahun (hari ini bila di tahun tampil, selain itu 1 Januari)', () => {
    const layar = halamanTahun();
    cariNama(layar.render(), 'AddButton').props.onClick();
    assert.deepEqual(dialogAgenda(layar).awal, { tanggal_mulai: hariIni, tanggal_selesai: hariIni });
    dialogAgenda(layar).onTutup();
    toolbar(layar).onBerikutnya();
    cariNama(layar.render(), 'AddButton').props.onClick();
    assert.deepEqual(dialogAgenda(layar).awal, { tanggal_mulai: `${TAHUN + 1}-01-01`, tanggal_selesai: `${TAHUN + 1}-01-01` });
  });

  it('hasil belum pasti mengunci kisi: klik hari tidak membuka apa pun dan kisi diberi tahu', () => {
    const penyimpan = m.kunci.penyimpanKunciHasilTidakPasti;
    penyimpan.pasang('agenda-akademik:7', { pesan: 'Koneksi terputus.' });
    try {
      const layar = halamanTahun(dataTahun({ agenda: [butirAgenda(tgl(3, 10), tgl(3, 12))] }));
      assert.equal(kisi(layar).terkunci, true);
      kisi(layar).onPilihHari(tgl(3, 11));
      kisi(layar).onPilihHari(tgl(6, 9));
      assert.equal(dialogHari(layar), undefined);
      assert.equal(dialogAgenda(layar), undefined);
      assert.ok(cariNama(layar.render(), 'PanelHasilTidakPasti'));
    } finally {
      penyimpan.bersihkan();
    }
  });

  it('saat mengirim, seluruh kisi terkunci dan klik hari tidak membuka dialog', () => {
    const layar = halamanTahun(dataTahun({ agenda: [butirAgenda(tgl(3, 10), tgl(3, 12))] }));
    layar.setKirim(true);
    layar.render();
    assert.equal(kisi(layar).terkunci, true);
    kisi(layar).onPilihHari(tgl(3, 11));
    kisi(layar).onPilihHari(tgl(6, 9));
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogAgenda(layar), undefined);
  });

  it('keadaan: memuat (kerangka), kosong (kisi tetap tampil), galat (Coba lagi), galat kalender saja (agenda tetap tampil)', () => {
    const memuat = halamanTahun({ data: undefined });
    assert.equal(kisi(memuat).memuat, true);
    assert.equal(kisi(memuat).galat, '');

    const kosong = halamanTahun(dataTahun());
    assert.equal(kisi(kosong).memuat, false);
    assert.deepEqual(kisi(kosong).hari, {});
    assert.ok(teksAlert(kosong).includes(`Belum ada agenda pada ${TAHUN}.`));

    const gagalAgenda = { data: undefined, isError: true, error: new Error('Data belum dapat dimuat.') };
    const galat = halamanTahun((opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: undefined, isError: true } : gagalAgenda));
    assert.equal(kisi(galat).galat, 'Data belum dapat dimuat.');
    kisi(galat).onCobaLagi();
    assert.deepEqual(galat.muatUlang.sort(), ['agenda-akademik', 'kalender-akademik']);

    const hanyaKalender = halamanTahun((opsi) => (
      opsi.queryKey[0] === 'kalender-akademik' ? { data: undefined, isError: true } : { data: [butirAgenda(tgl(3, 10), tgl(3, 10))] }
    ));
    assert.equal(kisi(hanyaKalender).galat, '');
    assert.equal(kisi(hanyaKalender).memuat, false);
    assert.equal(Object.keys(kisi(hanyaKalender).hari).length, 1);
    const banner = cariSemua(hanyaKalender.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning');
    assert.equal(banner.length, 1);
    assert.match(teksPohon(banner[0]), /Libur nasional dan pemeriksaan pola mingguan belum dapat dimuat/);
  });

  it('simpan agenda yang jatuh di tahun lain memindahkan tampilan ke tahun mulainya', () => {
    const layar = halamanTahun();
    kisi(layar).onPilihHari(tgl(6, 9));
    const sesiKunci = m.kunci.penyimpanKunciHasilTidakPasti.sesi();
    const badan = { jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Tahun depan', tanggal_mulai: `${TAHUN + 1}-02-03`, tanggal_selesai: `${TAHUN + 1}-02-03` };
    layar.opsiMutasi.at(-1).onSuccess({ pesan: 'Agenda ditambahkan.', data: null, dampak: null }, { aksi: 'tambah', badan }, { sesiKunci });
    assert.equal(toolbar(layar).label, String(TAHUN + 1));
    assert.equal(toolbar(layar).tampilan, 'tahun');
    assert.equal(dialogAgenda(layar), undefined);
  });
});

describe('tampilan Tahun: fokus kembali ke pemicu', () => {
  const TAHUN = Number(hariIni.slice(0, 4));
  const tgl = (bulan, hari) => `${TAHUN}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`;
  const butir = {
    id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Classmeeting', keterangan: null,
    tanggal_mulai: tgl(3, 10), tanggal_selesai: tgl(3, 12), diperbarui_pada: '2026-12-01T00:00:00.000Z',
  };
  const kueri = (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: { hari: [], peringatan: [] } } : { data: [butir] });
  const tombolHari = () => ({
    tagName: 'BUTTON', isConnected: true, fokus: 0, closest: () => null, focus() { this.fokus += 1; },
  });
  const tunggu = () => new Promise((r) => { setTimeout(r, 10); });

  async function denganTombol(jalankan) {
    const tombol = tombolHari();
    globalThis.document = { activeElement: tombol };
    try {
      const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueri);
      cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tahun');
      layar.render();
      await jalankan(layar, tombol);
    } finally {
      delete globalThis.document;
      // Jalur gagal mencatat hasil belum pasti di penyimpan global; dibersihkan agar uji berikutnya tidak terkunci.
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    }
  }
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const dialogAgenda = (layar) => cariNama(layar.render(), 'DialogAgenda')?.props;
  const dialogHari = (layar) => cariNama(layar.render(), 'DialogHariTahun')?.props;
  const gagal = (layar, galat, isi) => layar.opsiMutasi.at(-1).onError(
    galat, isi, { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
  );

  it('tutup daftar hari mengembalikan fokus ke tombol hari', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(3, 11));
      dialogHari(layar).onTutup();
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });

  it('dari daftar hari ke dialog agenda lalu Batal: fokus tetap kembali ke tombol hari semula', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(3, 11));
      const hari = dialogHari(layar);
      hari.onPilih(hari.butir[0]);
      assert.ok(dialogAgenda(layar));
      dialogAgenda(layar).onTutup();
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });

  it('tutup dialog Tambah dari hari kosong mengembalikan fokus ke tombol hari', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(6, 9));
      dialogAgenda(layar).onTutup();
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });

  it('jalur gagal: hasil belum pasti menutup dialog dan fokus kembali ke tombol hari', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(6, 9));
      gagal(layar, new Error('Network Error'), { aksi: 'tambah', badan: {} });
      assert.equal(dialogAgenda(layar), undefined);
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });

  it('jalur gagal: hapus yang ditolak server menutup konfirmasi dan fokus kembali; simpan gagal biasa tetap di dialog', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(3, 11));
      const hari = dialogHari(layar);
      hari.onPilih(hari.butir[0]);
      gagal(layar, { response: { status: 400, data: { msg: 'Judul bentrok' } } }, { aksi: 'ubah', id: 'a1', badan: {} });
      assert.ok(dialogAgenda(layar));
      assert.equal(dialogAgenda(layar).galat, 'Judul bentrok');
      await tunggu();
      assert.equal(tombol.fokus, 0);
      dialogAgenda(layar).onHapus(butir);
      gagal(layar, { response: { status: 400, data: { msg: 'Tidak dapat dihapus' } } }, { aksi: 'hapus', id: 'a1' });
      assert.equal(cariNama(layar.render(), 'DialogAlasanLampau'), null);
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });

  it('simpan berhasil mengembalikan fokus ke tombol hari', async () => {
    await denganTombol(async (layar, tombol) => {
      kisi(layar).onPilihHari(tgl(6, 9));
      const badan = { jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat', tanggal_mulai: tgl(6, 9), tanggal_selesai: tgl(6, 9) };
      layar.opsiMutasi.at(-1).onSuccess(
        { pesan: 'Agenda ditambahkan.', data: null, dampak: null }, { aksi: 'tambah', badan },
        { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
      );
      await tunggu();
      assert.equal(tombol.fokus, 1);
    });
  });
});

describe('tampilan Tahun: kueri nyata (QueryClient dan QueryObserver, bukan tiruan)', () => {
  // Dua observer berkunci sama berbagi satu Query dan queryFn terakhir menang, jadi kesalahan kunci hanya tampak di sini.
  // Halaman memanggil tepat dua useQuery per render (agenda lalu kalender); urutannya menentukan pengamat.
  const TAHUN = Number(hariIni.slice(0, 4));
  const tunggu = async (klien) => {
    for (let i = 0; i < 200 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  };
  const sesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });

  function pasangNyata() {
    const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const pengamat = new Map();
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [] }, {
      queryClient: klien,
      useQuery: (opsi) => {
        const [n] = opsi.queryKey;
        if (n === 'sasaran-agenda') return { data: { tingkat: [] }, refetch: () => {} };
        if (!pengamat.has(n)) {
          pengamat.set(n, new QueryObserver(klien, opsi));
          pengamat.get(n).subscribe(() => {});
        } else {
          pengamat.get(n).setOptions(opsi);
        }
        return pengamat.get(n).getCurrentResult();
      },
    });
    return { klien, layar, bongkar: () => pengamat.forEach((p) => p.destroy()) };
  }
  const toolbar = (layar) => cariNama(layar.render(), 'ToolbarKalender').props;
  const panggilan = () => globalThis.__panggilan.map((p) => `${p.jalur.split('/').pop()}:${p.dari}..${p.sampai}`).sort();
  const tahunPenuh = (jenis) => `${jenis}:${TAHUN}-01-01..${TAHUN}-12-31`;
  const kisiBulan = (jenis, bulan) => { const r = rentangKisi(bulan); return `${jenis}:${r.dari}..${r.sampai}`; };
  const mulaiCatat = async (klien, layar) => { layar.render(); await tunggu(klien); layar.render(); globalThis.__panggilan = []; };

  it('Tahun memuat satu pasang panggilan setahun; invalidasi dan muat ulang selalu membawa rentang yang benar', async () => {
    globalThis.__panggilan = [];
    const { klien, layar, bongkar } = pasangNyata();
    try {
      toolbar(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      // Bulan lebih dulu memuat kisinya (dua panggilan), lalu Tahun memuat setahun (dua panggilan): tidak per bulan atau per hari.
      assert.deepEqual(panggilan().filter((p) => p.includes('-01-01..') && p.includes('-12-31')), [tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik')]);
      assert.equal(panggilan().length, 4);

      await mulaiCatat(klien, layar);
      await klien.invalidateQueries({ queryKey: kunciAgendaAdmin(7) });
      await klien.invalidateQueries({ queryKey: kunciKalenderAdmin(7) });
      await tunggu(klien);
      assert.deepEqual(panggilan(), [tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik')]);

      await mulaiCatat(klien, layar);
      await klien.refetchQueries({ queryKey: kunciAgendaAdmin(7), type: 'active' });
      await klien.refetchQueries({ queryKey: kunciKalenderAdmin(7), type: 'active' });
      await tunggu(klien);
      assert.deepEqual(panggilan(), [tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik')]);

      // Semua yang ada di cache (kisi Bulan dan Tahun): tiap kunci memanggil dengan rentangnya sendiri, tidak tertukar.
      await mulaiCatat(klien, layar);
      await klien.refetchQueries({ queryKey: kunciAgendaAdmin(7) });
      await klien.refetchQueries({ queryKey: kunciKalenderAdmin(7) });
      await tunggu(klien);
      const bulan = hariIni.slice(0, 7);
      assert.deepEqual(panggilan(), [
        tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik'),
        kisiBulan('agenda-akademik', bulan), kisiBulan('kalender-akademik', bulan),
      ].sort());
    } finally {
      bongkar();
    }
  });

  it('simpan berhasil dari tampilan Tahun menyegarkan kueri Tahun lewat useSimpanTerkunci (kunci per tahun terjangkau)', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      toolbar(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      await mulaiCatat(klien, layar);
      const badan = { jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat', tanggal_mulai: `${TAHUN}-06-09`, tanggal_selesai: `${TAHUN}-06-09` };
      layar.opsiMutasi.at(-1).onSuccess({ pesan: 'Agenda ditambahkan.', data: null, dampak: null }, { aksi: 'tambah', badan }, sesi());
      await tunggu(klien);
      assert.deepEqual(panggilan(), [tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik')]);
    } finally {
      bongkar();
    }
  });

  it('simpan dari tampilan Bulan membuat Tahun usang: pindah ke Tahun memuat ulang dengan rentang setahun', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      toolbar(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      toolbar(layar).onTampilan('bulan');
      layar.render();
      await tunggu(klien);
      layar.render();
      globalThis.__panggilan = [];
      const badan = { jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat', tanggal_mulai: `${hariIni}`, tanggal_selesai: `${hariIni}` };
      layar.opsiMutasi.at(-1).onSuccess({ pesan: 'Agenda ditambahkan.', data: null, dampak: null }, { aksi: 'tambah', badan }, sesi());
      await tunggu(klien);
      // Hanya kisi Bulan yang aktif disegarkan; Tahun menunggu di cache sebagai usang.
      assert.deepEqual(panggilan(), [kisiBulan('agenda-akademik', hariIni.slice(0, 7)), kisiBulan('kalender-akademik', hariIni.slice(0, 7))].sort());
      globalThis.__panggilan = [];
      toolbar(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      assert.deepEqual(panggilan(), [tahunPenuh('agenda-akademik'), tahunPenuh('kalender-akademik')]);
    } finally {
      bongkar();
    }
  });
});

describe('perbaikan hasil tinjauan K-C', () => {
  const TAHUN = Number(hariIni.slice(0, 4));
  const tgl = (b, h) => `${TAHUN}-${String(b).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
  const kueriData = (a = []) => (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: { hari: [], peringatan: [] } } : { data: a });
  const toolbar = (layar) => cariNama(layar.render(), 'ToolbarKalender').props;
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const keTahun = (layar) => { toolbar(layar).onTampilan('tahun'); layar.render(); return layar; };
  const teks = (layar) => cariSemua(layar.render(), (_el, n) => n === 'Typography').map((el) => teksPohon(el));

  it('klik judul kartu bulan memindahkan fokus ke judul tampilan Bulan, sekali saja', () => {
    const layar = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData()));
    const judul = { fokus: 0, focus() { this.fokus += 1; } };
    toolbar(layar).refJudul.current = judul;
    kisi(layar).onBukaBulan(`${TAHUN}-05`);
    layar.render();
    assert.equal(toolbar(layar).tampilan, 'bulan');
    assert.equal(judul.fokus, 1);
    // Render berikutnya dan perpindahan tampilan lewat segmen tidak memindahkan fokus lagi.
    layar.render();
    toolbar(layar).onBerikutnya();
    layar.render();
    toolbar(layar).onTampilan('tahun');
    layar.render();
    toolbar(layar).onTampilan('bulan');
    layar.render();
    toolbar(layar).onTampilan('tabel');
    layar.render();
    assert.equal(judul.fokus, 1);
  });

  it('perpindahan Tahun ke Bulan lewat segmen (bukan kartu) tidak memindahkan fokus', () => {
    const layar = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData()));
    const judul = { fokus: 0, focus() { this.fokus += 1; } };
    toolbar(layar).refJudul.current = judul;
    toolbar(layar).onTampilan('bulan');
    layar.render();
    assert.equal(judul.fokus, 0);
  });

  it('penangan dan nama hari KisiTahun stabil antar render; nama hari baru hanya bila data berganti', () => {
    let data = [];
    // Data stabil seperti hasil useQuery sungguhan: objek yang sama sampai server memberi jawaban baru.
    const kalender = { hari: [], peringatan: [] };
    const layar = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, (opsi) => (
      opsi.queryKey[0] === 'kalender-akademik' ? { data: kalender } : { data }
    )));
    const a = kisi(layar);
    cariNama(layar.render(), 'SearchButton'); // render ulang tanpa perubahan data
    const b = kisi(layar);
    assert.equal(b.onPilihHari, a.onPilihHari);
    assert.equal(b.onBukaBulan, a.onBukaBulan);
    assert.equal(b.namaHari, a.namaHari);
    assert.equal(b.hari, a.hari);
    // Membuka dan menutup dialog (perubahan state halaman) tidak mengganti prop kartu.
    b.onPilihHari(tgl(6, 9));
    const c = kisi(layar);
    assert.equal(c.onPilihHari, a.onPilihHari);
    assert.equal(c.namaHari, a.namaHari);
    // Kontrol positif: data baru menghasilkan peta dan nama hari baru.
    data = [{ id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Rapat', tanggal_mulai: tgl(3, 10), tanggal_selesai: tgl(3, 10), diperbarui_pada: 'x' }];
    const d = kisi(layar);
    assert.notEqual(d.namaHari, a.namaHari);
    assert.equal(d.namaHari(tgl(3, 10)).endsWith(', 1 agenda'), true);
  });

  it('penangan stabil tetap memakai keadaan terbaru: terkunci sesudah render pertama menolak klik hari', () => {
    const layar = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData()));
    const pilih = kisi(layar).onPilihHari;
    layar.setKirim(true);
    layar.render();
    pilih(tgl(6, 9));
    assert.equal(cariNama(layar.render(), 'DialogAgenda'), null);
    layar.setKirim(false);
    layar.render();
    pilih(tgl(6, 9));
    assert.ok(cariNama(layar.render(), 'DialogAgenda'));
  });

  it('galat memuat tanpa pesan memakai pesan baku di Bulan, Tahun, dan Tabel', () => {
    const gagal = { data: undefined, isError: true, error: undefined };
    const bulan = pasang(m.daftar.DaftarAgenda, { userId: 7 }, gagal);
    assert.equal(cariNama(bulan.render(), 'KalenderAgenda').props.galat, PESAN_MUAT_GAGAL);
    assert.equal(kisi(keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, gagal))).galat, PESAN_MUAT_GAGAL);
    const tabel = pasang(m.daftar.DaftarAgenda, { userId: 7 }, gagal);
    toolbar(tabel).onTampilan('tabel');
    assert.equal(cariNama(tabel.render(), 'AgendaTable').props.errorMessage, PESAN_MUAT_GAGAL);
    // Kontrol positif: pesan dari server tetap dipakai.
    const server = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { ...gagal, error: new Error('Rentang tidak sah') });
    assert.equal(cariNama(server.render(), 'KalenderAgenda').props.galat, 'Rentang tidak sah');
  });

  it('teks kosong Bulan dan Tahun tidak tampil selama kalender masih memuat, dan tampil sesudahnya', () => {
    const memuat = (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: undefined } : { data: [] });
    const bulan = pasang(m.daftar.DaftarAgenda, { userId: 7 }, memuat);
    assert.ok(!teks(bulan).some((t) => t.startsWith('Belum ada agenda pada')));
    const tahun = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, memuat));
    assert.ok(!teks(tahun).some((t) => t.startsWith('Belum ada agenda pada')));
    const selesai = keTahun(pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData()));
    assert.ok(teks(selesai).includes(`Belum ada agenda pada ${TAHUN}.`));
    assert.ok(teks(pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData())).some((t) => t.startsWith('Belum ada agenda pada')));
  });

  it('KalenderAgenda ikut terkunci saat mengirim, dan ikon tambah tidak dibacakan', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData());
    assert.equal(cariNama(layar.render(), 'KalenderAgenda').props.terkunci, false);
    layar.setKirim(true);
    assert.equal(cariNama(layar.render(), 'KalenderAgenda').props.terkunci, true);
    assert.equal(cariNama(layar.render(), 'IconPlus').props['aria-hidden'], 'true');
  });

  it('tampilan Tabel tetap menyaring dan mengurutkan daftar menurut judul', () => {
    const baris = (id, judul, mulai) => ({
      id, jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul, tanggal_mulai: mulai, tanggal_selesai: mulai, diperbarui_pada: 'x',
    });
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueriData([baris('b', 'Rapat guru', tgl(5, 2)), baris('a', 'Classmeeting', tgl(3, 1))]));
    toolbar(layar).onTampilan('tabel');
    assert.deepEqual(cariNama(layar.render(), 'AgendaTable').props.agenda.map((x) => x.id), ['a', 'b']);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'rapat' } });
    assert.deepEqual(cariNama(layar.render(), 'AgendaTable').props.agenda.map((x) => x.id), ['b']);
  });
});

describe('perbaikan hasil tinjauan fondasi (PF-A): agenda', () => {
  const sesi = () => m.kunci.penyimpanKunciHasilTidakPasti.sesi();
  const bersihkan = () => m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  const tunggu = () => new Promise((r) => { setTimeout(r, 10); });
  const slot = (mulai) => ({ tanggal_mulai: mulai, tanggal_selesai: mulai });
  const kalenderProps = (layar) => cariNama(layar.render(), 'KalenderAgenda').props;
  const dialogAgenda = (layar) => cariNama(layar.render(), 'DialogAgenda')?.props;
  const panel = (layar) => cariNama(layar.render(), 'PanelHasilTidakPasti').props;
  const tabelProps = (layar) => cariNama(layar.render(), 'AgendaTable').props;
  const respons = (status, data) => ({ response: { status, data } });
  const gagal = (layar, galat, isi) => layar.opsiMutasi.at(-1).onError(galat, isi, { sesiKunci: sesi() });
  const jauh = geserHari(hariIni, 10);
  const tombolFokus = (dalamDialog = false) => ({
    tagName: 'BUTTON', isConnected: true, fokus: 0, closest: () => (dalamDialog ? {} : null), focus() { this.fokus += 1; },
  });

  describe('temuan 1: 503 KALENDER_SIBUK', () => {
    const sibuk = respons(503, { message: 'x', msg: 'Kalender sedang sibuk. Coba lagi sebentar lagi.', kode: 'KALENDER_SIBUK' });

    it('dialog tetap terbuka dengan pesan server, layar tidak terkunci, dan simpan dapat dicoba lagi', () => {
      try {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
        kalenderProps(layar).onTambah(slot(jauh));
        const permintaan = { aksi: 'tambah', badan: { ...slot(jauh), judul: 'Rapat' } };
        dialogAgenda(layar).onSimpan(permintaan);
        assert.equal(layar.kiriman.length, 1);
        gagal(layar, sibuk, permintaan);
        assert.ok(dialogAgenda(layar), 'dialog tidak ditutup');
        assert.equal(dialogAgenda(layar).galat, 'Kalender sedang sibuk. Coba lagi sebentar lagi.');
        assert.equal(dialogAgenda(layar).terkunci, false);
        assert.equal(panel(layar).entri ?? null, null, 'tidak ada PanelHasilTidakPasti');
        assert.equal(kalenderProps(layar).terkunci, false);
        assert.equal(cariNama(layar.render(), 'AddButton').props.disabled, false);
        // Dicoba lagi: tombol Simpan mengirim permintaan kedua.
        layar.opsiMutasi.at(-1).onSettled();
        dialogAgenda(layar).onSimpan(permintaan);
        assert.equal(layar.kiriman.length, 2);
      } finally {
        bersihkan();
      }
    });

    it('kontrol positif: 503 tanpa kode pasti tetap hasil belum pasti (dialog tertutup, layar terkunci, kirim ditahan)', () => {
      try {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
        kalenderProps(layar).onTambah(slot(jauh));
        const permintaan = { aksi: 'tambah', badan: { ...slot(jauh), judul: 'Rapat' } };
        dialogAgenda(layar).onSimpan(permintaan);
        gagal(layar, respons(503, { msg: 'Layanan tidak tersedia' }), permintaan);
        assert.equal(dialogAgenda(layar), undefined);
        assert.ok(panel(layar).entri);
        assert.equal(kalenderProps(layar).terkunci, true);
        assert.equal(cariNama(layar.render(), 'AddButton').props.disabled, true);
      } finally {
        bersihkan();
      }
    });
  });

  describe('temuan 2: tambah dan ubah dari Tabel lewat dialog', () => {
    const butir = agenda(jauh);
    const dengan = (jalankan) => {
      const navigasi = [];
      const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] }, { navigate: (tujuan) => navigasi.push(tujuan) });
      keTabel(layar);
      jalankan(layar, navigasi);
    };

    it('tombol Tambah Agenda di Tabel membuka dialog Tambah, tanpa pindah halaman', () => {
      dengan((layar, navigasi) => {
        cariNama(layar.render(), 'AddButton').props.onClick();
        assert.ok(dialogAgenda(layar));
        assert.equal(dialogAgenda(layar).agenda, null);
        assert.deepEqual(dialogAgenda(layar).awal, { tanggal_mulai: hariIni, tanggal_selesai: hariIni });
        assert.deepEqual(navigasi, []);
      });
    });

    it('aksi Edit baris membuka dialog dengan objek baris (diperbarui_pada ada), tanpa kueri tambahan atau pindah halaman', () => {
      dengan((layar, navigasi) => {
        const kunciKueri = () => [...new Set(layar.opsiKueri.map((o) => JSON.stringify(o.queryKey)))].sort();
        layar.render();
        const sebelum = kunciKueri();
        tabelProps(layar).handleEdit(butir);
        assert.equal(dialogAgenda(layar).agenda, butir);
        assert.equal(dialogAgenda(layar).agenda.diperbarui_pada, '2026-12-01T00:00:00.000Z');
        assert.deepEqual(navigasi, []);
        // Tidak ada kueri baru (mis. satu agenda) sesudah dialog terbuka.
        assert.deepEqual(kunciKueri(), sebelum);
        assert.ok(kunciKueri().every((k) => !k.includes('satu')));
      });
    });

    it('Simpan dari dialog Ubah di Tabel mengirim aksi ubah dengan id dan diperbarui_pada', () => {
      dengan((layar) => {
        tabelProps(layar).handleEdit(butir);
        const badan = { ...slot(jauh), judul: 'Libur sekolah', diperbarui_pada: butir.diperbarui_pada };
        dialogAgenda(layar).onSimpan({ aksi: 'ubah', id: butir.id, badan });
        assert.deepEqual(layar.kiriman, [{ aksi: 'ubah', id: 'a1', badan }]);
      });
    });

    it('terkunci atau sedang mengirim: Edit dan Tambah dari Tabel tidak membuka dialog', () => {
      dengan((layar) => {
        layar.setKirim(true);
        tabelProps(layar).handleEdit(butir);
        cariNama(layar.render(), 'AddButton').props.onClick();
        assert.equal(dialogAgenda(layar), undefined);
      });
    });
  });

  describe('temuan 3: fokus saat 409 hapus dari Tabel', () => {
    const butir = agenda(jauh);
    const konflik = respons(409, { kode: 'KONFIRMASI_LAMPAU_DIPERLUKAN', msg: 'Tanggal ini perlu alasan.' });
    async function denganTombol(jalankan, tombol = tombolFokus()) {
      globalThis.document = { activeElement: tombol };
      try {
        await jalankan(tombol);
      } finally {
        delete globalThis.document;
        bersihkan();
      }
    }

    it('409 sesudah konfirmasi hapus lalu dialog alasan ditutup: fokus kembali ke tombol Hapus di Tabel', async () => {
      await denganTombol(async (tombol) => {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
        keTabel(layar);
        tabelProps(layar).handleDelete(butir);
        assert.ok(cariNama(layar.render(), 'DialogKonfirmasi'));
        gagal(layar, konflik, { aksi: 'hapus', id: 'a1' });
        assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
        dialogAlasan(layar).props.onTutup();
        await tunggu();
        assert.equal(tombol.fokus, 1);
      });
    });

    it('alasan dikirim tetapi hapus ditolak: fokus kembali ke tombol Hapus di Tabel', async () => {
      await denganTombol(async (tombol) => {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
        keTabel(layar);
        tabelProps(layar).handleDelete(butir);
        gagal(layar, konflik, { aksi: 'hapus', id: 'a1' });
        gagal(layar, respons(400, { msg: 'Alasan tidak valid' }), { aksi: 'hapus', id: 'a1', alasan: 'salah' });
        assert.equal(dialogAlasan(layar), null);
        await tunggu();
        assert.equal(tombol.fokus, 1);
      });
    });

    it('hapus dari dalam dialog agenda mempertahankan pemicu asli (elemen di dalam dialog tidak menimpa)', async () => {
      const batang = tombolFokus();
      const dalamDialog = tombolFokus(true);
      await denganTombol(async () => {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [butir] });
        kalenderProps(layar).onPilihBatang({ terkunci: false, agenda: butir });
        globalThis.document.activeElement = dalamDialog;
        dialogAgenda(layar).onHapus(butir);
        cariNama(layar.render(), 'DialogKonfirmasi').props.onTutup();
        await tunggu();
        assert.equal(batang.fokus, 1);
        assert.equal(dalamDialog.fokus, 0);
      }, batang);
    });
  });

  describe('temuan 6 dan 7: judul kosong dan ikon dekoratif', () => {
    const kosong = { ...agenda(jauh), judul: null };
    const propsTabel = (agendaTabel) => ({
      agenda: agendaTabel, page: 0, rowsPerPage: 10, handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
      handleEdit: () => {}, handleDelete: () => {}, isLoading: false, onCobaLagi: () => {}, pesanKosong: 'kosong',
    });
    const render = (agendaTabel) => renderDangkal(m.tabel.default, propsTabel(agendaTabel)).render();

    it('tabel: judul null, spasi, atau kosong tampil sebagai nama cadangan, bukan "null", termasuk nama tombol aksi', () => {
      for (const judul of [null, '   ', '']) {
        const pohon = render([{ ...kosong, judul }]);
        const tombol = cariSemua(pohon, (_el, n) => n === 'IconButton').map((el) => el.props['aria-label']);
        assert.deepEqual(tombol, ['Edit Agenda tanpa judul', 'Hapus Agenda tanpa judul']);
        const sel = cariSemua(pohon, (_el, n) => n === 'Typography').map(teksPohon);
        assert.ok(sel.includes('Agenda tanpa judul'), 'sel judul memakai cadangan');
        assert.ok(!sel.some((t) => /null/i.test(t)), 'tidak ada teks "null" di tabel');
      }
      // Kontrol positif: judul berisi dipakai apa adanya.
      const biasa = cariSemua(render([{ ...kosong, judul: 'Ujian akhir' }]), (_el, n) => n === 'IconButton').map((el) => el.props['aria-label']);
      assert.deepEqual(biasa, ['Edit Ujian akhir', 'Hapus Ujian akhir']);
    });

    it('tabel: tombol Edit memanggil handleEdit dengan objek baris, bukan id', () => {
      const diterima = [];
      const pohon = renderDangkal(m.tabel.default, { ...propsTabel([kosong]), handleEdit: (x) => diterima.push(x) }).render();
      cariSemua(pohon, (_el, n) => n === 'IconButton')[0].props.onClick();
      assert.deepEqual(diterima, [kosong]);
    });

    it('tabel: ikon Edit dan Hapus dekoratif (aria-hidden)', () => {
      const pohon = render([kosong]);
      for (const nama of ['IconEdit', 'IconTrash']) {
        const ikon = cariNama(pohon, nama);
        assert.ok(ikon, nama);
        assert.equal(ikon.props['aria-hidden'], 'true', nama);
      }
    });

    it('pencarian tabel: kata "null" tidak mencocokkan judul null; judul berisi tetap tercari (kontrol positif)', () => {
      const berisi = { ...agenda(jauh), id: 'a2', judul: 'Rapat orang tua' };
      const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [kosong, berisi] });
      keTabel(layar);
      assert.equal(tabelProps(layar).agenda.length, 2);
      cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'null' } });
      assert.equal(tabelProps(layar).agenda.length, 0);
      cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'rapat' } });
      assert.deepEqual(tabelProps(layar).agenda.map((a) => a.id), ['a2']);
      cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tanpa judul' } });
      assert.equal(tabelProps(layar).agenda.length, 0, 'cadangan bukan bahan pencarian, hanya tampilan');
    });

    it('dialog hapus memakai nama cadangan untuk judul null, dan judul berisi apa adanya', () => {
      const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [kosong] });
      keTabel(layar);
      tabelProps(layar).handleDelete(kosong);
      assert.match(cariNama(layar.render(), 'DialogKonfirmasi').props.isi, /^Agenda tanpa judul\. Sesudah dihapus/);
      assert.doesNotMatch(cariNama(layar.render(), 'DialogKonfirmasi').props.isi, /null/);
      const berisi = { ...kosong, judul: 'Classmeeting' };
      const lain = pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [berisi] });
      keTabel(lain);
      tabelProps(lain).handleDelete(berisi);
      assert.match(cariNama(lain.render(), 'DialogKonfirmasi').props.isi, /^Classmeeting\. Sesudah dihapus/);
    });
  });

  describe('temuan 11: fokus bertumpuk dengan activeElement di dalam dialog', () => {
    // Tampilan Tahun hanya memuat tahun berjalan: hari ini + 10 sudah masuk tahun berikutnya mulai 22 Desember.
    const tglTahun = `${hariIni.slice(0, 4)}-03-10`;
    const butir = agenda(tglTahun);
    const kueri = (opsi) => (opsi.queryKey[0] === 'kalender-akademik' ? { data: { hari: [], peringatan: [] } } : { data: [butir] });

    it('daftar hari lalu dialog agenda lalu Batal: fokus ke tombol hari, bukan ke tombol di dalam dialog', async () => {
      const hari = tombolFokus();
      const dalamDialog = tombolFokus(true);
      globalThis.document = { activeElement: hari };
      try {
        const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 }, kueri);
        cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tahun');
        cariNama(layar.render(), 'KisiTahun').props.onPilihHari(tglTahun);
        const daftarHari = cariNama(layar.render(), 'DialogHariTahun').props;
        // Fokus pindah ke dalam dialog daftar hari sebelum dialog agenda dibuka.
        globalThis.document.activeElement = dalamDialog;
        daftarHari.onPilih(daftarHari.butir[0]);
        assert.ok(dialogAgenda(layar));
        dialogAgenda(layar).onTutup();
        await tunggu();
        assert.equal(hari.fokus, 1);
        assert.equal(dalamDialog.fokus, 0);
      } finally {
        delete globalThis.document;
        bersihkan();
      }
    });
  });

  describe('temuan 12.2: titipan rute dibersihkan sesudah dibaca', () => {
    const lokasi = (state) => ({ pathname: '/dashboard/admin-sekolah/agenda-akademik', search: '', state });

    it('state titipan dibaca lalu diganti state null lewat navigate replace, sehingga F5 tidak menampilkan ulang banner', () => {
      const navigasi = [];
      const layar = pasang(
        m.daftar.DaftarAgenda,
        { userId: 7 },
        { data: [] },
        { location: lokasi({ hasil: { pesan: 'Agenda ditambahkan.', dampak: null } }), navigate: (...argumen) => navigasi.push(argumen) },
      );
      assert.deepEqual(navigasi, [['/dashboard/admin-sekolah/agenda-akademik', { replace: true, state: null }]]);
      assert.match(teksPohon(cariNama(layar.render(), 'Alert')), /Agenda ditambahkan\./);
    });

    it('tanpa titipan tidak ada navigasi (kontrol positif)', () => {
      const navigasi = [];
      pasang(m.daftar.DaftarAgenda, { userId: 7 }, { data: [] }, { location: lokasi(null), navigate: (...a) => navigasi.push(a) });
      assert.deepEqual(navigasi, []);
    });
  });
});
