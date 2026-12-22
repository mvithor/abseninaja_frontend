// Sambungan cakupan agenda: formulir (apa yang terkirim), peringatan bentrok, saringan halaman, dan lencana.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { susunSasaran } from '../../agenda-akademik/aturanCakupan.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      daftar: 'src/views/apps/admin-sekolah/agenda-akademik/AgendaList.jsx',
      dialog: 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgenda.jsx',
      pemilih: 'src/apps/admin-sekolah/agenda-akademik/Form/PemilihCakupan.jsx',
      bentrok: 'src/apps/admin-sekolah/agenda-akademik/Form/PeringatanBentrok.jsx',
      saring: 'src/apps/admin-sekolah/agenda-akademik/Kalender/PemilihSaringan.jsx',
      tabel: 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable.jsx',
    },
    { tiruan: { 'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';" } },
  );
});

const hariIni = hariIniDiZona('Asia/Jakarta');
const nanti = geserHari(hariIni, 10);
const sasaran = susunSasaran(
  [{ tingkat_id: 1, nama_tingkat: 'VII' }, { tingkat_id: 2, nama_tingkat: 'VIII' }, { tingkat_id: 3, nama_tingkat: 'IX' }],
  [{ kelas_id: 11, nama_kelas: 'VII A', tingkat_id: 1 }, { kelas_id: 22, nama_kelas: 'VIII B', tingkat_id: 2 }],
);
const agenda = (ubah = {}) => ({
  id: 'a1', jenis: 'ASESMEN_SUMATIF', sifat_hari: 'MASUK_NON_KBM', judul: 'Ujian madrasah', tanggal_mulai: nanti,
  tanggal_selesai: nanti, diperbarui_pada: '2026-12-01T00:00:00.000Z', semua_tingkat: false, tingkat_ids: [3], kelas_ids: [],
  tanpa_sasaran: false, ...ubah,
});

const pemilih = (pohon) => cariNama(pohon, 'PemilihCakupan').props;

describe('formulir agenda', () => {
  const pasang = (props) => {
    globalThis.__uji = {};
    const terkirim = [];
    const r = renderDangkal(m.dialog.default, { sasaran, onSimpan: (p) => terkirim.push(p), onTutup() {}, ...props });
    const simpan = () => r.render().props.slotProps.paper.onSubmit({ preventDefault() {} });
    return { r, terkirim, simpan };
  };
  const awal = { tanggal_mulai: nanti, tanggal_selesai: nanti, jenis: 'KEGIATAN' };
  const isiJudul = (r) => cariNama(r.render(), 'IsianAgenda').props.onUbahBidang('judul')('Classmeeting');

  it('tambah bawaan semua sekolah: badan tidak memuat tingkat_ids maupun kelas_ids', () => {
    const { r, terkirim, simpan } = pasang({ awal });
    isiJudul(r);
    assert.equal(pemilih(r.render()).cakupan.mode, 'semua');
    simpan();
    assert.equal(terkirim.length, 1);
    assert.ok(!('tingkat_ids' in terkirim[0].badan));
    assert.ok(!('kelas_ids' in terkirim[0].badan));
  });

  it('tambah untuk tingkat: tanpa pilihan ditahan dengan pesan, sesudah dipilih terkirim', () => {
    const { r, terkirim, simpan } = pasang({ awal });
    isiJudul(r);
    pemilih(r.render()).onUbah((lama) => ({ ...lama, mode: 'tingkat' }));
    simpan();
    assert.equal(terkirim.length, 0);
    assert.equal(pemilih(r.render()).galatPilihan, 'Pilih minimal satu tingkat.');
    pemilih(r.render()).onUbah((lama) => ({ ...lama, tingkat_ids: [1, 2] }));
    assert.equal(pemilih(r.render()).galatPilihan, undefined);
    simpan();
    assert.deepEqual([terkirim[0].badan.tingkat_ids, terkirim[0].badan.kelas_ids], [[1, 2], []]);
  });

  it('ubah judul agenda sempit tidak mengirim cakupan; memilih Semua sekolah mengirim dua larik kosong', () => {
    const tetap = pasang({ agenda: agenda() });
    tetap.simpan();
    assert.ok(!('tingkat_ids' in tetap.terkirim[0].badan));
    const lebar = pasang({ agenda: agenda() });
    pemilih(lebar.r.render()).onUbah((lama) => ({ ...lama, mode: 'semua' }));
    lebar.simpan();
    assert.deepEqual([lebar.terkirim[0].badan.tingkat_ids, lebar.terkirim[0].badan.kelas_ids], [[], []]);
  });

  it('pemeriksa bentrok menerima tanggal, cakupan terpilih, dan id sendiri', () => {
    const { r } = pasang({ agenda: agenda() });
    const p = cariNama(r.render(), 'PeringatanBentrok').props;
    assert.deepEqual([p.mulai, p.selesai, p.idSendiri], [nanti, nanti, 'a1']);
    assert.deepEqual(p.cakupan, { semua: false, tingkat: [3], kelas: [] });
  });
});

