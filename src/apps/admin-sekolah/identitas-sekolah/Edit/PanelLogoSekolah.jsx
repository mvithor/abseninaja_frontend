import PropTypes from 'prop-types';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material';
import { IconPhotoUp, IconTrash } from '@tabler/icons-react';
import SubmitButton from 'src/components/button-group/SubmitButton';
import AlertStatusUnggah from 'src/components/berkas/AlertStatusUnggah';
import { ACCEPT_LOGO, KETERANGAN_LOGO } from '../logoSekolah';

const Gambar = ({ src, alt }) => (
  <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1, width: 140, height: 140 }}>
    <Box component="img" src={src} alt={alt} sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
  </Box>
);

Gambar.propTypes = { src: PropTypes.string.isRequired, alt: PropTypes.string.isRequired };

const PanelLogoSekolah = ({
  logoUrl = null,
  berkas = null,
  berkasUrl = null,
  terkunci = false,
  mengunggah = false,
  menghapus = false,
  dialogHapus = false,
  galat = '',
  pesanSukses = '',
  statusUnggah = null,
  onPilih,
  onBatalPilih,
  onUnggah,
  onMintaHapus,
  onBatalHapus,
  onHapus,
  onTutupGalat,
  onTutupSukses,
}) => (
  <Box component="form" onSubmit={onUnggah} noValidate>
    <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
      <Box>
        <Typography variant="caption" color="textSecondary" display="block" sx={{ mb: 0.5 }}>
          Logo tersimpan
        </Typography>
        {logoUrl ? (
          <Gambar src={logoUrl} alt="Logo sekolah tersimpan" />
        ) : (
          <Typography variant="body2">Belum ada logo.</Typography>
        )}
      </Box>
      {berkas ? (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.primary" display="block" sx={{ mb: 0.5 }}>
            Dipilih, belum diunggah
          </Typography>
          {berkasUrl ? <Gambar src={berkasUrl} alt="Logo dipilih, belum diunggah" /> : null}
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{berkas.name}</Typography>
          {!berkasUrl ? (
            <Typography variant="caption" color="textSecondary">Jenis berkas ini tidak dapat dipratinjau.</Typography>
          ) : null}
        </Box>
      ) : null}
    </Stack>

    <Typography variant="caption" color="textSecondary" display="block" sx={{ mt: 1 }}>{KETERANGAN_LOGO}</Typography>

    <AlertStatusUnggah statusUnggah={statusUnggah} sedangMengirim={mengunggah} sx={{ mt: 1.5, mb: 0 }} />
    {galat ? <Alert severity="error" onClose={onTutupGalat} sx={{ mt: 1.5 }}>{galat}</Alert> : null}
    {pesanSukses ? <Alert severity="success" onClose={onTutupSukses} sx={{ mt: 1.5 }}>{pesanSukses}</Alert> : null}

    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 2 }}>
      <Button component="label" variant="outlined" startIcon={<IconPhotoUp size={16} />} disabled={terkunci}>
        {logoUrl ? 'Pilih Logo Pengganti' : 'Pilih Logo'}
        <input
          type="file"
          hidden
          accept={ACCEPT_LOGO}
          disabled={terkunci}
          data-testid="input-logo"
          onChange={(e) => {
            const dipilih = e.target.files?.[0] ?? null;
            // Dikosongkan supaya berkas yang sama dapat dipilih lagi.
            e.target.value = '';
            if (dipilih) onPilih(dipilih);
          }}
        />
      </Button>
      {berkas ? (
        <>
          {mengunggah || !terkunci ? (
            <SubmitButton isLoading={mengunggah}>Unggah Logo</SubmitButton>
          ) : (
            <Button type="submit" variant="contained" disabled>Unggah Logo</Button>
          )}
          <Button type="button" onClick={onBatalPilih} disabled={terkunci}>Batalkan Pilihan</Button>
        </>
      ) : null}
      {logoUrl ? (
        <Button
          type="button"
          color="error"
          variant="outlined"
          startIcon={<IconTrash size={16} />}
          onClick={onMintaHapus}
          disabled={terkunci}
        >
          Hapus Logo
        </Button>
      ) : null}
    </Box>

    <Dialog open={dialogHapus} onClose={menghapus ? undefined : onBatalHapus}>
      <DialogTitle>Hapus Logo Sekolah</DialogTitle>
      <DialogContent>
        <Typography>
          Logo akan dilepas dari identitas dan kop surat sekolah. Untuk menampilkannya lagi, berkas logo perlu
          diunggah ulang.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={onBatalHapus} disabled={menghapus}>Batal</Button>
        <Button
          type="button"
          color="error"
          variant="contained"
          onClick={onHapus}
          // Dialog yang sedang menutup masih dapat diklik selama animasinya.
          disabled={menghapus || !dialogHapus || terkunci}
          startIcon={menghapus ? <CircularProgress size={14} color="inherit" /> : null}
        >
          Ya, Hapus Logo
        </Button>
      </DialogActions>
    </Dialog>
  </Box>
);

PanelLogoSekolah.propTypes = {
  logoUrl: PropTypes.string,
  berkas: PropTypes.object,
  berkasUrl: PropTypes.string,
  terkunci: PropTypes.bool,
  mengunggah: PropTypes.bool,
  menghapus: PropTypes.bool,
  dialogHapus: PropTypes.bool,
  galat: PropTypes.string,
  pesanSukses: PropTypes.string,
  statusUnggah: PropTypes.object,
  onPilih: PropTypes.func.isRequired,
  onBatalPilih: PropTypes.func.isRequired,
  onUnggah: PropTypes.func.isRequired,
  onMintaHapus: PropTypes.func.isRequired,
  onBatalHapus: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  onTutupGalat: PropTypes.func.isRequired,
  onTutupSukses: PropTypes.func.isRequired,
};

export default PanelLogoSekolah;
