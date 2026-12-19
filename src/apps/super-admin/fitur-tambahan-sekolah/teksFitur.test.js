// Fitur Tambahan Sekolah: nama fitur manusiawi, tanpa kunci internal dan tanpa `confirm:true` di layar super admin.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  bahasaFitur, daftarNamaFitur, isiKonfirmasiNonaktif, namaFitur, pesanFiturServer,
} from './teksFitur.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

// Kalimat pratinjau server (bagian tengah diringkas) yang menjadi bahan temuan.
const PRATINJAU = 'Menonaktifkan fitur presensi_pegawai untuk MTs Contoh. Data jurusan dan penugasan Kepala Jurusan TIDAK akan dihapus. '
  + 'Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan.';
const TEKNIS = /confirm|presensi_pegawai|_/;

describe('nama fitur', () => {
  it('kunci menjadi nama yang sama dengan daftar fitur', () => {
    assert.equal(namaFitur('presensi_pegawai'), 'Presensi Pegawai');
    assert.equal(namaFitur('kantin'), 'Kantin');
    assert.equal(daftarNamaFitur(['presensi_pegawai', 'kantin']), 'Presensi Pegawai, Kantin');
    assert.equal(daftarNamaFitur(undefined), '');
  });

  it('kalimat server: hanya kunci bergaris bawah yang diganti; kalimat lain tidak berubah', () => {
    assert.equal(bahasaFitur('Fitur presensi_pegawai berhasil diaktifkan untuk MTs Contoh.'), 'Fitur Presensi Pegawai berhasil diaktifkan untuk MTs Contoh.');
    assert.equal(bahasaFitur('Fitur kantin berhasil diaktifkan untuk MTs Contoh.'), 'Fitur kantin berhasil diaktifkan untuk MTs Contoh.');
    assert.equal(bahasaFitur(null), null);
    assert.equal(pesanFiturServer('', 'Fitur berhasil diperbarui'), 'Fitur berhasil diperbarui');
    assert.equal(pesanFiturServer(undefined, null), null);
    assert.equal(pesanFiturServer('Butuh presensi_pegawai.', 'x'), 'Butuh Presensi Pegawai.');
  });
});