describe('pemilih cakupan', () => {
  const pasang = (cakupan, extra = {}) => {
    globalThis.__uji = {};
    const perubahan = [];
    let isian = cakupan;
    const r = renderDangkal(m.pemilih.default, {
      cakupan, sasaran, onUbah: (f) => { isian = f(isian); perubahan.push(isian); }, ...extra,
    });
    return { r, perubahan };
  };
  const centang = (pohon) => cariSemua(pohon, (_el, n) => n === 'FormControlLabel');
  const bernama = (pohon, label) => centang(pohon).find((el) => el.props.label === label)?.props.control;

  it('Semua sekolah tidak menampilkan kotak centang', () => {
    assert.equal(centang(pasang({ mode: 'semua', tingkat_ids: [], kelas_ids: [] }).r.render()).length, 0);
  });

  it('tingkat: satu kotak per tingkat dan mencentang menambah id', () => {
    const { r, perubahan } = pasang({ mode: 'tingkat', tingkat_ids: [3], kelas_ids: [] });
    assert.deepEqual(centang(r.render()).map((el) => el.props.label), ['Tingkat VII', 'Tingkat VIII', 'Tingkat IX']);
    assert.equal(bernama(r.render(), 'Tingkat IX').props.checked, true);
    bernama(r.render(), 'Tingkat VII').props.onChange({ target: { checked: true } });
    assert.deepEqual(perubahan.at(-1).tingkat_ids, [3, 1]);
  });

  it('gabungan: kelas di tingkat yang tercentang ikut tercentang dan dikunci', () => {
    const { r } = pasang({ mode: 'gabungan', tingkat_ids: [2], kelas_ids: [] });
    assert.equal(bernama(r.render(), 'VIII B').props.checked, true);
    assert.equal(bernama(r.render(), 'VIII B').props.disabled, true);
    assert.equal(bernama(r.render(), 'VII A').props.checked, false);
    assert.equal(bernama(r.render(), 'Semua kelas VIII (1/1)').props.disabled, true);
  });

  it('sekolah besar: kelompok tertutup sampai dibuka atau dicari', () => {
    const besar = susunSasaran([{ tingkat_id: 1, nama_tingkat: 'VII' }], Array.from({ length: 300 }, (_, i) => ({
      kelas_id: i + 1, nama_kelas: `VII ${i + 1}`, tingkat_id: 1,
    })));
    const { r, perubahan } = pasang({ mode: 'kelas', tingkat_ids: [], kelas_ids: [] }, { sasaran: besar });
    assert.equal(centang(r.render()).length, 1);
    cariNama(r.render(), 'TextField').props.onChange({ target: { value: 'VII 29' } });
    // "VII 29" dan "VII 290" sampai "VII 299".
    assert.equal(centang(r.render()).length, 12);
    bernama(r.render(), 'Semua kelas VII yang cocok (0/11)').props.onChange({ target: { checked: true } });
    assert.equal(perubahan.at(-1).kelas_ids.length, 11);
  });

  it('galat daftar menyediakan coba lagi; Semua sekolah tidak terganggu', () => {
    let ulang = 0;
    const extra = { sasaran: { tingkat: [] }, galat: 'Data belum dapat dimuat.', onMuatUlang: () => { ulang += 1; } };
    const { r } = pasang({ mode: 'tingkat', tingkat_ids: [], kelas_ids: [] }, extra);
    cariSemua(r.render(), (_el, n) => n === 'Alert')[0].props.action.props.onClick();
    assert.equal(ulang, 1);
    assert.equal(cariSemua(pasang({ mode: 'semua', tingkat_ids: [], kelas_ids: [] }, extra).r.render(), (_el, n) => n === 'Alert').length, 0);
  });
});

