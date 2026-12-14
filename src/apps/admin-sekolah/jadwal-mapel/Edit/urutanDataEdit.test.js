// Layar ubah jadwal: isian dari server tidak boleh terhapus atau terkirim kosong karena daftar pilihan bermasalah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelEdit.jsx',
      formulir: 'src/apps/admin-sekolah/jadwal-mapel/Edit/JadwalMapelEditForm.jsx',
    },
    {
      tiruan: {
        '^src/utils/axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
        '^src/components/container/PageContainer$': 'export default function PageContainer() { return null; }',
      },
    },
  );
});

const WAKTU = [
  { id: 1, hari_id: 1, kategori_waktu: 'KBM', jam_mulai: '07:00', jam_selesai: '08:00' },
  { id: 2, hari_id: 1, kategori_waktu: 'Istirahat', jam_mulai: '08:00', jam_selesai: '08:15' },
];
const KELAS = [{ id: 9, nama_kelas: 'VII A' }];
const OFFERING = [{ id: 'of-1', label: 'Matematika' }, { id: 'of-2', label: 'IPA' }];
const GURU = [{ id: 'g-1', offering_id: 'of-1', nama_guru: 'Guru Uji' }, { id: 'g-2', offering_id: 'of-2', nama_guru: 'Guru Dua' }];
// Bentuk respons GET /jadwal-mapel/:id (getJadwalPelajaranById di backend).
const JADWAL_KBM = {
  id: 5, hari_id: 1, waktu_id: 1, kelas_id: 9, offering_id: 'of-1', guru_id: 'g-1', kategori: 'KBM', hari: 'Senin',
  waktu: '07:00:00 - 08:00:00', kode_offering: 'MTK-7A', nama_mapel: 'Matematika', nama_kelas: 'VII A', nama_guru: 'Guru Uji',
};
const JADWAL_ISTIRAHAT = {
  id: 6, hari_id: 1, waktu_id: 2, kelas_id: null, offering_id: null, guru_id: null, kategori: 'Istirahat', hari: 'Senin',
  waktu: '08:00:00 - 08:15:00', kode_offering: null, nama_mapel: null, nama_kelas: null, nama_guru: null,
};

const GAGAL = Symbol('gagal dimuat');

// Menjalankan layar dan formulirnya dalam satu render supaya state, efek, dan badan permintaan teruji tersambung.
// Daftar yang belum diberi nilai berstatus memuat; kueri dengan `enabled: false` diam seperti di react-query.
const siapkan = () => {
  const data = {};
  const kirim = [];
  const kunciKueri = {};
  globalThis.__uji = {
    params: { id: '5' },
    queryClient: { invalidateQueries: () => {} },
    useQuery: ({ queryKey, enabled }) => {
      const [nama] = queryKey;
      kunciKueri[nama] = queryKey;
      if (enabled === false) return { data: undefined, isLoading: false, isError: false };
      if (data[nama] === GAGAL) return { data: undefined, isLoading: false, isError: true };
      return { data: data[nama], isLoading: data[nama] === undefined, isError: false };
    },
    useMutation: () => ({ mutate: (isi) => kirim.push(isi), isPending: false }),
  };
  let isian;
  let pohon;
  const r = renderDangkal(() => {
    const layar = m.layar.default({});
    isian = cariNama(layar, 'JadwalMapelEditForm').props;
    pohon = m.formulir.default(isian);
    return pohon;
  });
  const pilihan = (nama) => cariSemua(pohon, (el) => el.props?.name === nama)[0];
  const tombol = () => cariNama(pohon, 'SubmitButton').props;
  const terkunci = () => Boolean(tombol().isLoading || tombol().disabled);
  return {
    tiba: (kunci, nilai) => {
      data[kunci] = nilai;
      r.render();
    },
    isian: () => {
      const { waktu_id, kategori, offering_id, guru_id } = isian.jadwalData;
      return { waktu_id, kategori, offering_id, guru_id };
    },
    pilih: (nama, nilai) => {
      pilihan(nama).props.onChange({ target: { name: nama, value: nilai } });
      r.render();
    },
    pilihan,
    terkunci,
    kunciKueri,
    pesan: () => cariNama(pohon, 'Alert')?.props.children,
    opsiCadanganGuru: () => cariSemua(pilihan('guru_id'), (el) => el.props?.children === 'Guru Uji')[0]?.props.value,
    jumlah: (nama) => cariSemua(pohon, (_el, n) => n === nama).length,
    simpan: () => {
      assert.equal(terkunci(), false, 'tombol Simpan harus aktif');
      cariSemua(pohon, (el) => el.props?.onSubmit !== undefined)[0].props.onSubmit({ preventDefault: () => {} });
      return kirim.at(-1).body;
    },
  };
};

const siapDengan = (sumber) => {
  const f = siapkan();
  Object.entries(sumber).forEach(([kunci, nilai]) => f.tiba(kunci, nilai));
  return f;
};

const urutan = (daftar) => (daftar.length < 2
  ? [daftar]
  : daftar.flatMap((x) => urutan(daftar.filter((y) => y !== x)).map((sisa) => [x, ...sisa])));

const BADAN_KBM = { hari_id: 1, waktu_id: 1, offering_id: 'of-1', guru_id: 'g-1' };
const ISIAN_KBM = { waktu_id: 1, kategori: 'KBM', offering_id: 'of-1', guru_id: 'g-1' };
const LENGKAP = {
  'jadwal-mapel': JADWAL_KBM, waktuOptions: WAKTU, kelasOptions: KELAS, offeringOptions: OFFERING, guruOptions: GURU,
};

