import { useId } from 'react';
import PropTypes from 'prop-types';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import KolomIsian from 'src/apps/guru-lad/komponen/KolomIsian';
import { LABEL_BIDANG, panjangKarakter } from '../identitasSekolah';
import { BATAS_NAMA_POTRET } from '../potretSemester';

/** Dialog isian nama dan NIP kepala sekolah untuk satu semester; keadaan dan pengiriman milik kartu. */
const DialogPotretSemester = ({
  open,
  judul = '',
  belumAda = false,
  isian,
  galat = {},
  mengirim = false,
  adaPerubahan = false,
  children,
  onUbah,
  onKirim,
  onTutup,
  onSelesaiTutup,
}) => {
  const idJudul = useId();
  const isiTeks = (bidang, props) => (
    <KolomIsian
      id={`potret-${bidang}`}
      name={bidang}
      label={LABEL_BIDANG[bidang]}
      value={isian[bidang]}
      // Server menolak karakter kontrol; baris baru dan tab dari tempelan dijadikan spasi.
      onChange={(e) => onUbah(bidang, e.target.value.replace(/[\r\n\t]+/g, ' '))}
      galat={galat[bidang]}
      disabled={mengirim}
      {...props}
    />
  );

  return (
    <Dialog
      open={open}
      onClose={onTutup}
      disableEscapeKeyDown={mengirim}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      slotProps={{
        paper: { component: 'form', onSubmit: onKirim, noValidate: true },
        transition: { onExited: onSelesaiTutup },
      }}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600 }}>{judul}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {children}
          {belumAda ? (
            <Typography variant="body2" color="textSecondary">
              Belum ada data untuk semester ini. Bidang yang dibiarkan kosong tetap dikosongkan di rekap.
            </Typography>
          ) : null}
          {isiTeks('kepala_sekolah', {
            autoFocus: true,
            bantuan: `${panjangKarakter(isian.kepala_sekolah)}/${BATAS_NAMA_POTRET} karakter. Boleh dikosongkan.`,
          })}
          {isiTeks('nip_kepala_sekolah', { inputMode: 'numeric', bantuan: '18 digit. Boleh dikosongkan.' })}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={onTutup} disabled={mengirim}>Batal</Button>
        <SubmitButton isLoading={mengirim} disabled={!adaPerubahan}>Simpan</SubmitButton>
      </DialogActions>
    </Dialog>
  );
};

DialogPotretSemester.propTypes = {
  open: PropTypes.bool.isRequired,
  judul: PropTypes.string,
  belumAda: PropTypes.bool,
  isian: PropTypes.shape({ kepala_sekolah: PropTypes.string, nip_kepala_sekolah: PropTypes.string }).isRequired,
  galat: PropTypes.object,
  mengirim: PropTypes.bool,
  adaPerubahan: PropTypes.bool,
  children: PropTypes.node,
  onUbah: PropTypes.func.isRequired,
  onKirim: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onSelesaiTutup: PropTypes.func.isRequired,
};

export default DialogPotretSemester;