describe('peringatan bentrok', () => {
  const pasang = (jawaban, ubah = {}) => {
    const opsi = [];
    globalThis.__uji = { state: { user: { userId: 7 } }, useQuery: (o) => { opsi.push(o); return jawaban; } };
    const r = renderDangkal(m.bentrok.default, {
      mulai: nanti, selesai: nanti, cakupan: { semua: false, tingkat: [3], kelas: [] }, sasaran, ...ubah,
    });
    return { pohon: r.render(), opsi };
  };

  it('menyebut agenda lain pada tingkat yang sama beserta sasarannya', () => {
    const { pohon, opsi } = pasang({ data: [agenda({ id: 'b', judul: 'Pondok Ramadan' }), agenda({ id: 'c', tingkat_ids: [1] })] });
    const teks = teksPohon(pohon);
    assert.match(teks, /Anda tetap bisa menyimpan/);
    assert.match(teks, /Pondok Ramadan \(IX\)/);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'li').length, 1);
    assert.deepEqual(opsi.at(-1).queryKey, ['agenda-akademik', 7, 'bentrok', nanti, nanti]);
    assert.equal(opsi.at(-1).enabled, true);
  });

  it('tanpa bentrok tidak menampilkan apa pun; rentang tidak sah tidak memanggil server', () => {
    assert.equal(pasang({ data: [agenda({ tingkat_ids: [1] })] }).pohon, null);
    const kosong = pasang({ data: undefined }, { selesai: '' });
    assert.equal(kosong.pohon, null);
    assert.equal(kosong.opsi.at(-1).enabled, false);
    assert.equal(pasang({ data: undefined }, { selesai: geserHari(nanti, 93) }).opsi.at(-1).enabled, false);
  });
});

