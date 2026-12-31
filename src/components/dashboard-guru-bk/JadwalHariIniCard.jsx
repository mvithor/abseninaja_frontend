import PropTypes from 'prop-types';
import { Box, Skeleton, Typography } from '@mui/material';
import { IconCalendarEvent } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API, LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { metaStatusJadwal } from 'src/components/jadwal-bk/jadwalConfig';
import KartuBk from './KartuBk';
import BarisDaftar from './BarisDaftar';
import KeadaanKosong from './KeadaanKosong';
import StatusChipBk from './StatusChipBk';

// Sesi konseling milik BK yang login untuk hari ini. Kunci query sama dengan "Agenda Hari Ini"
// di halaman Jadwal Konseling, jadi datanya berbagi cache.
const JadwalHariIniCard = ({ hariIni, onLihatSemua, onBuka }) => {
  const params = { lingkup: LINGKUP.SAYA, tanggal_mulai: hariIni, tanggal_selesai: hariIni };
  const { data = [], isLoading } = useQuery({
    queryKey: ['bk-jadwal', params],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/jadwal`, { params })).data?.data || [],
  });
  const menunggu = data.filter((j) => j.status?.kode === 'terjadwal').length;

  return (
    <KartuBk
      title="Jadwal Konseling Hari Ini"
      subtitle={isLoading ? undefined : <><b>{menunggu}</b> sesi menunggu</>}
      actionLabel="Buka kalender"
      onAction={onLihatSemua}
    >
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {[1, 2].map((i) => <Skeleton key={i} variant="rounded" height={56} />)}
        </Box>
      ) : data.length === 0 ? (
        <KeadaanKosong icon={IconCalendarEvent} title="Tidak ada sesi hari ini">
          Sesi konseling yang Anda jadwalkan untuk hari ini akan muncul di sini.
        </KeadaanKosong>
      ) : (
        data.map((j) => {
          const meta = metaStatusJadwal(j.status?.kode);
          const batal = j.status?.kode === 'dibatalkan';
          return (
            <BarisDaftar
              key={j.id}
              onClick={onBuka ? () => onBuka(j) : onLihatSemua}
              redup={batal}
              ariaLabel={`Sesi ${j.jam_mulai} sampai ${j.jam_selesai}, ${meta.label}. Buka kalender`}
              leading={
                <Box sx={{ width: 64, flexShrink: 0, fontWeight: 600, lineHeight: '20px', color: batal ? 'text.secondary' : 'text.primary' }}>
                  {j.jam_mulai}
                  <Typography component="small" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                    {j.jam_selesai}
                  </Typography>
                </Box>
              }
              primary={j.siswa.map((s) => s.nama).join(', ')}
              secondary={[j.topik, j.lokasi].filter(Boolean).join(' · ')}
              trailing={<StatusChipBk kind="jadwal" value={j.status?.kode || 'terjadwal'} label={meta.label} />}
            />
          );
        })
      )}
    </KartuBk>
  );
};

JadwalHariIniCard.propTypes = {
  hariIni: PropTypes.string.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  onBuka: PropTypes.func,
};

export default JadwalHariIniCard;
