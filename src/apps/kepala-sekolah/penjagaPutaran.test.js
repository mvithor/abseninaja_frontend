// Temuan tinjauan: penjaga membuang kueri yang masih diamati, sehingga layar membuatnya lagi dan memintanya ulang tanpa
// henti. Pengamat sungguhan dipakai; pendengar cache meniru render ulang React (`setOptions`).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { bersihkanKinerjaGuru, pasangPenjagaKinerjaGuru } from './penjagaKinerjaGuru.js';
import { kunciKepatuhan, kunciPeringkat } from './apiKinerjaGuru.js';

const USER = 7;
const masukan = (komponen) => ({ dari: '2026-12-01', sampai: '2026-12-14', komponen, urutan: 'terbaik', halaman: 1, batas: 50 });
const galat = (jenis) => () => Promise.reject(Object.assign(new Error(jenis), { info: { jenis } }));
const sukses = () => Promise.resolve({ data: ['nama guru'] });
const jeda = () => new Promise((selesai) => { setTimeout(selesai, 5); });

async function jalankan(daftar) {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 120_000 } } });
  const lepas = pasangPenjagaKinerjaGuru({ store: { getState: () => ({ user: {} }), subscribe: () => () => {} }, queryClient: klien });
  let permintaan = 0;
  const pengamat = [];
  const render = () => pengamat.forEach((p) => p.setOptions(p.options));
  const lepasRender = klien.getQueryCache().subscribe(() => { if (permintaan < 60) queueMicrotask(render); });
  const berhenti = [];
  for (const [queryKey, jawab] of daftar) {
    const p = new QueryObserver(klien, { queryKey, queryFn: () => { permintaan += 1; return jawab(); } });
    pengamat.push(p);
    berhenti.push(p.subscribe(() => {}));
    await jeda();
  }
  for (let i = 0; i < 20; i += 1) await jeda();
  const hasil = { permintaan, data: pengamat.map((p) => p.getCurrentQuery().state.data) };
  lepasRender();
  berhenti.forEach((b) => b());
  lepas();
  klien.clear();
  return { ...hasil, klien };
}

describe('penjaga Kinerja Guru tidak memicu permintaan berulang', () => {
  it('503 AUDIT_GAGAL dengan dua kueri peringkat aktif: satu permintaan per kueri, hasil dikosongkan', async () => {
    const h = await jalankan([
      [kunciPeringkat(USER, masukan('gabungan')), galat('audit_gagal')],
      [kunciPeringkat(USER, masukan('keterisian')), galat('audit_gagal')],
    ]);
    assert.equal(h.permintaan, 2);
  });
  it('audit gagal pada tabel terfilter: hasil strip yang masih diamati dikosongkan, tidak diminta ulang', async () => {
    const h = await jalankan([
      [kunciPeringkat(USER, masukan('gabungan')), sukses],
      [kunciPeringkat(USER, masukan('keterisian')), galat('audit_gagal')],
    ]);
    assert.equal(h.permintaan, 2);
    assert.equal(h.data[0], undefined);
  });
  it('403 dari tab selain Peringkat, dua endpoint ditolak: tidak saling membuang', async () => {
    const h = await jalankan([
      [kunciPeringkat(USER, masukan('gabungan')), sukses],
      [kunciKepatuhan(USER, '2026-12-14'), galat('akses_ditolak')],
      [kunciKepatuhan(USER, '2026-12-15'), galat('akses_ditolak')],
    ]);
    assert.equal(h.permintaan, 3);
    assert.equal(h.data[0], undefined);
  });
  it('halaman dilepas tetap membuang semuanya, diamati atau tidak', () => {
    const klien = new QueryClient();
    const p = new QueryObserver(klien, { queryKey: kunciKepatuhan(USER, '2026-12-15'), queryFn: sukses, enabled: false });
    const berhenti = p.subscribe(() => {});
    bersihkanKinerjaGuru(klien, { userId: USER });
    assert.equal(klien.getQueryCache().getAll().length, 0);
    berhenti();
  });
});
