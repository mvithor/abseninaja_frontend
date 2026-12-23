// Sambungan halaman Tenggat Waka: kueri tetap, keadaan halaman, dan dialog tambah, ubah, hapus.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarList.jsx',
    tambah: 'src/apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx',
    ubah: 'src/apps/waka-kurikulum/deadline/Edit/DeadlinePerangkatAjarEditForm.jsx',
    hapus: 'src/apps/waka-kurikulum/deadline/DialogHapusTenggat.jsx',
  }, {
    tiruan: {
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'useJenisPerangkat$': 'export const useJenisPerangkat = () => globalThis.__uji.jenis;',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.http("get", ...a),'
        + 'post: (...a) => globalThis.__uji.http("post", ...a), patch: (...a) => globalThis.__uji.http("patch", ...a),'
        + 'delete: (...a) => globalThis.__uji.http("delete", ...a) };',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
      'pemilih/PemilihJam$': 'export default function PemilihJam() { return null; }',
    },
  });
});

const API = '/api/v1/waka-kurikulum/perangkat-ajar/deadline';
const JENIS = [{ kode: 'cp', label: 'Capaian Pembelajaran', label_singkat: 'CP' }, { kode: 'tp', label: 'Tujuan Pembelajaran', label_singkat: 'TP' }];
const AKTIF = { id: 's-1', label: 'Ganjil', is_aktif: true };
const ARSIP = { id: 's-0', label: 'Genap', is_aktif: false };
const TENGGAT = {
  id: 'd-1', semester_ajaran_id: 's-1', semester_ajaran: AKTIF, jenis: JENIS[0], tanggal_deadline: '2099-01-04',
  jam_deadline: '23:59', deadline: '2099-01-04T23:59:00+07:00', keterangan: 'Lama',
};
const SEMESTER = { options: [AKTIF, ARSIP], semesterId: 's-1', isArsip: false, isLoading: false, isError: false, setSemesterId: () => {}, refetch: () => {} };
const komponen = (pohon, nama) => cariSemua(pohon, (_e, n) => n === nama);
const tombol = (pohon, teks) => cariSemua(pohon, (e, n) => n === 'button' && teksPohon(e) === teks);
const tunggu = () => new Promise((a) => { setTimeout(a, 0); });
const mutasiNyata = (opsi) => ({
  isPending: false,
  mutate: async (variabel) => {
    try {
      opsi.onSuccess?.(await opsi.mutationFn(variabel), variabel);
    } catch (e) {
      opsi.onError?.(e, variabel);
    } finally {
      opsi.onSettled?.();
    }
  },
});

const halaman = ({ list = [TENGGAT], semester = {}, kueri = {}, dialogRute } = {}) => {
  const kunci = [];
  const toast = [];
  const navigasi = [];
  globalThis.__uji = {
    semester: { ...SEMESTER, ...semester },
    jenis: { data: JENIS, isError: false, refetch: () => {} },
    konteks: (t) => toast.push(t),
    navigate: (...a) => navigasi.push(a),
    useQuery: (opsi) => {
      kunci.push(opsi.queryKey[0]);
      if (opsi.queryKey[0] === 'waka-deadline-list') return { data: list, isError: false, fetchStatus: 'idle', refetch: () => {}, ...kueri };
      return { data: undefined, isLoading: false, isError: false };
    },
    queryClient: { invalidateQueries: () => {} },
  };
  let pohon;
  const d = renderDangkal(() => { pohon = m.halaman.IsiTenggat({ dialogRute }); return pohon; });
  return {
    kunci, toast, navigasi,
    pohon: () => pohon,
    render: () => d.render(),
    satu: (nama) => komponen(pohon, nama)[0]?.props,
  };
};

