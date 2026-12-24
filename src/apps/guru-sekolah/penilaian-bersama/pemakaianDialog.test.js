// Dialog pemakaian di LAD: tautan yang berlaku dibaca saat dibuka, Simpan hanya bila berubah, bacaan gagal tidak menimpa.
// Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import {
  akibatGanti, butirPemakaian, PEMAKAIAN_AWAL, pemakaianDariTautan, tautanBerubah,
} from './aturanPemakaian.js';

const PILIHAN_TP = {
  tersedia: true, kelas_mapel_id: 7,
  lm: [{ id: 1, nama: 'Bab', tp: [{ id: 11, kode: '1.1', rumusan: 'Satu' }, { id: 12, kode: '1.2', rumusan: 'Dua' }] }],
};
const ASAL = { asal: 'TUGAS_MAPEL', asalRef: 'u-1' };
const tautan = (peran, tp = [], lain = {}) => ({ id: 3, peran, proyek_id: null, tp, ...lain });

describe('tautan yang berlaku', () => {
  it('diisikan ke pemilih dan tidak dianggap berubah', () => {
    const daftar = [
      tautan('FORMATIF'), tautan('SAS'), tautan('SUMATIF_TP', [{ tp_id: 11, bobot: null }]),
      tautan('SUMATIF_TP', [{ tp_id: 12 }, { tp_id: 11 }]),
    ];
    daftar.forEach((lama) => {
      const nilai = pemakaianDariTautan(lama, PILIHAN_TP);
      assert.equal(tautanBerubah(butirPemakaian(nilai, { ...ASAL, lama }), lama), false, lama.peran);
    });
    assert.equal(pemakaianDariTautan(daftar[3], PILIHAN_TP).cara, 'GABUNGAN');
    // "Isi sendiri per TP" tidak menyimpan TP di server: belum ada yang bisa dikirim sampai guru memilih.
    const sendiri = pemakaianDariTautan(tautan('TIDAK_DIHITUNG'), PILIHAN_TP);
    assert.deepEqual([sendiri.pilihan, sendiri.tp], ['TP', []]);
    assert.equal(butirPemakaian(sendiri, ASAL), null);
    assert.equal(pemakaianDariTautan(null, PILIHAN_TP), PEMAKAIAN_AWAL);
  });

  it('bobot TP yang tetap dipilih tidak hilang saat diganti, dan akibatnya disebut', () => {
    const lama = tautan('SUMATIF_TP', [{ tp_id: 11, bobot: '2.00' }]);
    const tambah = { pilihan: 'TP', cara: 'GABUNGAN', tp: [{ id: 11 }, { id: 12 }] };
    const butir = butirPemakaian(tambah, { ...ASAL, lama });
    assert.deepEqual(butir.tp, [{ tp_id: 11, bobot: '2.00' }, { tp_id: 12 }]);
    assert.equal(tautanBerubah(butir, lama), true);
    assert.deepEqual(akibatGanti(butir, lama), []);
    assert.match(akibatGanti({ peran: 'FORMATIF' }, lama)[0], /TP lama/);
    const proyek = tautan('FORMATIF', [], { proyek_id: 9 });
    assert.equal(butirPemakaian({ pilihan: 'LATIHAN', tp: [] }, { ...ASAL, lama: proyek }).proyek_id, 9);
    assert.match(akibatGanti({ peran: 'SAS' }, proyek)[0], /proyek/);
  });
});

