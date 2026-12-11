import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, MenuItem, Stack, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { GAYA_GALAT_DAFTAR } from './gayaGalatDaftar';
import { galatDaftarRekap, kelompokPerSemester, SUMBER_MAPEL } from './arsipRekap';
import KartuRekap from './KartuRekap';
import useUnduhArsip from './useUnduhArsip';

const LARIK_KOSONG = Object.freeze([]);
// `id` null = tahun bawaan server; memilih tahun bawaan lagi memakai tembolok yang sama.
const TAHUN_BAWAAN = Object.freeze({ id: null, bawaan: null });
const larik = (nilai) => (Array.isArray(nilai) ? nilai : LARIK_KOSONG);

const Kosong = ({ children }) => (
  <Typography align="center" sx={{ py: 4 }}>{children}</Typography>
);

Kosong.propTypes = { children: PropTypes.node };

/**
 * Satu bagian arsip: pemilih tahun, daftar per semester, dan unduhan. Tiap bagian punya kueri, pilihan tahun, dan
 * pesan galatnya sendiri; yang dibagi hanya pembatas unduhan.
 */
const RekapArsip = ({ sumber = SUMBER_MAPEL }) => {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  // Keduanya milik satu akun: bila akun berganti selagi halaman terpasang, isinya tidak dipakai lagi.
  const [pilihanTersimpan, setPilihanTersimpan] = useState({ pemilik: userId, ...TAHUN_BAWAAN });
  const [tahunTersimpan, setTahunTersimpan] = useState({ pemilik: userId, isi: LARIK_KOSONG });
  const pilihan = pilihanTersimpan.pemilik === userId ? pilihanTersimpan : TAHUN_BAWAAN;
  const daftarTahun = tahunTersimpan.pemilik === userId ? tahunTersimpan.isi : LARIK_KOSONG;
  const setPilihan = (isi) => setPilihanTersimpan({ pemilik: userId, ...isi });
  const {
    berjalan, dikunci, sisaJeda, galat, tutupGalat, batalkan, unduh,
  } = useUnduhArsip();

  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: [sumber.kunciKueri, userId, pilihan.id],
    queryFn: async ({ signal }) => {
      const params = pilihan.id ? { tahun_ajaran_id: pilihan.id } : undefined;
      return (await axiosInstance.get(sumber.url, { params, signal })).data;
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
  if (Array.isArray(data?.tahun_ajaran) && data.tahun_ajaran !== daftarTahun) {
    setTahunTersimpan({ pemilik: userId, isi: data.tahun_ajaran });
  }
  const butirTampil = isPending || isError ? LARIK_KOSONG : larik(data?.data);

  const tahunTampil = pilihan.id ?? data?.tahun_ajaran_dipilih ?? '';
  // Label di atas pemilih, terhubung lewat `labelId`; id unik per bagian karena satu halaman memuat beberapa bagian.
  const idTahun = `${sumber.idJudul}-tahun`;
  const idLabelTahun = `${idTahun}-label`;

  const pilihTahun = (id) => {
    const bawaan = pilihan.bawaan ?? data?.tahun_ajaran_dipilih ?? null;
    batalkan();
    setPilihan({ bawaan, id: id === bawaan ? null : id });
  };

  const unduhRekap = (butir, jenis) => unduh({
    kunci: sumber.kunciUnduh(butir, jenis),
    asal: sumber.idButir(butir),
    judul: sumber.judulUnduh(jenis, butir),
    jalur: sumber.jalurUnduh(butir, jenis),
    namaCadangan: sumber.namaCadangan(jenis, butir),
    saranHilang: sumber.saranHilang,
  });

  // Pesan tampil di kartu asalnya; bila kartunya tidak sedang tampil (tahun lain), di atas daftar.
  const pemberitahuan = galat && (
    <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={tutupGalat} sx={{ mt: 1.5 }}>
      {galat.pesan}
    </AlertOtomatis>
  );
  const adaKartuAsal = Boolean(galat) && butirTampil.some((butir) => sumber.idButir(butir) === galat.asal);

  const kembaliKeBawaan = () => {
    queryClient.removeQueries({ queryKey: [sumber.kunciKueri] });
    setPilihan(TAHUN_BAWAAN);
  };

  const isi = () => {
    if (isPending) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress aria-label={sumber.labelMemuat} />
        </Box>
      );
    }
    if (isError) {
      const galat = galatDaftarRekap(error, { belumAda: sumber.belumAda });
      return (
        <Alert
          severity="error"
          sx={GAYA_GALAT_DAFTAR}
          action={galat.jenis !== 'ditolak' ? (
            <Button
              color="inherit"
              size="small"
              onClick={galat.jenis === 'tahun' ? kembaliKeBawaan : () => refetch()}
              sx={{ whiteSpace: 'nowrap' }}
            >
              {galat.jenis === 'tahun' ? 'Tampilkan tahun bawaan' : 'Coba lagi'}
            </Button>
          ) : undefined}
        >
          {galat.pesan}
        </Alert>
      );
    }
    if (!larik(data?.tahun_ajaran).length) return <Kosong>{sumber.tanpaTahun}</Kosong>;
    if (!butirTampil.length) return <Kosong>{sumber.tahunKosong}</Kosong>;
    return (
      <Stack spacing={3}>
        {kelompokPerSemester(butirTampil).map((kelompok) => (
          <Box key={kelompok.id}>
            <Typography variant="h6" component="h3" sx={{ mb: 1 }}>{kelompok.judul}</Typography>
            <Stack spacing={2}>
              {kelompok.butir.map((butir) => (
                <KartuRekap
                  key={sumber.idButir(butir)}
                  butir={butir}
                  sumber={sumber}
                  berjalan={berjalan}
                  dikunci={dikunci}
                  onUnduh={unduhRekap}
                  pemberitahuan={adaKartuAsal && galat.asal === sumber.idButir(butir) ? pemberitahuan : null}
                />
              ))}
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  };

  if (isError && sumber.sembunyiBilaBelumAda && sumber.belumAda(error)) return null;

  return (
    <Box component="section" aria-labelledby={sumber.idJudul}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography id={sumber.idJudul} variant="h5" component="h2">{sumber.judul}</Typography>
          <Typography variant="body2" color="text.secondary">{sumber.keterangan}</Typography>
        </Box>
        {daftarTahun.length > 0 && (
          <Box sx={{ minWidth: 220, width: { xs: '100%', sm: 'auto' } }}>
            <CustomFormLabel id={idLabelTahun} htmlFor={idTahun} sx={{ mt: 0 }}>{sumber.labelTahun}</CustomFormLabel>
            <CustomSelect
              id={idTahun}
              labelId={idLabelTahun}
              size="small"
              fullWidth
              value={daftarTahun.some((t) => t.id === tahunTampil) ? tahunTampil : ''}
              onChange={(e) => pilihTahun(e.target.value)}
            >
              {daftarTahun.map((tahun) => (
                <MenuItem key={tahun.id} value={tahun.id}>
                  {tahun.nama}{tahun.is_aktif ? ' (Aktif)' : ''}
                </MenuItem>
              ))}
            </CustomSelect>
          </Box>
        )}
      </Box>
      {sisaJeda > 0 && butirTampil.length > 0 && (
        <Typography variant="body2" sx={{ mb: 2 }}>
          {`Tombol unduh dijeda, aktif lagi dalam ${sisaJeda} detik.`}
        </Typography>
      )}
      {!adaKartuAsal && pemberitahuan}
      {isi()}
    </Box>
  );
};

RekapArsip.propTypes = {
  sumber: PropTypes.object,
};

export default RekapArsip;
