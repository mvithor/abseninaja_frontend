import PropTypes from 'prop-types';
import { Alert, Box, Button, FormHelperText, IconButton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import PilihanWilayah from './PilihanWilayah';
import {
  BATAS_KOP_BARIS,
  BATAS_KOP_PANJANG,
  BATAS_PANJANG,
  LABEL_BIDANG,
  panjangKarakter,
} from '../identitasSekolah';

const BANTUAN = Object.freeze({
  kode_pos: '5 digit.',
  telepon: '6 sampai 30 karakter: angka, spasi, +, -, atau tanda kurung.',
  situs_web: 'Awali dengan https:// atau http://.',
  nip_kepala_sekolah: '18 digit.',
});

const DataPokok = ({ identitas }) => {
  const bentuk = identitas.bentuk_pendidikan ?? {};
  const butir = [
    ['Nama Sekolah', identitas.nama],
    ['NPSN', identitas.npsn],
    ['Bentuk Pendidikan', bentuk.nama],
    ['Naungan', bentuk.naungan],
  ];
  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
      <Grid container spacing={2}>
        {butir.map(([label, nilai]) => (
          <Grid key={label} size={{ xs: 12, sm: 6 }}>
            <Typography variant="caption" color="textSecondary" display="block">{label}</Typography>
            <Typography variant="body1" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{nilai || '-'}</Typography>
          </Grid>
        ))}
      </Grid>
      <Typography variant="caption" color="textSecondary" display="block" sx={{ mt: 1.5 }}>
        Data pokok hanya dapat dibaca di halaman ini dan diubah oleh pengelola layanan.
      </Typography>
    </Box>
  );
};

DataPokok.propTypes = { identitas: PropTypes.object.isRequired };

