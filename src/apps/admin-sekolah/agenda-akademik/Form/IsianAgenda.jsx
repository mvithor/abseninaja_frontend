// Isian agenda yang dipakai bersama halaman form dan dialog kalender: jenis, keadaan hari, judul, dua tanggal.
// Seluruh aturan (pasangan jenis dan sifat, keterangan) datang dari aturanAgenda; komponen ini hanya menyusun tampilan.
import PropTypes from 'prop-types';
import { FormHelperText, InputAdornment, MenuItem } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarEvent } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import IsianJamString from 'src/components/forms/pemilih/IsianJamString';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import {
  JENIS_AGENDA, LABEL_SIFAT, PANJANG_JUDUL, butuhJamPulang, gantiJenis, keteranganPilihan, sifatUntukJenis,
} from 'src/apps/agenda-akademik/aturanAgenda';

const SX_LABEL = { mt: 1.85 };

/**
 * @param isian nilai isian saat ini (bentuk `isianAgenda`)
 * @param galatBidang galat per bidang dari `validasiAgenda`
 * @param onUbahIsian menerima fungsi pembaru `(lama) => baru` untuk state isian milik pemanggil
 * @param onUbahBidang `(bidang) => (nilai) => void`, juga membersihkan galat bidang itu
 */
const IsianAgenda = ({ isian, galatBidang = {}, onUbahIsian, onUbahBidang }) => {
  const pilihanSifat = sifatUntukJenis(isian.jenis);
  const ubahDariPeristiwa = (bidang) => (e) => onUbahBidang(bidang)(e.target.value);

  return (
    <Grid container spacing={2} rowSpacing={1}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <CustomFormLabel id="label-agenda-jenis" sx={SX_LABEL}>Jenis Agenda</CustomFormLabel>
        <CustomSelect
          labelId="label-agenda-jenis"
          name="jenis"
          value={isian.jenis}
          onChange={(e) => onUbahIsian((lama) => gantiJenis(lama, e.target.value))}
          fullWidth
          required
        >
          {JENIS_AGENDA.map((j) => <MenuItem key={j.nilai} value={j.nilai}>{j.label}</MenuItem>)}
        </CustomSelect>
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <CustomFormLabel id="label-agenda-sifat" sx={SX_LABEL}>Pada Hari Itu</CustomFormLabel>
        <CustomSelect
          labelId="label-agenda-sifat"
          name="sifat_hari"
          value={isian.sifat_hari}
          onChange={ubahDariPeristiwa('sifat_hari')}
          disabled={pilihanSifat.length === 1}
          error={Boolean(galatBidang.sifat_hari)}
          fullWidth
          required
        >
          {pilihanSifat.map((s) => <MenuItem key={s} value={s}>{LABEL_SIFAT[s]}</MenuItem>)}
        </CustomSelect>
        <FormHelperText error={Boolean(galatBidang.sifat_hari)}>
          {galatBidang.sifat_hari ?? keteranganPilihan(isian.jenis, isian.sifat_hari)}
        </FormHelperText>
      </Grid>
      {butuhJamPulang(isian.sifat_hari) ? (
        <Grid size={{ xs: 12, sm: 6 }}>
          <CustomFormLabel htmlFor="jam_pulang" sx={SX_LABEL}>Jam Pulang</CustomFormLabel>
          <IsianJamString
            id="jam_pulang"
            name="jam_pulang"
            nilai={isian.jam_pulang}
            onChange={onUbahBidang('jam_pulang')}
            error={Boolean(galatBidang.jam_pulang)}
            helperText={galatBidang.jam_pulang ?? 'Harus lebih awal daripada jam pulang sekolah.'}
            required
          />
        </Grid>
      ) : null}
      <Grid size={{ xs: 12 }}>
        <CustomFormLabel htmlFor="judul" sx={SX_LABEL}>Judul</CustomFormLabel>
        <CustomOutlinedInput
          id="judul"
          name="judul"
          value={isian.judul}
          onChange={ubahDariPeristiwa('judul')}
          placeholder="Contoh: Libur semester ganjil"
          startAdornment={<InputAdornment position="start"><IconCalendarEvent aria-hidden="true" /></InputAdornment>}
          inputProps={{ maxLength: PANJANG_JUDUL.maks }}
          error={Boolean(galatBidang.judul)}
          fullWidth
          required
        />
        {galatBidang.judul ? <FormHelperText error>{galatBidang.judul}</FormHelperText> : null}
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <CustomFormLabel htmlFor="tanggal_mulai" sx={SX_LABEL}>Tanggal Mulai</CustomFormLabel>
        <IsianTanggalString
          id="tanggal_mulai"
          name="tanggal_mulai"
          nilai={isian.tanggal_mulai}
          onChange={onUbahBidang('tanggal_mulai')}
          error={Boolean(galatBidang.tanggal_mulai)}
          helperText={galatBidang.tanggal_mulai}
          required
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <CustomFormLabel htmlFor="tanggal_selesai" sx={SX_LABEL}>Tanggal Selesai</CustomFormLabel>
        <IsianTanggalString
          id="tanggal_selesai"
          name="tanggal_selesai"
          nilai={isian.tanggal_selesai}
          onChange={onUbahBidang('tanggal_selesai')}
          error={Boolean(galatBidang.tanggal_selesai)}
          helperText={galatBidang.tanggal_selesai ?? 'Untuk satu hari, samakan dengan tanggal mulai.'}
          required
        />
      </Grid>
    </Grid>
  );
};

IsianAgenda.propTypes = {
  isian: PropTypes.shape({
    jenis: PropTypes.string,
    sifat_hari: PropTypes.string,
    jam_pulang: PropTypes.string,
    judul: PropTypes.string,
    tanggal_mulai: PropTypes.string,
    tanggal_selesai: PropTypes.string,
  }).isRequired,
  galatBidang: PropTypes.object,
  onUbahIsian: PropTypes.func.isRequired,
  onUbahBidang: PropTypes.func.isRequired,
};

export default IsianAgenda;
