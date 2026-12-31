// Kartu "Jam kerja hari ini" (halaman Presensi guru): tidak ada pada hari libur, walau server tetap membawa jam kerja.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../utils/ujiKomponen.js';

const HARI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:20:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};

let m;
before(async () => {
  m = await muatModulUji(
    { kartu: 'src/apps/guru-sekolah/presensi/KartuHariIni.jsx' },
    { tiruan: { 'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';" } },
  );
});

describe('KartuJamKerja', () => {
  const render = (data) => m.kartu.KartuJamKerja({ data });

  it('hari libur: tidak merender apa pun, dengan atau tanpa jam kerja dari server', () => {
    assert.equal(render({ ...HARI, keadaan: 'LIBUR' }), null);
    assert.equal(render({ ...HARI, keadaan: 'LIBUR', jam_masuk: null, jam_pulang: null }), null);
  });

  it('hari kerja: kartu tampil dengan jam masuk dan pulang', () => {
    const pohon = render(HARI);
    const kartu = cariNama(pohon, 'KartuGuru');
    assert.equal(kartu.props.judul, 'Jam kerja hari ini');
    assert.equal(kartu.props.sub, 'Menurut jadwal sekolah untuk hari ini.');
    assert.deepEqual(cariSemua(pohon, (el) => el.props.className === 'v').map((el) => teksPohon(el)), ['07.00', '15.20']);
  });

  it('hari kerja tanpa jam: kalimat lama tetap, jam bertanda "-"', () => {
    const pohon = render({ ...HARI, jam_masuk: null, jam_pulang: null });
    assert.equal(cariNama(pohon, 'KartuGuru').props.sub, 'Belum ada jam kerja untuk hari ini.');
    assert.deepEqual(cariSemua(pohon, (el) => el.props.className === 'v').map((el) => teksPohon(el)), ['-', '-']);
  });
});
