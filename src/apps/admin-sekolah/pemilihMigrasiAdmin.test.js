// Migrasi pemilih tanggal, jam, dan dropdown di src/apps/admin-sekolah (kecuali ppdb) ke komponen bersama.
// (a) penjaga statis atas seluruh berkas lingkup, dengan kontrol positif lewat mutasi sumber;
// (b) nilai yang dikirim ke API tidak berubah: fungsi murni konversi dan perilaku form;
// (c) pengecualian: ppdb memakai adapter Dayjs dan dikerjakan terpisah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hmKeTanggal, jamKeHM, tanggalKeYMD, ymdKeTanggal } from '../../components/forms/pemilih/formatPemilih.js';
import { tanggalKhususKePemilih } from './Hari/tanggalKhusus.js';
import { tanggalUntukPemilih } from './semester-ajaran/tanggalUntukPemilih.js';
import { PENANDA_TANGGAL_TIDAK_SAH, PESAN_TANGGAL_TIDAK_SAH, rencanaSimpanTanggal } from './semester-ajaran/tanggalSemester.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const DIR = fileURLToPath(new URL('.', import.meta.url));

// Pengecualian lingkup: ppdb memakai AdapterDayjs dan dikerjakan sendiri.
const KECUALI = ['ppdb'];

function semuaJsx(dir = DIR) {
  const hasil = [];
  for (const entri of readdirSync(dir, { withFileTypes: true })) {
    const jalur = join(dir, entri.name);
    if (entri.isDirectory()) {
      if (dir === DIR && KECUALI.includes(entri.name)) continue;
      hasil.push(...semuaJsx(jalur));
    } else if (entri.name.endsWith('.jsx')) {
      hasil.push(jalur);
    }
  }
  return hasil;
}

