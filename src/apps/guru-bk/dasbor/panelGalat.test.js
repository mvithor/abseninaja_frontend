// Panel dasbor Guru BK yang kuerinya gagal tidak boleh menampilkan keadaan kosong atau angka nol.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const uji = globalThis;
let m;
before(async () => {
  const komponen = ['DaftarPengaduan', 'DaftarPrioritas', 'DaftarTindakLanjut', 'GrafikDimensi', 'LinimasaJadwal',
    'TabelKelasBinaan', 'StripRingkasan', 'TabBagian', 'GalatPanel'];
  m = await muatModulUji(
    Object.fromEntries(komponen.map((n) => [n, `src/apps/guru-bk/dasbor/${n}.jsx`])),
    {
      tiruan: {
        // GrafikDimensi membaca breakpoints, yang tidak ada pada tema tiruan bawaan.
        '^@mui/material$': `
          const buat = (nama) => ({ [nama]: function () { return null; } })[nama];
          export const Box = buat('Box'), ButtonBase = buat('ButtonBase'), Skeleton = buat('Skeleton');
          export const useMediaQuery = () => false;
          export const useTheme = () => ({ palette: { mode: 'light' }, breakpoints: { down: () => '' } });`,
      },
    },
  );
});

const gambar = (nama, props) => {
  uji.__uji = {};
  return renderDangkal(m[nama].default, props).render();
};
const kosong = () => {};

describe('panel dasbor BK saat galat', () => {
  const kasus = {
    DaftarPengaduan: { list: [], onBuka: kosong, onLihatSemua: kosong },
    DaftarPrioritas: { siswaList: [], onProfil: kosong, onLihatSemua: kosong },
    DaftarTindakLanjut: { list: [], total: 0, hariIni: '2026-12-23', onDetail: kosong, onLihatSemua: kosong },
    GrafikDimensi: { onSorot: kosong, onPilihDimensi: kosong },
    LinimasaJadwal: { data: [], onKalender: kosong },
    TabelKelasBinaan: { perKelas: [], onPilihKelas: kosong },
  };

  for (const [nama, props] of Object.entries(kasus)) {
    it(`${nama}: menampilkan galat dan coba lagi, bukan keadaan kosong`, () => {
      const cobaLagi = () => {};
      const pohon = gambar(nama, { ...props, isLoading: false, galat: 'Server sibuk', onCobaLagi: cobaLagi });
      const panel = cariNama(pohon, 'GalatPanel');
      assert.ok(panel, 'GalatPanel tidak dirender');
      assert.match(panel.props.pesan, /Server sibuk/);
      assert.equal(panel.props.onCobaLagi, cobaLagi);
      assert.equal(cariNama(pohon, 'KeadaanKosongBk'), null);
      assert.equal(cariNama(gambar(nama, { ...props, isLoading: false }), 'GalatPanel'), null);
    });
  }

  it('GalatPanel memasang tombol "Coba lagi" yang memanggil pengambilan ulang', () => {
    const cobaLagi = () => {};
    const isi = cariNama(gambar('GalatPanel', { judul: 'Gagal', onCobaLagi: cobaLagi }), 'KeadaanKosongBk');
    assert.equal(isi.props.aksiLabel, 'Coba lagi');
    assert.equal(isi.props.onAksi, cobaLagi);
  });

  it('pengaduan gagal: tidak ada hitungan "0 aktif" dan status darurat disebut belum diketahui', () => {
    const pohon = gambar('DaftarPengaduan', { list: [], isLoading: false, galat: 'x', onBuka: kosong, onLihatSemua: kosong });
    assert.equal(cariNama(pohon, 'Kartu').props.keterangan, undefined);
    assert.match(cariNama(pohon, 'GalatPanel').props.pesan, /darurat belum diketahui/);
  });

  it('strip: sel yang memuat memakai kerangka, bukan angka', () => {
    const pohon = gambar('StripRingkasan', { metrik: [{ label: 'Murid binaan', nilai: 0, memuat: true }] });
    assert.equal(cariSemua(pohon, (_e, n) => n === 'Skeleton').length, 2);
  });

  it('tab: galat diberi penanda berlabel, darurat yang sudah diketahui tetap diutamakan', () => {
    const bagianList = [{ kode: 'layanan', label: 'Layanan' }, { kode: 'tindak-lanjut', label: 'Tindak' }];
    const label = (props) => cariSemua(gambar('TabBagian', { bagianList, value: 'layanan', onChange: kosong, ...props }),
      (e) => Boolean(e.props['aria-label']) && e.props.role !== 'tablist').map((e) => e.props['aria-label']);
    const galat = { layanan: 'Status pengaduan darurat gagal dimuat' };
    assert.deepEqual(label({ galat }), ['Status pengaduan darurat gagal dimuat']);
    assert.deepEqual(label({ galat, darurat: 2 }), ['2 pengaduan darurat']);
  });
});
