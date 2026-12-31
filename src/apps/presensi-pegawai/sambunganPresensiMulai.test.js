// Keterangan "presensi belum dicatat" sampai ke layar lewat sambungan antarkomponen: komponen induk dijalankan sungguhan,
// lalu anak yang menerimanya dijalankan dengan prop yang benar-benar diberikan. Memutus satu sambungan menggagalkan uji.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const BELUM_ADA = 'Belum ada presensi pegawai yang tercatat di sekolah ini.';
const KOSONG = {
  total: null, HADIR: null, TERLAMBAT: null, IZIN: null, SAKIT: null, BELUM_PRESENSI: null, LIBUR: null,
};
const REKAP = { tanggal: '2026-01-05', zona: 'Asia/Jakarta', ringkasan: KOSONG, daftar: [], presensi_mulai: null };

let m;
before(async () => {
  m = await muatModulUji(
    {
      kartuRiwayat: 'src/apps/guru-sekolah/presensi/KartuRiwayat.jsx',
      dasbor: 'src/views/dashboard/KepalaSekolah.jsx',
      angka: 'src/apps/kepala-sekolah/ringkasan/AngkaUtama.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
      ringkasanPegawai: 'src/apps/kepala-sekolah/RingkasanPegawai.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
        'utils/unduhBerkas$': 'export const picuUnduhBlob = (blob) => { globalThis.__unduhan = blob; };',
      },
    },
  );
});

// Layar dibongkar per uji: pewaktu di efeknya menahan proses uji.
const terpasang = [];
afterEach(() => terpasang.splice(0).forEach((layar) => layar.bongkar()));

/** Semua kueri memuat kosong kecuali rekap pegawai. */
const pasang = (komponen, props = {}) => {
  globalThis.__uji = {
    queryClient: { removeQueries: () => {}, invalidateQueries: () => {} },
    state: { user: { userId: 7, fiturAktif: ['presensi_pegawai'] } },
    useQuery: (opsi) => ({
      isPending: false, isLoading: false, isError: false, isFetching: false, refetch: () => {},
      data: opsi.queryKey[2] === 'rekap' ? REKAP : undefined,
    }),
  };
  const layar = renderDangkal(komponen, props);
  terpasang.push(layar);
  return layar.render();
};

describe('halaman Presensi guru', () => {
  it('KartuRiwayat meneruskan presensi_mulai ke kalender', () => {
    const pohon = pasang(m.kartuRiwayat.default, {
      riwayat: { isPending: false, isError: false, data: { daftar: [], presensi_mulai: null } },
      bulan: '2026-12', bulanMaks: '2026-12', onBulan: () => {}, hariIni: '2026-12-11', zona: 'Asia/Jakarta',
      onPilih: () => {}, jabatan: 'guru', onMasukUlang: () => {},
    });
    const teks = teksPohon(m.kartuRiwayat.IsiRiwayat(cariNama(pohon, 'IsiRiwayat').props));
    assert.ok(teks.includes(BELUM_ADA), teks);
    assert.doesNotMatch(teks, /hari sekolah hadir/);
  });
});

describe('Ringkasan kepala sekolah', () => {
  it('kartu pegawai di layar menyebut alasannya', () => {
    const angka = cariNama(pasang(m.dasbor.RingkasanKepalaSekolah), 'AngkaUtama');
    assert.equal(angka.props.pegawai.data.keterangan, BELUM_ADA);
    const teks = teksPohon(m.angka.default(angka.props));
    assert.ok(teks.includes(BELUM_ADA), teks);
    assert.doesNotMatch(teks, /Belum ada data pegawai/);
  });

  it('berkas "Unduh ringkasan" memuat alasannya', async () => {
    const pohon = pasang(m.dasbor.RingkasanKepalaSekolah);
    cariSemua(pohon, (el) => el.props.className === 'btn')[0].props.onClick();
    const csv = await globalThis.__unduhan.text();
    assert.ok(csv.includes(`"Guru dan pegawai","${BELUM_ADA}"`), csv);
  });
});

describe('Kehadiran Pegawai: ringkasan atas', () => {
  const ringkas = (keterangan) => {
    const pohon = m.ringkasanPegawai.default({
      ringkasan: KOSONG, tanggal: '2026-01-05', libur: false, status: '', onStatus: () => {}, keterangan,
    });
    return teksPohon(cariSemua(pohon, (el) => el.props.className === 'kh-hero')[0]);
  };

  it('tanggal yang belum dicatat: alasan menggantikan "Belum ada data kehadiran"', () => {
    const prop = cariNama(pasang(m.kepala.default), 'RingkasanPegawai').props;
    // Tanggal bawaan halaman (hari ini) dengan null: alasan yang sama dipakai ringkasan atas.
    assert.equal(prop.keterangan, BELUM_ADA);
    const teks = ringkas(prop.keterangan);
    assert.ok(teks.includes(BELUM_ADA), teks);
    assert.doesNotMatch(teks, /Belum ada data kehadiran/);
  });

  it('tanpa alasan: kalimat lama', () => {
    assert.match(ringkas(null), /Belum ada data kehadiran/);
  });
});
