import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gabungIzin, nadaStatusIzin, petakanDaftarIzin, petakanRincianIzin, urlIzin } from './dataIzin.js';

const server = petakanDaftarIzin({
  data: [
    { id: 'z1', jenis_izin: 'Sakit', tanggal_mulai: '2026-12-10', tanggal_selesai: '2026-12-11', status: 'Ditolak', diajukan_at: '2026-12-10T01:00:00Z' },
    { id: 'z2', jenis_izin: 'Izin', tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-14', status: 'Disetujui', diajukan_at: '2026-12-13T01:00:00Z' },
  ],
});
const lokal = (tambah) => ({ siswa_id: 's1', jenis: 'Izin', tanggal_mulai: '2026-12-20', tanggal_selesai: '2026-12-20', dikirim_pada: '2026-12-15T00:00:00Z', nama_anak: 'Contoh', ...tambah });

describe('pemetaan izin server', () => {
  it('daftar memetakan semua status; bentuk asing menjadi galat', () => {
    assert.deepEqual(server.map((s) => s.status), ['Ditolak', 'Disetujui']);
    assert.throws(() => petakanDaftarIzin({ msg: 'x' }));
  });

  it('rincian memuat alasan, catatan sekolah, dan penanda lampiran', () => {
    const r = petakanRincianIzin({ data: { id: 'z1', jenis_izin: 'Sakit', status: 'Ditolak', alasan: 'Demam', catatan_admin: 'Surat dokter belum ada', ada_lampiran: true } });
    assert.equal(r.catatanAdmin, 'Surat dokter belum ada');
    assert.equal(r.alasan, 'Demam');
    assert.equal(r.adaLampiran, true);
    assert.throws(() => petakanRincianIzin({}));
  });

  it('nada status dan URL per anak', () => {
    assert.deepEqual(['Menunggu', 'Disetujui', 'Ditolak', 'Lain'].map(nadaStatusIzin), ['peringatan', 'sukses', 'galat', 'netral']);
    assert.equal(urlIzin('a/b'), '/api/v1/wali/anak/a%2Fb/perizinan');
  });
});

describe('penggabungan izin perangkat dan server', () => {
  it('pengajuan yang sudah ada di server tidak digandakan, status server yang berlaku', () => {
    const d = gabungIzin(server, [lokal({ id: 'z1' })], 's1');
    assert.deepEqual(d.map((z) => [z.id, z.status]), [['z2', 'Disetujui'], ['z1', 'Ditolak']]);
  });

  it('pengajuan perangkat yang belum ada di server tampil Menunggu, terbaru dulu', () => {
    const d = gabungIzin(server, [lokal({ id: 'z9' })], 's1');
    assert.deepEqual(d.map((z) => z.id), ['z9', 'z2', 'z1']);
    assert.equal(d[0].status, 'Menunggu');
    assert.equal(d[0].lokal, true);
  });

  it('catatan anak lain tidak ikut', () => {
    assert.equal(gabungIzin(server, [lokal({ id: 'z9', siswa_id: 's2' })], 's1').length, 2);
  });

  it('nomor sementara dicocokkan lewat jenis dan tanggal', () => {
    const sama = lokal({ id: 'lokal-1', siswa_id: undefined, jenis: 'Sakit', tanggal_mulai: '2026-12-10', tanggal_selesai: '2026-12-11' });
    assert.equal(gabungIzin(server, [sama], 's1').length, 2);
    assert.equal(gabungIzin(server, [{ ...sama, jenis: 'Izin' }], 's1').length, 3);
  });
});
