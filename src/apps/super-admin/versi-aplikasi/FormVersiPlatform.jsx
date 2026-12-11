import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import {
  CONTOH_URL_UNDUH_IOS,
  LABEL_BIDANG,
  LABEL_PLATFORM,
  PANJANG_MAKS_PESAN,
  adalahBelumDiatur,
  batasNaikMinimum,
  panjangPesan,
} from './aturanVersiAplikasi';
import { SX_PERINGATAN } from './gayaPeringatan';

const bantuanMinimum = (tersimpan) => {
  if (adalahBelumDiatur(tersimpan)) {
    return 'Pengaturan pertama: minimum dikunci pada 1 supaya tidak ada aplikasi yang dipaksa diperbarui. '
      + 'Minimum baru dapat dinaikkan pada penyimpanan berikutnya.';
  }
  return `Aplikasi di bawah angka ini wajib diperbarui. Paling tinggi ${batasNaikMinimum(tersimpan)}: kode build `
    + 'terbaru yang sudah tersimpan, bukan yang sedang diketik. Menaikkan minimum ke rilis baru perlu dua kali simpan: '
    + 'simpan kode build terbarunya dulu, lalu naikkan minimum. Menurunkan selalu boleh.';
};

const FormVersiPlatform = ({
  platform,
  tersimpan,
  isian,
  galat = {},
  galatSimpan = '',
  pesanSukses = '',
  dataBerubah = false,
  usang = null,
  ditinjau = false,
  terkunci = false,
  mengirim = false,
  adaPerubahan = false,
  onUbah,
  onSimpan,
  onMuatUlang,
  onTutupGalat,
  onTutupSukses,
  onTutupBerubah,
}) => {
  const isiTeks = (bidang, bantuan, { ubahNilai, ...props } = {}) => {
    const id = `versi-${platform}-${bidang}`;
    return (
      <Box>
        <CustomFormLabel htmlFor={id} sx={{ mt: 2 }}>{LABEL_BIDANG[bidang]}</CustomFormLabel>
        <CustomTextField
          id={id}
          name={bidang}
          value={isian[bidang]}
          onChange={(e) => onUbah(bidang, ubahNilai ? ubahNilai(e.target.value) : e.target.value)}
          disabled={terkunci || ditinjau}
          error={Boolean(galat[bidang])}
          helperText={galat[bidang] || bantuan}
          fullWidth
          {...props}
        />
      </Box>
    );
  };

  const android = platform === 'android';
  const hitungan = `${panjangPesan(isian.pesan)}/${PANJANG_MAKS_PESAN} karakter.`;
  const angka = { htmlInput: { inputMode: 'numeric', autoComplete: 'off' } };

  return (
    <Box component="form" onSubmit={onSimpan} noValidate aria-label={`Formulir versi ${LABEL_PLATFORM[platform]}`}>
      {isiTeks('versi_terbaru', 'Contoh: 3.0.0 atau 3.0.0-rc.1.')}
      {isiTeks(
        'kode_build_terbaru',
        `${android ? 'Angka versionCode' : 'Nomor build'} berkas yang sudah terbit di toko. Aplikasi di bawah angka `
          + 'ini disarankan memperbarui.',
        { slotProps: angka },
      )}
      {isiTeks('kode_build_minimum', bantuanMinimum(tersimpan), {
        slotProps: angka,
        disabled: terkunci || ditinjau || adalahBelumDiatur(tersimpan),
      })}
      {isiTeks(
        'url_unduh',
        android
          ? 'Satu-satunya alamat yang sah untuk Android, sehingga tidak dapat diubah.'
          : `Bentuk: ${CONTOH_URL_UNDUH_IOS} (tanpa parameter).`,
        android
          ? { slotProps: { input: { readOnly: true } }, multiline: true }
          : { type: 'url', placeholder: CONTOH_URL_UNDUH_IOS },
      )}
      {isiTeks('pesan', null, {
        multiline: true,
        minRows: 2,
        // Hitungan karakter tetap tampil saat ada galat.
        helperText: `${galat.pesan ?? 'Opsional, teks biasa.'} ${hitungan}`,
        // Server menolak karakter kontrol; baris baru dan tab dari tempelan dijadikan spasi.
        ubahNilai: (nilai) => nilai.replace(/[\r\n\t]+/g, ' '),
      })}

      {dataBerubah ? (
        <AlertOtomatis severity="info" durasi={0} tombolTutup onTutup={onTutupBerubah} sx={{ mt: 2 }}>
          Nilai tersimpan di server berubah. Formulir sudah mengikuti data terbaru; periksa lagi sebelum menyimpan.
        </AlertOtomatis>
      ) : null}
      {galatSimpan ? (
        <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={onTutupGalat} sx={{ mt: 2 }}>
          {galatSimpan}
        </AlertOtomatis>
      ) : null}
      {pesanSukses ? (
        <AlertOtomatis severity="success" durasi={0} tombolTutup onTutup={onTutupSukses} sx={{ mt: 2 }}>
          {pesanSukses}
        </AlertOtomatis>
      ) : null}

      {usang ? (
        <Alert severity="warning" sx={{ mt: 2, ...SX_PERINGATAN }}>
          <Typography variant="body2">
            {usang.memuat
              ? 'Memuat ulang data terbaru. Simpan ditahan sampai selesai.'
              : `${usang.galat} Simpan ditahan sampai data terbaru berhasil dimuat.`}
          </Typography>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            onClick={onMuatUlang}
            disabled={usang.memuat}
            sx={{ mt: 1 }}
          >
            {usang.memuat ? 'Memuat Ulang...' : 'Muat Ulang Data'}
          </Button>
        </Alert>
      ) : null}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mt: 3 }}>
        {mengirim || (adaPerubahan && !terkunci && !usang && !ditinjau) ? (
          <SubmitButton isLoading={mengirim}>{`Simpan ${LABEL_PLATFORM[platform]}`}</SubmitButton>
        ) : (
          <Button type="submit" variant="contained" disabled sx={{ minWidth: 100, height: 38 }}>
            {`Simpan ${LABEL_PLATFORM[platform]}`}
          </Button>
        )}
        {!terkunci && !ditinjau && !adaPerubahan ? (
          <Typography variant="caption" color="textSecondary">Belum ada perubahan.</Typography>
        ) : null}
        {ditinjau ? (
          <Typography variant="caption" color="textSecondary">
            Simpan ditahan. Pilih dulu salah satu tombol pada peringatan di atas formulir.
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
};

FormVersiPlatform.propTypes = {
  platform: PropTypes.oneOf(['android', 'ios']).isRequired,
  tersimpan: PropTypes.object.isRequired,
  isian: PropTypes.object.isRequired,
  galat: PropTypes.object,
  galatSimpan: PropTypes.string,
  pesanSukses: PropTypes.string,
  dataBerubah: PropTypes.bool,
  usang: PropTypes.shape({ memuat: PropTypes.bool.isRequired, galat: PropTypes.string.isRequired }),
  ditinjau: PropTypes.bool,
  terkunci: PropTypes.bool,
  mengirim: PropTypes.bool,
  adaPerubahan: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onSimpan: PropTypes.func.isRequired,
  onMuatUlang: PropTypes.func.isRequired,
  onTutupGalat: PropTypes.func.isRequired,
  onTutupSukses: PropTypes.func.isRequired,
  onTutupBerubah: PropTypes.func.isRequired,
};

export default FormVersiPlatform;