describe('halaman: saringan dan lencana', () => {
  const pasang = (isiAgenda = []) => {
    const opsiKueri = [];
    const dataSasaran = sasaran;
    const kalender = { hari: [], peringatan: [] };
    const mutasi = [];
    globalThis.__uji = {
      queryClient: new QueryClient(),
      state: { user: { userId: 7 } },
      useQuery: (opsi) => {
        const [nama] = opsi.queryKey;
        opsiKueri.push(opsi);
        const data = nama === 'sasaran-agenda' ? dataSasaran : nama === 'kalender-akademik' ? kalender : isiAgenda;
        return { data, isError: false, refetch() {} };
      },
      useMutation: (opsi) => { mutasi.push(opsi); return { mutate() {}, isPending: false }; },
    };
    const r = renderDangkal(m.daftar.DaftarAgenda, { userId: 7 });
    const kueriRentang = () => { opsiKueri.length = 0; r.render({ userId: 7 }); return opsiKueri.filter((o) => o.queryKey[0] !== 'sasaran-agenda'); };
    return { r, mutasi, kueriRentang };
  };
  const saringan = (r) => cariNama(r.render(), 'PemilihSaringan').props;
  const tingkatIx = { kunci: 't:3', jenis: 'tingkat', id: 3, label: 'IX' };

  it('memilih tingkat menambah penggalan kunci pada dua kueri rentang', () => {
    const { r, kueriRentang } = pasang();
    saringan(r).onUbah(tingkatIx);
    r.render();
    const [daftar, kalender] = kueriRentang();
    assert.equal(daftar.queryKey.at(-1), 't:3');
    assert.equal(kalender.queryKey.at(-1), 't:3');
    assert.ok(cariSemua(r.render(), (el) => el.props?.role === 'status').map(teksPohon).join('').includes('tingkat IX'));
  });

  it('batang kalender membawa lencana dan nama aksesibelnya menyebut sasaran', () => {
    // Hari ini selalu ada di kisi bulan berjalan; hari ini + 10 keluar dari kisi di akhir bulan.
    const { r } = pasang([agenda({ tanggal_mulai: hariIni, tanggal_selesai: hariIni })]);
    const [batang] = cariNama(r.render(), 'KalenderAgenda').props.batang;
    assert.equal(batang.resource.lencana.pendek, 'IX');
    assert.match(batang.resource.nama, /, untuk IX$/);
    assert.equal(cariNama(r.render(), 'KalenderAgenda').props.sel[hariIni].khusus, true);
  });

  it('simpan agenda yang tidak cocok saringan mengembalikan tampilan ke Semua', () => {
    const { r, mutasi } = pasang();
    saringan(r).onUbah(tingkatIx);
    r.render();
    // Konteks asli: jawaban sesi lain diabaikan oleh useSimpanTerkunci.
    const konteks = mutasi.at(-1).onMutate();
    mutasi.at(-1).onSuccess({ pesan: 'ok', data: agenda(), dampak: null }, { aksi: 'hapus' }, konteks);
    assert.equal(saringan(r).saringan, tingkatIx);
    mutasi.at(-1).onSuccess({ pesan: 'ok', data: agenda({ tingkat_ids: [1] }), dampak: null }, { aksi: 'hapus' }, konteks);
    assert.equal(saringan(r).saringan, null);
  });

  it('pemilih saringan: opsi Semua mengosongkan saringan', () => {
    globalThis.__uji = {};
    const dipilih = [];
    const r = renderDangkal(m.saring.default, { sasaran, saringan: tingkatIx, onUbah: (v) => dipilih.push(v) });
    const otomatis = r.render();
    assert.equal(otomatis.props.value, tingkatIx);
    otomatis.props.onChange(null, otomatis.props.options[0]);
    otomatis.props.onChange(null, otomatis.props.options[2]);
    assert.deepEqual(dipilih.map((v) => v?.label ?? null), [null, 'VIII']);
  });

  it('tabel menuliskan sasaran lengkap tiap agenda di sel, tanpa tooltip pembungkus', () => {
    globalThis.__uji = {};
    const banyak = agenda({ id: 'c', tingkat_ids: [1, 3], kelas_ids: [22] });
    const banyakKelas = susunSasaran(
      [{ tingkat_id: 1, nama_tingkat: 'VII' }],
      Array.from({ length: 6 }, (_, i) => ({ kelas_id: 100 + i, nama_kelas: `VII ${i + 1}`, tingkat_id: 1 })),
    );
    const gambar = (isi, daftarSasaran) => renderDangkal(m.tabel.default, {
      agenda: isi, sasaran: daftarSasaran, page: 0, rowsPerPage: 10, isLoading: false, pesanKosong: '', onCobaLagi() {},
      handleChangePage() {}, handleChangeRowsPerPage() {}, handleEdit() {}, handleDelete() {},
    }).render();
    const teksSel = (pohon) => cariSemua(pohon, (_el, n) => n === 'Typography').map(teksPohon);
    const pohon = gambar([agenda(), agenda({ id: 'b', semua_tingkat: true, tingkat_ids: [] }), banyak], sasaran);
    assert.ok(['IX', 'Semua', 'VII, IX, VIII B'].every((t) => teksSel(pohon).includes(t)));
    const panjang = gambar([agenda({ tingkat_ids: [], kelas_ids: [100, 101, 102, 103, 104, 105] })], banyakKelas);
    assert.ok(teksSel(panjang).includes('VII 1, VII 2, VII 3, VII 4, VII 5, VII 6'));
    // Hanya tombol aksi yang memakai tooltip.
    assert.deepEqual(cariSemua(panjang, (_el, n) => n === 'Tooltip').map((el) => el.props.title), ['Edit', 'Hapus']);
  });
});

