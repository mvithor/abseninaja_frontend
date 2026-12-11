// Isian libur nasional yang dipakai bersama halaman form dan dialog kalender: tanggal, nama, jenis, cakupan, sumber.
// Seluruh aturan (pilihan jenis dan cakupan, batas panjang) datang dari aturanLiburNasional; komponen ini hanya
// menyusun tampilan. `tata` hanya mengubah urutan dan label: halaman memakai susunan lama, dialog memakai K4a.
import PropTypes from 'prop-types';
import { FormHelperText, InputAdornment, MenuItem } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarEvent } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import {
  JENIS_LIBUR, NAUNGAN, PANJANG_NAMA, PANJANG_SUMBER_MAKS,
} from 'src/apps/agenda-akademik/aturanLiburNasional';

const SX_LABEL = { mt: 1.85 };

export const KETERANGAN_SUMBER_DIALOG = 'Opsional. Bila kosong, memakai bawaan server.';

const LABEL = {
  halaman: { nama: 'Nama Libur', naungan: 'Berlaku Untuk', sumber: 'Sumber (boleh kosong)', keteranganSumber: null },
  dialog: { nama: 'Nama libur', naungan: 'Berlaku untuk', sumber: 'Sumber (nomor SKB)', keteranganSumber: KETERANGAN_SUMBER_DIALOG },
};

/**
 * @param isian nilai isian saat ini (bentuk `isianLibur`)
 * @param galatBidang galat per bidang dari `validasiLibur`
 * @param onUbahBidang `(bidang) => (nilai) => void`, juga membersihkan galat bidang itu
 * @param tata `halaman` (dua kolom, susunan form lama) atau `dialog` (susunan K4a)
 */
const IsianLibur = ({ isian, galatBidang = {}, onUbahBidang, tata = 'halaman' }) => {
  const dialog = tata === 'dialog';
  const label = LABEL[dialog ? 'dialog' : 'halaman'];
  const ubahDariPeristiwa = (bidang) => (e) => onUbahBidang(bidang)(e.target.value);
  // Halaman: tanggal dan nama sebaris. Dialog: tanggal satu baris penuh, nama dan sumber di bawah jenis.
  const lebarTanggal = dialog ? { xs: 12 } : { xs: 12, sm: 6 };
  const lebarNama = dialog ? { xs: 12 } : { xs: 12, sm: 6 };
  const lebarSumber = dialog ? { xs: 12 } : { xs: 12, sm: 6 };

  const tanggal = (
    <Grid size={lebarTanggal} key="tanggal">
      <CustomFormLabel htmlFor="tanggal" sx={SX_LABEL}>Tanggal</CustomFormLabel>
      <IsianTanggalString
        id="tanggal"
        name="tanggal"
        nilai={isian.tanggal}
        onChange={onUbahBidang('tanggal')}
        error={Boolean(galatBidang.tanggal)}
        helperText={galatBidang.tanggal}
        required
      />
    </Grid>
  );
  const nama = (
    <Grid size={lebarNama} key="nama">
      <CustomFormLabel htmlFor="nama" sx={SX_LABEL}>{label.nama}</CustomFormLabel>
      <CustomOutlinedInput
        id="nama"
        name="nama"
        value={isian.nama}
        onChange={ubahDariPeristiwa('nama')}
        placeholder="Contoh: Hari Raya Natal"
        startAdornment={<InputAdornment position="start"><IconCalendarEvent aria-hidden="true" /></InputAdornment>}
        inputProps={{ maxLength: PANJANG_NAMA.maks }}
        error={Boolean(galatBidang.nama)}
        fullWidth
        required
      />
      {galatBidang.nama ? <FormHelperText error>{galatBidang.nama}</FormHelperText> : null}
    </Grid>
  );
  const jenis = (
    <Grid size={{ xs: 12, sm: 6 }} key="jenis">
      <CustomFormLabel id="label-libur-jenis" sx={SX_LABEL}>Jenis</CustomFormLabel>
      <CustomSelect labelId="label-libur-jenis" name="jenis" value={isian.jenis} onChange={ubahDariPeristiwa('jenis')} fullWidth required>
        {JENIS_LIBUR.map((j) => <MenuItem key={j.nilai} value={j.nilai}>{j.label}</MenuItem>)}
      </CustomSelect>
    </Grid>
  );
  const naungan = (
    <Grid size={{ xs: 12, sm: 6 }} key="naungan">
      <CustomFormLabel id="label-libur-naungan" sx={SX_LABEL}>{label.naungan}</CustomFormLabel>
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
  );
  const sumber = (
    <Grid size={lebarSumber} key="sumber">
      <CustomFormLabel htmlFor="sumber" sx={SX_LABEL}>{label.sumber}</CustomFormLabel>
      <CustomOutlinedInput
        id="sumber"
        name="sumber"
        value={isian.sumber}
        onChange={ubahDariPeristiwa('sumber')}
        placeholder="Contoh: nomor SKB 3 Menteri"
        inputProps={{ maxLength: PANJANG_SUMBER_MAKS }}
        fullWidth
      />
      {label.keteranganSumber ? <FormHelperText>{label.keteranganSumber}</FormHelperText> : null}
    </Grid>
  );

  return (
    <Grid container spacing={2} rowSpacing={1}>
      {dialog ? [tanggal, jenis, naungan, nama, sumber] : [tanggal, nama, jenis, naungan, sumber]}
    </Grid>
  );
};

IsianLibur.propTypes = {
  isian: PropTypes.shape({
    tanggal: PropTypes.string,
    jenis: PropTypes.string,
    nama: PropTypes.string,
    berlaku_naungan: PropTypes.string,
    sumber: PropTypes.string,
  }).isRequired,
  galatBidang: PropTypes.object,
  onUbahBidang: PropTypes.func.isRequired,
  tata: PropTypes.oneOf(['halaman', 'dialog']),
};

export default IsianLibur;
