// Dasbor Guru BK: galat tidak boleh tampil sebagai nol, tautan membawa lingkup dan murid tujuan, dan isi
// jurnal rahasia tidak ikut tersimpan di cache.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const uji = globalThis;
let m;
before(async () => {
  m = await muatModulUji(
    { dasbor: 'src/views/dashboard/GuruBk.jsx', kartu: 'src/components/dashboard-guru-bk/TindakLanjutCard.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };' } },
  );
});

const ringkasan = {
  total_siswa: 40, total_perhatian: 8, total_prioritas: 2, dimensi: [{ kode: 'ekonomi', jumlah_perhatian: 3 }],
  per_kelas: [{ kelas: { id: 1, nama: 'X 1' }, jumlah_siswa: 40, perlu_perhatian: 8 }], siswa_prioritas: [],
};
const sukses = {
  konteks: { aktif: true, is_koordinator: true, kelas: [] },
  ringkasan,
  jadwal: [],
  pengaduan: { list: [], ringkasan: {} },
  tindak: { list: [], total: 0 },
  jurnalHariIni: 1,
};

const kunciDari = ([nama, param]) => ({
  'bk-konteks': 'konteks', 'bk-pemetaan-ringkasan': 'ringkasan', 'bk-jadwal': 'jadwal', 'bk-pengaduan': 'pengaduan',
}[nama] || (param.status ? 'tindak' : 'jurnalHariIni'));

/** Gagal pada pengambilan: `data` menyertakan isi lama bila ada. */
const gagal = (status = 500, data = undefined) => ({ __gagal: true, status, data });

const render = ({ bagian = 'pemetaan', ...jawaban } = {}) => {
  const semua = { ...sukses, ...jawaban };
  const navigasi = [];
  const ulang = [];
  const opsi = {};
  uji.__uji = {
    state: { user: { userId: 'u1', name: 'Rina' } },
    searchParams: [new URLSearchParams(bagian === 'pemetaan' ? '' : `bagian=${bagian}`), () => {}],
    navigate: (...a) => navigasi.push(a),
    useQuery: (o) => {
      const kunci = kunciDari(o.queryKey);
      opsi[kunci] = o;
      const isi = semua[kunci];
      const dasar = { isLoading: false, isError: false, error: null, refetch: () => ulang.push(kunci) };
      if (isi?.__gagal) {
        return { ...dasar, data: isi.data, isError: true, error: { response: { status: isi.status, data: {} } } };
      }
      return { ...dasar, data: isi };
    },
  };
  const { render: gambar } = renderDangkal(m.dasbor.default);
  return { pohon: gambar(), gambar, navigasi, ulang, opsi };
};
const prop = (pohon, nama) => {
  const elemen = cariNama(pohon, nama);
  assert.ok(elemen, `${nama} tidak dirender`);
  return elemen.props;
};
const sel = (pohon, label) => prop(pohon, 'StripRingkasan').metrik.find((x) => x.label === label);
const SEMUA_LABEL = ['Murid binaan', 'Perlu perhatian', 'Prioritas pendampingan', 'Konseling hari ini'];

