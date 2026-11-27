import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATATAN_TAHUN_TERKUNCI,
  TAHUN_AJARAN_KOSONG,
  isiAwalFormEditSemester,
  opsiTahunAjaranEdit,
  opsiTahunTampil,
  tahunAjaranSelesai,
} from './formEditSemester.js';

const T1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const T2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const DETAIL = {
  id: 's1', semester: 'genap', tahun_ajaran_id: T1, is_aktif: false, is_locked: false,
  TahunAjaran: { id: T1, tahun_ajaran: '2026/2027' },
};
const BARIS_TAHUN = [
  { id: T1, tahun_ajaran: '2026/2027', is_locked: false },
  { id: T2, tahun_ajaran: '2025/2026', is_locked: true },
];

describe('opsiTahunAjaranEdit', () => {
  it('hanya tahun ajaran terbuka; is_locked tidak dikirim dianggap terbuka', () => {
    assert.deepEqual(opsiTahunAjaranEdit(BARIS_TAHUN), [{ value: T1, label: '2026/2027' }]);
    assert.deepEqual(opsiTahunAjaranEdit([{ id: T2, tahun_ajaran: 'x' }]), [{ value: T2, label: 'x' }]);
    assert.deepEqual(opsiTahunAjaranEdit(undefined), []);
    assert.ok(Object.isFrozen(TAHUN_AJARAN_KOSONG));
  });
});

describe('isiAwalFormEditSemester: hasil sama untuk semua urutan kedatangan (W-1)', () => {
  // Layar baru memanggil fungsi ini ketika detail DAN daftar tahun ajaran sudah selesai, apa pun urutannya.
  const simulasi = (urutan) => {
    let detail = null;
    let tahun = null;
    let isi = null;
    for (const kejadian of urutan) {
      if (kejadian === 'detail') detail = DETAIL;
      if (kejadian === 'tahun') tahun = { status: 'success', rows: BARIS_TAHUN };
      if (!isi && detail && tahun && tahunAjaranSelesai(tahun.status)) {
        isi = isiAwalFormEditSemester(detail, {
          opsiTahun: opsiTahunAjaranEdit(tahun.rows), tahunBerhasil: tahun.status === 'success',
        });
      }
    }
    return isi;
  };

  it('detail lebih dulu atau tahun ajaran lebih dulu: tahun ajaran tetap terisi', () => {
    const a = simulasi(['detail', 'tahun']);
    const b = simulasi(['tahun', 'detail']);
    assert.deepEqual(a, b);
    assert.equal(a.semesterData.tahun_ajaran_id, T1);
    assert.equal(a.catatanTahun, '');
  });

  it('form tidak diisi selama daftar tahun ajaran masih memuat', () => {
    assert.equal(tahunAjaranSelesai('pending'), false);
    assert.equal(simulasi(['detail']), null);
  });

  it('tahun ajaran semester terkunci: dikosongkan dengan catatan, kecuali semesternya terkunci', () => {
    const opsi = opsiTahunAjaranEdit(BARIS_TAHUN);
    const diTahunTerkunci = { ...DETAIL, tahun_ajaran_id: T2 };
    const r = isiAwalFormEditSemester(diTahunTerkunci, { opsiTahun: opsi, tahunBerhasil: true });
    assert.equal(r.semesterData.tahun_ajaran_id, '');
    assert.equal(r.catatanTahun, CATATAN_TAHUN_TERKUNCI);

    const semesterTerkunci = isiAwalFormEditSemester(
      { ...diTahunTerkunci, is_locked: true },
      { opsiTahun: opsi, tahunBerhasil: true },
    );
    assert.equal(semesterTerkunci.semesterData.tahun_ajaran_id, T2);
    assert.equal(semesterTerkunci.semesterData.is_locked, 'true');
  });

  it('daftar tahun ajaran gagal dimuat: tahun ajaran dipertahankan', () => {
    const r = isiAwalFormEditSemester(DETAIL, { opsiTahun: [], tahunBerhasil: false });
    assert.equal(r.semesterData.tahun_ajaran_id, T1);
  });

  it('fallback TahunAjaran.id dan boolean ketat', () => {
    const r = isiAwalFormEditSemester({ semester: 'ganjil', TahunAjaran: { id: T1 }, is_aktif: 'true' }, {
      opsiTahun: [{ value: T1, label: '' }], tahunBerhasil: true,
    });
    assert.deepEqual(r.semesterData, { semester: 'ganjil', tahun_ajaran_id: T1, is_aktif: 'false', is_locked: 'false' });
  });
});

describe('opsiTahunTampil', () => {
  it('nilai terpilih yang tidak ada di opsi tetap ditampilkan, tanpa duplikat', () => {
    const opsi = [{ value: T1, label: 'A' }];
    assert.equal(opsiTahunTampil(opsi, T1, 'A'), opsi);
    assert.equal(opsiTahunTampil(opsi, '', 'A'), opsi);
    assert.deepEqual(opsiTahunTampil(opsi, T2, '2025/2026'), [...opsi, { value: T2, label: '2025/2026' }]);
    assert.equal(opsiTahunTampil([], T2, '').at(-1).label, 'Tahun ajaran saat ini');
  });
});

describe('sambungan SemesterAjaranEdit (W-1)', () => {
  const kode = readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../../../views/apps/admin-sekolah/semester-ajaran/SemesterAjaranEdit.jsx',
    ),
    'utf8',
  );
  it('tanpa bawaan [] dan tanpa efek yang mengosongkan tahun ajaran', () => {
    assert.ok(!/=\s*\[\]\s*,/.test(kode), 'bawaan larik baru tiap render');
    assert.ok(!kode.includes('tahun_ajaran_id: ""'));
    assert.ok(kode.includes('usePotretFormEdit({'));
    assert.ok(kode.includes('tahunAjaranSelesai(kueriTahun.status)'));
    assert.ok(kode.includes('isiAwalFormEditSemester(awal, {'));
  });
});