describe('DialogPemakaian', () => {
  let m;
  before(async () => {
    m = await muatModulUji({ dialog: 'src/apps/guru-sekolah/penilaian-bersama/DialogPemakaian.jsx' });
  });

  const pasang = ({ baca, awal } = {}) => {
    const panggil = [];
    const api = {
      pilihanTp: async () => PILIHAN_TP,
      nilaiAplikasi: async (id) => { panggil.push(['baca', id]); return { penilaian: [] }; },
      tautkanTp: async (id, data) => { panggil.push(['tulis', id, data]); },
    };
    const kueri = [];
    const keadaan = { baca: baca ?? { isSuccess: true, data: { tautan: null } } };
    globalThis.__uji = {
      useQuery: (opsi) => {
        kueri.push(opsi);
        if (opsi.queryKey[0] === 'guru-pilihan-tp') return { data: PILIHAN_TP, isSuccess: true };
        return { isError: false, isPending: false, isSuccess: false, refetch: () => panggil.push(['ulang']), ...keadaan.baca };
      },
    };
    const luar = renderDangkal(m.dialog.default, {
      buka: true, api, userId: 1, offeringId: 'o-1', ...ASAL, ...(awal ? { awal } : {}), onTutup: () => {}, onSelesai: () => {},
    }).render();
    const r = renderDangkal(luar.type, luar.props);
    const pohon = () => r.render();
    const tombol = (teks) => cariSemua(pohon(), (el, n) => n === 'button' && teksPohon(el) === teks)[0];
    return { panggil, kueri, api, keadaan, pohon, tombol, pemilih: () => cariNama(pohon(), 'PemakaianPenilaian') };
  };

  it('membaca tautan satu kali saat dibuka, tanpa cache sesudah ditutup', async () => {
    const r = pasang();
    r.pohon();
    const opsi = r.kueri.find((k) => k.queryKey[0] === 'guru-tautan-lad');
    assert.equal(opsi.enabled, true);
    assert.equal(opsi.gcTime, 0);
    assert.equal(opsi.refetchOnWindowFocus, false);
    assert.deepEqual(await opsi.queryFn(), { tautan: null });
    assert.deepEqual(r.panggil, [['baca', 7]]);
    r.api.nilaiAplikasi = async () => ({});
    await assert.rejects(opsi.queryFn(), 'jawaban tanpa daftar penilaian bukan "belum ditautkan"');
  });

  it('menampilkan yang berlaku; Simpan mati sampai pilihan berubah', () => {
    const r = pasang({ baca: { isSuccess: true, data: { tautan: tautan('FORMATIF') } } });
    assert.equal(r.pemilih().props.nilai.pilihan, 'LATIHAN');
    assert.equal(r.pemilih().props.tanpaNanti, true);
    assert.equal(cariSemua(r.pohon(), (el, n) => n === 'b' && teksPohon(el) === 'Latihan, tidak masuk nilai TP').length, 1);
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, true);
    r.pemilih().props.onUbah({ pilihan: 'PAS', tp: [], cara: 'SENDIRI' });
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, false);
    r.pemilih().props.onUbah({ pilihan: 'LATIHAN', tp: [], cara: 'SENDIRI' });
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, true);
  });

  it('belum ada tautan: pilihan dari formulir dibawa dan bisa disimpan', async () => {
    const r = pasang({ awal: { pilihan: 'LATIHAN', tp: [], cara: 'SENDIRI' } });
    assert.equal(r.pemilih().props.tanpaNanti, false);
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, false);
    await r.tombol('Simpan pemakaian').props.onClick();
    assert.deepEqual(r.panggil, [['tulis', 7, { tautan: [{ asal: 'TUGAS_MAPEL', asal_ref: 'u-1', peran: 'FORMATIF' }] }]]);
  });

  it('bacaan gagal: ada peringatan dan coba lagi, tidak ada yang bisa disimpan', () => {
    const r = pasang({ baca: { isError: true, error: { response: { status: 500, data: {} } } }, awal: { pilihan: 'PAS', tp: [], cara: 'SENDIRI' } });
    assert.equal(r.pemilih(), null);
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, true);
    const peringatan = cariSemua(r.pohon(), (el) => el.props?.role === 'alert')[0];
    assert.match(teksPohon(peringatan), /belum bisa dibaca.*tidak tertimpa|agar pilihan lama tidak tertimpa/);
    r.tombol('Coba lagi').props.onClick();
    assert.deepEqual(r.panggil, [['ulang']]);
  });

  it('selama tautan masih dibaca, Simpan mati', () => {
    const r = pasang({ baca: { isPending: true }, awal: { pilihan: 'PAS', tp: [], cara: 'SENDIRI' } });
    assert.equal(r.pemilih().props.memuat, true);
    assert.equal(r.tombol('Simpan pemakaian').props.disabled, true);
  });
});