describe('dasbor BK: galat bukan data kosong', () => {
  it('pengambilan pertama yang gagal tidak menjadi angka nol di strip', () => {
    const { pohon } = render({ ringkasan: gagal(), jadwal: gagal() });
    for (const label of SEMUA_LABEL) {
      assert.equal(sel(pohon, label).kosong, true, label);
      assert.equal(sel(pohon, label).keterangan, 'Gagal dimuat', label);
    }
  });

  it('galat ringkasan diteruskan ke panel pemiliknya dengan coba lagi, tab tetap ada', () => {
    const { pohon, ulang } = render({ ringkasan: gagal(), pengaduan: { list: [], ringkasan: { darurat_aktif: 2 } } });
    assert.equal(prop(pohon, 'TabBagian').darurat, 2);
    for (const nama of ['GrafikDimensi', 'DaftarPrioritas']) {
      assert.equal(prop(pohon, nama).galat, 'Data pemetaan gagal dimuat.', nama);
      prop(pohon, nama).onCobaLagi();
    }
    assert.deepEqual(ulang, ['ringkasan', 'ringkasan']);
  });

  it('pengaduan dan jadwal yang gagal: panel menerima galat, penanda darurat tidak hilang diam-diam', () => {
    const { pohon, ulang } = render({ bagian: 'layanan', pengaduan: gagal(), jadwal: gagal() });
    assert.equal(prop(pohon, 'DaftarPengaduan').galat, 'Pengaduan gagal dimuat.');
    assert.equal(prop(pohon, 'LinimasaJadwal').galat, 'Jadwal gagal dimuat.');
    assert.equal(prop(pohon, 'TabBagian').galat.layanan, 'Status pengaduan darurat gagal dimuat');
    prop(pohon, 'DaftarPengaduan').onCobaLagi();
    prop(pohon, 'LinimasaJadwal').onCobaLagi();
    assert.deepEqual(ulang, ['pengaduan', 'jadwal']);
  });

  it('tindak lanjut yang gagal ditandai di panel, tab, dan tabel kelas', () => {
    const { pohon } = render({ bagian: 'tindak-lanjut', tindak: gagal(), ringkasan: gagal() });
    assert.equal(prop(pohon, 'DaftarTindakLanjut').galat, 'Tindak lanjut gagal dimuat.');
    assert.equal(prop(pohon, 'TabelKelasBinaan').galat, 'Data pemetaan gagal dimuat.');
    assert.equal(prop(pohon, 'TabBagian').galat['tindak-lanjut'], 'Jumlah tindak lanjut gagal dimuat');
  });

  it('jawaban yang belum tiba (mis. luring) tetap memuat, bukan nol', () => {
    const { pohon } = render({ ringkasan: undefined, jadwal: undefined });
    for (const label of SEMUA_LABEL) assert.equal(sel(pohon, label).memuat, true, label);
    assert.equal(prop(pohon, 'DaftarPrioritas').isLoading, true);
  });

  it('pembaruan yang gagal: angka lama tetap tampil dengan peringatan dan coba lagi, nama murid prioritas tidak', () => {
    const { pohon, ulang } = render({ ringkasan: gagal(500, { ...ringkasan, siswa_prioritas: [{ id: 'm-9', nama: 'Nama Prioritas' }] }) });
    assert.equal(sel(pohon, 'Murid binaan').nilai, 40);
    assert.equal(prop(pohon, 'DaftarPrioritas').galat, 'Data pemetaan gagal dimuat.');
    assert.deepEqual(prop(pohon, 'DaftarPrioritas').siswaList, []);
    const peringatan = cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'warning')[0];
    assert.match(teksPohon(peringatan), /belum bisa diperbarui/);
    peringatan.props.action.props.onClick();
    assert.deepEqual(ulang, ['ringkasan']);
  });

  it('akses ditolak (403/404) membuang data lama', () => {
    for (const status of [403, 404]) {
      const { pohon } = render({ ringkasan: gagal(status, ringkasan) });
      assert.equal(sel(pohon, 'Murid binaan').keterangan, 'Gagal dimuat');
      assert.ok(prop(pohon, 'DaftarPrioritas').galat);
    }
  });

  it('respons sukses tanpa isi tidak dianggap galat', () => {
    const { pohon } = render();
    assert.equal(sel(pohon, 'Konseling hari ini').keterangan, 'Tidak ada sesi');
    assert.equal(prop(pohon, 'DaftarPrioritas').galat, null);
    assert.equal(prop(pohon, 'TabBagian').galat.layanan, undefined);
  });
});

