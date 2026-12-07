// Perilaku sambungan tanggal semester (W9-1) pada form tambah dan layar ubah: yang dikirim dan yang ditahan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      tambah: 'src/apps/admin-sekolah/semester-ajaran/Add/SemesterAjaranForm.jsx',
      layarUbah: 'src/views/apps/admin-sekolah/semester-ajaran/SemesterAjaranEdit.jsx',
      formUbah: 'src/apps/admin-sekolah/semester-ajaran/Edit/SemesterAjaranEditForm.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance$': 'export default {};',
        '(^|/)Alerts$': 'export default function Alerts() { return null; }',
        '(^|/)usePotretFormEdit$': `
          export default function usePotretFormEdit() {
            return { potret: { id: 's1', versi: 1, data: globalThis.__uji.detail }, status: 'siap', galat: null, cobaLagi: () => {} };
          }
        `,
      },
    },
  );
});

let terkirim;
let opsiMutasi;
const TAHUN = [{ id: 'ta-1', tahun_ajaran: '2026/2027', is_locked: false }];

beforeEach(() => {
  terkirim = [];
  globalThis.__uji = {
    params: { id: 's1' },
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ status: 'success', fetchStatus: 'idle', data: TAHUN }),
    useMutation: (opsi) => {
      opsiMutasi = opsi;
      return { isPending: false, isSuccess: false, mutate: (permintaan) => terkirim.push(permintaan) };
    },
  };
});

const kirimForm = (pohon) => pohon.props.onSubmit({ preventDefault: () => {} });
const isi = (ubah, nilai) => Object.entries(nilai).forEach(([name, value]) => ubah({ target: { name, value } }));

/** Form tambah: `ubah` mengisi kolom, `simpan` menekan Simpan, `cari` mencari anak pada render terbaru. */
function formTambah() {
  const alerts = [];
  const r = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: (v) => alerts.push(v) });
  const ubah = (e) => { cariNama(r.render(), 'IsianTanggalSemester').props.onChange(e); r.render(); };
  return {
    r,
    alerts,
    isi: (nilai) => isi(ubah, nilai),
    simpan: () => { kirimForm(r.render()); r.render(); },
    cari: (nama) => cariNama(r.render(), nama),
  };
}

/** Layar ubah: komponen isi form diambil dari pembungkus dengan detail yang diberikan. */
function layarUbah(detail) {
  globalThis.__uji.detail = detail;
  // pembacaan pertama = batas saat dipasang; sesudahnya daftar tahun ajaran sudah dimuat ulang
  let bacaCache = 0;
  globalThis.__uji.queryClient.getQueryState = () => ({ dataUpdateCount: bacaCache++ ? 1 : 0, errorUpdateCount: 0 });
  const pembungkus = renderDangkal(m.layarUbah.default);
  const el = cariNama(pembungkus.render(), 'IsiSemesterAjaranEdit');
  const r = renderDangkal(el.type, el.props);
  const form = () => cariNama(r.render(), 'SemesterAjaranEditForm').props;
  return {
    r,
    form,
    isi: (nilai) => isi((e) => { form().handleChange(e); r.render(); }, nilai),
    simpan: () => { form().handleSubmit({ preventDefault: () => {} }); r.render(); },
    cari: (nama) => cariNama(r.render(), nama),
  };
}

const DETAIL = Object.freeze({
  id: 's1', semester: 'ganjil', tahun_ajaran_id: 'ta-1', is_aktif: false, is_locked: false,
  tanggal_mulai: null, tanggal_selesai: null,
});

