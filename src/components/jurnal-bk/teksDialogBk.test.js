// Teks dialog jurnal, izin baca, dan jadwal BK: istilah "murid", tanpa "Anda" dan tanpa em dash.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { MURID, catatan } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    detail: 'src/components/jurnal-bk/PenangananDetailDialog.jsx',
    panel: 'src/components/jurnal-bk/AksesRahasiaPanel.jsx',
    banner: 'src/components/jurnal-bk/PermintaanAksesBanner.jsx',
    jadwal: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
    pilih: 'src/components/jurnal-bk/SiswaBinaanAutocomplete.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default {};',
      '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: { is_koordinator: true } });',
    },
  });
});

const semuaTeks = (nilai) => {
  if (typeof nilai === 'string') return [nilai];
  if (Array.isArray(nilai)) return nilai.flatMap(semuaTeks);
  return nilai?.$$typeof ? Object.values(nilai.props).flatMap(semuaTeks) : [];
};
const teks = (pohon) => semuaTeks(pohon).join(' ');
const periksa = (isi) => assert.doesNotMatch(isi, /\bAnda\b|\bsiswa\b|—/i);

const pasang = (Komponen, props, data) => {
  globalThis.__uji = {
    state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: { invalidateQueries() {}, removeQueries() {} },
    useQuery: () => ({ data }),
    useMutation: () => ({ mutate() {}, isPending: false }),
  };
  return renderDangkal(Komponen, props).render();
};

describe('teks dialog BK', () => {
  const izin = (status) => ({ status, diputuskan_pada: '2026-12-01T02:00:00Z', diminta_pada: '2026-12-01T01:00:00Z' });
  const kasus = {
    'koordinator membaca dengan izin': catatan({ akses_koordinator: izin('disetujui') }),
    'koordinator meminta izin': catatan({ dibaca_dengan_izin: false, akses_koordinator: null }),
    'penulis menolak': catatan({ bisa_ubah: true, akses_koordinator: izin('ditolak') }),
    'penulis mencabut': catatan({ bisa_ubah: true, akses_koordinator: izin('dicabut') }),
  };
  for (const [nama, entri] of Object.entries(kasus)) {
    it(`panel izin baca: ${nama}`, () => {
      const isi = teks(pasang(m.panel.default, { entri, timezone: 'Asia/Jakarta' }));
      assert.match(isi, /izin/i);
      periksa(isi);
    });
  }

  it('pemberitahuan permintaan izin', () => {
    const data = { masuk: [{ ...catatan(), akses_koordinator: { alasan: 'supervisi' } }] };
    const isi = teks(pasang(m.banner.default, { timezone: 'Asia/Jakarta' }, data));
    assert.match(isi, /Koordinator BK meminta izin/);
    periksa(isi);
  });

  it('rincian catatan dan pilihan murid', () => {
    const rincian = pasang(m.detail.default, { entri: catatan({ rahasia: false }), onClose() {} }, catatan({ rahasia: false }));
    assert.equal(cariNama(rincian, 'Bagian').props.judul, 'Murid');
    periksa(teks(rincian));

    const jadwal = pasang(m.jadwal.default, { awal: {}, onClose() {}, onSuccess() {} });
    assert.match(teks(jadwal), /\bMurid\b/);
    periksa(teks(jadwal));

    const pilih = pasang(m.pilih.default, { value: [MURID].slice(1), onChange() {} }, []);
    const isian = pilih.props.renderInput({});
    periksa(`${pilih.props.noOptionsText} ${isian.props.placeholder}`);
    assert.match(isian.props.placeholder, /murid/);
  });
});