describe('dasbor BK: tautan', () => {
  const murid = { id: 'm-1', nama: 'Budi', kelas: { id: 1, nama: 'X 1' }, perhatian: [] };

  it('"Jadwalkan" membawa murid lewat state router, bukan query string', () => {
    const { pohon, navigasi } = render();
    prop(pohon, 'DaftarPrioritas').onJadwalkan(murid);
    assert.deepEqual(navigasi, [[
      '/dashboard/guru-bk/jadwal',
      { state: { muridTerpilih: { id: 'm-1' } } }, // tanpa nama dan kelas: layar jadwal mengambilnya sendiri
    ]]);
  });

  it('profil murid dibuka tanpa query string', () => {
    const { pohon, navigasi } = render();
    prop(pohon, 'DaftarPrioritas').onProfil(murid);
    assert.equal(navigasi[0][0], '/dashboard/guru-bk/murid/m-1');
  });

  const bukaTindakLanjut = (semuaKelas) => {
    const layar = render({ bagian: 'tindak-lanjut' });
    let pohon = layar.pohon;
    if (semuaKelas) {
      prop(pohon, 'PemilihLingkupBk').onChange('semua');
      pohon = layar.gambar();
    }
    prop(pohon, 'DaftarTindakLanjut').onLihatSemua();
    return new URL(layar.navigasi[0][0], 'http://uji.test');
  };

  it('"Lihat semua" tindak lanjut memakai rentang penuh, bukan 30 hari', () => {
    const url = bukaTindakLanjut(false);
    assert.equal(url.pathname, '/dashboard/guru-bk/jurnal');
    assert.equal(url.searchParams.get('status'), 'tindak_lanjut');
    assert.equal(url.searchParams.get('dari'), '2000-01-01');
    assert.match(url.searchParams.get('sampai'), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(url.searchParams.get('lingkup'), null);
  });

  it('"Lihat semua" tindak lanjut mempertahankan lingkup semua kelas', () => {
    assert.equal(bukaTindakLanjut(true).searchParams.get('lingkup'), 'semua');
  });
});

describe('dasbor BK: cache jurnal rahasia', () => {
  const isi = { uraian: 'u', tindakan: 't', hasil: 'h', tindak_lanjut: { rencana: 'r', tanggal: '2026-12-30' } };
  const baris = [
    { id: 'a', judul: 'Rahasia dibaca dengan izin', rahasia: true, terbatas: false, ...isi },
    { id: 'b', judul: 'Isi di detail', isi_di_detail: true, ...isi },
    { id: 'c', judul: 'Biasa', rahasia: false, ...isi },
  ];
  const jawabanServer = async () => ({ data: { data: baris, meta: { total: 3 } } });

  const periksa = ({ list, total }) => {
    assert.equal(total, 3);
    for (const e of list.slice(0, 2)) {
      assert.deepEqual([e.uraian, e.tindakan, e.hasil, e.tindak_lanjut.rencana], [null, null, null, null], e.id);
      assert.equal(e.tindak_lanjut.tanggal, '2026-12-30');
      assert.equal(e.isi_di_detail, true);
    }
    assert.deepEqual(list[2], baris[2]);
  };

  it('kueri tindak lanjut dasbor menyimpan metadata saja', async () => {
    const { opsi } = render();
    uji.__uji.get = jawabanServer;
    periksa(await opsi.tindak.queryFn());
  });

  it('kartu tindak lanjut memakai kunci yang sama dan juga membuang isinya', async () => {
    let opsi;
    uji.__uji = { useQuery: (o) => { opsi = o; return { data: undefined, isLoading: true }; }, get: jawabanServer };
    renderDangkal(m.kartu.default, { lingkup: 'saya', hariIni: '2026-12-23', onDetail: () => {}, onLihatSemua: () => {} });
    periksa(await opsi.queryFn());
  });
});

describe('dasbor BK: kartu kelas binaan sebelum pemetaan terisi', () => {
  const kosongIsian = [{ kode: 'ekonomi', kategori: [{ kode: 'belum_diisi', jumlah: 40 }] }];

  it('kelas sudah dipilih tetapi belum dipetakan: daftar kelas tetap diteruskan', () => {
    const belum = { ...ringkasan, total_perhatian: 0, total_prioritas: 0, dimensi: kosongIsian };
    const { pohon, navigasi } = render({ ringkasan: belum });
    assert.ok(cariNama(pohon, 'PanduanSiapkan'), 'prasyarat: dasbor dalam keadaan penyiapan');
    assert.deepEqual(prop(pohon, 'TabelKelasBinaan').perKelas, belum.per_kelas);
    prop(pohon, 'TabelKelasBinaan').onPilihKelas(1);
    assert.equal(navigasi.length, 1);
  });

  it('belum ada kelas binaan: daftar tetap kosong', () => {
    const { pohon } = render({ ringkasan: { ...ringkasan, total_siswa: 0, per_kelas: [], dimensi: [] } });
    assert.deepEqual(prop(pohon, 'TabelKelasBinaan').perKelas, []);
  });
});
