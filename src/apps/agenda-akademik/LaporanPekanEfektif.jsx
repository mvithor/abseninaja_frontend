import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import KerangkaLaporan, { AngkaRingkas, KartuBagian } from './KerangkaLaporan';
import TabelLaporan from './TabelLaporan';
import { OPSI_KUERI_LAPORAN_KALENDER, ambilPekanEfektif, kunciPekan } from './apiLaporanKalender';
import {
  LABEL_PENGGUNAAN, PERAN, cakupanPekan, labelBulanLaporan, labelPenggunaan, labelRentangPekan, pekanTerpotong,
} from './aturanLaporanKalender';

const KOLOM_PEKAN = [
  {
    kunci: 'pekan',
    label: 'Pekan (Senin sampai Minggu)',
    isi: (p) => `${labelRentangPekan(p)}${pekanTerpotong(p) ? ' (sebagian di luar semester)' : ''}`,
  },
  { kunci: 'nomor', label: 'Pekan efektif ke', angka: true, isi: (p) => p.nomor_pekan_efektif ?? '-' },
  { kunci: 'hari', label: 'Hari efektif', angka: true, isi: (p) => p.hari_efektif },
  { kunci: 'penggunaan', label: 'Penggunaan pekan', isi: labelPenggunaan },
  { kunci: 'keterangan', label: 'Keterangan', isi: (p) => p.keterangan?.join(', ') || '-' },
];

const KOLOM_BULAN = [
  { kunci: 'bulan', label: 'Bulan', isi: (b) => labelBulanLaporan(b.bulan) },
  { kunci: 'jumlah', label: 'Jumlah pekan', angka: true, isi: (b) => b.jumlah_pekan },
  { kunci: 'efektif', label: 'Pekan efektif', angka: true, isi: (b) => b.pekan_efektif },
  { kunci: 'tidak', label: 'Tidak efektif', angka: true, isi: (b) => b.pekan_tidak_efektif },
  { kunci: 'tatap', label: 'Tatap muka', angka: true, isi: (b) => b.pekan_tatap_muka },
  { kunci: 'hari', label: 'Hari efektif', angka: true, isi: (b) => b.hari_efektif },
];

const angkaTotalPekan = (total) => [
  { label: 'Pekan efektif', nilai: total.pekan_efektif, bantu: `dari ${total.pekan} pekan` },
  { label: 'Pekan tatap muka', nilai: total.pekan_tatap_muka, bantu: 'pekan untuk pelajaran biasa' },
  { label: 'Pekan tidak efektif', nilai: total.pekan_tidak_efektif },
  { label: 'Hari efektif', nilai: total.hari_efektif },
];

/** "Ujian akhir 2 pekan, Kegiatan sekolah 1 pekan"; hanya penggunaan yang dipakai. */
const ringkasanPenggunaan = (penggunaan) => Object.entries(penggunaan ?? {})
  .filter(([, jumlah]) => jumlah > 0)
  .map(([jenis, jumlah]) => `${LABEL_PENGGUNAAN[jenis] ?? jenis} ${jumlah} pekan`)
  .join(', ');

const LaporanPekanEfektif = ({
  peran, userId, semesterId, tingkatId, namaTingkat,
}) => {
  const pilihan = { semesterId, tingkatId };
  const cakupan = cakupanPekan(tingkatId, namaTingkat);
  const kueri = useQuery({
    queryKey: kunciPekan(userId, peran, pilihan),
    queryFn: ({ signal }) => ambilPekanEfektif(axiosInstance, peran, pilihan, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });

  return (
    <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
      <KerangkaLaporan kueri={kueri} peran={peran}>
        {(data) => (
          <>
            <Alert severity="info">{cakupan.pesan}</Alert>
            <KartuBagian judul="Ringkasan semester" lencana={cakupan.lencana}>
              <AngkaRingkas butir={angkaTotalPekan(data.total)} />
              {ringkasanPenggunaan(data.total.penggunaan) && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  {`Dipakai untuk: ${ringkasanPenggunaan(data.total.penggunaan)}.`}
                </Typography>
              )}
            </KartuBagian>
            <KartuBagian judul="Ringkasan per bulan" lencana={cakupan.lencana}>
              <TabelLaporan label="Ringkasan pekan per bulan" kolom={KOLOM_BULAN} baris={data.bulan} kunciBaris={(b) => b.bulan} />
            </KartuBagian>
            <KartuBagian judul="Daftar pekan" lencana={cakupan.lencana}>
              <TabelLaporan label="Daftar pekan semester" kolom={KOLOM_PEKAN} baris={data.pekan} kunciBaris={(p) => p.mulai} />
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                Pekan efektif dipakai untuk keperluan lain bila agendanya meliputi sedikitnya setengah dari hari efektif pekan itu;
                selain itu dihitung sebagai pekan tatap muka.
              </Typography>
            </KartuBagian>
          </>
        )}
      </KerangkaLaporan>
    </Box>
  );
};

LaporanPekanEfektif.propTypes = {
  peran: PropTypes.oneOf(Object.keys(PERAN)).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterId: PropTypes.string,
  tingkatId: PropTypes.number,
  namaTingkat: PropTypes.string,
};

export default LaporanPekanEfektif;
