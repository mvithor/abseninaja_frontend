// Kartu agenda guru dan letaknya di dasbor.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona, selisihHari } from '../../apps/agenda-akademik/aturanAgenda.js';
import { warnaKotakHari } from '../../apps/admin-sekolah/agenda-akademik/Kalender/gayaTahun.js';

let m;
before(async () => {
  m = await muatModulUji(
    { kartu: 'src/components/dashboard-guru-sekolah/AgendaTerdekatCard.jsx', guru: 'src/views/dashboard/GuruSekolah.jsx' },
    {
      tiruan: {
        'perangkat-ajar/useSemesterTerpilih$': `
          export const useSemesterTerpilih = () => globalThis.__uji.semester;
          export const labelSemester = () => 'Ganjil';`,
        'perangkat-ajar/usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'UnggahPerangkatAjarDialog$': 'export default function UnggahPerangkatAjarDialog() { return null; }',
        'usePresensiDasbor$': 'export default function usePresensiDasbor() { return globalThis.__uji.presensi; }',
        // Klien tiruan: panggilan diteruskan ke `globalThis.__uji.klien` bila uji menyediakannya.
        'utils/axiosInstance$': 'export default { get: (...argumen) => globalThis.__uji.klien.get(...argumen) };',
      },
    },
  );
});

const renderKartu = (hasilKueri) => {
  globalThis.__uji = { state: { user: { userId: 7 } }, useQuery: () => ({ refetch: () => {}, ...hasilKueri }) };
  let pohon;
  renderDangkal(() => { pohon = m.kartu.default(); return pohon; });
  return pohon;
};

describe('kartu Agenda Terdekat', () => {
  it('menampilkan agenda yang akan datang', () => {
    const besok = geserHari(hariIniDiZona('Asia/Jakarta'), 1);
    const pohon = renderKartu({
      data: [{ id: 1, sumber: 'AGENDA', judul: 'Asesmen sumatif', sifat_hari: 'MASUK_KBM', tanggal_mulai: besok, tanggal_selesai: besok }],
    });
    const teks = cariSemua(pohon, (_e, n) => n === 'Typography').map(teksPohon).join(' ');
    assert.match(teks, /Asesmen sumatif/);
    assert.match(teks, /besok/);
  });

  it('kosong dan galat punya keadaan sendiri', () => {
    const kosong = renderKartu({ data: [] });
    assert.match(cariSemua(kosong, (_e, n) => n === 'Typography').map(teksPohon).join(' '), /Tidak ada agenda/);
    const galat = renderKartu({ isError: true, error: new Error('Gagal memuat') });
    assert.equal(cariNama(galat, 'Alert').props.severity, 'error');
  });
});

describe('letak kartu di dasbor guru', () => {
  const dasar = { options: [], semesterId: null, isLoading: false, isError: false, error: null, refetch: () => {} };
  const kosong = { penugasanList: [], isLoading: false, isError: false, error: null, refetch: () => {} };
  const agenda = { isPending: false, isError: false, data: [], refetch: () => {} };
  const renderDasbor = (semester, perangkat = kosong) => {
    globalThis.__uji = {
      queryClient: new QueryClient(), state: { user: { name: 'Guru' } }, semester, perangkat, useQuery: () => agenda,
      presensi: { fiturMati: false, hariIni: {}, riwayat: {}, data: {}, zona: 'Asia/Jakarta' },
    };
    let pohon;
    renderDangkal(() => { pohon = m.guru.default(); return pohon; });
    return pohon;
  };

  it('tampil saat semester kosong, belum ada penugasan, masih memuat, dan daftar semester gagal', () => {
    const keadaan = [
      renderDasbor(dasar),
      renderDasbor({ ...dasar, options: [{ id: 's1' }], semesterId: 's1' }),
      renderDasbor({ ...dasar, isLoading: true }),
      renderDasbor({ ...dasar, isError: true, error: new Error('x') }),
    ];
    for (const pohon of keadaan) {
      assert.equal(cariSemua(pohon, (_e, n) => n === 'KartuAgendaDasbor').length, 1);
    }
  });
});

