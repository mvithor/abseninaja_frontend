// Kunci kueri dropdown kelas, tingkat, dan rekap tidak boleh bentrok (SES-W butir 5). QueryClient dan QueryObserver NYATA,
// klien HTTP tiruan yang mencatat tiap GET.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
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

  it('tidak ada layar yang menulis queryFn endpoint dropdown kelas, tingkat, atau rekap sendiri', () => {
    const pelanggar = berkas.filter((b) => !b.endsWith('opsiDropdown.js')).filter((b) => {
      const isi = readFileSync(b, 'utf8');
      return /queryFn[\s\S]{0,200}(dropdown\/kelas|admin-sekolah\/tingkat['"`]|wali-kelas\/by-kelas)/.test(isi);
    });
    assert.deepEqual(pelanggar.map((b) => relative(akar, b)), []);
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
