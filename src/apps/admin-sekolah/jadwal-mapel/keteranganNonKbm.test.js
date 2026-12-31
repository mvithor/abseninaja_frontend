// Formulir jadwal: jam non-KBM diberi keterangan, dan badan permintaan tetap mengirim null untuk offering dan guru.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji(
    {
      tambah: 'src/apps/admin-sekolah/jadwal-mapel/Add/JadwalMapelForm.jsx',
      ubah: 'src/apps/admin-sekolah/jadwal-mapel/Edit/JadwalMapelEditForm.jsx',
      layarUbah: 'src/views/apps/admin-sekolah/jadwal-mapel/JadwalMapelEdit.jsx',
      keterangan: 'src/apps/admin-sekolah/jadwal-mapel/KeteranganNonKbm.jsx',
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
  { id: 3, hari_id: 1, kategori_waktu: 'Upacara', jam_mulai: '08:15', jam_selesai: '09:00' },
];

// Elemen tema yang diimpor default ditiru tanpa nama tampil yang terbaca `namaElemen`, jadi dicocokkan lewat `type.name`.
// Bidang offering dan guru saja; hari dan waktu (pindah jam) punya pilihannya sendiri.
const pilihan = (pohon) => cariSemua(pohon, (el) => el.type?.name === 'CustomSelect' && !['hari_id', 'waktu_id'].includes(el.props.name));
const jumlahKeterangan = (pohon) => cariSemua(pohon, (_el, n) => n === 'KeteranganNonKbm').length;

describe('KeteranganNonKbm', () => {
  it('teks dan tautan ke kategori waktu', () => {
    let pohon;
    renderDangkal(() => { pohon = m.keterangan.default({}); return pohon; });
    assert.match(teksPohon(pohon), /^Guru dan mata pelajaran hanya bisa diisi pada jam berkategori KBM\. Lihat kategori waktu$/);
    const tautan = cariSemua(pohon, (el) => el.props?.to !== undefined);
    assert.equal(tautan.length, 1);
    assert.equal(tautan[0].props.to, '/dashboard/admin-sekolah/kategori-waktu');
  });
});

