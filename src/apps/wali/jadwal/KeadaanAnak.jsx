// Keadaan memuat dan galat untuk permintaan per anak pada rute Ujian dan Piket, yang menjawab 400 (siswa_id kurang), 404
// (bukan anak orang tua ini), 409 (anak tidak aktif), dan 429 (terlalu sering). Anak tidak ditemukan dan tidak aktif tidak
// berubah bila dicoba lagi, jadi tanpa tombol coba lagi.
import PropTypes from 'prop-types';
import { IconUserOff } from '@tabler/icons-react';
import { jenisGalatMobile } from 'src/components/wali-mobile/mobileConfig';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import KartuKosong from './KartuKosong';

const PESAN_ULANG = Object.freeze({
  400: 'Permintaan belum bisa diproses. Silakan coba lagi.',
  429: 'Terlalu sering dimuat. Tunggu sebentar, lalu coba lagi.',
});

const KeadaanAnak = ({ query, panggil, children }) => {
  const status = query.isError ? query.error?.response?.status : null;
  // Keadaan yang sudah punya pesan sendiri (semester belum diatur, sesi habis, dan sebagainya) tidak ditimpa.
  const jenis = status ? jenisGalatMobile(query.error) : null;
  if (status === 404 && jenis === 'tanpa-anak') {
    return <KartuKosong ikon={IconUserOff} judul={`Data ${panggil} tidak ditemukan`} teks="Anak ini tidak terhubung dengan akun ini. Silakan hubungi pihak sekolah." />;
  }
  if (status === 409 && jenis === 'lainnya') {
    return <KartuKosong ikon={IconUserOff} judul={`${panggil} sudah tidak aktif`} teks="Jadwal ini hanya tersedia untuk murid yang masih aktif di sekolah." />;
  }
  const q = PESAN_ULANG[status] && jenis === 'lainnya' ? { ...query, error: { response: { status, data: { msg: PESAN_ULANG[status] } } } } : query;
  return <KeadaanPantau query={q} tinggi={320}>{children}</KeadaanPantau>;
};
KeadaanAnak.propTypes = { query: PropTypes.object.isRequired, panggil: PropTypes.string.isRequired, children: PropTypes.func.isRequired };

export default KeadaanAnak;
