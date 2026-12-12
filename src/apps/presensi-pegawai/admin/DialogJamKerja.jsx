// Tambah atau ubah satu jam kerja (jam bawaan atau periode khusus). Jenis tidak dapat diubah saat mengubah. Server
// menentukan sisanya; `msg`-nya (mis. 409 JAM_BAWAAN_SUDAH_ADA, 400 MASUKAN_TIDAK_SAH) tampil di dalam dialog.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio,
  RadioGroup, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import { PESAN_HASIL_TIDAK_PASTI, bacaGalat, tambahJamKerja, ubahJamKerja } from '../apiPresensiPegawai';
import {
  JENIS_JAM, adalahJamBawaan, isianJam, isianJamBawaan, validasiJam,
} from '../aturanJamKerja';
import IsianJam from './IsianJam';

const DialogJamKerja = ({ buka, jam, adaBawaan, onTutup, onBerhasil }) => {
  const queryClient = useQueryClient();
  const mengubah = Boolean(jam);
  const [jenis, setJenis] = useState(() => (jam && adalahJamBawaan(jam) ? JENIS_JAM.BAWAAN : (jam || adaBawaan ? JENIS_JAM.PERIODE : JENIS_JAM.BAWAAN)));
  const [isian, setIsian] = useState(() => (jam ? isianJam(jam) : { ...isianJamBawaan(), berlaku_mulai: '', berlaku_sampai: '' }));
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const sedangKirim = useRef(false);
  const periode = jenis === JENIS_JAM.PERIODE;

  const mutasi = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: ({ id, badan }) => (id ? ubahJamKerja(axiosInstance, id, badan) : tambahJamKerja(axiosInstance, badan)),
    onSuccess: (hasil) => onBerhasil(hasil, mengubah ? 'diubah' : 'ditambahkan'),
    onError: (err) => {
      const info = bacaGalat(err);
      setGalatServer(info.hasilTidakPasti ? PESAN_HASIL_TIDAK_PASTI : info.pesan);
      if (info.hasilTidakPasti) queryClient.invalidateQueries({ queryKey: ['presensi-pengaturan'] });
    },
    onSettled: () => { sedangKirim.current = false; },
  });
  const mengirim = mutasi.isPending;

  const ubah = (bagian) => setIsian((s) => ({ ...s, ...bagian }));
  const simpan = () => {
    if (sedangKirim.current || mengirim) return;
    setGalatServer('');
    const hasil = validasiJam(isian, { periode });
    setGalat(hasil.galat);
    if (!hasil.badan) return;
    sedangKirim.current = true;
    mutasi.mutate({ id: jam?.id, badan: hasil.badan });
  };
  const tutup = () => { if (!mengirim) onTutup(); };

  return (
    <Dialog open={buka} onClose={tutup} fullWidth maxWidth="sm" scroll="paper" aria-labelledby="judul-jam-kerja">
      <DialogTitle id="judul-jam-kerja">{mengubah ? 'Ubah jam kerja' : 'Tambah jam kerja'}</DialogTitle>
      <DialogContent>
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }} disabled={mengubah || mengirim}>
          <Box component="legend" sx={{ typography: 'subtitle1', fontWeight: 600, p: 0 }}>Jenis</Box>
          <RadioGroup value={jenis} onChange={(e) => setJenis(e.target.value)}>
            <FormControlLabel
              sx={{ minHeight: 44 }}
              value={JENIS_JAM.BAWAAN}
              disabled={!mengubah && adaBawaan}
              control={<Radio />}
              label="Jam bawaan (berlaku bila tidak ada periode khusus)"
            />
            <FormControlLabel sx={{ minHeight: 44 }} value={JENIS_JAM.PERIODE} control={<Radio />} label="Periode khusus (mis. Ramadan)" />
          </RadioGroup>
        </Box>
        {!mengubah && adaBawaan && (
          <Typography variant="caption" color="text.secondary" component="div">
            Sekolah sudah punya jam bawaan; hanya satu jam bawaan per sekolah.
          </Typography>
        )}

        {periode && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
            <Box>
              <CustomFormLabel htmlFor="jam-berlaku-mulai">Berlaku mulai</CustomFormLabel>
              <IsianTanggalString
                id="jam-berlaku-mulai"
                nilai={isian.berlaku_mulai}
                onChange={(berlaku_mulai) => ubah({ berlaku_mulai })}
                disabled={mengirim}
                error={Boolean(galat.berlaku_mulai)}
                helperText={galat.berlaku_mulai}
              />
            </Box>
            <Box>
              <CustomFormLabel htmlFor="jam-berlaku-sampai">Berlaku sampai</CustomFormLabel>
              <IsianTanggalString
                id="jam-berlaku-sampai"
                nilai={isian.berlaku_sampai}
                onChange={(berlaku_sampai) => ubah({ berlaku_sampai })}
                disabled={mengirim}
                error={Boolean(galat.berlaku_sampai)}
                helperText={galat.berlaku_sampai}
              />
            </Box>
          </Box>
        )}

        <IsianJam idDasar="dialog-jam" isian={isian} galat={galat} disabled={mengirim} onUbah={ubah} />

        <Box role="alert" aria-live="assertive">
          {galatServer && <Alert severity="error" sx={{ mt: 2 }}>{galatServer}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button variant="outlined" color="secondary" onClick={tutup} disabled={mengirim} sx={{ minHeight: 44 }}>Batal</Button>
        <Button
          variant="contained"
          onClick={simpan}
          disabled={mengirim}
          aria-disabled={mengirim}
          startIcon={mengirim ? <CircularProgress size={18} color="inherit" aria-hidden="true" /> : null}
          sx={{ minHeight: 44 }}
        >
          {mengirim ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogJamKerja.propTypes = {
  buka: PropTypes.bool.isRequired,
  jam: PropTypes.object,
  adaBawaan: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogJamKerja;
