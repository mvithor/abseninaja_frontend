import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import {
  galatDaftarRekap, jalurUnduhRekap, kelompokPerSemester, kunciUnduhRekap, judulUnduhRekap, namaCadanganRekap, URL_ARSIP_REKAP,
} from './arsipRekap';
import KartuOffering from './KartuOffering';
import useUnduhArsip from './useUnduhArsip';

const KUNCI_DAFTAR = 'guru-arsip-rekap';

const Kosong = ({ children }) => (
  <Typography align="center" sx={{ py: 4 }}>{children}</Typography>
);

Kosong.propTypes = { children: PropTypes.node };

const RekapArsip = () => {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  // `id` null = tahun bawaan server; memilih tahun bawaan lagi memakai tembolok yang sama.
  const [pilihan, setPilihan] = useState({ id: null, bawaan: null });
  const [daftarTahun, setDaftarTahun] = useState([]);
  const {
    berjalan, dikunci, sisaJeda, galat, tutupGalat, batalkan, unduh,
  } = useUnduhArsip();

  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: [KUNCI_DAFTAR, userId, pilihan.id],
    queryFn: async ({ signal }) => {
      const params = pilihan.id ? { tahun_ajaran_id: pilihan.id } : undefined;
      return (await axiosInstance.get(URL_ARSIP_REKAP, { params, signal })).data;
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
    networkMode: 'always',
  });

  // 403 = akses dicabut: persona disegarkan, lalu pagar rute mengarahkan ke portal yang masih dipegang.
  const ditolak = isError && error?.response?.status === 403;
  useEffect(() => {
    if (ditolak) queryClient.invalidateQueries({ queryKey: ['konteks'] });
  }, [ditolak, queryClient]);

  // Disimpan terpisah supaya pemilih tahun tidak hilang selama memuat atau saat galat.
  if (data?.tahun_ajaran && data.tahun_ajaran !== daftarTahun) setDaftarTahun(data.tahun_ajaran);

  const tahunTampil = pilihan.id ?? data?.tahun_ajaran_dipilih ?? '';

  const pilihTahun = (id) => {
    const bawaan = pilihan.bawaan ?? data?.tahun_ajaran_dipilih ?? null;
    batalkan();
    setPilihan({ bawaan, id: id === bawaan ? null : id });
  };

  const unduhRekap = (offering, jenis) => unduh({
    kunci: kunciUnduhRekap(offering.offering_id, jenis),
    asal: offering.offering_id,
    judul: judulUnduhRekap(jenis, offering),
    jalur: jalurUnduhRekap(offering.offering_id, jenis),
    namaCadangan: namaCadanganRekap(jenis, offering),
  });

  // Pesan tampil di kartu asalnya; bila kartunya tidak sedang tampil (tahun lain), di atas daftar.
  const pemberitahuan = galat && (
    <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={tutupGalat} sx={{ mt: 1.5 }}>
      {galat.pesan}
    </AlertOtomatis>
  );
  const adaKartuAsal = Boolean(galat) && !isPending && !isError
    && Boolean(data.data?.some((o) => o.offering_id === galat.asal));

  const kembaliKeBawaan = () => {
    queryClient.removeQueries({ queryKey: [KUNCI_DAFTAR] });
    setPilihan({ id: null, bawaan: null });
  };

  const isi = () => {
    if (isPending) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress aria-label="Memuat daftar rekap" />
        </Box>
      );
    }
    if (isError) {
      const galat = galatDaftarRekap(error);
      return (
        <Alert severity="error">
          {galat.pesan}
          {galat.jenis !== 'ditolak' && (
            <Box sx={{ mt: 1 }}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={galat.jenis === 'tahun' ? kembaliKeBawaan : () => refetch()}
              >
                {galat.jenis === 'tahun' ? 'Tampilkan tahun bawaan' : 'Coba lagi'}
              </Button>
            </Box>
          )}
        </Alert>
      );
    }
    if (!data.tahun_ajaran?.length) {
      return <Kosong>Belum ada penugasan mengajar, jadi belum ada rekap yang dapat diunduh.</Kosong>;
    }
    if (!data.data?.length) {
      return <Kosong>Tidak ada penugasan mengajar pada tahun ajaran ini.</Kosong>;
    }
    return (
      <Stack spacing={3}>
        {kelompokPerSemester(data.data).map((kelompok) => (
          <Box key={kelompok.id}>
            <Typography variant="h6" component="h3" sx={{ mb: 1 }}>{kelompok.judul}</Typography>
            <Stack spacing={2}>
              {kelompok.offering.map((offering) => (
                <KartuOffering
                  key={offering.offering_id}
                  offering={offering}
                  berjalan={berjalan}
                  dikunci={dikunci}
                  onUnduh={unduhRekap}
                  pemberitahuan={adaKartuAsal && galat.asal === offering.offering_id ? pemberitahuan : null}
                />
              ))}
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  };

  return (
    <Box component="section" aria-labelledby="judul-arsip-rekap">
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography id="judul-arsip-rekap" variant="h5" component="h2">Rekap</Typography>
          <Typography variant="body2" color="text.secondary">
            Rekap jurnal, absensi, dan nilai per kelas yang diampu, dalam bentuk PDF.
          </Typography>
        </Box>
        {daftarTahun.length > 0 && (
          <TextField
            select
            size="small"
            label="Tahun ajaran"
            value={daftarTahun.some((t) => t.id === tahunTampil) ? tahunTampil : ''}
            onChange={(e) => pilihTahun(e.target.value)}
            sx={{ minWidth: 220, width: { xs: '100%', sm: 'auto' } }}
          >
            {daftarTahun.map((tahun) => (
              <MenuItem key={tahun.id} value={tahun.id}>
                {tahun.nama}{tahun.is_aktif ? ' (Aktif)' : ''}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Box>
      {sisaJeda > 0 && (
        <Typography variant="body2" sx={{ mb: 2 }}>
          {`Tombol unduh dijeda, aktif lagi dalam ${sisaJeda} detik.`}
        </Typography>
      )}
      {!adaKartuAsal && pemberitahuan}
      {isi()}
    </Box>
  );
};

export default RekapArsip;