describe('sasaran terhapus sesudah 404', () => {
  const tanpa22 = susunSasaran(
    [{ tingkat_id: 1, nama_tingkat: 'VII' }, { tingkat_id: 2, nama_tingkat: 'VIII' }, { tingkat_id: 3, nama_tingkat: 'IX' }],
    [{ kelas_id: 11, nama_kelas: 'VII A', tingkat_id: 1 }],
  );
  const PESAN = 'Sasaran yang dipilih sudah tidak ada, pilih ulang.';

  it('formulir membuang id yang hilang, memberi pesan, dan simpan ulang hanya membawa pilihan yang ada', () => {
    globalThis.__uji = {};
    const terkirim = [];
    const dasar = { sasaran, onSimpan: (p) => terkirim.push(p), onTutup() {}, awal: { tanggal_mulai: nanti, tanggal_selesai: nanti, jenis: 'KEGIATAN' } };
    const r = renderDangkal(m.dialog.default, dasar);
    const simpan = () => r.render().props.slotProps.paper.onSubmit({ preventDefault() {} });
    cariNama(r.render(), 'IsianAgenda').props.onUbahBidang('judul')('Webinar');
    pemilih(r.render()).onUbah((lama) => ({ ...lama, mode: 'kelas', kelas_ids: [22] }));
    simpan();
    assert.deepEqual(terkirim.at(-1).badan.kelas_ids, [22]);

    // Server menolak; daftar segar tiba tanpa kelas 22.
    r.render({ ...dasar, sasaran: tanpa22, sasaranHilang: { sasaran: tanpa22 } });
    assert.deepEqual(pemilih(r.render()).cakupan.kelas_ids, []);
    assert.equal(pemilih(r.render()).galatPilihan, PESAN);
    simpan();
    assert.equal(terkirim.length, 1);
    assert.equal(pemilih(r.render()).galatPilihan, 'Pilih minimal satu kelas.');

    pemilih(r.render()).onUbah((lama) => ({ ...lama, kelas_ids: [...lama.kelas_ids, 11] }));
    simpan();
    assert.deepEqual(terkirim.at(-1).badan.kelas_ids, [11]);
  });

  it('daftar yang berubah tanpa 404 tidak membuang pilihan', () => {
    globalThis.__uji = {};
    const dasar = { agenda: agenda({ tingkat_ids: [], kelas_ids: [22] }), sasaran, onSimpan() {}, onTutup() {} };
    const r = renderDangkal(m.dialog.default, dasar);
    r.render({ ...dasar, sasaran: tanpa22 });
    assert.deepEqual(pemilih(r.render()).cakupan.kelas_ids, [22]);
    assert.equal(pemilih(r.render()).galatPilihan, undefined);
  });

  const halaman = (jawabanMuatUlang) => {
    const kalender = { hari: [], peringatan: [] };
    const daftar = [];
    let muatUlang = 0;
    const mutasi = [];
    globalThis.__uji = {
      queryClient: new QueryClient(),
      state: { user: { userId: 7 } },
      useQuery: (opsi) => {
        if (opsi.queryKey[0] !== 'sasaran-agenda') {
          return { data: opsi.queryKey[0] === 'kalender-akademik' ? kalender : daftar, isError: false, refetch() {} };
        }
        return { data: sasaran, isError: false, refetch: async () => { muatUlang += 1; return jawabanMuatUlang; } };
      },
      useMutation: (opsi) => { mutasi.push(opsi); return { mutate() {}, isPending: false }; },
    };
    const r = renderDangkal(m.daftar.DaftarAgenda, { userId: 7 });
    const dialog = () => cariNama(r.render(), 'DialogAgenda')?.props;
    const buka = () => cariNama(r.render(), 'KalenderAgenda').props.onTambah({ tanggal_mulai: nanti, tanggal_selesai: nanti });
    const tolak = async () => {
      const opsi = mutasi.at(-1);
      opsi.onError(
        { response: { status: 404, data: { kode: 'DATA_TIDAK_DITEMUKAN', msg: 'Data tidak ditemukan.' } } },
        { aksi: 'tambah', badan: {} },
        opsi.onMutate(),
      );
      await new Promise((selesai) => { setTimeout(selesai, 0); });
    };
    return { r, dialog, buka, tolak, jumlahMuatUlang: () => muatUlang };
  };

  it('halaman memuat ulang daftar lalu meneruskannya ke dialog yang tetap terbuka; dialog baru mulai bersih', async () => {
    const h = halaman({ data: tanpa22, isError: false });
    h.buka();
    assert.equal(h.dialog().sasaranHilang, null);
    await h.tolak();
    assert.equal(h.jumlahMuatUlang(), 1);
    assert.equal(h.dialog().galat, PESAN);
    assert.equal(h.dialog().sasaranHilang.sasaran, tanpa22);
    h.dialog().onTutup();
    h.buka();
    assert.equal(h.dialog().sasaranHilang, null);
  });

  it('muat ulang yang gagal membawa daftar lama dan tidak dipakai untuk membuang pilihan', async () => {
    const h = halaman({ data: sasaran, isError: true });
    h.buka();
    await h.tolak();
    assert.equal(h.jumlahMuatUlang(), 1);
    assert.equal(h.dialog().sasaranHilang, null);
  });
});

