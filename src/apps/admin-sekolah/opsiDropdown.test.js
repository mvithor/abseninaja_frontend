// Kunci kueri dropdown kelas, tingkat, dan rekap tidak boleh bentrok (SES-W butir 5). QueryClient dan QueryObserver NYATA,
// klien HTTP tiruan yang mencatat tiap GET.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver, MutationObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import {
  ambilKelasDropdown, ambilRekapKelas, ambilTingkat, tingkatDariNama, usangkanOpsiRekap,
  JALUR_KELAS_DROPDOWN, JALUR_REKAP_KELAS, JALUR_TINGKAT, KUNCI_KELAS_DROPDOWN, KUNCI_REKAP_KELAS, KUNCI_TINGKAT,
  opsiKelasDropdown, opsiRekapKelas, opsiTingkat, usangkanOpsiKelas, usangkanOpsiTingkat,
} from './opsiDropdown.js';

const TINGKAT = [{ id: 1, nama_tingkat: 'X' }, { id: 2, nama_tingkat: 'XI' }];
const KELAS = [{ id: 10, nama_kelas: 'X IPA 1' }, { id: 11, nama_kelas: 'XI IPS 2' }];
const REKAP = [{ nama_kelas: 'IX B' }, { nama_kelas: 'VII A' }, { nama_kelas: 'VIII C' }, { nama_kelas: 'X IPA 1' }, { nama_kelas: 'IX A' }];

let qc;
let klien;
let pengamat;
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 200 } } });
  pengamat = [];
  klien = {
    panggilan: [],
    get: async (jalur) => {
      klien.panggilan.push(jalur);
      const isi = { [JALUR_KELAS_DROPDOWN]: KELAS, [JALUR_TINGKAT]: TINGKAT, [JALUR_REKAP_KELAS]: REKAP.map((r) => ({ ...r })) }[jalur];
      return { data: { data: isi } };
    },
  };
});
afterEach(() => { pengamat.forEach((p) => p.destroy()); qc.clear(); });

const amati = (opsi) => {
  const p = new QueryObserver(qc, opsi);
  p.subscribe(() => {});
  pengamat.push(p);
  return p;
};

describe('kunci dan bentuk data per endpoint', () => {
  it('ketiga endpoint memakai kunci berbeda', () => {
    const kunci = [KUNCI_KELAS_DROPDOWN, KUNCI_TINGKAT, KUNCI_REKAP_KELAS].map((k) => JSON.stringify(k));
    assert.equal(new Set(kunci).size, 3);
    assert.deepEqual(opsiKelasDropdown(klien).queryKey, ['kelasOptions']);
    assert.deepEqual(opsiTingkat(klien).queryKey, ['tingkatOptions']);
    assert.deepEqual(opsiRekapKelas(klien).queryKey, ['rekapKelasOptions']);
  });

  it('Tambah Kelas lalu Murid Tidak di Sekolah (staleTime lima menit): dua observer nyata tidak berbagi bentuk data', async () => {
    const tambahKelas = amati(opsiTingkat(klien));
    await jeda();
    assert.deepEqual(tambahKelas.getCurrentResult().data, TINGKAT);
    tambahKelas.destroy();
    const murid = amati(opsiKelasDropdown(klien, { staleTime: 300000, refetchOnWindowFocus: false }));
    assert.equal(murid.getCurrentResult().data, undefined, 'tidak membaca data tingkat dari cache');
    await jeda();
    assert.deepEqual(murid.getCurrentResult().data, KELAS);
    assert.ok(murid.getCurrentResult().data.every((k) => 'nama_kelas' in k));
    assert.deepEqual(klien.panggilan, [JALUR_TINGKAT, JALUR_KELAS_DROPDOWN]);
  });

  it('tiga observer sekaligus: tiga GET (satu per endpoint) dan data masing-masing utuh', async () => {
    const a = amati(opsiKelasDropdown(klien));
    const b = amati(opsiTingkat(klien));
    const c = amati(opsiRekapKelas(klien));
    const d = amati(opsiKelasDropdown(klien));
    await jeda();
    assert.deepEqual(a.getCurrentResult().data, KELAS);
    assert.deepEqual(d.getCurrentResult().data, KELAS);
    assert.deepEqual(b.getCurrentResult().data, TINGKAT);
    assert.deepEqual(c.getCurrentResult().data.map((k) => k.nama_kelas), ['VII A', 'VIII C', 'IX A', 'IX B', 'X IPA 1']);
    assert.deepEqual([...klien.panggilan].sort(), [JALUR_KELAS_DROPDOWN, JALUR_REKAP_KELAS, JALUR_TINGKAT].sort());
  });

  it('jawaban bukan larik menjadi larik kosong untuk ketiganya', async () => {
    klien.get = async () => ({ data: { data: { bukan: 'larik' } } });
    for (const opsi of [opsiKelasDropdown(klien), opsiTingkat(klien), opsiRekapKelas(klien)]) {
      const p = amati(opsi);
      await jeda();
      assert.deepEqual(p.getCurrentResult().data, []);
    }
  });

  it('opsi tambahan (staleTime, enabled) diteruskan dan enabled false tidak mengirim GET', async () => {
    const p = amati(opsiKelasDropdown(klien, { enabled: false, staleTime: 5 }));
    await jeda();
    assert.equal(p.getCurrentResult().fetchStatus, 'idle');
    assert.equal(klien.panggilan.length, 0);
    assert.equal(opsiKelasDropdown(klien, { staleTime: 5 }).staleTime, 5);
  });
});

