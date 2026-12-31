import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { petakanAgenda, susunAgendaDasbor } from './agendaDasbor.js';

const A = (lebih) => ({
  id: 1, judul: 'Rapat', tanggal_mulai: '2026-12-18', tanggal_selesai: '2026-12-18', sifat_hari: 'MASUK_NON_KBM', sumber: 'AGENDA', ...lebih,
});

describe('petakanAgenda: satu fungsi pembaca yang toleran', () => {
  it('menerima larik langsung, {data:[]}, atau {data:{data:[]}}', () => {
    assert.equal(petakanAgenda([A()]).length, 1);
    assert.equal(petakanAgenda({ data: [A()] }).length, 1);
    assert.equal(petakanAgenda({ data: { data: [A()] } }).length, 1);
    assert.deepEqual(petakanAgenda(null), []);
    assert.deepEqual(petakanAgenda({ data: 'x' }), []);
  });
  it('kunci tambahan (jam_pulang, cakupan) dibaca bila ada dan diabaikan bila tidak', () => {
    const [a] = petakanAgenda([A({ sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00', cakupan: { kelas: ['X'] }, ekstra: 1 })]);
    assert.equal(a.jamPulang, '11.00');
    const [b] = petakanAgenda([A()]);
    assert.equal(b.jamPulang, null);
  });
  it('butir tanpa tanggal sah dibuang', () => {
    assert.equal(petakanAgenda([A({ tanggal_mulai: null })]).length, 0);
  });
});

describe('susunAgendaDasbor', () => {
  it('jam pulang server "HH:mm" tampil bertitik; cakupan menjadi tag sendiri', () => {
    const cakupan = (lebih) => ({ semua_tingkat: false, tingkat: [], kelas: [], tanpa_sasaran: false, keterangan: '', ...lebih });
    const hari = (id, lebih) => A({ id, tanggal_mulai: `2026-12-2${id}`, tanggal_selesai: `2026-12-2${id}`, ...lebih });
    const r = susunAgendaDasbor(petakanAgenda({ zona: 'Asia/Makassar', data: [
      hari(1, { sifat_hari: 'PULANG_CEPAT', jam_pulang: '11:30', cakupan: cakupan({ keterangan: 'Tingkat X; Kelas XII B' }) }),
      hari(2, { jam_pulang: null, cakupan: cakupan({ semua_tingkat: true }) }),
      hari(3, { cakupan: cakupan({ tanpa_sasaran: true }) }),
      hari(4, { cakupan: cakupan() }),
      hari(5, {}),
    ] }), '2026-12-16');
    assert.equal(r[0].tag.teks, 'Pulang cepat, pulang 11.30');
    assert.deepEqual(r.map((x) => x.cakupan), ['Tingkat X; Kelas XII B', 'Seluruh sekolah', 'Tanpa sasaran', null, null]);
  });
  it('lima agenda terdekat, subjudul tanggal dan jarak, tag sifat dengan jam pulang', () => {
    const daftar = [
      A({ id: 1, judul: 'Lewat', tanggal_mulai: '2026-12-10', tanggal_selesai: '2026-12-10' }),
      A({ id: 2, judul: 'Rapat', tanggal_mulai: '2026-12-17', tanggal_selesai: '2026-12-17' }),
      A({ id: 3, judul: 'Pulang awal', tanggal_mulai: '2026-12-18', tanggal_selesai: '2026-12-18', sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00' }),
      A({ id: 4, judul: 'Libur', tanggal_mulai: '2026-12-25', tanggal_selesai: '2026-12-25', sifat_hari: 'LIBUR' }),
      A({ id: 5, judul: 'Kbm', tanggal_mulai: '2026-12-26', tanggal_selesai: '2026-12-26', sifat_hari: 'MASUK_KBM' }),
      A({ id: 6, judul: 'E', tanggal_mulai: '2026-12-27', tanggal_selesai: '2026-12-27' }),
      A({ id: 7, judul: 'F', tanggal_mulai: '2026-12-28', tanggal_selesai: '2026-12-28' }),
    ];
    const r = susunAgendaDasbor(petakanAgenda(daftar), '2026-12-16');
    assert.equal(r.length, 5);
    assert.deepEqual(r.map((x) => x.judul), ['Rapat', 'Pulang awal', 'Libur', 'Kbm', 'E']);
    assert.equal(r[0].sub, 'Kam, 17 Des, besok');
    assert.equal(r[1].tag.teks, 'Pulang cepat, pulang 11.00');
    assert.equal(r[2].tag.ikon, 'cal');
    assert.equal(r[3].tag.nada, 'm');
    assert.equal(r[3].tag.ikon, 'book');
    assert.equal(r[0].tag.ikon, 'users');
  });
  it('judul kosong memakai judul cadangan', () => {
    const r = susunAgendaDasbor(petakanAgenda([A({ judul: '  ' })]), '2026-12-16');
    assert.equal(r[0].judul, 'Agenda tanpa judul');
  });
});