describe('formulir tambah jadwal', () => {
  const siapkan = (ubah = {}) => {
    const kirim = [];
    const data = {
      kelas: [{ id: 9, nama_kelas: 'VII A' }],
      waktuOptions: WAKTU,
      offeringOptions: [{ id: 'of-1', label: 'Matematika' }],
      guruOptions: [{ id: 'g-1', offering_id: 'of-1', nama_guru: 'Guru Uji' }],
      hariAktif: [{ id: 1, nama_hari: 'Senin' }],
      hariTersedia: ['Senin'],
      takenPerDay: {},
      ...ubah,
    };
    globalThis.__uji = {
      queryClient: { invalidateQueries: () => {} },
      useQuery: ({ queryKey }) => {
        const nilai = data[queryKey[0]];
        return nilai === 'gagal' ? { data: undefined, isError: true } : { data: nilai, isError: false };
      },
      useMutation: () => ({ mutate: (badan) => kirim.push(badan), isPending: false }),
    };
    let pohon;
    const r = renderDangkal(() => { pohon = m.tambah.default({ setSuccess: () => {}, setError: () => {} }); return pohon; });
    const baris = () => cariSemua(pohon, (_el, n) => n === 'SlotRow');
    pilihan(pohon)[0].props.onChange({ target: { value: '9' } });
    r.render();

    const tambahBaris = () => {
      cariSemua(pohon, (_el, n) => n === 'Button')[0].props.onClick();
      r.render();
    };
    const isi = (i, bidang, nilai) => {
      baris()[i].props.handleJadwalChange('Senin', i, bidang, nilai);
      r.render();
    };
    const isiBaris = (i) => baris()[i].type(baris()[i].props);
    const simpan = () => {
      cariSemua(pohon, (el) => el.props?.onSubmit !== undefined)[0].props.onSubmit({ preventDefault: () => {} });
      return kirim.at(-1);
    };
    const tiba = (kunci, nilai) => { data[kunci] = nilai; r.render(); };
    const terkunci = () => cariNama(pohon, 'SubmitButton').props.disabled;
    const pesan = () => cariNama(pohon, 'Alert')?.props.children;
    return { tambahBaris, isi, isiBaris, simpan, tiba, terkunci, pesan, kirim };
  };

  it('keterangan hanya muncul untuk jam non-KBM, menggantikan bidang offering dan guru', () => {
    const f = siapkan();
    f.tambahBaris();
    assert.equal(jumlahKeterangan(f.isiBaris(0)), 0, 'belum memilih jam');
    f.isi(0, 'waktu_id', '1');
    assert.equal(jumlahKeterangan(f.isiBaris(0)), 0, 'jam KBM');
    assert.equal(pilihan(f.isiBaris(0)).length, 3);
    f.isi(0, 'waktu_id', '2');
    assert.equal(jumlahKeterangan(f.isiBaris(0)), 1, 'jam non-KBM');
    assert.equal(pilihan(f.isiBaris(0)).length, 1);
  });

  it('badan permintaan: jam non-KBM tetap membawa offering_id dan guru_id null', () => {
    // Baris kedua butuh jam KBM sendiri: jam yang sudah dipakai baris pertama ditolak formulir.
    const kbmKedua = { id: 4, hari_id: 1, kategori_waktu: 'KBM', jam_mulai: '09:00', jam_selesai: '10:00' };
    const f = siapkan({ waktuOptions: [...WAKTU, kbmKedua] });
    f.tambahBaris();
    f.isi(0, 'waktu_id', '1');
    f.isi(0, 'offering_id', 'of-1');
    f.isi(0, 'guru_id', 'g-1');
    f.tambahBaris();
    f.isi(1, 'waktu_id', '4');
    f.isi(1, 'offering_id', 'of-1');
    f.isi(1, 'guru_id', 'g-1');
    assert.deepEqual(pilihan(f.isiBaris(1)).map((p) => p.props.value), ['4', 'of-1', 'g-1']);
    // Baris kedua diisi sebagai KBM lalu diganti jam non-KBM: isian lama tidak boleh ikut terkirim.
    f.isi(1, 'waktu_id', '2');
    assert.deepEqual(f.simpan(), {
      jadwal: [
        { hari_id: 1, waktu_id: '1', offering_id: 'of-1', guru_id: 'g-1' },
        { hari_id: 1, waktu_id: '2', offering_id: null, guru_id: null },
        { hari_id: 1, waktu_id: 3, offering_id: null, guru_id: null },
      ],
    });
    // Kembali ke jam KBM: offering dan guru harus kosong, bukan memunculkan isian lama.
    f.isi(1, 'waktu_id', '4');
    assert.deepEqual(pilihan(f.isiBaris(1)).map((p) => p.props.value), ['4', '', '']);
  });

  it('daftar terpakai belum tiba: Simpan nonaktif dan tidak ada yang terkirim', () => {
    const f = siapkan({ takenPerDay: undefined });
    assert.equal(f.terkunci(), true);
    f.simpan();
    assert.deepEqual(f.kirim, []);
    assert.equal(f.pesan(), undefined, 'masih memuat: belum ada pesan galat');

    f.tiba('takenPerDay', { 1: { set: new Set(['2']), items: [] } });
    assert.equal(f.terkunci(), false);
    assert.deepEqual(f.simpan(), { jadwal: [{ hari_id: 1, waktu_id: 3, offering_id: null, guru_id: null }] });
  });

  it('daftar terpakai gagal dimuat: Simpan nonaktif dengan pesan', () => {
    const f = siapkan({ takenPerDay: 'gagal' });
    assert.equal(f.terkunci(), true);
    assert.match(f.pesan(), /^Gagal memuat jam yang sudah terpakai/);
    f.simpan();
    assert.deepEqual(f.kirim, []);
  });
});