describe('pemilih kelas: tingkat tanpa kelas dan cari menurut tingkat', () => {
  const pasang = (daftarSasaran, mode = 'kelas') => {
    globalThis.__uji = {};
    return renderDangkal(m.pemilih.default, {
      cakupan: { mode, tingkat_ids: [], kelas_ids: [] }, sasaran: daftarSasaran, onUbah() {},
    });
  };
  const pesanKosong = (r) => cariSemua(r.render(), (_el, n) => n === 'FormHelperText')
    .map(teksPohon).filter((t) => t.includes('Belum ada kelas pada tingkat ini'));
  const label = (r) => cariSemua(r.render(), (_el, n) => n === 'FormControlLabel').map((el) => el.props.label);

  it('tingkat tanpa kelas diberi tahu, juga bila sekolah belum punya kelas sama sekali', () => {
    const kosong = susunSasaran([{ tingkat_id: 1, nama_tingkat: 'VII' }, { tingkat_id: 2, nama_tingkat: 'VIII' }], []);
    assert.deepEqual(pesanKosong(pasang(kosong)), [
      'VII: Belum ada kelas pada tingkat ini', 'VIII: Belum ada kelas pada tingkat ini',
    ]);
    const sebagian = susunSasaran(
      [{ tingkat_id: 1, nama_tingkat: 'VII' }, { tingkat_id: 2, nama_tingkat: 'VIII' }],
      [{ kelas_id: 11, nama_kelas: 'VII A', tingkat_id: 1 }],
    );
    assert.deepEqual(pesanKosong(pasang(sebagian, 'gabungan')), ['VIII: Belum ada kelas pada tingkat ini']);
    assert.deepEqual(pesanKosong(pasang(sebagian, 'tingkat')), []);
  });

  it('kata cari yang cocok dengan nama tingkat menampilkan seluruh kelasnya', () => {
    const bernama = susunSasaran(
      [{ tingkat_id: 1, nama_tingkat: 'VII' }, { tingkat_id: 3, nama_tingkat: 'IX' }],
      [{ kelas_id: 11, nama_kelas: 'Al-Fatih', tingkat_id: 1 }, { kelas_id: 31, nama_kelas: 'An-Nur', tingkat_id: 3 }],
    );
    const r = pasang(bernama);
    cariNama(r.render(), 'TextField').props.onChange({ target: { value: 'vii' } });
    assert.deepEqual(label(r), ['Semua kelas VII yang cocok (0/1)', 'Al-Fatih']);
    cariNama(r.render(), 'TextField').props.onChange({ target: { value: 'nur' } });
    assert.deepEqual(label(r), ['Semua kelas IX yang cocok (0/1)', 'An-Nur']);
  });
});
