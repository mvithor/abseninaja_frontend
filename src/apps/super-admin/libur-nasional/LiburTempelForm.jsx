// Tempel massal. Isian meniru HariForm; pratinjau memakai daftar teks di bawahnya.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, FormHelperText, Typography } from '@mui/material';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { formatTanggal, hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  BUTIR_MASSAL_MAKS, ZONA_LIBUR, labelJenisLibur, labelNaungan, peringatanTanggal, uraiTempelan,
} from 'src/apps/agenda-akademik/aturanLiburNasional';
import useSimpanLibur from './useSimpanLibur';

const LiburTempelForm = ({ userId }) => {
  const navigate = useNavigate();
  const hariIni = hariIniDiZona(ZONA_LIBUR);
  const [teks, setTeks] = useState('');
  const [galat, setGalat] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(null);
  const { kirim, mengirim, kunci, keDaftar } = useSimpanLibur({
    userId,
    onGalat: (pesan) => { setKonfirmasi(null); setGalat(pesan); },
    onMintaAlasan: (permintaan) => setKonfirmasi({
      permintaan,
      peringatan: 'Server meminta konfirmasi untuk tanggal ini. Perubahan langsung berlaku di semua sekolah yang tercakup.',
    }),
  });
  const { butir, galat: salah } = uraiTempelan(teks);
  const siap = butir.length > 0 && salah.length === 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!siap || mengirim || kunci.terkunci) return;
    setGalat('');
    const permintaan = { aksi: 'massal', badan: butir };
    const peringatan = peringatanTanggal(butir.map((b) => b.tanggal), hariIni);
    if (peringatan) setKonfirmasi({ permintaan, peringatan });
    else kirim(permintaan);
  };

  return (
    <>
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: -4 }}>
        {kunci.entri ? (
          <Box sx={{ pt: 4 }}>
            <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="daftar libur nasional" onMuatUlang={() => keDaftar({})} />
          </Box>
        ) : null}
        {galat ? <Alert severity="error" sx={{ mt: 4 }}>{galat}</Alert> : null}
        <CustomFormLabel htmlFor="tempelan">Daftar Libur</CustomFormLabel>
        <CustomOutlinedInput
          id="tempelan"
          value={teks}
          onChange={(e) => { setTeks(e.target.value); setGalat(''); }}
          placeholder={'2027-01-01; Tahun Baru Masehi\n2027-02-08; Cuti Bersama; cuti bersama'}
          multiline
          minRows={8}
          fullWidth
        />
        <FormHelperText>
          {`Satu libur per baris: tanggal; nama; jenis; cakupan. Jenis dan cakupan boleh kosong (libur nasional, semua sekolah). `
            + `Salinan dari lembar kerja juga bisa ditempel. Maksimal ${BUTIR_MASSAL_MAKS} baris.`}
        </FormHelperText>
        {salah.length > 0 ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {salah.slice(0, 10).map((pesan) => <Box key={pesan}>{pesan}</Box>)}
            {salah.length > 10 ? <Box>{`Dan ${salah.length - 10} baris lain.`}</Box> : null}
          </Alert>
        ) : null}
        {siap ? (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle1" fontWeight={600}>{`${butir.length} libur akan ditambahkan`}</Typography>
            {butir.map((b) => (
              <Typography key={`${b.tanggal}-${b.jenis}-${b.berlaku_naungan}`} variant="body2">
                {`${formatTanggal(b.tanggal)}: ${b.nama} (${labelJenisLibur(b.jenis)}, ${labelNaungan(b.berlaku_naungan)})`}
              </Typography>
            ))}
          </Box>
        ) : null}
        <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 3 }}>
          <SubmitButton isLoading={mengirim} disabled={!siap || kunci.terkunci}>Simpan</SubmitButton>
          <CancelButton onClick={() => navigate(-1)} />
        </Box>
      </Box>

      {konfirmasi ? (
        <DialogAlasanLampau
          judul="Periksa tanggalnya"
          isi={konfirmasi.peringatan}
          sibuk={mengirim}
          onKonfirmasi={(alasan) => kirim({ ...konfirmasi.permintaan, alasan })}
          onTutup={() => setKonfirmasi(null)}
        />
      ) : null}
    </>
  );
};

LiburTempelForm.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

export default LiburTempelForm;
