import { useId } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, Stack, Typography } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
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
  // Label dan isian sama dengan formulir identitas di atasnya. Galat merah diumumkan pembaca layar;
  // bantuan tetap netral di bawahnya dan ikut menjelaskan isian, seperti KolomIsian.
  const isiTeks = (bidang, { bantuan, inputMode, ...props }) => {
    const id = `potret-${bidang}`;
    const pesanGalat = galat[bidang];
    const idBantuan = `${id}-bantuan`;
    const bantuanTerpisah = Boolean(pesanGalat && bantuan);
    return (
      <Box>
        <CustomFormLabel htmlFor={id} sx={{ mt: 0 }}>{LABEL_BIDANG[bidang]}</CustomFormLabel>
        <CustomTextField
          id={id}
          name={bidang}
          value={isian[bidang]}
          // Server menolak karakter kontrol; baris baru dan tab dari tempelan dijadikan spasi.
          onChange={(e) => onUbah(bidang, e.target.value.replace(/[\r\n\t]+/g, ' '))}
          disabled={mengirim}
          error={Boolean(pesanGalat)}
          helperText={pesanGalat || bantuan}
          slotProps={{
            // Kunci hanya diisi saat ada bantuan terpisah; nilai undefined akan menghapus id bantuan bawaan TextField.
            htmlInput: { inputMode, ...(bantuanTerpisah && { 'aria-describedby': `${id}-helper-text ${idBantuan}` }) },
            formHelperText: { role: pesanGalat ? 'alert' : undefined },
          }}
          fullWidth
          {...props}
        />
        {bantuanTerpisah ? <FormHelperText id={idBantuan} variant="outlined">{bantuan}</FormHelperText> : null}
      </Box>
    );
  };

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