describe('kartu Agenda Terdekat dengan QueryClient dan QueryObserver nyata (bukan tiruan useQuery)', () => {
  const ZONA = 'Asia/Jakarta';
  const tunggu = async (klien) => {
    for (let i = 0; i < 200 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  };
  const palet = {
    mode: 'light',
    text: { primary: '#111111', secondary: '#222222' },
    grey: { 500: '#555555' },
    primary: { main: '#0000ff', contrastText: '#ffffff' },
    action: { hover: '#eeeeee' },
    error: { light: '#fde8e8' },
    success: { light: '#e6f6ec' },
    warning: { light: '#fff4dc' },
    info: { light: '#e3f2fd' },
  };

  async function renderNyata(dataServer) {
    const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
    const panggilan = [];
    let pengamat;
    globalThis.__uji = {
      queryClient: klien,
      state: { user: { userId: 7 } },
      klien: {
        get: async (jalur, opsi) => { panggilan.push({ jalur, params: opsi.params }); return { data: { data: dataServer } }; },
      },
      useQuery: (opsi) => {
        if (!pengamat) {
          pengamat = new QueryObserver(klien, opsi);
          pengamat.subscribe(() => {});
        } else {
          pengamat.setOptions(opsi);
        }
        return pengamat.getCurrentResult();
      },
    };
    let pohon;
    const layar = renderDangkal(() => { pohon = m.kartu.default(); return pohon; });
    await tunggu(klien);
    layar.render();
    return { klien, panggilan, pohon: () => pohon, bongkar: () => { pengamat?.destroy?.(); layar.bongkar(); } };
  }

  const hariIni = hariIniDiZona(ZONA);
  const besok = geserHari(hariIni, 1);
  const butir = (ubah = {}) => ({
    id: 1, sumber: 'AGENDA', judul: 'Asesmen sumatif', sifat_hari: 'MASUK_KBM', tanggal_mulai: besok, tanggal_selesai: besok, ...ubah,
  });
  const teks = (pohon) => cariSemua(pohon, (_e, n) => n === 'Typography').map(teksPohon).join(' | ');

  it('kunci kueri memuat userId dan hari ini; satu panggilan ke jalur guru dengan rentang tepat 90 hari', async () => {
    const r = await renderNyata([butir()]);
    try {
      assert.deepEqual(r.klien.getQueryCache().getAll().map((q) => q.queryKey), [['agenda-akademik-guru', 7, hariIni]]);
      assert.equal(r.panggilan.length, 1);
      assert.equal(r.panggilan[0].jalur, '/api/v1/guru/agenda-akademik');
      assert.equal(r.panggilan[0].params.dari, hariIni);
      assert.equal(r.panggilan[0].params.sampai, geserHari(hariIni, 90));
      assert.equal(selisihHari(r.panggilan[0].params.dari, r.panggilan[0].params.sampai), 90);
      assert.match(teks(r.pohon()), /Asesmen sumatif/);
    } finally {
      r.bongkar();
    }
  });

  it('banyak agenda tetap satu panggilan (bukan per baris)', async () => {
    const r = await renderNyata(Array.from({ length: 30 }, (_, i) => butir({ id: i + 1, judul: `Agenda ${i + 1}` })));
    try {
      assert.equal(r.panggilan.length, 1);
    } finally {
      r.bongkar();
    }
  });

  it('judul null atau spasi memakai nama cadangan, tidak pernah "null"; judul berisi apa adanya (kontrol positif)', async () => {
    const r = await renderNyata([
      butir({ id: 1, judul: null }), butir({ id: 2, judul: '   ' }), butir({ id: 3, judul: 'Rapat dewan guru' }),
    ]);
    try {
      const semua = teks(r.pohon());
      assert.equal((semua.match(/Agenda tanpa judul/g) ?? []).length, 2);
      assert.match(semua, /Rapat dewan guru/);
      assert.doesNotMatch(semua, /null/);
    } finally {
      r.bongkar();
    }
  });

  it('sifat_hari tak dikenal: chip berlabel Libur dengan warna cadangan error; sifat dikenal memakai warnanya', async () => {
    const r = await renderNyata([butir({ id: 1, sifat_hari: 'ASING' }), butir({ id: 2, sifat_hari: 'MASUK_KBM' })]);
    try {
      const chip = cariSemua(r.pohon(), (_e, n) => n === 'Chip');
      assert.deepEqual(chip.map((c) => c.props.label), ['Libur', 'Masuk, ada pelajaran']);
      const gaya = chip.map((c) => c.props.sx({ palette: palet }));
      assert.equal(gaya[0].backgroundColor, palet.error.light);
      assert.equal(gaya[1].backgroundColor, palet.success.light);
      assert.equal(gaya[0].color, palet.text.primary);
    } finally {
      r.bongkar();
    }
  });

  it('chip latar tipis tanpa garis tepi: bukan variant outlined, tanpa border, warnanya sama dengan kotak hari kalender', async () => {
    const r = await renderNyata([butir({ sifat_hari: 'LIBUR' })]);
    try {
      const chip = cariSemua(r.pohon(), (_e, n) => n === 'Chip')[0];
      assert.notEqual(chip.props.variant, 'outlined');
      assert.equal(chip.props.color, undefined);
      const gaya = chip.props.sx({ palette: palet });
      assert.deepEqual(gaya, { maxWidth: '100%', ...warnaKotakHari(palet, { warna: 'error' }) });
      assert.ok(!Object.keys(gaya).some((k) => /border|outline|opacity/i.test(k)));
    } finally {
      r.bongkar();
    }
  });

  it('ikon dekoratif di keadaan kosong tidak dibacakan (aria-hidden)', async () => {
    const r = await renderNyata([]);
    try {
      assert.equal(cariNama(r.pohon(), 'IconCalendarDue').props['aria-hidden'], 'true');
      assert.match(teks(r.pohon()), /Tidak ada agenda dalam 90 hari ke depan/);
    } finally {
      r.bongkar();
    }
  });
});
