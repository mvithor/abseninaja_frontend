// Murid Perlu Perhatian: `meta.hari_ini_menunggu` (hari ini belum dihitung sampai jam pulang) diberi keterangan yang sama dengan
// layar lain yang menunggu jam pulang. Server lama tidak mengirim kuncinya: tampilan tidak berubah. Nama murid rekaan.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { KETERANGAN_HARI_INI_MENUNGGU } from '../agenda-akademik/aturanLaporanKalender.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
    kartu: 'src/apps/kepala-sekolah/ringkasan/KartuPerhatian.jsx',
    rincian: 'src/apps/kepala-sekolah/perhatian/RincianMurid.jsx',
  }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' } });
});

let bongkar = [];
afterEach(() => { bongkar.forEach((f) => f()); bongkar = []; });
const gambar = (komponen, props) => {
  const r = renderDangkal(komponen, props);
  bongkar.push(r.bongkar);
  return r.render();
};
const keterangan = (pohon) => cariSemua(pohon, (el, nama) => nama === 'Alert' && el.props.severity === 'info'
  && teksPohon(el.props.children) === KETERANGAN_HARI_INI_MENUNGGU);

/** `menunggu` undefined = server lama (kunci tidak dikirim). */
const meta = (menunggu, ubah = {}) => ({ zona: 'Asia/Jakarta', ...(menunggu === undefined ? {} : { hari_ini_menunggu: menunggu }), ...ubah });

const siapkan = (jawab) => {
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: { removeQueries() {}, cancelQueries: async () => {}, invalidateQueries() {} },
    useQuery: ({ queryKey }) => ({ data: jawab(queryKey), isError: false, isLoading: false, isFetching: false, refetch() {} }),
  };
};

describe('halaman Murid Perlu Perhatian', () => {
  const pasang = (daftar, hitungan) => {
    siapkan((kunci) => {
      if (kunci[2] === 'perlu-perhatian') return { data: [], meta: meta(daftar, { jenis: 'beruntun' }) };
      if (kunci[2] === 'hitungan-perhatian') return { data: { total_murid: 0, per_jenis: {} }, meta: meta(hitungan) };
      return { data: { murid: {} }, meta: {} };
    });
    return gambar(m.halaman.MuridPerluPerhatianPage, {});
  };

  it('keterangan tampil sekali bila daftar atau hitungannya menunggu', () => {
    for (const [daftar, hitungan] of [[true, true], [true, false], [false, true]]) {
      assert.equal(keterangan(pasang(daftar, hitungan)).length, 1, `${daftar} ${hitungan}`);
    }
  });

  it('tanpa bidang itu atau false: tidak ada keterangan', () => {
    for (const nilai of [undefined, false]) assert.equal(keterangan(pasang(nilai, nilai)).length, 0);
  });
});

describe('kartu Perlu perhatian di Ringkasan', () => {
  const props = (menunggu) => ({
    terbuka: false, onBuka() {}, murid: { jumlah: 2, baris: [] }, jabatan: 'Kepala Sekolah', ...(menunggu === undefined ? {} : { menunggu }),
  });

  it('keterangan tampil hanya bila menunggu', () => {
    assert.equal(keterangan(gambar(m.kartu.default, props(true))).length, 1);
    for (const nilai of [undefined, false]) assert.equal(keterangan(gambar(m.kartu.default, props(nilai))).length, 0);
  });

  it('Ringkasan meneruskan tanda dari hitungan dan daftar namanya', () => {
    const sumber = readFileSync(new URL('../../views/dashboard/KepalaSekolah.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /menunggu=\{\[hitungan\.data\?\.meta, beruntun\.data\?\.meta\]\.some\(\(x\) => x\?\.hari_ini_menunggu === true\)\}/);
  });
});

describe('panel rincian murid', () => {
  const data = {
    murid: { siswa_id: 30, nama: 'Murid Rekaan', kelas: 'X-A' },
    kehadiran: { dari: '2026-12-14', sampai: '2026-12-16', hari: [], ringkasan: { hari_sekolah: 2 } },
    tugas: { per_mapel: [] }, nilai: { mapel: [] }, memenuhi_batas: {}, tindak_lanjut: { status: 'BELUM', riwayat: [] },
  };
  const pasang = (menunggu) => {
    siapkan(() => ({ data, meta: meta(menunggu) }));
    return gambar(m.rincian.default, { buka: true, userId: 7, murid: { siswaId: 30, nama: 'Murid Rekaan' }, onTutup() {} });
  };

  it('keterangan tampil hanya bila menunggu', () => {
    assert.equal(keterangan(pasang(true)).length, 1);
    for (const nilai of [undefined, false]) assert.equal(keterangan(pasang(nilai)).length, 0);
  });
});