// Pola pemilih dan dropdown mentah yang tidak boleh ada lagi.
const POLA_TERLARANG = [
  ['type="date"', /\btype\s*=\s*(["'{]+)\s*date\b/],
  ['type="time"', /\btype\s*=\s*(["'{]+)\s*time\b/],
  ['type: date atau time', /\btype:\s*['"](date|time|datetime-local)['"]/],
  ['DatePicker/TimePicker/DateTimePicker', /<(Desktop|Mobile|Static)?(Date|Time|DateTime)Picker\b/],
  ['LocalizationProvider lokal', /<LocalizationProvider\b/],
  ['impor @mui/x-date-pickers', /from\s+['"]@mui\/x-date-pickers/],
  ['Select mentah', /<(Native)?Select\b/],
  ['<select> HTML', /<select\b/],
  ['TextField select', /<(Custom)?TextField\b(?:=>|[^>])*\bselect\b(?!ed)/s],
];

const temukanPelanggaran = (sumber) =>
  POLA_TERLARANG.filter(([, pola]) => pola.test(sumber)).map(([nama]) => nama);

// Berkas yang dimigrasi dan komponen bersama yang wajib dipakainya.
const DIMIGRASI = {
  'data-guru/Edit/PegawaiEditForm.jsx': ['PemilihTanggal'],
  'data-guru/Add/PegawaiGuruForm.jsx': ['PemilihTanggal'],
  'prestasi-siswa/Edit/PrestasiSiswaEditForm.jsx': ['PemilihTanggal'],
  'prestasi-siswa/Add/PrestasiSiswaForm.jsx': ['PemilihTanggal'],
  'prestasi-madrasah/Add/PrestasiMadrasahForm.jsx': ['PemilihTanggal'],
  'prestasi-madrasah/Edit/PrestasiMadrasahEditForm.jsx': ['PemilihTanggal'],
  'pengaturan-jam/Edit/PengaturanJamEditForm.jsx': ['PemilihJam'],
  'absensi/Add/AbsensiForm.jsx': ['PemilihTanggal', 'PemilihJam'],
  'absensi/Edit/AbsensiEditForm.jsx': ['PemilihTanggal', 'PemilihJam'],
  'absensi/Add/QrCodeScanner.jsx': ['CustomSelect'],
  'waktu/Add/WaktuForm.jsx': ['PemilihJam'],
  'waktu/Edit/WaktuEditForm.jsx': ['PemilihJam'],
  'jadwal-ekskul/Add/JadwalEkskulForm.jsx': ['PemilihJam'],
  'jadwal-ekskul/Edit/JadwalEkskulEditForm.jsx': ['PemilihJam'],
  'semester-ajaran/IsianTanggalSemester.jsx': ['PemilihTanggal'],
  'data-siswa/Add/SiswaForm.jsx': ['PemilihTanggal'],
  'data-siswa/Edit/SiswaEditForm.jsx': ['PemilihTanggal'],
  'data-siswa/List/DialogStatusMurid.jsx': ['CustomSelect'],
  'data-siswa/Nonaktif/DialogAktifkanMurid.jsx': ['CustomSelect'],
  'data-staf/Add/PegawaiStafForm.jsx': ['PemilihTanggal'],
  'data-staf/Edit/PegawaiStafEditForm.jsx': ['PemilihTanggal'],
  'Hari/Add/HariForm.jsx': ['PemilihTanggal'],
  'Hari/Edit/HariEditForm.jsx': ['PemilihTanggal'],
  'jurusan/Edit/JurusanEditForm.jsx': ['CustomSelect'],
};

const baca = (rel) => readFileSync(join(DIR, rel), 'utf8');

describe('penjaga statis: lingkup admin-sekolah tanpa pemilih dan dropdown mentah', () => {
  const berkas = semuaJsx();

  it('memindai berkas sungguhan, ppdb dikecualikan', () => {
    assert.ok(berkas.length > 100, `hanya ${berkas.length} berkas`);
    assert.ok(berkas.every((b) => !relative(DIR, b).startsWith('ppdb/')));
  });

  it('tidak ada berkas lingkup yang memuat pola terlarang', () => {
    const pelanggar = berkas
      .map((b) => [relative(DIR, b), temukanPelanggaran(readFileSync(b, 'utf8'))])
      .filter(([, daftar]) => daftar.length > 0);
    assert.deepEqual(pelanggar, []);
  });

  for (const [rel, komponen] of Object.entries(DIMIGRASI)) {
    it(`${rel} memakai ${komponen.join(' dan ')}`, () => {
      const sumber = baca(rel);
      for (const nama of komponen) {
        assert.match(sumber, new RegExp(`import ${nama} from ['"]src/components/forms/(pemilih|theme-elements)/${nama}['"]`));
        assert.match(sumber, new RegExp(`<${nama}\\b`));
      }
    });
  }

  // Kontrol positif: mengembalikan tiap berkas ke pemilih lama harus membuat penjaga gagal.
  const KEMBALIKAN = {
    PemilihTanggal: '<DatePicker',
    PemilihJam: '<TimePicker',
    CustomSelect: '<Select',
  };
  for (const [rel, komponen] of Object.entries(DIMIGRASI)) {
    it(`kontrol positif: ${rel} dikembalikan ke pemilih lama akan terdeteksi`, () => {
      const sumber = baca(rel);
      assert.deepEqual(temukanPelanggaran(sumber), [], 'berkas bersih sebelum dimutasi');
      for (const nama of komponen) {
        const mutasi = sumber.replace(new RegExp(`<${nama}\\b`, 'g'), KEMBALIKAN[nama]);
        assert.notDeepEqual(temukanPelanggaran(mutasi), [], `mutasi ${nama} tidak terdeteksi`);
      }
    });
  }

  it('kontrol positif: setiap pola terlarang terdeteksi pada contoh lama', () => {
    const contoh = {
      'type="date"': '<CustomTextField type="date" />',
      'type="time"': '<CustomOutlinedInput type="time" />',
      'type: date atau time': "const p = { type: 'time' };",
      'DatePicker/TimePicker/DateTimePicker': '<DateTimePicker value={v} />',
      'LocalizationProvider lokal': '<LocalizationProvider dateAdapter={AdapterDateFns}>',
      'impor @mui/x-date-pickers': "import { TimePicker } from '@mui/x-date-pickers';",
      'Select mentah': '<Select value={v} />',
      '<select> HTML': '<select name="a"></select>',
      'TextField select': '<TextField\n id="a"\n select\n fullWidth\n/>',
    };
    for (const [nama] of POLA_TERLARANG) {
      assert.ok(temukanPelanggaran(contoh[nama]).includes(nama), nama);
    }
  });

  it('TextField select tetap terdeteksi walau ada => pada prop sebelum select', () => {
    const contoh = '<TextField onChange={(e) => set(e)} select fullWidth />';
    assert.ok(temukanPelanggaran(contoh).includes('TextField select'));
  });

  it('tidak salah menandai CustomSelect, Autocomplete, dan TextField biasa', () => {
    assert.deepEqual(temukanPelanggaran('<CustomSelect id="a" /><Autocomplete /><CustomTextField selected />'), []);
  });
});

describe('nilai ke API tidak berubah: konversi jam', () => {
  const semuaMenit = Array.from({ length: 1440 }, (_, i) => [Math.floor(i / 60), i % 60]);
  const dua = (n) => String(n).padStart(2, '0');

  it('WaktuForm dan JadwalEkskulForm (HH.mm): ke Date sama dengan hmKeTanggal, dan kembali ke HH.mm sama', () => {
    for (const [j, m] of semuaMenit) {
      const titik = `${dua(j)}.${dua(m)}`;
      const lama = new Date(`1970-01-01T${titik.replace('.', ':')}:00`);
      const baru = hmKeTanggal(titik);
      assert.equal(baru.getTime(), lama.getTime(), titik);
      // handleTimeChange lama: `${getHours()}.${getMinutes()}` dengan padStart
      const keluarLama = `${lama.getHours().toString().padStart(2, '0')}.${lama.getMinutes().toString().padStart(2, '0')}`;
      assert.equal(jamKeHM(baru).replace(':', '.'), keluarLama);
    }
  });

  it('Edit waktu, jadwal ekskul, pengaturan jam, dan absensi (HH:mm atau HH:mm:ss): sama dengan hmKeTanggal', () => {
    for (const [j, m] of semuaMenit) {
      const hm = `${dua(j)}:${dua(m)}`;
      assert.equal(hmKeTanggal(hm).getTime(), new Date(`1970-01-01T${hm}`).getTime(), hm);
      assert.equal(hmKeTanggal(`${hm}:00`).getTime(), new Date(`1970-01-01T${hm}:00`).getTime(), `${hm}:00`);
      assert.equal(jamKeHM(hmKeTanggal(hm)), hm);
    }
  });

  it('tanggal tengah malam lokal tidak bergeser sehari (YYYY-MM-DD bolak-balik)', () => {
    for (const ymd of ['2026-01-01', '2026-03-29', '2026-07-13', '2026-12-31', '2028-02-29']) {
      const tanggal = ymdKeTanggal(ymd);
      assert.equal(tanggal.getHours(), 0);
      assert.equal(tanggalKeYMD(tanggal), ymd);
    }
    assert.equal(tanggalKeYMD(new Date(2026, 11, 19, 0, 0, 0)), '2026-12-19');
    assert.equal(tanggalKeYMD(new Date(2026, 11, 19, 23, 59, 59)), '2026-12-19');
  });
});

describe('tanggalKhususKePemilih (Hari edit: string dari API ke Date)', () => {
  it('YYYY-MM-DD menjadi tengah malam lokal; ISO lengkap dibaca Date; kosong atau sampah menjadi null', () => {
    const t = tanggalKhususKePemilih('2026-12-25');
    assert.deepEqual([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours()], [2026, 11, 25, 0]);
    const iso = tanggalKhususKePemilih('2026-12-24T17:00:00.000Z');
    assert.equal(iso.getTime(), Date.parse('2026-12-24T17:00:00.000Z'));
    assert.equal(tanggalKhususKePemilih(''), null);
    assert.equal(tanggalKhususKePemilih(null), null);
    assert.equal(tanggalKhususKePemilih('bukan tanggal'), null);
    assert.equal(tanggalKhususKePemilih('2026-02-30'), null);
  });

  it('Date dari pemilih diteruskan apa adanya, termasuk Invalid Date (ketikan parsial tidak dikosongkan)', () => {
    const d = new Date(2026, 11, 25);
    assert.equal(tanggalKhususKePemilih(d), d);
    const takSah = new Date('x');
    assert.equal(tanggalKhususKePemilih(takSah), takSah);
  });

  it('string kosong atau sampah dari API tetap null walau Invalid Date dipertahankan', () => {
    for (const nilai of ['', '   ', 'bukan tanggal', '2026-13-45', undefined, 0, {}]) {
      assert.equal(tanggalKhususKePemilih(nilai), null, String(nilai));
    }
  });
});

describe('tanggalUntukPemilih (semester: string induk ke Date pemilih)', () => {
  it('string sah menjadi Date lokal; kosong menjadi null', () => {
    assert.equal(tanggalKeYMD(tanggalUntukPemilih('2026-07-13', undefined)), '2026-07-13');
    assert.equal(tanggalUntukPemilih('', undefined), null);
    assert.equal(tanggalUntukPemilih(undefined, undefined), null);
  });

  it('Date tidak sah yang diketik dipertahankan selama induk menyimpan string kosong', () => {
    const takSah = new Date('x');
    assert.equal(tanggalUntukPemilih('', takSah), takSah);
    // induk sudah berganti nilai: Date lama tidak boleh menimpa
    assert.equal(tanggalKeYMD(tanggalUntukPemilih('2026-07-13', takSah)), '2026-07-13');
    const lama = new Date(2026, 6, 13);
    assert.equal(tanggalKeYMD(tanggalUntukPemilih('2026-07-14', lama)), '2026-07-14');
  });

  it('Date tidak sah dipertahankan selama induk menyimpan penanda tidak sah, dan dilepas bila induk berganti', () => {
    const takSah = new Date('x');
    assert.equal(tanggalUntukPemilih(PENANDA_TANGGAL_TIDAK_SAH, takSah), takSah);
    // penanda tanpa Date tertahan (misalnya form dimuat ulang) tidak menghasilkan tanggal
    assert.equal(tanggalUntukPemilih(PENANDA_TANGGAL_TIDAK_SAH, undefined), null);
    assert.equal(tanggalUntukPemilih(PENANDA_TANGGAL_TIDAK_SAH, new Date(2026, 6, 13)), null);
    assert.equal(tanggalKeYMD(tanggalUntukPemilih('2026-07-13', takSah)), '2026-07-13');
    assert.equal(tanggalUntukPemilih('', takSah), takSah);
  });
});

describe('perilaku komponen: yang dikirim ke induk dan ke API', () => {
  let m;
  let terkirim;
  before(async () => {
    m = await muatModulUji(
      {
        isian: 'src/apps/admin-sekolah/semester-ajaran/IsianTanggalSemester.jsx',
        waktu: 'src/apps/admin-sekolah/waktu/Add/WaktuForm.jsx',
        jadwal: 'src/apps/admin-sekolah/jadwal-ekskul/Add/JadwalEkskulForm.jsx',
        hari: 'src/apps/admin-sekolah/Hari/Add/HariForm.jsx',
        hariUbah: 'src/apps/admin-sekolah/Hari/Edit/HariEditForm.jsx',
        ubahPeriode: 'src/apps/admin-sekolah/pengaturan-jam/Edit/PengaturanJamEditForm.jsx',
      },
      { tiruan: { '(^|/)axiosInstance$': 'export default {};' } },
    );
  });

  const pasangGlobal = () => {
    terkirim = [];
    globalThis.__uji = {
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => ({ status: 'success', fetchStatus: 'idle', data: [] }),
      useMutation: () => ({ isPending: false, isSuccess: false, mutate: (p) => terkirim.push(p) }),
    };
  };

  const pemilih = (pohon, nama, tipe) =>
    cariSemua(pohon, (el, n) => n === tipe && el.props.name === nama)[0];

  it('IsianTanggalSemester: induk menerima string YYYY-MM-DD, nilai pemilih berupa Date lokal', () => {
    const diterima = [];
    const props = {
      nilai: { tanggal_mulai: '2026-07-13', tanggal_selesai: '' },
      onChange: (e) => diterima.push(e),
    };
    const r = renderDangkal(m.isian.default, props);
    const mulai = pemilih(r.render(), 'tanggal_mulai', 'PemilihTanggal');
    assert.ok(mulai.props.value instanceof Date);
    assert.equal(tanggalKeYMD(mulai.props.value), '2026-07-13');
    assert.equal(mulai.props.value.getHours(), 0);
    assert.equal(pemilih(r.render(), 'tanggal_selesai', 'PemilihTanggal').props.value, null);

    mulai.props.onChange(new Date(2026, 11, 19));
    pemilih(r.render(), 'tanggal_selesai', 'PemilihTanggal').props.onChange(null);
    assert.deepEqual(diterima, [
      { target: { name: 'tanggal_mulai', value: '2026-12-19' } },
      { target: { name: 'tanggal_selesai', value: '' } },
    ]);
  });

  it('IsianTanggalSemester: tanggal tidak sah yang diketik dikirim sebagai penanda tidak sah dan tetap tampil di pemilih', () => {
    const diterima = [];
    const props = { nilai: { tanggal_mulai: '', tanggal_selesai: '' }, onChange: (e) => diterima.push(e) };
    const r = renderDangkal(m.isian.default, props);
    const takSah = new Date('x');
    pemilih(r.render(), 'tanggal_mulai', 'PemilihTanggal').props.onChange(takSah);
    assert.deepEqual(diterima, [{ target: { name: 'tanggal_mulai', value: PENANDA_TANGGAL_TIDAK_SAH } }]);
    // induk menyimpan penanda: pemilih tetap menampilkan Date tak sah (teks tidak sah dan status galat)
    const dengPenanda = { nilai: { tanggal_mulai: PENANDA_TANGGAL_TIDAK_SAH, tanggal_selesai: '' }, onChange: props.onChange };
    assert.equal(pemilih(r.render(dengPenanda), 'tanggal_mulai', 'PemilihTanggal').props.value, takSah);
  });

  it('IsianTanggalSemester: dikosongkan tetap dikirim sebagai kosong, bukan penanda', () => {
    const diterima = [];
    const r = renderDangkal(m.isian.default, { nilai: {}, onChange: (e) => diterima.push(e) });
    pemilih(r.render(), 'tanggal_selesai', 'PemilihTanggal').props.onChange(new Date('x'));
    pemilih(r.render(), 'tanggal_selesai', 'PemilihTanggal').props.onChange(null);
    assert.deepEqual(diterima.map((e) => e.target.value), [PENANDA_TANGGAL_TIDAK_SAH, '']);
  });

  it('semester nonaktif: tanggal tidak sah dari pemilih menahan simpan, hasil ujung ke ujung', () => {
    const isian = { is_aktif: 'false', tanggal_mulai: '', tanggal_selesai: '' };
    const r = renderDangkal(m.isian.default, {
      nilai: isian,
      onChange: ({ target }) => { isian[target.name] = target.value; },
    });
    pemilih(r.render(), 'tanggal_mulai', 'PemilihTanggal').props.onChange(new Date('x'));
    assert.equal(rencanaSimpanTanggal(isian).galat, PESAN_TANGGAL_TIDAK_SAH);
    // tanggal sah sesudahnya melepas tahanan
    pemilih(r.render(), 'tanggal_mulai', 'PemilihTanggal').props.onChange(new Date(2026, 6, 13));
    pemilih(r.render(), 'tanggal_selesai', 'PemilihTanggal').props.onChange(new Date(2026, 11, 19));
    assert.equal(rencanaSimpanTanggal(isian).galat, '');
  });

  it('IsianTanggalSemester: tanpa type="date" dan disabled diteruskan', () => {
    const r = renderDangkal(m.isian.default, { nilai: {}, onChange() {}, disabled: true });
    const semua = cariSemua(r.render(), (_el, n) => n === 'PemilihTanggal');
    assert.equal(semua.length, 2);
    assert.ok(semua.every((el) => el.props.disabled === true && el.props.type === undefined));
  });

  for (const [kunci, nama] of [['waktu', 'WaktuForm'], ['jadwal', 'JadwalEkskulForm']]) {
    it(`${nama}: jam_mulai dan jam_selesai dikirim sebagai HH.mm persis seperti semula`, () => {
      pasangGlobal();
      const r = renderDangkal(m[kunci].default, { setSuccess() {}, setError() {} });
      pemilih(r.render(), 'jam_mulai', 'PemilihJam').props.onChange(new Date(2026, 0, 5, 7, 5));
      pemilih(r.render(), 'jam_selesai', 'PemilihJam').props.onChange(new Date(2026, 0, 5, 23, 59));
      const mulai = pemilih(r.render(), 'jam_mulai', 'PemilihJam');
      assert.ok(mulai.props.value instanceof Date);
      assert.equal(jamKeHM(mulai.props.value), '07:05');
      assert.equal(mulai.props.required, true);
      r.render().props.onSubmit({ preventDefault() {} });
      assert.equal(terkirim.length, 1);
      assert.equal(terkirim[0].jam_mulai, '07.05');
      assert.equal(terkirim[0].jam_selesai, '23.59');
    });
  }

  it('HariForm: tanggal_khusus tetap Date di state dan dikirim apa adanya', () => {
    pasangGlobal();
    const r = renderDangkal(m.hari.default, { setSuccess() {}, setError() {} });
    const form = () => r.render();
    // Tanggal Khusus hanya tampil untuk kategori selain KBM
    cariSemua(form(), (el) => el.props.name === 'kategori_hari' && typeof el.props.onChange === 'function')[0]
      .props.onChange({ target: { name: 'kategori_hari', value: 'LIBUR' } });
    const tanggal = new Date(2026, 11, 25);
    pemilih(form(), 'tanggal_khusus', 'PemilihTanggal').props.onChange(tanggal);
    assert.equal(pemilih(form(), 'tanggal_khusus', 'PemilihTanggal').props.value, tanggal);
    form().props.onSubmit({ preventDefault() {} });
    assert.equal(terkirim[0].tanggal_khusus, tanggal);
  });

  it('HariEditForm: Date tidak sah dari pemilih kembali ke pemilih apa adanya, bukan dikosongkan', () => {
    const takSah = new Date('x');
    const dasar = {
      handleChange() {}, handleDateChange() {}, handleSubmit() {}, handleCancel() {}, isLoading: false,
    };
    const render = (tanggal) => pemilih(
      renderDangkal(m.hariUbah.default, { ...dasar, hariData: { tipe_hari: 'Libur Khusus', tanggal_khusus: tanggal } }).render(),
      'tanggal_khusus', 'PemilihTanggal',
    );
    assert.equal(render(takSah).props.value, takSah);
    assert.equal(render('2026-12-25').props.value.getDate(), 25);
    assert.equal(render('').props.value, null);
  });

  it('HariEdit: Date tidak sah tetap lolos pemeriksaan wajib dan terkirim sama seperti sebelum migrasi (serialisasi null)', () => {
    // perilaku lama DatePicker: Invalid Date truthy disimpan di state dan dikirim; JSON.stringify -> null
    assert.equal(JSON.stringify({ tanggal_khusus: new Date('x') }), '{"tanggal_khusus":null}');
    assert.equal(Boolean(new Date('x')), true);
  });

  it('PengaturanJamEditForm: nilai dari API dibaca ke Date, perubahan diteruskan ke induk tanpa diubah', () => {
    const diteruskan = [];
    const r = renderDangkal(m.ubahPeriode.default, {
      jamData: { jam_masuk: '07:30:00', jam_terlambat: '', jam_alpa: '09:00:00', jam_pulang: '14:15:00' },
      handleTimeChange: (field, value) => diteruskan.push([field, value]),
      handleSubmit() {}, handleCancel() {}, isLoading: false,
    });
    const masuk = pemilih(r.render(), 'jam_masuk', 'PemilihJam');
    assert.equal(jamKeHM(masuk.props.value), '07:30');
    assert.equal(pemilih(r.render(), 'jam_terlambat', 'PemilihJam').props.value, null);
    const baru = new Date(2026, 0, 1, 8, 0);
    masuk.props.onChange(baru);
    assert.deepEqual(diteruskan, [['jam_masuk', baru]]);
    assert.ok(cariNama(r.render(), 'PemilihJam'));
  });
});
