// Hemat bacaan Tugas, Penilaian, dan Nilai (batas 120 per menit): layar yang dibuka lagi tidak meminta ulang, kecuali ada
// tulisan sesudahnya; angka sebelum tulisan tidak pernah tampil, dan cache yang dikosongkan (keluar akun) meminta lagi.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { buatApiPenilaian } from './apiPenilaian.js';
import { basi, buangBasi, catatTulis, opsiSegar, SIMPAN_MS } from './segarBaca.js';

const tunggu = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const klien = new QueryClient();
after(() => klien.clear());

/** Satu kali membuka layar: pasang pengamat, tunggu muatannya, lalu tinggalkan. Mengembalikan data yang tampil pertama. */
let panggilan = 0;
const buka = async (kunci, kelompok) => {
  buangBasi(klien, kunci, () => kelompok);
  const pengamat = new QueryObserver(klien, {
    queryKey: kunci, queryFn: async () => { panggilan += 1; return panggilan; }, ...opsiSegar(kelompok),
  });
  const lepas = pengamat.subscribe(() => {});
  const awal = pengamat.getCurrentResult().data;
  await tunggu();
  lepas();
  return awal;
};

describe('hemat bacaan', () => {
  it('dibuka lagi tanpa tulisan: tidak meminta ulang; sesudah tulisan kelompoknya: diminta ulang tanpa angka lama', async () => {
    await buka(['roster', 'a'], 'sesi');
    assert.equal(await buka(['roster', 'a'], 'sesi'), 1);
    assert.equal(panggilan, 1);
    catatTulis('tugas');
    await tunggu();
    assert.equal(await buka(['roster', 'a'], 'sesi'), 1, 'tulisan tugas tidak menyentuh bacaan sesi');
    assert.equal(panggilan, 1);
    catatTulis('sesi');
    await tunggu();
    assert.equal(await buka(['roster', 'a'], 'sesi'), undefined);
    assert.equal(panggilan, 2);
    klien.clear();
    assert.equal(await buka(['roster', 'a'], 'sesi'), undefined);
    assert.equal(panggilan, 3);
  });

  it('jawaban 400 dari server lama tidak dibuang, supaya tidak diminta lagi tiap membuka kelas', async () => {
    const lama = Object.assign(new Error('400'), { response: { status: 400 } });
    await klien.fetchQuery({ queryKey: ['roster', 'proyek'], queryFn: () => Promise.reject(lama), retry: false, gcTime: SIMPAN_MS }).catch(() => {});
    buangBasi(klien, ['roster', 'proyek'], () => 'tugas');
    assert.equal(klien.getQueryState(['roster', 'proyek'])?.error, lama);
  });

  it('setiap tulisan lewat apiPenilaian menandai kelompoknya, juga yang gagal', async () => {
    const jawab = async () => ({ data: {} });
    const api = buatApiPenilaian({ get: jawab, post: jawab, put: jawab, delete: jawab });
    const putus = buatApiPenilaian({ post: async () => { throw new Error('putus'); } });
    const tulisan = [
      ['tugas', () => api.buatTugas({})], ['tugas', () => api.ubahTugas('t', {})], ['tugas', () => api.terbitkanTugas('t', {})],
      ['tugas', () => api.arsipkanTugas('t')], ['tugas', () => api.hapusTugas('t')], ['tugas', () => api.simpanNilaiTugas({})],
      ['sesi', () => api.buatPenilaian({})], ['sesi', () => api.simpanNilaiPenilaian({})], ['sesi', () => api.ubahPenilaian('p', {})],
      ['sesi', () => api.hapusPenilaian('p')], ['tugas', () => api.simpanKolomNilai({ write_target: 'tugas_mapel' })],
      ['sesi', () => api.simpanKolomNilai({ write_target: 'penilaian_langsung' })],
      ['sesi', () => putus.simpanNilaiPenilaian({}).catch(() => {})],
    ];
    for (const [kelompok, tulis] of tulisan) {
      await tunggu();
      const dibaca = Date.now();
      await tunggu();
      const lain = kelompok === 'tugas' ? 'sesi' : 'tugas';
      await tulis();
      assert.deepEqual([basi(kelompok, dibaca), basi(lain, dibaca)], [true, false], String(tulis));
    }
    await tunggu();
    const sesudah = Date.now();
    await tunggu();
    await api.rosterNilai({});
    assert.deepEqual([basi('tugas', sesudah), basi('sesi', sesudah)], [false, false], 'membaca bukan menulis');
  });
});

describe('daftar Penilaian', () => {
  let m;
  before(async () => {
    m = await muatModulUji({ daftar: 'src/apps/guru-sekolah/penilaian/useDaftarPenilaian.js' });
  });

  it('keempat daftar disimpan sebentar, bukan dibuang saat halaman ditinggalkan', () => {
    const opsi = [];
    globalThis.__uji = { useQuery: (o) => { opsi.push(o); return {}; } };
    renderDangkal(() => { m.daftar.default({}, 1); return null; }).render();
    assert.ok(opsi.length >= 4);
    opsi.forEach((o) => assert.deepEqual([o.gcTime, typeof o.staleTime], [SIMPAN_MS, 'function'], o.queryKey.join('/')));
  });
});