describe('halaman Tenggat', () => {
  it('jumlah kueri tetap berapa pun jumlah tenggat', () => {
    const banyak = Array.from({ length: 20 }, (_, i) => ({ ...TENGGAT, id: `d-${i}`, jenis: { kode: `k${i}`, label: `J${i}` } }));
    const satu = halaman();
    assert.equal(halaman({ list: banyak }).kunci.length, satu.kunci.length);
    assert.deepEqual([...new Set(satu.kunci)].sort(), [
      'waka-deadline-detail', 'waka-deadline-list', 'waka-permintaan-buka-kunci', 'waka-perangkat-ringkasan',
    ].sort());
  });

  it('berisi: papan menerima baris semua jenis, termasuk yang belum diatur', () => {
    const papan = halaman().satu('PapanTenggat');
    assert.deepEqual(papan.baris.map((b) => [b.kode, b.status]), [['cp', 'J'], ['tp', 'N']]);
  });

  it('kosong: ajakan menambah; arsip tanpa tombol tambah', () => {
    const r = halaman({ list: [] });
    assert.equal(r.satu('KeadaanKosong').judul, 'Belum ada tenggat di semester ini');
    assert.equal(tombol(r.pohon(), 'Tambah tenggat').length, 2);
    const arsip = halaman({ list: [], semester: { semesterId: 's-0', isArsip: true } });
    assert.equal(tombol(arsip.pohon(), 'Tambah tenggat').length, 0);
    assert.ok(arsip.satu('BannerArsip'));
  });

  it('gagal dan luring: Coba lagi, bukan keadaan kosong', () => {
    for (const kueri of [{ data: undefined, isError: true, error: new Error('x') }, { data: undefined, fetchStatus: 'paused' }]) {
      const r = halaman({ kueri });
      assert.equal(r.satu('KeadaanGagal').judul, 'Tenggat belum bisa dimuat');
      assert.equal(r.satu('KeadaanKosong'), undefined);
    }
    assert.ok(halaman({ kueri: { data: undefined } }).satu('KeadaanMuat'));
  });

  it('rute tambah membuka dialognya; di semester arsip memakai semester aktif', () => {
    const r = halaman({ dialogRute: { mode: 'tambah' }, semester: { semesterId: 's-0', isArsip: true } });
    assert.equal(r.satu('DeadlinePerangkatAjarForm').semester.id, 's-1');
    r.satu('DeadlinePerangkatAjarForm').onTutup();
    assert.deepEqual(r.navigasi, [['/dashboard/waka-kurikulum/deadline?semester=s-0', { replace: true }]]);
  });

  it('hapus dari rincian: dialog, lalu pemberitahuan', () => {
    const r = halaman();
    r.satu('PapanTenggat').onHapus(TENGGAT);
    r.render();
    r.satu('DialogHapusTenggat').onSelesai();
    r.render();
    assert.equal(r.satu('DialogHapusTenggat'), undefined);
    assert.deepEqual(r.toast, [{ judul: 'Tenggat dihapus', teks: 'CP tidak terkunci otomatis lagi.' }]);
  });
});

const dialog = (modul, props, { list = [], jawab = async () => ({ data: {} }) } = {}) => {
  const kiriman = [];
  const selesai = [];
  const gagal = [];
  globalThis.__uji = {
    jenis: { data: JENIS, isLoading: false },
    http: (...a) => { kiriman.push(a); return jawab(); },
    useQuery: () => ({ data: list, isLoading: false }),
    useMutation: mutasiNyata,
    queryClient: { invalidateQueries: () => {} },
  };
  let pohon;
  const d = renderDangkal(() => {
    pohon = modul.default({
      hariIni: '2026-12-20', sekarang: new Date(2026, 11, 20, 10), onTutup: () => {},
      onSelesai: (h) => selesai.push(h), onGagal: (p) => gagal.push(p), ...props,
    });
    return pohon;
  });
  const elemen = (id) => cariSemua(pohon, (e) => e.props.id === id)[0];
  return {
    kiriman, selesai, gagal,
    pohon: () => pohon,
    elemen,
    render: () => d.render(),
    galat: () => komponen(pohon, 'GalatDialog').map((g) => g.props.pesan).filter(Boolean),
    kirim: async () => { elemen('tf-form').props.onSubmit({ preventDefault: () => {} }); await tunggu(); d.render(); },
  };
};

