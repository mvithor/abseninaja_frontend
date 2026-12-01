import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Box, Button, Typography, Select, MenuItem, FormControl, FormHelperText } from '@mui/material';
import Grid from '@mui/material/Grid';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CancelButton from 'src/components/button-group/CancelButton';
import Alerts from 'src/components/alerts/Alerts';
import axiosInstance from 'src/utils/axiosInstance';
import DialogUbahBentuk from './DialogUbahBentuk';
import { labelBentuk, susunIsian } from './aturanUbahPendaftaran';
import {
  ambilBentukPendidikan,
  ambilPendaftaran,
  ambilStatusPendaftaran,
  kirimUbahPendaftaran,
  kunciDetailPendaftaran,
  ulangiMuatPendaftaran,
} from './permintaanUbahPendaftaran';

const TANPA_PILIHAN = Object.freeze({ status_id: null, bentuk: null });
const muatStatus = () => ambilStatusPendaftaran(axiosInstance);
const muatBentuk = () => ambilBentukPendidikan(axiosInstance);

/** `awal` adalah data segar sekolah `id`; nilai tersimpan selanjutnya mengikuti cache detail id yang sama. */
const PendaftaranEditForm = ({ id, awal }) => {
  const navigate = useNavigate();
  const { data: terbaru } = useQuery({
    queryKey: kunciDetailPendaftaran(id),
    queryFn: () => ambilPendaftaran(axiosInstance, id),
    enabled: false,
    retry: ulangiMuatPendaftaran,
  });
  const tersimpan = terbaru ?? awal;
  const { data: statusOptions = [] } = useQuery({ queryKey: ['statusPendaftaran'], queryFn: muatStatus });
  const { data: bentukOptions = [] } = useQuery({ queryKey: ['bentukPendidikanDropdown'], queryFn: muatBentuk });

  const [pilihan, setPilihan] = useState(TANPA_PILIHAN);
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { status, bentuk, bentukLama, badan } = susunIsian(tersimpan, pilihan);
  const adaPerubahan = Object.keys(badan).length > 0;
  const namaStatus = (nilai) => statusOptions.find((o) => o.id === Number(nilai))?.status_pendaftaran;
  // Bentuk tersimpan tetap dapat tampil walau daftar pilihan belum atau gagal dimuat.
  const daftarBentuk = !bentukLama || bentukOptions.some((b) => b.kode === bentukLama)
    ? bentukOptions
    : [...bentukOptions, { kode: bentukLama, nama: tersimpan.BentukPendidikan?.nama ?? bentukLama }];

  const simpan = useMutation({
    mutationFn: (permintaan) => kirimUbahPendaftaran(axiosInstance, permintaan),
    onSuccess: (hasil) => {
      setSuccess(hasil.msg);
      setTimeout(() => navigate('/dashboard/super-admin/pendaftaran-sekolah'), 3000);
    },
    onError: (err) => setError(err.response?.data?.msg || 'Terjadi kesalahan saat memperbarui data'),
  });

  const kirim = (isiBadan) => {
    setError('');
    setSuccess('');
    simpan.mutate({ id, badan: isiBadan });
  };

  const ubah = (e) => {
    const { name, value } = e.target;
    setPilihan((lama) => ({ ...lama, [name === 'status_id' ? 'status_id' : 'bentuk']: value }));
  };

  const tekanSimpan = (e) => {
    e.preventDefault();
    if (!adaPerubahan || konfirmasi || simpan.isPending) return;
    if (badan.bentuk_pendidikan_kode) {
      setKonfirmasi({ badan, bentukLama });
      return;
    }
    kirim(badan);
  };

  const konfirmasiUbah = () => {
    setKonfirmasi(null);
    kirim(konfirmasi.badan);
  };

  // Nilai tersimpan berganti selagi dialog terbuka: konfirmasi atas nilai lama tidak berlaku.
  const dialogBerlaku = konfirmasi && konfirmasi.bentukLama === bentukLama;

  const rincian = [
    ['Nama Sekolah', tersimpan.nama],
    ['NPSN', tersimpan.npsn],
    ['Nama Admin', tersimpan.nama_admin],
    ['Zona Waktu', tersimpan.timezone_sekolah],
  ];

  return (
    <Box component="form" onSubmit={tekanSimpan} noValidate>
      <Alerts error={error} success={success} />

      <Typography variant="h6" gutterBottom>Informasi Sekolah</Typography>
      <Grid container spacing={2} rowSpacing={1} sx={{ mb: 4 }}>
        {rincian.map(([label, nilai]) => (
          <Grid key={label} size={{ xs: 12, md: 6 }}>
            <CustomFormLabel>{label}</CustomFormLabel>
            <Typography variant="body1" sx={{ pt: 1, fontWeight: 500, overflowWrap: 'anywhere' }}>
              {nilai || '—'}
            </Typography>
          </Grid>
        ))}
      </Grid>

      <Typography variant="h6" gutterBottom>Status dan Bentuk Pendidikan</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="status_id">Status</CustomFormLabel>
          <FormControl fullWidth>
            <Select
              id="status_id"
              name="status_id"
              value={namaStatus(status) ? Number(status) : ''}
              onChange={ubah}
              displayEmpty
            >
              <MenuItem value="" disabled>Pilih status...</MenuItem>
              {statusOptions.map((opt) => (
                <MenuItem key={opt.id} value={opt.id}>{opt.status_pendaftaran}</MenuItem>
              ))}
            </Select>
            <FormHelperText>{`Status saat ini: ${namaStatus(tersimpan.status_id) ?? '—'}`}</FormHelperText>
          </FormControl>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="bentuk_pendidikan_kode">Bentuk Pendidikan</CustomFormLabel>
          <FormControl fullWidth>
            <Select
              id="bentuk_pendidikan_kode"
              name="bentuk_pendidikan_kode"
              value={bentuk}
              onChange={ubah}
              displayEmpty
            >
              {/* Pilihan kosong hanya dapat dipakai kembali selama bentuk memang belum tersimpan. */}
              <MenuItem value="" disabled={Boolean(bentukLama)}>Pilih Bentuk Pendidikan</MenuItem>
              {daftarBentuk.map((b) => (
                <MenuItem key={b.kode} value={b.kode} sx={{ whiteSpace: 'normal' }}>
                  {`${b.nama} (${b.kode})`}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>
              {bentukLama
                ? `Tersimpan: ${labelBentuk(bentukLama, bentukOptions, tersimpan)}`
                : 'Belum diisi; fitur tambahan tidak dapat dinyalakan'}
            </FormHelperText>
          </FormControl>
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        {/* Bukan `SubmitButton`: komponen itu tidak meneruskan `disabled`. */}
        <Button type="submit" variant="contained" disabled={!adaPerubahan || simpan.isPending}>
          {simpan.isPending ? 'Menyimpan...' : 'Simpan'}
        </Button>
        <CancelButton onClick={() => navigate(-1)} />
      </Box>

      {dialogBerlaku ? (
        <DialogUbahBentuk
          namaSekolah={tersimpan.nama}
          bentukLama={labelBentuk(konfirmasi.bentukLama, bentukOptions, tersimpan)}
          bentukBaru={labelBentuk(konfirmasi.badan.bentuk_pendidikan_kode, bentukOptions, tersimpan)}
          statusBaru={namaStatus(konfirmasi.badan.status_id)}
          onBatal={() => setKonfirmasi(null)}
          onKonfirmasi={konfirmasiUbah}
        />
      ) : null}
    </Box>
  );
};

PendaftaranEditForm.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
};

export default PendaftaranEditForm;
