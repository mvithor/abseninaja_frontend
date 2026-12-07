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