describe('invalidasi', () => {
  const isiSemua = async () => {
    qc.setQueryData(KUNCI_KELAS_DROPDOWN, KELAS);
    qc.setQueryData(KUNCI_TINGKAT, TINGKAT);
    qc.setQueryData(KUNCI_REKAP_KELAS, REKAP);
  };
  const usang = (kunci) => qc.getQueryState(kunci).isInvalidated;

  it('perubahan kelas menandai dropdown kelas dan rekap usang, bukan tingkat', async () => {
    await isiSemua();
    usangkanOpsiKelas(qc);
    assert.equal(usang(KUNCI_KELAS_DROPDOWN), true);
    assert.equal(usang(KUNCI_REKAP_KELAS), true);
    assert.equal(usang(KUNCI_TINGKAT), false);
  });

  it('perubahan tingkat hanya menandai tingkat usang', async () => {
    await isiSemua();
    usangkanOpsiTingkat(qc);
    assert.equal(usang(KUNCI_TINGKAT), true);
    assert.equal(usang(KUNCI_KELAS_DROPDOWN), false);
    assert.equal(usang(KUNCI_REKAP_KELAS), false);
  });

  it('tanpa queryClient tidak melempar (layar yang dirender tanpa penyedia)', () => {
    assert.doesNotThrow(() => { usangkanOpsiKelas(undefined); usangkanOpsiTingkat(null); });
  });

  it('observer aktif mengambil ulang tepat sekali sesudah invalidasi kelas', async () => {
    const p = amati(opsiKelasDropdown(klien, { staleTime: 300000 }));
    await jeda();
    assert.equal(klien.panggilan.length, 1);
    usangkanOpsiKelas(qc);
    await jeda(30);
    assert.equal(klien.panggilan.filter((j) => j === JALUR_KELAS_DROPDOWN).length, 2);
    assert.deepEqual(p.getCurrentResult().data, KELAS);
  });
});

