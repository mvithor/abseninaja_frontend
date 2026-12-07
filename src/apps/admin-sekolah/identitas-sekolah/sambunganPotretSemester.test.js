// Sambungan kartu "Tanda tangan rekap per semester": komponen sungguhan dijalankan dengan hook tiruan, penyimpan
// kunci dan QueryClient sungguhan. Yang dijaga: apa yang tampil, apa yang terkirim, dan nasib jawaban.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah.jsx',
      kartu: 'src/apps/admin-sekolah/identitas-sekolah/Edit/KartuPotretSemester.jsx',
      potret: 'src/apps/admin-sekolah/identitas-sekolah/potretSemester.js',
      identitas: 'src/apps/admin-sekolah/identitas-sekolah/identitasSekolah.js',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('letak kartu di halaman identitas', () => {
  const halaman = () => {
    globalThis.__uji = {
      queryClient: qc,
      state: { user: { userId: 7 } },
      useQuery: () => ({ status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} }),
    };
    let elemen;
    renderDangkal(() => { elemen = m.halaman.default({}); return null; });
    let pohon;
    renderDangkal(() => { pohon = elemen.type(elemen.props); return null; });
    return pohon;
  };

  it('kartu terpisah berada di bawah kartu identitas dan memakai akun yang sama', () => {
    const urutan = cariSemua(halaman(), (_e, nama) => nama === 'ParentCard' || nama === 'KartuPotretSemester');
    assert.deepEqual(urutan.map((e) => e.type.name), ['ParentCard', 'KartuPotretSemester']);
    assert.equal(urutan[1].props.userId, 7);
    assert.equal(cariNama(urutan[0], 'KartuPotretSemester'), null);
  });

  it('kunci kueri potret berdiri sendiri sehingga muat ulang identitas tidak ikut menyentuhnya', () => {
    qc.setQueryData(m.potret.kunciKueriPotret(7), { daftar: [] });
    assert.equal(qc.getQueryCache().findAll({ queryKey: m.identitas.kunciKueriIdentitas(7) }).length, 0);
  });
});

const butir = (ubah = {}) => ({
  semester_ajaran_id: 's-lama',
  semester: 'ganjil',
  tahun_ajaran: '2025/2026',
  aktif: false,
  bisa_dikoreksi: true,
  potret: {
    nama_sekolah: 'SMA Contoh', kepala_sekolah: 'Bu Sari', nip_kepala_sekolah: '198001012005012001',
    dibuat_pada: '2026-01-01T00:00:00Z', diubah_pada: null,
  },
  ...ubah,
});

describe('ambil daftar potret', () => {
  it('memakai satu GET dan meneruskan urutan server', async () => {
    const panggilan = [];
    const daftar = [butir({ semester_ajaran_id: 'b' }), butir({ semester_ajaran_id: 'a', potret: null })];
    const hasil = await m.potret.ambilPotretSemester({ get: async (jalur) => { panggilan.push(jalur); return { data: { data: daftar } }; } });
    assert.deepEqual(panggilan, ['/api/v1/admin-sekolah/identitas-sekolah/potret-semester']);
    assert.deepEqual(hasil, { daftar });
  });

  it('server lama (404 umum) menjadi penanda belum tersedia, galat lain berpesan Indonesia', async () => {
    const tolak = (status, data) => ({ get: async () => { throw { response: { status, data } }; } });
    assert.deepEqual(await m.potret.ambilPotretSemester(tolak(404, { error: 'Endpoint not found' })), { belumTersedia: true });
    await assert.rejects(m.potret.ambilPotretSemester(tolak(500, { msg: 'Internal Server Error' })), (e) => /belum dapat dimuat/.test(e.pesanPengguna));
    await assert.rejects(m.potret.ambilPotretSemester({ get: async () => ({ data: '<html>' }) }), (e) => /tidak dikenali/.test(e.pesanPengguna));
  });
});

const kartu = (kueri) => {
  globalThis.__uji = {
    queryClient: qc,
    useQuery: () => ({ isError: false, error: null, isFetching: false, refetch: () => {}, ...kueri }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  const { render } = renderDangkal(m.kartu.default, { userId: 7 });
  return render();
};
const semuaTeks = (pohon) => cariSemua(pohon, (_e, nama) => nama === 'Typography' || nama === 'Alert' || nama === 'Chip')
  .map((e) => e.props.label ?? teksPohon(e)).join(' | ');

describe('daftar semester pada kartu', () => {
  it('memuat, kosong, server lama, dan galat dengan coba lagi', () => {
    assert.ok(cariNama(kartu({ data: undefined }), 'CircularProgress'));
    assert.match(semuaTeks(kartu({ data: { daftar: [] } })), /Belum ada semester/);
    assert.match(semuaTeks(kartu({ data: { belumTersedia: true } })), /belum tersedia di server/);
    let diulang = 0;
    const galat = kartu({ data: undefined, isError: true, error: { pesanPengguna: 'Daftar gagal.' }, refetch: () => { diulang += 1; } });
    const alert = cariNama(galat, 'Alert');
    assert.match(teksPohon(alert), /Daftar gagal/);
    alert.props.action.props.onClick();
    assert.equal(diulang, 1);
  });

  it('tiap semester menampilkan semester, tahun ajaran, nama, dan NIP', () => {
    const teks = semuaTeks(kartu({ data: { daftar: [butir()] } }));
    assert.match(teks, /Semester Ganjil 2025\/2026/);
    assert.match(teks, /Bu Sari/);
    assert.match(teks, /198001012005012001/);
    assert.doesNotMatch(teks, /Aktif/);
  });

  it('potret null dan nilai null diterangkan berbeda', () => {
    assert.match(semuaTeks(kartu({ data: { daftar: [butir({ potret: null })] } })), /Belum ada; kolom tanda tangan dikosongkan di rekap/);
    const kosong = butir({ potret: { ...butir().potret, kepala_sekolah: null, nip_kepala_sekolah: null } });
    assert.equal(semuaTeks(kartu({ data: { daftar: [kosong] } })).match(/Dikosongkan/g).length, 2);
  });

  it('semester aktif diberi penanda dan memakai identitas saat ini, bukan potret lama atau kalimat dikosongkan', () => {
    for (const potret of [null, butir().potret]) {
      const teks = semuaTeks(kartu({ data: { daftar: [butir({ aktif: true, bisa_dikoreksi: false, potret })] } }));
      assert.match(teks, /Aktif/);
      assert.match(teks, /Memakai identitas sekolah saat ini/);
      assert.doesNotMatch(teks, /Bu Sari|dikosongkan di rekap/);
    }
  });

  it('data lama tetap tampil bila muat ulang gagal, disertai peringatan', () => {
    const pohon = kartu({ data: { daftar: [butir()] }, isError: true, error: {} });
    assert.match(semuaTeks(pohon), /Bu Sari/);
    assert.match(semuaTeks(pohon), /belum dapat diperbarui/);
  });
});