describe('urutan kedatangan data pada layar ubah jadwal', () => {
  for (const [nama, akhir] of [['tiba', (nilai) => nilai], ['gagal dimuat', () => GAGAL]]) {
    it(`jam KBM, semua urutan lima sumber, daftar selain jadwal ${nama}: isian dan badan utuh`, () => {
      const susunan = urutan(Object.keys(LENGKAP));
      assert.equal(susunan.length, 120);
      for (const kunciKunci of susunan) {
        const f = siapkan();
        kunciKunci.forEach((k) => f.tiba(k, k === 'jadwal-mapel' ? LENGKAP[k] : akhir(LENGKAP[k])));
        assert.deepEqual(f.isian(), ISIAN_KBM, kunciKunci.join(' > '));
        assert.deepEqual(f.simpan(), BADAN_KBM, kunciKunci.join(' > '));
      }
    });
  }

  for (const susunan of urutan(['jadwal-mapel', 'waktuOptions'])) {
    it(`jam non-KBM, ${susunan.join(' lalu ')}: waktu bertahan, offering dan guru null`, () => {
      const f = siapDengan({ kelasOptions: KELAS });
      const sumber = { 'jadwal-mapel': JADWAL_ISTIRAHAT, waktuOptions: WAKTU };
      susunan.forEach((kunci) => f.tiba(kunci, sumber[kunci]));
      assert.deepEqual(f.simpan(), { hari_id: 1, waktu_id: 2, offering_id: null, guru_id: null });
    });
  }

  it('selama daftar waktu masih memuat: Simpan terkunci', () => {
    const f = siapDengan({ 'jadwal-mapel': JADWAL_KBM, kelasOptions: KELAS, offeringOptions: OFFERING });
    assert.equal(f.terkunci(), true);
    assert.equal(f.pesan(), undefined);
  });

  it('jadwal tanpa kategori tiba lebih dulu: offering dan guru menunggu daftar waktu', () => {
    const f = siapDengan({ ...LENGKAP, 'jadwal-mapel': { ...JADWAL_KBM, kategori: null } });
    assert.deepEqual(f.simpan(), BADAN_KBM);
  });

  it('daftar kelas gagal: kelas_id dari server membuat pilihan offering tetap bisa dipakai', () => {
    const f = siapDengan({ ...LENGKAP, kelasOptions: GAGAL });
    assert.deepEqual(f.kunciKueri.offeringOptions, ['offeringOptions', 9]);
    assert.equal(f.pilihan('offering_id').props.disabled, false);
  });
});

describe('kategori belum diketahui dibedakan dari non-KBM', () => {
  const TANPA_KATEGORI = { ...JADWAL_KBM, kategori: null };

  it('tanpa kategori dan daftar waktu gagal: Simpan nonaktif dengan pesan, isian tidak dikosongkan', () => {
    const f = siapDengan({ ...LENGKAP, 'jadwal-mapel': TANPA_KATEGORI, waktuOptions: GAGAL });
    assert.equal(f.terkunci(), true);
    assert.match(f.pesan(), /^Gagal memuat daftar waktu/);
    assert.deepEqual(f.isian(), { ...ISIAN_KBM, kategori: '' });
    assert.equal(f.jumlah('KeteranganNonKbm'), 0);
  });

  for (const [nama, daftar] of [['tanpa jam itu', [WAKTU[1]]], ['kosong', []]]) {
    it(`daftar waktu ${nama}: waktu_id dikosongkan, Simpan nonaktif dengan pesan`, () => {
      const f = siapDengan({ 'jadwal-mapel': JADWAL_KBM, waktuOptions: daftar, kelasOptions: KELAS, offeringOptions: OFFERING });
      assert.deepEqual(f.isian(), { ...ISIAN_KBM, waktu_id: '', kategori: '' });
      assert.equal(f.terkunci(), true);
      assert.match(f.pesan(), /^Jam pada jadwal ini tidak ditemukan/);
    });
  }

  it('jadwal belum dimuat: Simpan nonaktif tanpa pesan daftar waktu', () => {
    const f = siapDengan({ waktuOptions: WAKTU, kelasOptions: KELAS });
    assert.equal(f.terkunci(), true);
    assert.equal(f.pesan(), undefined);
  });

  it('kategori dari server dan daftar waktu gagal: tetap bisa disimpan tanpa pesan', () => {
    const f = siapDengan({ ...LENGKAP, waktuOptions: GAGAL });
    assert.equal(f.pesan(), undefined);
    assert.deepEqual(f.simpan(), BADAN_KBM);
  });
});

describe('guru', () => {
  for (const [nama, daftar] of [['guru nonaktif', [GURU[1]]], ['daftar guru kosong', []]]) {
    it(`${nama}: guru_id awal dipertahankan dan tampil sebagai pilihan`, () => {
      const f = siapDengan({ ...LENGKAP, guruOptions: daftar });
      assert.equal(f.opsiCadanganGuru(), 'g-1');
      assert.deepEqual(f.simpan(), BADAN_KBM);
    });
  }

  it('mengganti offering mengosongkan guru_id, lalu guru baru bisa dipilih', () => {
    const f = siapDengan(LENGKAP);
    f.pilih('offering_id', 'of-2');
    assert.equal(f.isian().guru_id, '');
    f.pilih('guru_id', 'g-2');
    assert.deepEqual(f.simpan(), { hari_id: 1, waktu_id: 1, offering_id: 'of-2', guru_id: 'g-2' });
  });

  it('mengganti offering saat daftar guru gagal: guru lama tidak ikut terkirim', () => {
    const f = siapDengan({ ...LENGKAP, guruOptions: GAGAL });
    f.pilih('offering_id', 'of-2');
    assert.deepEqual(f.simpan(), { hari_id: 1, waktu_id: 1, offering_id: 'of-2', guru_id: null });
  });
});