const FormIdentitasSekolah = ({
  identitas,
  isian,
  galat = {},
  galatBarisKop = [],
  galatSimpan = '',
  pesanSukses = '',
  terkunci = false,
  mengirim = false,
  adaPerubahan = false,
  onUbah,
  onPilihWilayah,
  onSimpan,
  onUbahLagi,
  onTutupGalat,
}) => {
  const isiTeks = (bidang, { ukuran = { xs: 12, sm: 6 }, ...props } = {}) => {
    const id = `identitas-${bidang}`;
    const maks = BATAS_PANJANG[bidang];
    const hitung = maks ? `${panjangKarakter(isian[bidang])}/${maks} karakter.` : '';
    return (
      <Grid size={ukuran}>
        <CustomFormLabel htmlFor={id} sx={{ mt: 1.85 }}>{LABEL_BIDANG[bidang]}</CustomFormLabel>
        <CustomTextField
          id={id}
          name={bidang}
          value={isian[bidang]}
          // Server menolak karakter kontrol; baris baru dan tab dari tempelan dijadikan spasi.
          onChange={(e) => onUbah(bidang, e.target.value.replace(/[\r\n\t]+/g, ' '))}
          disabled={terkunci}
          error={Boolean(galat[bidang])}
          helperText={galat[bidang] || BANTUAN[bidang] || hitung || undefined}
          fullWidth
          {...props}
        />
      </Grid>
    );
  };

  const ubahBaris = (urutan, nilai) => onUbah(
    'kop_baris',
    isian.kop_baris.map((satu, i) => (i === urutan ? nilai.replace(/[\r\n\t]+/g, ' ') : satu)),
  );
  const saran = identitas.instansi_induk_saran;

  return (
    <Box component="form" onSubmit={onSimpan} noValidate>
      <DataPokok identitas={identitas} />

      <Typography variant="h6" sx={{ mt: 3 }}>Alamat dan Wilayah</Typography>
      <Grid container spacing={2} rowSpacing={1}>
        {isiTeks('alamat', { ukuran: { xs: 12 }, multiline: true, minRows: 2 })}
      </Grid>
      <PilihanWilayah
        wilayah={isian.wilayah}
        onPilih={onPilihWilayah}
        terkunci={terkunci}
        galat={galat.wilayah}
      />
      <Grid container spacing={2} rowSpacing={1}>
        {isiTeks('kode_pos', { inputProps: { inputMode: 'numeric' } })}
      </Grid>

      <Typography variant="h6" sx={{ mt: 3 }}>Kontak</Typography>
      <Grid container spacing={2} rowSpacing={1}>
        {isiTeks('telepon', { type: 'tel' })}
        {isiTeks('email_sekolah', { type: 'email' })}
        {isiTeks('situs_web', { type: 'url', ukuran: { xs: 12 } })}
      </Grid>

      <Typography variant="h6" sx={{ mt: 3 }}>Pimpinan dan Instansi</Typography>
      <Grid container spacing={2} rowSpacing={1}>
        {isiTeks('instansi_induk', { ukuran: { xs: 12 } })}
        {saran && isian.instansi_induk === '' ? (
          <Grid size={{ xs: 12 }}>
            <Button
              type="button"
              size="small"
              variant="text"
              disabled={terkunci}
              onClick={() => onUbah('instansi_induk', saran)}
              sx={{ textAlign: 'left' }}
            >
              {`Pakai saran: ${saran}`}
            </Button>
            <FormHelperText>Saran belum tersimpan sampai tombol Simpan ditekan.</FormHelperText>
          </Grid>
        ) : null}
        {isiTeks('kepala_sekolah')}
        {isiTeks('nip_kepala_sekolah', { inputProps: { inputMode: 'numeric' } })}
      </Grid>

      <Typography variant="h6" sx={{ mt: 3 }} id="identitas-kop_baris" tabIndex={-1}>Baris Kop Surat</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
        {isian.kop_baris.length === 0
          ? 'Memakai kop bawaan: instansi induk, nama sekolah, alamat, dan kontak.'
          : `Baris khusus menggantikan seluruh kop bawaan. Paling banyak ${BATAS_KOP_BARIS} baris.`}
      </Typography>
      <Stack spacing={1.5}>
        {isian.kop_baris.map((baris, urutan) => (
          // Baris tidak berpindah urutan, hanya ditambah atau dihapus.
          <Stack key={urutan} direction="row" spacing={1} alignItems="flex-start">
            <CustomTextField
              id={`identitas-kop-${urutan}`}
              value={baris}
              onChange={(e) => ubahBaris(urutan, e.target.value)}
              disabled={terkunci}
              error={Boolean(galatBarisKop[urutan])}
              helperText={galatBarisKop[urutan] || `${panjangKarakter(baris)}/${BATAS_KOP_PANJANG} karakter.`}
              inputProps={{ 'aria-label': `Baris kop ${urutan + 1}` }}
              fullWidth
            />
            <IconButton
              type="button"
              aria-label={`Hapus baris kop ${urutan + 1}`}
              disabled={terkunci}
              onClick={() => onUbah('kop_baris', isian.kop_baris.filter((_satu, i) => i !== urutan))}
            >
              <IconTrash size={18} />
            </IconButton>
          </Stack>
        ))}
      </Stack>
      <Button
        type="button"
        size="small"
        startIcon={<IconPlus size={16} />}
        disabled={terkunci || isian.kop_baris.length >= BATAS_KOP_BARIS}
        onClick={() => onUbah('kop_baris', [...isian.kop_baris, ''])}
        sx={{ mt: 1 }}
      >
        Tambah Baris Kop
      </Button>
      {galat.kop_baris ? <Alert severity="error" sx={{ mt: 1 }}>{galat.kop_baris}</Alert> : null}

      {galatSimpan ? (
        <Alert severity="error" onClose={onTutupGalat} sx={{ mt: 3 }}>{galatSimpan}</Alert>
      ) : null}
      {pesanSukses ? <Alert severity="success" sx={{ mt: 3 }}>{pesanSukses}</Alert> : null}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mt: 3 }}>
        {pesanSukses ? (
          <Button type="button" variant="outlined" onClick={onUbahLagi}>Ubah Lagi</Button>
        ) : mengirim || (adaPerubahan && !terkunci) ? (
          <SubmitButton isLoading={mengirim}>Simpan</SubmitButton>
        ) : (
          <Button type="submit" variant="contained" disabled sx={{ minWidth: 100, height: 38 }}>Simpan</Button>
        )}
        {!pesanSukses && !terkunci && !adaPerubahan ? (
          <Typography variant="caption" color="textSecondary">Belum ada perubahan.</Typography>
        ) : null}
      </Box>
    </Box>
  );
};

FormIdentitasSekolah.propTypes = {
  identitas: PropTypes.object.isRequired,
  isian: PropTypes.object.isRequired,
  galat: PropTypes.object,
  galatBarisKop: PropTypes.arrayOf(PropTypes.string),
  galatSimpan: PropTypes.string,
  pesanSukses: PropTypes.string,
  terkunci: PropTypes.bool,
  mengirim: PropTypes.bool,
  adaPerubahan: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onPilihWilayah: PropTypes.func.isRequired,
  onSimpan: PropTypes.func.isRequired,
  onUbahLagi: PropTypes.func.isRequired,
  onTutupGalat: PropTypes.func.isRequired,
};

export default FormIdentitasSekolah;
