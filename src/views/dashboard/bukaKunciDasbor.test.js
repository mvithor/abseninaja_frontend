// Sambungan Minta buka kunci pada Dashboard guru (kartu Perlu ditindaklanjuti): tombol hanya bila server memuat
// `permintaan_buka_kunci`, mengikuti perilaku halaman Perangkat Ajar, dan memakai dialog yang sama.
// Juga tag Terlambat pada baris yang sama, dari penanda `terlambat` server.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/dashboard/GuruSekolah.jsx',
    kartu: 'src/apps/guru-sekolah/dasbor/KartuPerangkatDasbor.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: () => Promise.resolve({ data: {} }) };',
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
      'usePresensiDasbor$': 'export default function usePresensiDasbor() { return globalThis.__uji.presensi; }',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
    },
  });
});

const LEWAT = new Date(Date.now() - 86400_000).toISOString();
const NANTI = new Date(Date.now() + 3 * 86400_000).toISOString();
const dok = (lain = {}) => ({
  id: 'd-cp', jenis: { kode: 'cp', label: 'Capaian Pembelajaran' }, status: 'belum_unggah', terkunci: true, kunci_dibuka: null,
  draf: null, deadline: LEWAT, permintaan_buka_kunci: null, ...lain,
});
const tanpaPenanda = (lain) => { const d = dok(lain); delete d.permintaan_buka_kunci; return d; };
const minta = (status, lain = {}) => ({ id: 'p-1', status, alasan: 'Berkas selesai', catatan_keputusan: null, ditutup_sistem: null, ...lain });
const penugasan = (...dokumen) => ({ id: 1, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen });

const kartu = (dokumen, lain = {}) => {
  globalThis.__uji = {};
  const panggil = { minta: [], unggah: [] };
  const p = penugasan(dokumen);
  let pohon;
  const d = renderDangkal(() => {
    pohon = m.kartu.KartuTindak({
      penugasanList: [p], zona: 'Asia/Jakarta', hariIni: new Date().toISOString().slice(0, 10), now: new Date(),
      onUnggah: (...a) => panggil.unggah.push(a), onMinta: (...a) => panggil.minta.push(a), ...lain,
    });
    return pohon;
  });
  d.bongkar();
  const tombol = cariSemua(pohon, (e) => e.type === 'button' && e.props.className === 'bt');
  const tag = cariSemua(pohon, (_e, n) => n === 'TagGuru').map((t) => t.props);
  const catatan = cariSemua(pohon, (e) => e.type === 'small' && e.props.className === 'cat').map(teksPohon);
  return { p, panggil, tombol, teksTombol: tombol.map(teksPohon), tag, teksTag: tag.map((t) => t.teks), catatan };
};

describe('kartu Perlu ditindaklanjuti: minta buka kunci', () => {
  it('terkunci dan boleh diminta: satu tombol berkelas bt yang memanggil induk dengan penugasan dan dokumen itu', () => {
    const r = kartu(dok());
    assert.deepEqual(r.teksTombol, ['Minta buka kunci']);
    assert.equal(r.tombol[0].props.type, 'button');
    r.tombol[0].props.onClick();
    assert.equal(r.panggil.minta[0][0], r.p);
    assert.equal(r.panggil.minta[0][1].id, 'd-cp');
    assert.equal(r.panggil.unggah.length, 0);
    assert.deepEqual(r.teksTag, ['Terkunci']);
  });

  it('menunggu keputusan: tag "Permintaan dikirim" seperti Perangkat Ajar, tanpa tombol', () => {
    const r = kartu(dok({ permintaan_buka_kunci: minta('MENUNGGU') }));
    assert.deepEqual(r.teksTombol, []);
    assert.deepEqual(r.teksTag, ['Terkunci', 'Permintaan dikirim']);
    assert.equal(r.tag[1].ikon, 'snd');
    assert.equal(r.tag[1].nada, undefined);
    assert.deepEqual(r.catatan, []);
  });

  it('ditolak: keterangan Waka tampil dan boleh meminta lagi', () => {
    const r = kartu(dok({ permintaan_buka_kunci: minta('DITOLAK', { catatan_keputusan: 'Belum bisa' }) }));
    assert.deepEqual(r.catatan, ['Permintaan ditolak. Catatan Waka: Belum bisa']);
    assert.deepEqual(r.teksTombol, ['Minta buka kunci']);
  });

  it('ditutup sistem: keterangan tampil dan boleh meminta lagi', () => {
    const r = kartu(dok({ permintaan_buka_kunci: minta('DIBATALKAN', { ditutup_sistem: 'KELAS_BERUBAH' }) }));
    assert.match(r.catatan[0], /ditutup karena pengampu atau kelas berubah/);
    assert.deepEqual(r.teksTombol, ['Minta buka kunci']);
  });

  it('server tanpa K11: hanya tag Terkunci, tanpa tombol dan keterangan', () => {
    const r = kartu(tanpaPenanda());
    assert.deepEqual(r.teksTombol, []);
    assert.deepEqual(r.teksTag, ['Terkunci']);
    assert.deepEqual(r.catatan, []);
  });

  it('semester arsip: tanpa tombol dan tanpa keterangan hasil', () => {
    const r = kartu(dok({ permintaan_buka_kunci: minta('DITOLAK') }), { arsip: true });
    assert.deepEqual(r.teksTombol, []);
    assert.deepEqual(r.catatan, []);
  });

  it('tidak terkunci: tombol tetap Unggah', () => {
    const r = kartu(dok({ terkunci: false, deadline: NANTI }));
    assert.deepEqual(r.teksTombol, ['Unggah']);
  });

  it('semester arsip: dokumen yang tidak terkunci tanpa tombol Unggah atau Perbaiki', () => {
    ['belum_unggah', 'perlu_revisi'].forEach((status) => {
      const r = kartu(dok({ status, terkunci: false, deadline: NANTI }), { arsip: true });
      assert.deepEqual(r.teksTombol, [], status);
    });
  });
});