describe('formulir ubah jadwal', () => {
  const render = (jadwalData) => {
    globalThis.__uji = { useQuery: ({ queryKey }) => ({ data: queryKey[0] === 'waktuOptions' ? WAKTU : undefined }) };
    let pohon;
    renderDangkal(() => {
      pohon = m.ubah.default({ jadwalData, setJadwalData: () => {}, handleChange: () => {}, handleSubmit: () => {} });
      return pohon;
    });
    return pohon;
  };
  const dasar = { hari_id: 1, kelas_id: 9, offering_id: '', guru_id: '' };

  it('jam non-KBM: ada keterangan, tanpa bidang offering dan guru', () => {
    const pohon = render({ ...dasar, waktu_id: 2 });
    assert.equal(jumlahKeterangan(pohon), 1);
    assert.equal(pilihan(pohon).length, 0);
    assert.equal(pilihan(render({ ...dasar, waktu_id: 1 })).length, 2, 'pembanding: jam KBM punya offering dan guru');
  });

  it('jam KBM atau kategori belum diketahui: tanpa keterangan', () => {
    assert.equal(jumlahKeterangan(render({ ...dasar, waktu_id: 1 })), 0);
    assert.equal(jumlahKeterangan(render({ ...dasar, waktu_id: '' })), 0);
  });

  const simpan = (isKBM) => {
    const kirim = [];
    const jadwal = { data: { id: 5, hari_id: 1, waktu_id: 2, offering_id: 'of-lama', guru_id: 'g-lama' } };
    globalThis.__uji = {
      params: { id: '5' },
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => jadwal,
      useMutation: () => ({ mutate: (isi) => kirim.push(isi), isPending: false }),
    };
    let pohon;
    renderDangkal(() => { pohon = m.layarUbah.default({}); return pohon; });
    cariNama(pohon, 'JadwalMapelEditForm').props.handleSubmit({ preventDefault: () => {} }, isKBM);
    return kirim.at(-1).body;
  };

  it('badan permintaan: non-KBM mengirim null walau data lama masih punya offering dan guru', () => {
    assert.deepEqual(simpan(false), { hari_id: 1, waktu_id: 2, offering_id: null, guru_id: null });
    assert.deepEqual(simpan(true), { hari_id: 1, waktu_id: 2, offering_id: 'of-lama', guru_id: 'g-lama' });
  });
});

describe('penolakan server', () => {
  it('pesan 400 slot non-KBM diteruskan apa adanya pada formulir tambah', () => {
    const pesan = 'Jam Istirahat tidak boleh diisi guru atau mata pelajaran.';
    const galat = [];
    let opsi;
    globalThis.__uji = {
      queryClient: {},
      useQuery: () => ({ data: undefined }),
      useMutation: (o) => { opsi = o; return { mutate: () => {}, isPending: false }; },
    };
    renderDangkal(() => m.tambah.default({ setSuccess: () => {}, setError: (t) => galat.push(t) }));
    const asli = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try {
      opsi.onError({ response: { status: 400, data: { msg: pesan } } });
    } finally {
      globalThis.setTimeout = asli;
    }
    assert.deepEqual(galat, [pesan]);
  });

  it('pesan 400 diteruskan apa adanya pada layar ubah', () => {
    const pesan = 'Jam Upacara tidak boleh diisi guru atau mata pelajaran.';
    let opsi;
    globalThis.__uji = {
      params: { id: '5' },
      queryClient: {},
      useQuery: () => ({ data: undefined }),
      useMutation: (o) => { opsi = o; return { mutate: () => {}, isPending: false }; },
    };
    let pohon;
    const r = renderDangkal(() => { pohon = m.layarUbah.default({}); return pohon; });
    const asli = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try {
      opsi.onError({ response: { status: 400, data: { msg: pesan } } });
    } finally {
      globalThis.setTimeout = asli;
    }
    r.render();
    assert.equal(cariNama(pohon, 'Alerts').props.error, pesan);
  });
});