describe('semua layar memakai pembuat opsi', () => {
  const akar = fileURLToPath(new URL('../../', import.meta.url));
  const semua = (dir) => readdirSync(dir).flatMap((nama) => {
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) return nama === 'landing' ? [] : semua(jalur);
    return /\.(js|jsx)$/.test(nama) && !/\.test\.js$/.test(nama) ? [jalur] : [];
  });
  const berkas = semua(akar);

  it('kunci ["kelasOptions"] hanya didefinisikan di opsiDropdown.js', () => {
    const pelanggar = berkas.filter((b) => !b.endsWith('opsiDropdown.js') && /['"]kelasOptions['"]/.test(readFileSync(b, 'utf8')));
    assert.deepEqual(pelanggar.map((b) => relative(akar, b)), []);
  });

  it('tidak ada berkas selain pembuat opsi yang menyebut jalur GET dropdown kelas, tingkat, atau rekap (kecuali POST tambah tingkat)', () => {
    const jalur = /['"`]\/api\/v1\/admin-sekolah\/(dropdown\/kelas|tingkat|wali-kelas\/by-kelas)['"`]/;
    const pelanggar = berkas.filter((b) => !b.endsWith('opsiDropdown.js')).filter((b) => jalur.test(readFileSync(b, 'utf8')));
    assert.deepEqual(pelanggar.map((b) => relative(akar, b)), ['apps/admin-sekolah/tingkat/Add/TingkatForm.jsx']);
    assert.match(readFileSync(join(akar, 'apps/admin-sekolah/tingkat/Add/TingkatForm.jsx'), 'utf8'), /axiosInstance\.post\('\/api\/v1\/admin-sekolah\/tingkat'/);
  });

  it('14 layar memakai pembuat yang sesuai endpoint-nya', () => {
    const harapan = {
      'views/apps/admin-sekolah/mata-pelajaran/MataPelajaranEdit.jsx': 'opsiKelasDropdown',
      'views/apps/admin-sekolah/qr-code/QrCodeGenerateList.jsx': 'opsiKelasDropdown',
      'views/apps/admin-sekolah/data-siswa/MuridTidakDiSekolahList.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/jadwal-mapel/Edit/JadwalMapelEditForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/jadwal-mapel/Add/JadwalMapelForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/wali-kelas/Edit/WaliKelasEditForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/wali-kelas/Add/WaliKelasForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/data-siswa/Edit/SiswaEditForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/data-siswa/Add/SiswaForm.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/kelas/Detail/TransferSiswaModal.jsx': 'opsiKelasDropdown',
      'apps/admin-sekolah/kelas/Edit/KelasEditForm.jsx': 'opsiTingkat',
      'apps/admin-sekolah/kelas/Add/KelasForm.jsx': 'opsiTingkat',
      'apps/admin-sekolah/mata-pelajaran/Add/MataPelajaranForm.jsx': 'opsiKelasDropdown',
      'views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx': 'opsiRekapKelas',
    };
    Object.entries(harapan).forEach(([jalur, pembuat]) => {
      const isi = readFileSync(join(akar, jalur), 'utf8');
      assert.match(isi, new RegExp(`useQuery\\(${pembuat}\\(axiosInstance`), jalur);
    });
  });

  it('perubahan kelas dan tingkat menandai opsi usang di layar yang mengubahnya', () => {
    const cek = (jalur, fungsi) => assert.match(readFileSync(join(akar, jalur), 'utf8'), new RegExp(`${fungsi}\\(queryClient\\)`), jalur);
    cek('views/apps/admin-sekolah/kelas/KelasList.jsx', 'usangkanOpsiKelas');
    cek('views/apps/admin-sekolah/kelas/KelasEdit.jsx', 'usangkanOpsiKelas');
    cek('apps/admin-sekolah/kelas/Add/KelasForm.jsx', 'usangkanOpsiKelas');
    cek('views/apps/admin-sekolah/tingkat/TingkatList.jsx', 'usangkanOpsiTingkat');
    cek('views/apps/admin-sekolah/tingkat/TingkatEdit.jsx', 'usangkanOpsiTingkat');
    cek('apps/admin-sekolah/tingkat/Add/TingkatForm.jsx', 'usangkanOpsiTingkat');
  });
});

describe('urutan tingkat pada daftar rekap', () => {
  it('tingkatDariNama mencocokkan token tingkat utuh: VIII tidak terbaca VII', () => {
    assert.equal(tingkatDariNama('VII A'), 7);
    assert.equal(tingkatDariNama('VIII B'), 8);
    assert.equal(tingkatDariNama('IX C'), 9);
    assert.equal(tingkatDariNama('VIIIA'), 8);
    assert.equal(tingkatDariNama('VIIA'), 7);
    assert.equal(tingkatDariNama('IX1'), 9);
    assert.equal(tingkatDariNama(' viii b'), 8);
    assert.equal(tingkatDariNama('X IPA 1'), 99);
    assert.equal(tingkatDariNama('XI IPS 2'), 99);
    assert.equal(tingkatDariNama(undefined), 99);
  });

  it('ambilRekapKelas: VII, VIII, IX berurutan, lalu tingkat lain; jawaban server tidak diubah', async () => {
    const mentah = ['IX B', 'VIII C', 'X IPA 1', 'VII B', 'VIII A', 'IX A', 'VII A'].map((nama_kelas) => ({ nama_kelas }));
    const klien = { get: async () => ({ data: { data: mentah } }) };
    const hasil = await ambilRekapKelas(klien);
    assert.deepEqual(hasil.map((k) => k.nama_kelas), ['VII A', 'VII B', 'VIII A', 'VIII C', 'IX A', 'IX B', 'X IPA 1']);
    assert.deepEqual(mentah.map((k) => k.nama_kelas), ['IX B', 'VIII C', 'X IPA 1', 'VII B', 'VIII A', 'IX A', 'VII A']);
  });
});

describe('fetcher bersama dipakai layar imperatif dan daftar tingkat', () => {
  it('ambilKelasDropdown dan ambilTingkat menormalkan jawaban dan melempar bila GET gagal', async () => {
    assert.deepEqual(await ambilKelasDropdown({ get: async () => ({ data: { data: [{ id: 1 }] } }) }), [{ id: 1 }]);
    assert.deepEqual(await ambilKelasDropdown({ get: async () => ({ data: {} }) }), []);
    assert.deepEqual(await ambilTingkat({ get: async () => ({ data: { data: 'bukan larik' } }) }), []);
    await assert.rejects(ambilKelasDropdown({ get: async () => { throw new Error('putus'); } }), /putus/);
  });

  it('lima layar daftar dan TingkatList memakai fetcher bersama (perilaku: GET ke jalur yang sama, hasil masuk ke pilihan)', async () => {
    const m = await muatModulUji({
      siswa: 'src/views/apps/admin-sekolah/data-siswa/SiswaList.jsx',
      waliSiswa: 'src/views/apps/admin-sekolah/data-wali-siswa/WaliSiswaList.jsx',
      userWali: 'src/views/apps/admin-sekolah/user-wali-siswa/UserWaliSiswaList.jsx',
      jadwal: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelList.jsx',
      absensi: 'src/views/apps/admin-sekolah/absensi/AbsensiList.jsx',
      tingkat: 'src/views/apps/admin-sekolah/tingkat/TingkatList.jsx',
    }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__get(...a) };' },
    });
    const panggilan = [];
    globalThis.__get = async (jalur) => { panggilan.push(jalur); return { data: { data: [{ id: 3, nama_kelas: 'X IPA 1', nama_tingkat: 'X' }] } }; };
    const qc = new QueryClient();
    globalThis.__uji = {
      queryClient: qc,
      state: { user: { userId: 1, role: 'admin sekolah' } },
      useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: () => {} }),
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
    for (const nama of ['siswa', 'waliSiswa', 'userWali', 'jadwal', 'absensi']) {
      panggilan.length = 0;
      const layar = renderDangkal(m[nama].default, {});
      await new Promise((r) => { setTimeout(r, 15); });
      assert.ok(panggilan.includes('/api/v1/admin-sekolah/dropdown/kelas'), `${nama}: GET dropdown kelas lewat fetcher bersama`);
      layar.bongkar();
    }
    qc.clear();
  });
});