describe('kartu Perlu ditindaklanjuti: tag Terlambat', () => {
  it('penanda server terlambat: tag Terlambat berikon clk tanpa nada, sesudah status (rancangan gDocTag)', () => {
    const r = kartu(dok({ terkunci: false, status: 'perlu_revisi', terlambat: true }));
    assert.deepEqual(r.teksTag, ['Perlu Revisi', 'Terlambat']);
    assert.equal(r.tag[1].ikon, 'clk');
    assert.equal(r.tag[1].nada, undefined);
  });

  it('urutan dengan permintaan menunggu: status, Terlambat, Permintaan dikirim', () => {
    const r = kartu(dok({ terlambat: true, permintaan_buka_kunci: minta('MENUNGGU') }));
    assert.deepEqual(r.teksTag, ['Terkunci', 'Terlambat', 'Permintaan dikirim']);
  });

  it('server tanpa K11 tetap menampilkan Terlambat', () => {
    assert.deepEqual(kartu(tanpaPenanda({ terlambat: true })).teksTag, ['Terkunci', 'Terlambat']);
  });

  it('tanpa penanda server tidak ada tag, walau tenggat sudah lewat (tidak dihitung di layar)', () => {
    assert.deepEqual(kartu(dok({ terlambat: false })).teksTag, ['Terkunci']);
    assert.deepEqual(kartu(dok()).teksTag, ['Terkunci']);
  });
});

describe('Dashboard guru: dialog minta buka kunci', () => {
  const SEMESTER = {
    options: [{ id: 's-1', label: 'Ganjil', is_aktif: true }], semesterId: 's-1', semesterTerpilih: { id: 's-1', label: 'Ganjil', is_aktif: true },
    isArsip: false, isLoading: false, isError: false, error: null, refetch: () => {}, setSemesterId: () => {},
  };
  const render = (semester = SEMESTER) => {
    const p = penugasan(dok());
    const kueri = { isPending: false, isError: false, data: [], refetch: () => {} };
    globalThis.__uji = {
      semester,
      perangkat: { penugasanList: [p], isLoading: false, isError: false, refetch: () => {}, dataUpdatedAt: 1 },
      presensi: { fiturMati: false, hariIni: {}, riwayat: {}, data: {}, zona: 'Asia/Jakarta' },
      useQuery: () => kueri,
      state: { user: { userId: 7, name: 'Sri Wahyuni' } },
      navigate: () => {},
    };
    let pohon;
    const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
    const cari = (nama) => cariSemua(pohon, (_e, n) => n === nama)[0]?.props;
    const info = () => cariSemua(pohon, (e) => e.props?.role === 'status').map(teksPohon);
    return { p, cari, dangkal, info };
  };

  it('tombol pada kartu membuka dialog yang sama dengan Perangkat Ajar; batal menutupnya', () => {
    const r = render();
    assert.equal(r.cari('DialogMintaBukaKunci'), undefined);
    r.cari('KartuTindak').onMinta(r.p, r.p.dokumen[0]);
    r.dangkal.render();
    const dialog = r.cari('DialogMintaBukaKunci');
    assert.equal(dialog.target.dokumen.id, 'd-cp');
    assert.equal(dialog.target.penugasan, r.p);
    assert.equal(dialog.timezone, 'Asia/Jakarta');
    dialog.onClose();
    r.dangkal.render();
    assert.equal(r.cari('DialogMintaBukaKunci'), undefined);
    r.dangkal.bongkar();
  });

  it('kirim berhasil: dialog tertutup dan pesan tampil sebagai catatan info', () => {
    const r = render();
    r.cari('KartuTindak').onMinta(r.p, r.p.dokumen[0]);
    r.dangkal.render();
    r.cari('DialogMintaBukaKunci').onSelesai('Permintaan dikirim ke Waka Kurikulum.');
    r.dangkal.render();
    assert.equal(r.cari('DialogMintaBukaKunci'), undefined);
    assert.deepEqual(r.info(), ['Permintaan dikirim ke Waka Kurikulum.']);
    r.dangkal.bongkar();
  });

  it('semester arsip diteruskan ke kartu', () => {
    assert.equal(render().cari('KartuTindak').arsip, false);
    assert.equal(render({ ...SEMESTER, isArsip: true }).cari('KartuTindak').arsip, true);
  });
});
