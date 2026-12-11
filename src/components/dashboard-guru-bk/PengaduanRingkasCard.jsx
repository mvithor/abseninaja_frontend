import PropTypes from 'prop-types';
import { Alert, Box, Chip, Skeleton } from '@mui/material';
import { IconAlertOctagon, IconInbox } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import KartuBk from './KartuBk';
import BarisDaftar from './BarisDaftar';
import KeadaanKosong from './KeadaanKosong';
import StatusChipBk from './StatusChipBk';

const MAKS = 4;

// Garis aksen kiri 4px sebagai petunjuk urgensi tambahan (bukan satu-satunya: chip tetap ada).
const TandaUrgensi = ({ kode }) => (
  <Box
    aria-hidden
    sx={(theme) => ({
      width: 4,
      alignSelf: 'stretch',
      borderRadius: 2,
      flexShrink: 0,
      bgcolor: kode === 'darurat' ? theme.palette.error.strong : kode === 'tinggi' ? 'warning.main' : 'transparent',
    })}
  />
);

TandaUrgensi.propTypes = { kode: PropTypes.string };

// Pengaduan aktif paling mendesak + angka ringkas. Identitas pelapor TIDAK pernah ada di data ini.
const PengaduanRingkasCard = ({ onBuka, onLihatSemua }) => {
  const params = { kelompok: 'aktif', limit: MAKS };
  const { data, isLoading } = useQuery({
    queryKey: ['bk-pengaduan', params],
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/pengaduan`, { params });
      return { list: res.data?.data || [], ringkasan: res.data?.meta?.ringkasan || {} };
    },
    refetchInterval: 60_000,
  });
  const r = data?.ringkasan || {};

  return (
    <KartuBk
      title="Pengaduan Anonim"
      subtitle={
        data ? (
          <>
            <b>{r.aktif || 0}</b> aktif · <b>{r.baru || 0}</b> baru · <b>{r.menunggu_balasan || 0}</b> menunggu balasan
          </>
        ) : undefined
      }
      actionLabel="Kotak masuk"
      onAction={onLihatSemua}
    >
      {r.darurat_aktif > 0 && (
        <Alert severity="error" icon={<IconAlertOctagon size={20} />} sx={{ mb: 1.5, '& b': { color: 'error.dark' } }}>
          <b>{r.darurat_aktif} pengaduan darurat</b> perlu ditangani hari ini.
        </Alert>
      )}
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {[1, 2].map((i) => <Skeleton key={i} variant="rounded" height={56} />)}
        </Box>
      ) : !data?.list.length ? (
        <KeadaanKosong icon={IconInbox} title="Tidak ada pengaduan aktif">
          Pengaduan yang dikirim siswa secara anonim akan muncul di sini.
        </KeadaanKosong>
      ) : (
        data.list.map((p) => {
          const kode = p.urgensi?.kode || 'normal';
          return (
            <BarisDaftar
              key={p.id}
              onClick={() => onBuka(p)}
              ariaLabel={`Pengaduan ${p.kategori?.label}, urgensi ${metaUrgensi(kode).label}. Buka detail`}
              leading={<TandaUrgensi kode={kode} />}
              primary={
                <>
                  {p.kategori?.label}
                  {p.menunggu_balasan && <StatusChipBk kind="pesan" value="baru" label="Pesan baru" />}
                </>
              }
              secondary={`${waktuRelatif(p.dibuat_pada)} · ${p.ditugaskan_ke?.nama || 'Belum ditugaskan'}`}
              trailing={<StatusChipBk kind="urgensi" value={kode} label={metaUrgensi(kode).label} />}
            />
          );
        })
      )}
    </KartuBk>
  );
};

PengaduanRingkasCard.propTypes = {
  onBuka: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
};

export default PengaduanRingkasCard;