describe('konfirmasi nonaktifkan fitur', () => {
  it('presensi pegawai: kalimat web sendiri, tanpa Kepala Jurusan, confirm:true, dan kunci internal', () => {
    const isi = isiKonfirmasiNonaktif('presensi_pegawai', PRATINJAU);
    assert.equal(isi.pesan, 'Presensi pegawai tidak dapat dipakai di sekolah ini selama fitur Presensi Pegawai nonaktif.');
    assert.equal(isi.tampilkanJurusan, false);
    assert.doesNotMatch(isi.pesan, TEKNIS);
    assert.doesNotMatch(isi.pesan, /Kepala Jurusan|\bAnda\b|—/);
    // Tidak ada bukti di kode atau uji bahwa catatan presensi tetap tersimpan: kalimat itu tidak ditulis.
    assert.doesNotMatch(isi.pesan, /dihapus|tersimpan/);
  });

  it('fitur lain: kalimat server tanpa kalimat confirm:true dan tanpa kunci internal; jumlah jurusan tetap', () => {
    const isi = isiKonfirmasiNonaktif('lad_terpadu', 'Menonaktifkan fitur lad_terpadu. Data jurusan TIDAK akan dihapus. Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan.');
    assert.equal(isi.pesan, 'Menonaktifkan fitur Lad Terpadu. Data jurusan TIDAK akan dihapus.');
    assert.equal(isi.tampilkanJurusan, true);
    assert.doesNotMatch(isi.pesan, TEKNIS);
  });

  it('server tanpa kalimat: kalimat cadangan memakai nama fitur', () => {
    assert.equal(isiKonfirmasiNonaktif('kantin', undefined).pesan, 'Fitur Kantin akan dinonaktifkan.');
    assert.equal(isiKonfirmasiNonaktif('kantin', 'Kirim ulang dengan confirm:true.').pesan, 'Fitur Kantin akan dinonaktifkan.');
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    { fitur: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});
const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

function pasang() {
  const qc = new QueryClient();
  klien.push(qc);
  let opsiMutasi;
  globalThis.__uji = {
    queryClient: qc,
    params: { id: '12' },
    state: { user: { userId: 7 } },
    useQuery: () => ({ isPending: false, isError: false, isLoading: false, data: { data: [] }, refetch: () => {} }),
    useMutation: (opsi) => { opsiMutasi = opsi; return { mutate: () => {}, isPending: false }; },
  };
  const layar = renderDangkal(m.fitur.default, {});
  return {
    pohon: () => layar.render(),
    jawab: (badan, variabel) => opsiMutasi.onSuccess(badan, variabel),
    tolak: (galat) => opsiMutasi.onError(galat),
    bongkar: () => layar.bongkar(),
  };
}

describe('layar Kelola Fitur Tambahan', () => {
  const dialog = (pohon) => cariSemua(pohon, (el, n) => n === 'Dialog')[0];

  it('pratinjau nonaktif presensi pegawai: dialog memuat kalimat web, tanpa jumlah jurusan', () => {
    const s = pasang();
    s.pohon();
    s.jawab({ peringatan: true, pesan: PRATINJAU, jumlah_jurusan_aktif: 0, jumlah_kepala_jurusan_aktif: 0 }, { fiturKey: 'presensi_pegawai', enabled: false });
    const d = dialog(s.pohon());
    assert.equal(d.props.open, true);
    const teks = teksPohon(d);
    assert.match(teks, /Presensi pegawai tidak dapat dipakai di sekolah ini selama fitur Presensi Pegawai nonaktif\./);
    assert.doesNotMatch(teks, /confirm|presensi_pegawai|Kepala Jurusan|Jurusan aktif terdampak/);
    s.bongkar();
  });

  it('pratinjau fitur lain: kalimat server tanpa confirm:true, jumlah jurusan tampil', () => {
    const s = pasang();
    s.pohon();
    s.jawab({ peringatan: true, pesan: PRATINJAU.replace('presensi_pegawai', 'lad_terpadu'), jumlah_jurusan_aktif: 2, jumlah_kepala_jurusan_aktif: 1 }, { fiturKey: 'lad_terpadu', enabled: false });
    const teks = teksPohon(dialog(s.pohon()));
    assert.match(teks, /Menonaktifkan fitur Lad Terpadu untuk MTs Contoh\. Data jurusan dan penugasan Kepala Jurusan TIDAK akan dihapus\./);
    assert.match(teks, /Jurusan aktif terdampak: 2/);
    assert.doesNotMatch(teks, /confirm|lad_terpadu/);
    s.bongkar();
  });

  it('alert sukses dan galat tidak memuat kunci internal', () => {
    const s = pasang();
    s.pohon();
    s.jawab({ msg: 'Fitur presensi_pegawai berhasil dinonaktifkan untuk MTs Contoh.' }, { fiturKey: 'presensi_pegawai', enabled: false });
    assert.equal(cariNama(s.pohon(), 'Alerts').props.success, 'Fitur Presensi Pegawai berhasil dinonaktifkan untuk MTs Contoh.');
    s.tolak({ response: { data: { msg: 'Fitur presensi_pegawai butuh fitur lain.', missing_dependencies: ['presensi_pegawai'], blocking_dependents: ['kantin_x'] } } });
    const galat = cariNama(s.pohon(), 'Alerts').props.error;
    assert.equal(galat, 'Fitur Presensi Pegawai butuh fitur lain. | Perlu aktif dulu: Presensi Pegawai | Nonaktifkan dulu: Kantin X');
    assert.doesNotMatch(galat, /_/);
    s.bongkar();
  });
});