describe('dialog tambah', () => {
  const isi = (r, kode) => {
    r.elemen('tf-j').props.onChange({ target: { value: kode } });
    komponen(r.pohon(), 'PemilihTanggal')[0].props.onChange(new Date(2099, 0, 9));
    r.render();
  };

  it('jenis baru: POST berisi semester, jenis, tanggal, jam 23:59, dan keterangan', async () => {
    const r = dialog(m.tambah, { semester: AKTIF });
    isi(r, 'tp');
    r.elemen('tf-form');
    komponen(r.pohon(), 'IsianKeterangan')[0].props.onUbah('  Catatan  ');
    r.render();
    await r.kirim();
    assert.deepEqual(r.kiriman, [['post', API, {
      semester_ajaran_id: 's-1', jenis: 'tp', tanggal_deadline: '2099-01-09', jam_deadline: '23:59', keterangan: 'Catatan',
    }]]);
    assert.deepEqual(r.selesai, [{ kode: 'tp', tanggal: '2099-01-09', jam: '23:59' }]);
  });

  it('jenis yang sudah punya tenggat: PATCH menggantinya tanpa menghapus keterangan lama', async () => {
    const r = dialog(m.tambah, { semester: AKTIF }, { list: [TENGGAT] });
    isi(r, 'cp');
    await r.kirim();
    assert.deepEqual(r.kiriman, [['patch', `${API}/d-1`, { tanggal_deadline: '2099-01-09', jam_deadline: '23:59' }]]);
  });

  it('isian belum lengkap: tanpa kiriman; galat server tampil di dialog', async () => {
    const r = dialog(m.tambah, { semester: AKTIF }, { jawab: async () => { throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: 'Sudah ada' } } }); } });
    await r.kirim();
    assert.equal(r.kiriman.length, 0);
    isi(r, 'tp');
    await r.kirim();
    assert.deepEqual(r.galat(), ['Sudah ada']);
    assert.equal(r.selesai.length, 0);
  });
});

describe('dialog ubah', () => {
  it('PATCH tanggal, jam, dan keterangan; keterangan kosong dikirim kosong', async () => {
    const r = dialog(m.ubah, { deadline: TENGGAT });
    komponen(r.pohon(), 'IsianKeterangan')[0].props.onUbah('   ');
    r.render();
    await r.kirim();
    assert.deepEqual(r.kiriman, [['patch', `${API}/d-1`, { tanggal_deadline: '2099-01-04', jam_deadline: '23:59', keterangan: '' }]]);
  });

  it('semester arsip: tanpa tombol simpan dan tanpa kiriman', async () => {
    const r = dialog(m.ubah, { deadline: { ...TENGGAT, semester_ajaran: ARSIP } });
    assert.equal(cariSemua(r.pohon(), (e) => e.props.type === 'submit').length, 0);
    await r.kirim();
    assert.equal(r.kiriman.length, 0);
    assert.match(r.galat()[0], /diarsipkan/);
  });

  it('tenggat sudah lewat: diperingatkan', () => {
    const r = dialog(m.ubah, { deadline: { ...TENGGAT, tanggal_deadline: '2026-01-04', deadline: '2026-01-04T23:59:00+07:00' } });
    assert.match(r.galat()[0], /sedang terkunci/);
  });
});

describe('dialog hapus', () => {
  it('DELETE sekali walau ditekan dua kali; galat diteruskan ke halaman', async () => {
    const r = dialog(m.hapus, { deadline: TENGGAT, belum: 3 });
    const hapus = tombol(r.pohon(), 'Hapus tenggat')[0].props.onClick;
    hapus();
    hapus();
    await tunggu();
    assert.deepEqual(r.kiriman, [['delete', `${API}/d-1`]]);

    const g = dialog(m.hapus, { deadline: TENGGAT }, { jawab: async () => { throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: 'Arsip' } } }); } });
    tombol(g.pohon(), 'Hapus tenggat')[0].props.onClick();
    await tunggu();
    assert.deepEqual(g.gagal, ['Arsip']);
  });
});
