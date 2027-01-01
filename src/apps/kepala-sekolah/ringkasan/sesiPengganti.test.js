import assert from 'node:assert/strict';
import { before, it } from 'node:test';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { ringkasSesiHariIni } from './aturanRingkasan.js';

let modul;
before(async () => {
  modul = await muatModulUji({ kartu: 'src/apps/kepala-sekolah/ringkasan/KartuSesi.jsx' });
});

it('kartu mengirim nama pengganti ke penanda dan label aksesibilitas', () => {
  const penggantian = { lengkap: false, pengganti: [{ nama: 'Budi' }, { nama: 'Sari' }] };
  const sesi = { sesiId: 's1', status: 'belum_diisi', jamMulai: '07:00', jamSelesai: '08:00', kelas: { nama: 'X' },
    mapel: { nama: 'Matematika' }, guru: { nama: 'Sri' }, penggantian, menungguPengganti: true };
  const kartu = renderDangkal(modul.kartu.default, { ringkas: ringkasSesiHariIni([sesi]), onBuka() {}, onSemua() {} }).render();
  const berisi = cariNama(kartu, 'Berisi');
  const pohon = renderDangkal(berisi.type, berisi.props).render();
  const baris = cariSemua(pohon, (el) => el.props['aria-label'] === 'Rincian sesi Matematika, X, Belum diisi (pengganti: Budi, Sari)');
  assert.equal(baris.length, 1);
  assert.equal(baris[0].props.className, 'sk-r sk-r-pengganti');
  assert.deepEqual(cariNama(pohon, 'PenandaStatus').props.penggantian, penggantian);
  assert.match(teksPohon(pohon), /Sebagian jam belum berpengganti/);
});

it('kartu tidak menambahkan kelas pengganti pada sesi biasa', () => {
  const sesi = { sesiId: 's2', status: 'belum_diisi', jamMulai: '07:00', jamSelesai: '08:00', kelas: { nama: 'X' },
    mapel: { nama: 'Matematika' }, guru: { nama: 'Sri' } };
  const kartu = renderDangkal(modul.kartu.default, { ringkas: ringkasSesiHariIni([sesi]), onBuka() {}, onSemua() {} }).render();
  const berisi = cariNama(kartu, 'Berisi');
  const pohon = renderDangkal(berisi.type, berisi.props).render();
  const baris = cariSemua(pohon, (el) => el.props['aria-label']?.startsWith('Rincian sesi'));
  assert.equal(baris.length, 1);
  assert.equal(baris[0].props.className, 'sk-r');
});