describe('butir 1 dan 2: isian tanggal tersambung ke form', () => {
  it('form tambah: dua isian ada; satu terisi ditahan dengan pesan tanpa permintaan', () => {
    const f = formTambah();
    assert.deepEqual(f.cari('IsianTanggalSemester').props.nilai, { tanggal_mulai: '', tanggal_selesai: '' });
    f.isi({ semester: 'ganjil', tahun_ajaran_id: 'ta-1', tanggal_mulai: '2026-07-13' });
    f.simpan();
    assert.equal(terkirim.length, 0);
    assert.match(f.cari('IsianTanggalSemester').props.galat, /berpasangan/);
    f.isi({ tanggal_selesai: '2026-12-19' });
    assert.equal(f.cari('IsianTanggalSemester').props.galat, '', 'pesan hilang sesudah isian diubah');
  });

  it('layar ubah: terisi dari detail; dikosongkan ditahan; simpan hal lain tidak mengirim tanggal', () => {
    const detail = { ...DETAIL, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' };
    const u = layarUbah(detail);
    assert.equal(u.form().semesterData.tanggal_mulai, '2026-07-13');
    assert.equal(u.form().semesterData.tanggal_selesai, '2026-12-19');
    u.isi({ tanggal_mulai: '', tanggal_selesai: '' });
    u.simpan();
    assert.equal(terkirim.length, 0);
    assert.match(u.form().galatTanggal, /belum dapat dikosongkan/);
    u.isi({ tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19', semester: 'genap' });
    u.simpan();
    assert.equal(terkirim.length, 1);
    assert.equal(Object.hasOwn(terkirim[0].data, 'tanggal_mulai'), false);
    assert.equal(terkirim[0].data.semester, 'genap');
  });

  it('form ubah meneruskan nilai tanggal ke komponen isian', () => {
    const pohon = m.formUbah.default({
      semesterData: { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19', is_aktif: 'false', is_locked: 'false' },
      tahunOptions: [], handleChange: () => {}, handleSubmit: () => {}, handleCancel: () => {},
    });
    const isian = cariNama(pohon, 'IsianTanggalSemester').props;
    assert.deepEqual(isian.nilai, { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
  });
});

describe('butir 2: sesudah hasil belum pasti, tanggal dikirim apa adanya', () => {
  it('kembali ke tanggal lama sesudah kirim yang tidak pasti tetap mengirim tanggal', () => {
    const u = layarUbah({ ...DETAIL, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
    opsiMutasi.onError(new Error('putus'), { data: { tanggal_mulai: '2026-07-20', tanggal_selesai: '2026-12-19' } });
    u.r.render();
    u.simpan();
    const konfirmasi = u.cari('DialogKonfirmasiTanggal');
    if (konfirmasi?.props.ringkasan) konfirmasi.props.onKonfirmasi();
    assert.equal(terkirim.length, 1);
    assert.equal(terkirim[0].data.tanggal_mulai, '2026-07-13');
  });
});

describe('butir 3: wajib tanggal ditahan di layar tanpa permintaan', () => {
  it('tambah semester aktif tanpa tanggal', () => {
    const f = formTambah();
    f.isi({ semester: 'ganjil', tahun_ajaran_id: 'ta-1', is_aktif: 'true' });
    f.simpan();
    assert.equal(terkirim.length, 0);
    assert.match(f.cari('IsianTanggalSemester').props.galat, /wajib diisi/);
  });

  it('ubah: mengaktifkan tanpa tanggal ditahan; semester yang sudah aktif tetap boleh disimpan', () => {
    const nonaktif = layarUbah(DETAIL);
    nonaktif.isi({ is_aktif: 'true' });
    nonaktif.simpan();
    assert.equal(terkirim.length, 0);
    assert.match(nonaktif.form().galatTanggal, /wajib diisi/);

    const aktif = layarUbah({ ...DETAIL, is_aktif: true });
    aktif.isi({ semester: 'genap' });
    aktif.simpan();
    assert.equal(terkirim.length, 1);
  });
});

const galatTanpaOffering = () => Object.assign(new Error('409'), {
  response: { status: 409, data: { kode: 'SEMESTER_TANPA_OFFERING', msg: 'x' } },
});
const LENGKAP = Object.freeze({
  semester: 'ganjil', tahun_ajaran_id: 'ta-1', is_aktif: 'true', tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19',
});

describe('butir 4: konfirmasi lama semester sebelum mengirim', () => {
  it('tambah: Simpan hanya membuka konfirmasi; Batal tidak mengirim dan isian tetap; Ya mengirim satu kali', () => {
    const f = formTambah();
    f.isi(LENGKAP);
    f.simpan();
    assert.equal(terkirim.length, 0);
    assert.equal(f.cari('DialogKonfirmasiTanggal').props.ringkasan.minggu, 23);
    f.cari('DialogKonfirmasiTanggal').props.onBatal();
    assert.equal(f.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
    assert.equal(terkirim.length, 0);
    assert.equal(f.cari('IsianTanggalSemester').props.nilai.tanggal_selesai, '2026-12-19');

    f.simpan();
    const ya = f.cari('DialogKonfirmasiTanggal').props.onKonfirmasi;
    ya();
    ya();
    assert.equal(terkirim.length, 1, 'klik ganda tetap satu permintaan');
    assert.equal(terkirim[0].data.tanggal_mulai, '2026-07-13');
    assert.equal(f.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
  });

  it('tambah: kirim ulang tanpa offering membawa tanggal dan tidak menanyakannya lagi', () => {
    const f = formTambah();
    f.isi(LENGKAP);
    f.simpan();
    f.cari('DialogKonfirmasiTanggal').props.onKonfirmasi();
    f.r.render();
    opsiMutasi.onError(galatTanpaOffering(), terkirim[0]);
    opsiMutasi.onSettled();
    f.cari('DialogKonfirmasiTanpaOffering').props.onKonfirmasi();
    assert.equal(terkirim.length, 2);
    assert.equal(terkirim[1].data.konfirmasi_tanpa_offering, true);
    assert.equal(terkirim[1].data.tanggal_selesai, '2026-12-19');
    assert.equal(f.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
  });

  it('ubah: aktivasi dengan tanggal baru dikonfirmasi dulu, lalu dialog tanpa offering tanpa tanya tanggal lagi', () => {
    const u = layarUbah(DETAIL);
    u.isi({ is_aktif: 'true', tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
    u.simpan();
    assert.equal(terkirim.length, 0);
    u.cari('DialogKonfirmasiTanggal').props.onKonfirmasi();
    u.r.render();
    assert.equal(terkirim.length, 1);
    opsiMutasi.onError(galatTanpaOffering(), terkirim[0]);
    opsiMutasi.onSettled();
    u.cari('DialogKonfirmasiTanpaOffering').props.onKonfirmasi();
    assert.equal(terkirim.length, 2);
    assert.equal(terkirim[1].data.tanggal_mulai, '2026-07-13');
    assert.equal(u.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
  });
});

describe('butir 5: galat menetap, semester terkunci, server lama', () => {
  it('409 tumpang tindih tidak menghapus isian', () => {
    const f = formTambah();
    f.isi(LENGKAP);
    f.simpan();
    f.cari('DialogKonfirmasiTanggal').props.onKonfirmasi();
    opsiMutasi.onError(Object.assign(new Error('409'), {
      response: { status: 409, data: { kode: 'SEMESTER_TANGGAL_TUMPANG_TINDIH', msg: 'x' } },
    }), terkirim[0]);
    opsiMutasi.onSettled();
    assert.match(f.cari('IsianTanggalSemester').props.galat, /bertumpang tindih/, 'tampil di dekat isian tanggal');
    assert.equal(f.alerts.at(-1), '', 'tidak digandakan di atas kartu');
    assert.deepEqual(f.cari('IsianTanggalSemester').props.nilai, {
      tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19',
    });
  });

  it('layar ubah: 409 tanggal tampil di dekat isian; galat lain tetap di atas', () => {
    const u = layarUbah(DETAIL);
    const jawab = (data) => {
      opsiMutasi.onError(Object.assign(new Error('409'), { response: { status: 409, data } }), { data: {} });
      u.r.render();
    };
    jawab({ kode: 'SEMESTER_TANGGAL_WAJIB', msg: 'x' });
    assert.match(u.form().galatTanggal, /sebelum mengaktifkannya/);
    assert.equal(u.cari('AlertOtomatis'), null);
    jawab({ msg: 'Semester ganjil untuk tahun ajaran ini sudah ada' });
    assert.equal(u.cari('AlertOtomatis').props.durasi, 0);
  });

  it('semester terkunci: isian tanggal nonaktif dengan keterangan, juga sesudah memilih Terbuka', () => {
    const u = layarUbah({ ...DETAIL, is_locked: true });
    assert.equal(u.form().tanggalTerkunci, true);
    assert.match(u.form().keteranganTanggal, /Semester terkunci/);
    u.isi({ is_locked: 'false' });
    assert.equal(u.form().tanggalTerkunci, true, 'server menolak tanggal selama tersimpan terkunci');
  });

  it('form ubah menonaktifkan isian bila terkunci tersimpan atau dipilih terkunci', () => {
    const nonaktif = (props, is_locked) => cariNama(m.formUbah.default({
      semesterData: { is_aktif: 'false', is_locked }, tahunOptions: [],
      handleChange: () => {}, handleSubmit: () => {}, handleCancel: () => {}, ...props,
    }), 'IsianTanggalSemester').props.disabled;
    assert.equal(nonaktif({}, 'false'), false);
    assert.equal(nonaktif({}, 'true'), true);
    assert.equal(nonaktif({ tanggalTerkunci: true }, 'false'), true);
  });

  it('server lama tanpa bidang tanggal: layar terbuka dan mengaktifkan tidak mengirim kunci tanggal', () => {
    const { tanggal_mulai: _a, tanggal_selesai: _b, ...lama } = DETAIL;
    const u = layarUbah(lama);
    assert.equal(u.form().semesterData.tanggal_mulai, '');
    u.isi({ is_aktif: 'true' });
    u.simpan();
    assert.equal(terkirim.length, 1);
    assert.equal(Object.hasOwn(terkirim[0].data, 'tanggal_mulai'), false);
  });
});

describe('persetujuan lama semester batal bila isian berubah', () => {
  const batalSendiri = (layar) => {
    layar.simpan();
    const ya = layar.cari('DialogKonfirmasiTanggal').props.onKonfirmasi;
    assert.notEqual(layar.cari('DialogKonfirmasiTanggal').props.ringkasan, null, 'dialog terbuka');
    return ya;
  };
  const tertutupTanpaKirim = (layar) => {
    const dialog = layar.cari('DialogKonfirmasiTanggal').props;
    assert.equal(dialog.ringkasan, null);
    dialog.onKonfirmasi();
    assert.equal(terkirim.length, 0);
  };

  it('tambah: isian diubah selagi dialog terbuka', () => {
    const f = formTambah();
    f.isi(LENGKAP);
    batalSendiri(f);
    f.isi({ tanggal_selesai: '2026-07-27' });
    tertutupTanpaKirim(f);
  });

  it('tambah: tahun ajaran terpilih hilang dari daftar selagi dialog terbuka', () => {
    const f = formTambah();
    f.isi(LENGKAP);
    batalSendiri(f);
    const kosong = [];
    globalThis.__uji.useQuery = () => ({ status: 'success', fetchStatus: 'idle', data: kosong });
    tertutupTanpaKirim(f);
  });

  it('ubah: isian diubah selagi dialog terbuka', () => {
    const u = layarUbah(DETAIL);
    u.isi({ tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
    batalSendiri(u);
    u.isi({ tanggal_selesai: '2026-07-27' });
    tertutupTanpaKirim(u);
  });
});

describe('layar ubah: tombol dialog konfirmasi tanggal', () => {
  it('Batal tidak mengirim dan isian tetap; klik ganda Ya tetap satu permintaan', () => {
    const u = layarUbah(DETAIL);
    u.isi({ tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
    u.simpan();
    const batal = u.cari('DialogKonfirmasiTanggal').props.onBatal;
    batal();
    batal();
    assert.equal(u.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
    assert.equal(terkirim.length, 0);
    assert.equal(u.form().semesterData.tanggal_selesai, '2026-12-19');

    u.simpan();
    const ya = u.cari('DialogKonfirmasiTanggal').props.onKonfirmasi;
    ya();
    ya();
    assert.equal(terkirim.length, 1);
    assert.equal(u.cari('DialogKonfirmasiTanggal').props.ringkasan, null);
  });
});

describe('sukses mengosongkan pesan di dekat isian tanggal', () => {
  const sukses = () => opsiMutasi.onSuccess({ msg: 'ok' }, { data: {} });

  it('tambah', () => {
    const f = formTambah();
    f.isi({ semester: 'ganjil', tahun_ajaran_id: 'ta-1', tanggal_mulai: '2026-07-13' });
    f.simpan();
    assert.notEqual(f.cari('IsianTanggalSemester').props.galat, '');
    sukses();
    assert.equal(f.cari('IsianTanggalSemester').props.galat, '');
  });

  it('ubah', () => {
    const u = layarUbah(DETAIL);
    u.isi({ tanggal_mulai: '2026-07-13' });
    u.simpan();
    assert.notEqual(u.form().galatTanggal, '');
    sukses();
    u.r.render();
    assert.equal(u.form().galatTanggal, '');
  });
});
