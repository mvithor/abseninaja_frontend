// Riwayat pengajuan izin semua status untuk satu anak. Bila rute server belum ada (404), tampilan `cadangan` (catatan
// perangkat dan riwayat izin disetujui) dipakai apa adanya. Daftar tidak memanggil rincian.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, IconButton, Skeleton, Tooltip, Typography } from '@mui/material';
import { IconChevronRight, IconMailOff, IconX } from '@tabler/icons-react';
import { formatWaktu } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { bacaIzinLokal, hapusIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import { ChipStatus, KartuWali, Kosong, PilihAnak } from 'src/apps/wali/pantau/komponen';
import useAnakPantau from 'src/apps/wali/pantau/useAnakPantau';
import { URL_WALI } from 'src/apps/wali/navWali';
import { gabungIzin, nadaStatusIzin, rentangIzin } from './dataIzin';
import { useDaftarIzin } from './useIzinServer';

const JUDUL = 'Riwayat pengajuan';
const BARIS = { display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', bgcolor: 'action.hover' };

const IsiBaris = ({ z, timeZone }) => (
  <>
    <Box sx={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
      <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
        {z.jenis}
        {z.kategori ? ` · ${z.kategori}` : ''}
        {z.lokal && z.namaAnak ? ` · ${z.namaAnak}` : ''}
      </Typography>
      <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>
        {rentangIzin(z.mulai, z.selesai)}
        {z.diajukanAt ? ` · ${z.lokal ? 'dikirim dari perangkat ini' : 'diajukan'} ${formatWaktu(z.diajukanAt, timeZone)}` : ''}
      </Typography>
      {z.status === 'Ditolak' && <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>Lihat alasan penolakan</Typography>}
    </Box>
    <ChipStatus nada={nadaStatusIzin(z.status)}>{z.status}</ChipStatus>
  </>
);
IsiBaris.propTypes = { z: PropTypes.object.isRequired, timeZone: PropTypes.string };

export const KartuPengajuan = ({ server, siswaId }) => {
  const { userId, timeZone } = useSesiMobile();
  const [lokal, setLokal] = useState(() => bacaIzinLokal(userId));
  const daftar = gabungIzin(server, lokal, siswaId);
  return (
    <KartuWali judul={JUDUL} subjudul="Menunggu, disetujui, dan ditolak." tunda={80}>
      {daftar.length === 0 ? (
        <Kosong ikon={IconMailOff}>Belum ada pengajuan izin atau sakit.</Kosong>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
          {daftar.map((z) => (
            <Box component="li" key={z.id}>
              {z.lokal ? (
                <Box sx={BARIS}>
                  <IsiBaris z={z} timeZone={timeZone} />
                  <Tooltip title="Sembunyikan dari daftar ini">
                    <IconButton aria-label="Sembunyikan pengajuan" size="small" onClick={() => { hapusIzinLokal(userId, z.id); setLokal(bacaIzinLokal(userId)); }}>
                      <IconX size={18} />
                    </IconButton>
                  </Tooltip>
                </Box>
              ) : (
                <ButtonBase
                  component={RouterLink}
                  to={`${URL_WALI}/izin/${encodeURIComponent(siswaId)}/${encodeURIComponent(z.id)}`}
                  sx={{ ...BARIS, width: '100%', '&:hover': { bgcolor: 'action.selected' }, '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' } }}
                >
                  <IsiBaris z={z} timeZone={timeZone} />
                  <IconChevronRight size={18} aria-hidden />
                </ButtonBase>
              )}
            </Box>
          ))}
        </Box>
      )}
    </KartuWali>
  );
};
KartuPengajuan.propTypes = { server: PropTypes.array.isRequired, siswaId: PropTypes.string.isRequired };

const RiwayatPengajuan = ({ cadangan }) => {
  const { q: qAnak, daftar, anak, pilih } = useAnakPantau();
  const q = useDaftarIzin(anak?.id);
  const { userId } = useSesiMobile();
  const status = q.isError ? q.error?.response?.status : null;

  if (!anak && !qAnak.isPending) return cadangan;
  // Pemilih tetap ada apa pun jawaban untuk anak terpilih, supaya anak lain tetap bisa dibuka.
  const pemilih = daftar.length > 1 ? <PilihAnak daftar={daftar} terpilih={anak.id} onPilih={pilih} /> : null;
  if (status === 404) return <>{pemilih}{cadangan}</>;

  let isi;
  if (q.data && status !== 403) {
    // Kunci memuat akun: catatan perangkat yang sudah dibaca tidak terbawa ke akun lain.
    isi = <KartuPengajuan key={`${userId ?? ''}-${anak.id}`} server={q.data} siswaId={anak.id} />;
  } else if (q.isError) {
    isi = (
      <>
        <Alert severity="error" sx={{ borderRadius: '16px' }} action={<Button color="inherit" onClick={() => q.refetch()}>Coba lagi</Button>}>
          Status pengajuan dari sekolah gagal dimuat.
        </Alert>
        {cadangan}
      </>
    );
  } else {
    isi = (
      <KartuWali judul={JUDUL}>
        <Skeleton variant="rounded" height={240} aria-label="Memuat riwayat pengajuan" />
      </KartuWali>
    );
  }

  return (
    <>
      {pemilih}
      {isi}
    </>
  );
};
RiwayatPengajuan.propTypes = { cadangan: PropTypes.node };

export default RiwayatPengajuan;
