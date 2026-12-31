import PropTypes from 'prop-types';
import { Box, Skeleton } from '@mui/material';
import { IconChecks } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { isTindakLanjutLewat, STATUS_PENANGANAN } from 'src/components/jurnal-bk/jurnalConfig';
import { tanpaIsiRahasia } from 'src/apps/guru-bk/dasbor/hitungBk';
import KartuBk from './KartuBk';
import BarisDaftar from './BarisDaftar';
import AvatarInisial from './AvatarInisial';
import KeadaanKosong from './KeadaanKosong';
import StatusChipBk from './StatusChipBk';
import { tanggalRingkas } from './bkUi';

const MAKS = 5;

// Catatan penanganan berstatus "Perlu Tindak Lanjut", diurutkan dari tanggal tindak lanjut terdekat
// (server: sort=tindak_lanjut). Yang terlewat ditandai merah lembut.
const TindakLanjutCard = ({ lingkup, hariIni, onDetail, onLihatSemua }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['bk-jurnal', { status: STATUS_PENANGANAN.TINDAK_LANJUT, sort: 'tindak_lanjut', lingkup, limit: MAKS }],
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/jurnal`, {
        params: { status: STATUS_PENANGANAN.TINDAK_LANJUT, sort: 'tindak_lanjut', lingkup, limit: MAKS },
      });
      return { list: (res.data?.data || []).map(tanpaIsiRahasia), total: res.data?.meta?.total ?? 0 };
    },
  });

  const list = data?.list || [];

  const chipTanggal = (e) => {
    const tanggal = e.tindak_lanjut?.tanggal;
    if (!tanggal) return <StatusChipBk kind="tindak" value="tanpa_tanggal" label="Tanpa tanggal" />;
    if (isTindakLanjutLewat(e, hariIni)) {
      return <StatusChipBk kind="tindak" value="terlewat" label={`Terlewat ${tanggalRingkas(tanggal)}`} />;
    }
    return <StatusChipBk kind="tindak" value="akan_datang" label={tanggalRingkas(tanggal)} />;
  };

  return (
    <KartuBk
      title="Tindak Lanjut Penanganan"
      subtitle={data ? <><b>{data.total}</b> catatan menunggu tindak lanjut</> : undefined}
      actionLabel="Lihat jurnal"
      onAction={onLihatSemua}
    >
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {[1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={56} />)}
        </Box>
      ) : list.length === 0 ? (
        <KeadaanKosong positif icon={IconChecks} title="Tidak ada tindak lanjut yang tertunda">
          Catatan penanganan yang perlu ditindaklanjuti akan muncul di sini.
        </KeadaanKosong>
      ) : (
        list.map((e) => {
          const nama = e.siswa.map((s) => s.nama).join(', ');
          return (
            <BarisDaftar
              key={e.id}
              onClick={() => onDetail(e)}
              ariaLabel={`${nama}: ${e.judul}. Buka catatan`}
              leading={<AvatarInisial nama={e.siswa[0]?.nama} />}
              primary={nama}
              secondary={`${e.judul} · ${e.kategori?.label}`}
              trailing={chipTanggal(e)}
            />
          );
        })
      )}
    </KartuBk>
  );
};

TindakLanjutCard.propTypes = {
  lingkup: PropTypes.string,
  hariIni: PropTypes.string,
  onDetail: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
};

export default TindakLanjutCard;
