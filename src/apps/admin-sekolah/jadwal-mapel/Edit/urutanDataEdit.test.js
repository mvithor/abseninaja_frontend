// Layar ubah jadwal: isian dari server tidak boleh terhapus hanya karena daftar pilihan belum tiba.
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
const GURU = [{ id: 'g-1', offering_id: 'of-1', nama_guru: 'Guru Uji' }];
const JADWAL_KBM = {
  id: 5, hari_id: 1, waktu_id: 1, kategori: 'KBM', offering_id: 'of-1', guru_id: 'g-1', nama_kelas: 'VII A',
};
const JADWAL_ISTIRAHAT = { id: 6, hari_id: 1, waktu_id: 2, kategori: 'Istirahat', nama_kelas: 'VII A' };

// Menjalankan layar dan formulirnya dalam satu render supaya state, efek, dan badan permintaan teruji tersambung.
const siapkan = () => {
  const data = {};
  const kirim = [];
  globalThis.__uji = {
    params: { id: '5' },
    queryClient: { invalidateQueries: () => {} },
    useQuery: ({ queryKey }) => ({ data: data[queryKey[0]] }),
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
  return {
    tiba: (kunci, nilai) => {
      data[kunci] = nilai;
      r.render();
    },
    isian: () => {
      const { waktu_id, kategori, offering_id, guru_id } = isian.jadwalData;
      return { waktu_id, kategori, offering_id, guru_id };
    },
    simpan: () => {
      cariSemua(pohon, (el) => el.props?.onSubmit !== undefined)[0].props.onSubmit({ preventDefault: () => {} });
      return kirim.at(-1).body;
    },
  };
};

const urutan = (daftar) => (daftar.length < 2
  ? [daftar]
  : daftar.flatMap((x) => urutan(daftar.filter((y) => y !== x)).map((sisa) => [x, ...sisa])));

const BADAN_KBM = { hari_id: 1, waktu_id: 1, offering_id: 'of-1', guru_id: 'g-1' };
const ISIAN_KBM = { waktu_id: 1, kategori: 'KBM', offering_id: 'of-1', guru_id: 'g-1' };

describe('urutan kedatangan data pada layar ubah jadwal', () => {
  const SUMBER = { 'jadwal-mapel': JADWAL_KBM, waktuOptions: WAKTU, guruOptions: GURU };

  for (const susunan of urutan(Object.keys(SUMBER))) {
    it(`jam KBM, ${susunan.join(' lalu ')}: isian dan badan permintaan utuh`, () => {
      const f = siapkan();
      susunan.forEach((kunci) => f.tiba(kunci, SUMBER[kunci]));
      assert.deepEqual(f.isian(), ISIAN_KBM);
      assert.deepEqual(f.simpan(), BADAN_KBM);
    });
  }

  for (const susunan of urutan(['jadwal-mapel', 'waktuOptions'])) {
    it(`jam non-KBM, ${susunan.join(' lalu ')}: waktu bertahan, offering dan guru null`, () => {
      const f = siapkan();
      const sumber = { 'jadwal-mapel': JADWAL_ISTIRAHAT, waktuOptions: WAKTU };
      susunan.forEach((kunci) => f.tiba(kunci, sumber[kunci]));
      assert.deepEqual(f.simpan(), { hari_id: 1, waktu_id: 2, offering_id: null, guru_id: null });
    });
  }

  it('daftar pilihan tidak pernah tiba (gagal dimuat): isian tetap utuh', () => {
    const f = siapkan();
    f.tiba('jadwal-mapel', JADWAL_KBM);
    assert.deepEqual(f.isian(), ISIAN_KBM);
    assert.deepEqual(f.simpan(), BADAN_KBM);
  });

  it('jadwal tanpa kategori tiba lebih dulu: offering dan guru menunggu daftar waktu', () => {
    const f = siapkan();
    f.tiba('jadwal-mapel', { ...JADWAL_KBM, kategori: undefined });
    f.tiba('waktuOptions', WAKTU);
    f.tiba('guruOptions', GURU);
    assert.deepEqual(f.simpan(), BADAN_KBM);
  });
});

describe('pengosongan tetap berjalan sesudah daftar pilihan tiba', () => {
  for (const [nama, daftar] of [['tanpa jam itu', [WAKTU[1]]], ['kosong', []]]) {
    it(`daftar waktu ${nama}: waktu_id dan kategori dikosongkan`, () => {
      const f = siapkan();
      f.tiba('jadwal-mapel', JADWAL_KBM);
      f.tiba('waktuOptions', daftar);
      assert.deepEqual(f.isian(), { waktu_id: '', kategori: '', offering_id: '', guru_id: '' });
    });
  }

  it('guru tidak mengampu offering itu: guru_id dikosongkan', () => {
    const f = siapkan();
    f.tiba('jadwal-mapel', JADWAL_KBM);
    f.tiba('waktuOptions', WAKTU);
    f.tiba('guruOptions', []);
    assert.deepEqual(f.isian(), { ...ISIAN_KBM, guru_id: '' });
  });
});
