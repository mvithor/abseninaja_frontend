// Bentuknya meniru HariForm. Dipakai halaman tambah (`libur` null) dan edit.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, FormHelperText, InputAdornment, MenuItem } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarEvent } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  JENIS_LIBUR, NAUNGAN, PANJANG_NAMA, PANJANG_SUMBER_MAKS, ZONA_LIBUR, isianLibur, peringatanTanggal,
  susunBadanLibur, validasiLibur,
} from 'src/apps/agenda-akademik/aturanLiburNasional';
import useSimpanLibur from './useSimpanLibur';

const SX_LABEL = { mt: 1.85 };

const LiburForm = ({ userId, libur = null }) => {
  const navigate = useNavigate();
  const hariIni = hariIniDiZona(ZONA_LIBUR);
  const [dasar] = useState(libur);
  const [isian, setIsian] = useState(() => isianLibur(libur));
  const [galatBidang, setGalatBidang] = useState({});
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

  const ubah = (bidang) => (nilai) => {
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    setGalatBidang((lama) => ({ ...lama, [bidang]: undefined }));
  };
  const ubahDariPeristiwa = (bidang) => (e) => ubah(bidang)(e.target.value);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mengirim || kunci.terkunci) return;
    const salah = validasiLibur(isian);
    setGalatBidang(salah);
    if (Object.keys(salah).length > 0) return;
    setGalat('');
    const badan = susunBadanLibur(isian);
    const permintaan = dasar ? { aksi: 'ubah', id: dasar.id, badan } : { aksi: 'tambah', badan };
    // Tanggal lama ikut diperiksa: memindahkan libur juga mengubah hari yang ditinggalkan.
    const peringatan = peringatanTanggal([badan.tanggal, dasar?.tanggal], hariIni);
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
        <Grid container spacing={2} rowSpacing={1}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel htmlFor="tanggal" sx={SX_LABEL}>Tanggal</CustomFormLabel>
            <IsianTanggalString
              id="tanggal"
              name="tanggal"
              nilai={isian.tanggal}
              onChange={ubah('tanggal')}
              error={Boolean(galatBidang.tanggal)}
              helperText={galatBidang.tanggal}
              required
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel htmlFor="nama" sx={SX_LABEL}>Nama Libur</CustomFormLabel>
            <CustomOutlinedInput
              id="nama"
              name="nama"
              value={isian.nama}
              onChange={ubahDariPeristiwa('nama')}
              placeholder="Contoh: Hari Raya Natal"
              startAdornment={<InputAdornment position="start"><IconCalendarEvent /></InputAdornment>}
              inputProps={{ maxLength: PANJANG_NAMA.maks }}
              error={Boolean(galatBidang.nama)}
              fullWidth
              required
            />
            {galatBidang.nama ? <FormHelperText error>{galatBidang.nama}</FormHelperText> : null}
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel id="label-libur-jenis" sx={SX_LABEL}>Jenis</CustomFormLabel>
            <CustomSelect labelId="label-libur-jenis" name="jenis" value={isian.jenis} onChange={ubahDariPeristiwa('jenis')} fullWidth required>
              {JENIS_LIBUR.map((j) => <MenuItem key={j.nilai} value={j.nilai}>{j.label}</MenuItem>)}
            </CustomSelect>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel id="label-libur-naungan" sx={SX_LABEL}>Berlaku Untuk</CustomFormLabel>
            <CustomSelect
              labelId="label-libur-naungan"
              name="berlaku_naungan"
              value={isian.berlaku_naungan}
              onChange={ubahDariPeristiwa('berlaku_naungan')}
              displayEmpty
              fullWidth
            >
              {NAUNGAN.map((n) => <MenuItem key={n.nilai} value={n.nilai}>{n.label}</MenuItem>)}
            </CustomSelect>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel htmlFor="sumber" sx={SX_LABEL}>Sumber (boleh kosong)</CustomFormLabel>
            <CustomOutlinedInput
              id="sumber"
              name="sumber"
              value={isian.sumber}
              onChange={ubahDariPeristiwa('sumber')}
              placeholder="Contoh: nomor SKB 3 Menteri"
              inputProps={{ maxLength: PANJANG_SUMBER_MAKS }}
              fullWidth
            />
          </Grid>
        </Grid>
        <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 3 }}>
          <SubmitButton isLoading={mengirim} disabled={kunci.terkunci}>Simpan</SubmitButton>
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

LiburForm.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  libur: PropTypes.object,
};

export default LiburForm;
