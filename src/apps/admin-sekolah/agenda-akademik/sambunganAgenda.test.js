// Sambungan layar Agenda Akademik: apa yang terkirim, dan kapan alasan tanggal lampau diminta.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona, selisihHari } from '../../agenda-akademik/aturanAgenda.js';
import { rentangKisi } from './Kalender/susunKalender.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      form: 'src/apps/admin-sekolah/agenda-akademik/Form/AgendaForm.jsx',
      daftar: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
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
function pasang(komponen, props, kueri = { data: [] }) {
  const kiriman = [];
  const opsiKueri = [];
  const muatUlang = [];
  const opsiMutasi = [];
  let sedangKirim = false;
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { userId: 7 } },
    useQuery: (opsi) => {
      opsiKueri.push(opsi);
      const isi = typeof kueri === 'function' ? kueri(opsi) : kueri;
      return { isError: false, refetch: () => { muatUlang.push(opsi.queryKey[0]); }, ...isi };
    },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: (isi) => kiriman.push(isi), isPending: sedangKirim };
    },
  };
  const r = renderDangkal(komponen, props);
  return {
    kiriman,
    opsiKueri,
    muatUlang,
    opsiMutasi,
    render: () => r.render(),
    setKirim: (nilai) => { sedangKirim = nilai; },
  };
}
// Halaman terbuka di tampilan Bulan; uji tabel berpindah dulu lewat kontrol segmen, seperti pengguna.
const keTabel = (layar) => cariNama(layar.render(), 'ToolbarKalender').props.onTampilan('tabel');
const kirimForm = (layar) => cariSemua(layar.render(), (el) => el.props.component === 'form')[0]
  .props.onSubmit({ preventDefault: () => {} });
const dialogAlasan = (layar) => cariNama(layar.render(), 'DialogAlasanLampau');

describe('formulir agenda', () => {
  it('tanggal mendatang langsung terkirim dengan diperbarui_pada, tanpa konfirmasi lampau', () => {
    const layar = pasang(m.form.default, { userId: 7, agenda: agenda(geserHari(hariIni, 10)) });
    kirimForm(layar);
    assert.equal(dialogAlasan(layar), null);
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].aksi, 'ubah');
    assert.equal(layar.kiriman[0].badan.diperbarui_pada, '2026-12-01T00:00:00.000Z');
    assert.equal(layar.kiriman[0].alasan, undefined);
  });

  it('tanggal lampau ditahan sampai alasan dikonfirmasi', () => {
    const layar = pasang(m.form.default, { userId: 7, agenda: agenda(geserHari(hariIni, -3)) });
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    dialogAlasan(layar).props.onKonfirmasi('salah tanggal');
    assert.equal(layar.kiriman.length, 1);
    assert.equal(layar.kiriman[0].alasan, 'salah tanggal');
  });

  it('isian belum lengkap tidak mengirim apa pun', () => {
    const layar = pasang(m.form.default, { userId: 7 });
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    assert.equal(dialogAlasan(layar), null);
  });
});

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

  it('kontrol segmen menolak Tahun dan menerima Tabel', () => {
    const layar = pasang(m.daftar.DaftarAgenda, { userId: 7 });
    const { onTampilan } = cariNama(layar.render(), 'ToolbarKalender').props;
    onTampilan('tahun');
    assert.equal(cariNama(layar.render(), 'ToolbarKalender').props.tampilan, 'bulan');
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

  it('Tetap masuk lebih dari satu tanggal ditolak oleh aturan yang sama dengan halaman form', () => {
    const d = buka(null, { jenis: 'TETAP_MASUK', tanggal_mulai: '2026-12-24', tanggal_selesai: '2026-12-26' });
    d.isian().onUbahBidang('judul')('Tetap masuk');
    d.ajukan();
    assert.equal(d.kirim.length, 0);
    assert.match(d.isian().galatBidang.tanggal_selesai, /satu tanggal/);
  });
});