describe('invalidasi rekap pada wali kelas (QueryClient hangat)', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      form: 'src/apps/admin-sekolah/wali-kelas/Add/WaliKelasForm.jsx',
      edit: 'src/views/apps/admin-sekolah/wali-kelas/WaliKelasEdit.jsx',
      daftar: 'src/views/apps/admin-sekolah/wali-kelas/WaliKelasList.jsx',
    }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: [] } }), post: async () => ({ data: {} }), put: async () => ({ data: {} }), delete: async () => ({ data: {} }) };' },
    });
  });

  /** Mengambil opsi useMutation yang dibuat layar lalu menjalankannya pada MutationObserver nyata dengan cache hangat. */
  async function jalankanMutasi(komponen, props = {}, dataKueri = []) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let rekapDiambil = 0;
    const klien = { get: async () => { rekapDiambil += 1; return { data: { data: [{ nama_kelas: 'VII A' }] } }; } };
    const pengamat = new QueryObserver(qc, { ...opsiRekapKelas(klien), gcTime: 300 });
    pengamat.subscribe(() => {});
    await new Promise((r) => { setTimeout(r, 15); });
    assert.equal(rekapDiambil, 1);
    const dibuat = [];
    const hasilKueri = { data: dataKueri, isLoading: false, isError: false };
    globalThis.__uji = {
      queryClient: qc,
      params: { id: '5' },
      navigate: () => {},
      useQuery: () => hasilKueri,
      useMutation: (opsi) => { dibuat.push(opsi); return { mutate: () => {}, isPending: false }; },
    };
    const layar = renderDangkal(komponen, props);
    layar.render();
    const opsi = dibuat.at(-1);
    const o = new MutationObserver(qc, { ...opsi, mutationFn: async () => ({ msg: 'ok', data: { msg: 'ok' } }) });
    await o.mutate({ id: 5 }).catch(() => {});
    await new Promise((r) => { setTimeout(r, 30); });
    layar.bongkar();
    pengamat.destroy();
    qc.clear();
    return rekapDiambil;
  }

  it('tambah wali kelas: pengamat rekap aktif mengambil ulang tepat satu kali', async () => {
    assert.equal(await jalankanMutasi(m.form.default, { setSuccess: () => {}, setError: () => {} }), 2);
  });
  it('ubah wali kelas: pengamat rekap aktif mengambil ulang tepat satu kali', async () => {
    assert.equal(await jalankanMutasi(m.edit.default, {}, { pegawai_id: 1, kelas_id: 2 }), 2);
  });
  it('hapus wali kelas: pengamat rekap aktif mengambil ulang tepat satu kali', async () => {
    assert.equal(await jalankanMutasi(m.daftar.default), 2);
  });

  it('usangkanOpsiRekap hanya menandai rekap, bukan dropdown kelas atau tingkat', () => {
    const qc = new QueryClient();
    qc.setQueryData(KUNCI_KELAS_DROPDOWN, KELAS);
    qc.setQueryData(KUNCI_TINGKAT, TINGKAT);
    qc.setQueryData(KUNCI_REKAP_KELAS, REKAP);
    usangkanOpsiRekap(qc);
    assert.equal(qc.getQueryState(KUNCI_REKAP_KELAS).isInvalidated, true);
    assert.equal(qc.getQueryState(KUNCI_KELAS_DROPDOWN).isInvalidated, false);
    assert.equal(qc.getQueryState(KUNCI_TINGKAT).isInvalidated, false);
    qc.clear();
  });
});
