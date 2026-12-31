// Fitur Tambahan Sekolah: nama fitur manusiawi, tanpa kunci internal dan tanpa `confirm:true` di layar super admin.
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  bahasaFitur, daftarNamaFitur, isiKonfirmasiNonaktif, kunciFiturDikenal, namaFitur, pesanFiturServer,
} from './teksFitur.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

// Kalimat pratinjau server (bagian tengah diringkas) yang menjadi bahan temuan.
const PRATINJAU = 'Menonaktifkan fitur presensi_pegawai untuk MTs Contoh. Data jurusan dan penugasan Kepala Jurusan TIDAK akan dihapus. '
  + 'Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan.';
const TEKNIS = /confirm|presensi_pegawai|_/;
const KALIMAT_NONAKTIF_PRESENSI = 'Selama fitur nonaktif, presensi pegawai tidak dapat dipakai dan angkanya tidak ditampilkan. '
  + 'Catatan presensi dan koreksi yang sudah ada tidak dihapus dan akan tampil kembali saat fitur diaktifkan.';

describe('nama fitur', () => {
  it('kunci menjadi nama yang sama dengan daftar fitur', () => {
    assert.equal(namaFitur('presensi_pegawai'), 'Presensi Pegawai');
    assert.equal(namaFitur('kantin'), 'Kantin');
    assert.equal(daftarNamaFitur(['presensi_pegawai', 'kantin']), 'Presensi Pegawai, Kantin');
    assert.equal(daftarNamaFitur(undefined), '');
  });

  it('kalimat server: hanya kunci fitur yang dikenal dan bergaris bawah yang diganti', () => {
    const dikenal = ['presensi_pegawai'];
    assert.equal(bahasaFitur('Fitur presensi_pegawai berhasil diaktifkan untuk MTs Contoh.', dikenal), 'Fitur Presensi Pegawai berhasil diaktifkan untuk MTs Contoh.');
    assert.equal(bahasaFitur('Fitur kantin berhasil diaktifkan untuk MTs Contoh.', ['kantin', 'presensi_pegawai']), 'Fitur kantin berhasil diaktifkan untuk MTs Contoh.');
    assert.equal(bahasaFitur('Butuh presensi_pegawai, lalu presensi_pegawai.', dikenal), 'Butuh Presensi Pegawai, lalu Presensi Pegawai.');
    assert.equal(bahasaFitur(null, dikenal), null);
    assert.equal(bahasaFitur('Fitur presensi_pegawai.'), 'Fitur presensi_pegawai.', 'tanpa daftar kunci tidak ada yang diubah');
    assert.equal(pesanFiturServer('', 'Fitur berhasil diperbarui'), 'Fitur berhasil diperbarui');
    assert.equal(pesanFiturServer(undefined, null), null);
    assert.equal(pesanFiturServer('Butuh presensi_pegawai.', 'x', dikenal), 'Butuh Presensi Pegawai.');
  });

  it('token bergaris bawah yang bukan kunci fitur tidak berubah (nama sekolah, email, jalur, kode galat)', () => {
    const dikenal = ['presensi_pegawai', 'fitur_tambahan_lain'];
    for (const teks of [
      'Sekolah smk_negeri_1 belum lengkap.',
      'Hubungi admin_sekolah@contoh.sch.id untuk bantuan.',
      'Lihat /api/v1/super-admin/fitur_tambahan/12 untuk rincian.',
      'Kode err_fitur_001 muncul.',
      'Alamat x@presensi_pegawai.contoh.id dan /fitur/presensi_pegawai/12 dan presensi_pegawai_lama.',
    ]) {
      assert.equal(bahasaFitur(teks, dikenal), teks);
    }
    assert.equal(
      bahasaFitur('Fitur presensi_pegawai untuk smk_negeri_1 (err_fitur_001) memakai admin_sekolah@contoh.sch.id.', dikenal),
      'Fitur Presensi Pegawai untuk smk_negeri_1 (err_fitur_001) memakai admin_sekolah@contoh.sch.id.',
    );
  });

  it('kunci dikenal: data fitur halaman, dependensinya, dan fitur yang sedang diubah', () => {
    const daftar = [{ fitur_key: 'presensi_pegawai', dependencies: ['lad_dasar'] }, { fitur_key: 'kantin' }, null];
    assert.deepEqual(kunciFiturDikenal(daftar, 'baru_lagi', ['dari_galat'], undefined), ['presensi_pegawai', 'lad_dasar', 'kantin', 'baru_lagi', 'dari_galat']);
    assert.deepEqual(kunciFiturDikenal(undefined), []);
  });
});

describe('konfirmasi nonaktifkan fitur', () => {
  it('presensi pegawai: kalimat yang dikonfirmasi backend, tanpa Kepala Jurusan, confirm:true, dan kunci internal', () => {
    const isi = isiKonfirmasiNonaktif('presensi_pegawai', PRATINJAU);
    assert.equal(isi.pesan, KALIMAT_NONAKTIF_PRESENSI);
    assert.equal(isi.tampilkanJurusan, false);
    assert.doesNotMatch(isi.pesan, TEKNIS);
    assert.doesNotMatch(isi.pesan, /Kepala Jurusan|\bAnda\b|—/);
  });

  it('fitur lain: kalimat server tanpa kalimat confirm:true dan tanpa kunci internal; jumlah jurusan tetap', () => {
    const isi = isiKonfirmasiNonaktif('lad_terpadu', 'Menonaktifkan fitur lad_terpadu. Data jurusan TIDAK akan dihapus. Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan.');
    assert.equal(isi.pesan, 'Menonaktifkan fitur Lad Terpadu. Data jurusan TIDAK akan dihapus.');
    assert.equal(isi.tampilkanJurusan, true);
    assert.doesNotMatch(isi.pesan, TEKNIS);
  });

  it('pembelahan kalimat: tanda baca tetap, singkatan tidak merusak, tanpa lookbehind (Safari lama)', () => {
    const isi = isiKonfirmasiNonaktif('lad_terpadu', 'Fitur lad_terpadu di MTs. Negeri 1 dimatikan! Aman?  Kirim ulang dengan confirm:true. Selesai.');
    assert.equal(isi.pesan, 'Fitur Lad Terpadu di MTs. Negeri 1 dimatikan! Aman? Selesai.');
    assert.equal(isiKonfirmasiNonaktif('lad_terpadu', 'Satu kalimat tanpa titik').pesan, 'Satu kalimat tanpa titik');
    const sumber = readFileSync(new URL('./teksFitur.js', import.meta.url), 'utf8');
    assert.doesNotMatch(sumber, /\(\?<[=!]/);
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
    assert.ok(teks.includes(KALIMAT_NONAKTIF_PRESENSI));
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
