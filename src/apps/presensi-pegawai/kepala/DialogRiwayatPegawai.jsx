// Riwayat SATU pegawai (dibuka eksplisit dari baris rekap). Rentang paling lama 93 hari inklusif; klien mencegah
// rentang yang lebih panjang. Rentang baru dimuat sesudah tombol Terapkan, bukan pada tiap ketikan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import { opsiRiwayatPegawai } from '../kueriPresensi';
import {
  HARI_RIWAYAT_MAKS, PESAN_FITUR_MATI, hariIniDiZona, jamDiZona, rentangBawaanRiwayat, validasiRentang,
} from '../aturanPresensi';
import DaftarRiwayat from '../DaftarRiwayat';
import { PanelGalat, PanelMemuat } from '../PanelKeadaan';

const DialogRiwayatPegawai = ({ buka, userId, pegawai, zona, onTutup, onKoreksi, onMasukUlang }) => {
  const hariIni = hariIniDiZona(zona);
  const [isian, setIsian] = useState(() => rentangBawaanRiwayat(hariIni));
  const [rentang, setRentang] = useState(() => rentangBawaanRiwayat(hariIni));
  const [galatRentang, setGalatRentang] = useState(null);
  const kueri = useQuery({
    ...opsiRiwayatPegawai(axiosInstance, userId, { pegawaiId: pegawai.pegawai_id, ...rentang }),
    enabled: buka,
  });

  const terapkan = () => {
    const { galat } = validasiRentang(isian.dari, isian.sampai);
    setGalatRentang(galat);
    if (!galat) setRentang({ dari: isian.dari, sampai: isian.sampai });
  };

  const zonaData = kueri.data?.zona || zona;
  let isi;
  if (kueri.isPending) isi = <PanelMemuat teks="Memuat riwayat pegawai..." />;
  else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={onMasukUlang}
      />
    );
  } else if (kueri.data.daftar.length === 0) {
    isi = <Typography variant="body2" color="text.secondary" role="status">Tidak ada catatan pada rentang ini.</Typography>;
  } else {
    isi = (
      <DaftarRiwayat
        daftar={kueri.data.daftar}
        zona={zonaData}
        onKoreksi={(baris, pemicu) => onKoreksi({
          tanggal: baris.tanggal, masuk: jamDiZona(baris.masuk_at, zonaData) ?? '', pulang: jamDiZona(baris.pulang_at, zonaData) ?? '',
        }, pemicu)}
      />
    );
  }

  return (
    <Dialog open={buka} onClose={onTutup} fullWidth maxWidth="md" scroll="paper" aria-labelledby="judul-riwayat-pegawai">
      <DialogTitle id="judul-riwayat-pegawai" sx={{ pb: 0.5 }}>Riwayat presensi</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {pegawai.nama}{pegawai.kategori ? ` (${pegawai.kategori})` : ''}
        </Typography>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr auto' }, columnGap: 2, alignItems: 'start', mb: 2 }}>
          <Box>
            <CustomFormLabel htmlFor="riwayat-dari" sx={{ mt: 2 }}>Dari tanggal</CustomFormLabel>
            <IsianTanggalString id="riwayat-dari" nilai={isian.dari} onChange={(dari) => setIsian((s) => ({ ...s, dari }))} />
          </Box>
          <Box>
            <CustomFormLabel htmlFor="riwayat-sampai" sx={{ mt: 2 }}>Sampai tanggal</CustomFormLabel>
            <IsianTanggalString id="riwayat-sampai" nilai={isian.sampai} onChange={(sampai) => setIsian((s) => ({ ...s, sampai }))} />
          </Box>
          <Box sx={{ pt: { xs: 1.5, sm: 6.5 } }}>
            <Button variant="outlined" onClick={terapkan} fullWidth sx={{ minHeight: 56 }} disabled={kueri.isFetching}>
              Terapkan
            </Button>
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>
          Rentang paling lama {HARI_RIWAYAT_MAKS} hari.
        </Typography>
        <Box role="alert">
          {galatRentang && <Typography variant="body2" color="error">{galatRentang}</Typography>}
        </Box>

        <Box aria-busy={kueri.isFetching} sx={{ mt: 1 }}>{isi}</Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" color="secondary" onClick={onTutup} sx={{ minHeight: 44 }}>Tutup</Button>
      </DialogActions>
    </Dialog>
  );
};

DialogRiwayatPegawai.propTypes = {
  buka: PropTypes.bool.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  pegawai: PropTypes.shape({ pegawai_id: PropTypes.number, nama: PropTypes.string, kategori: PropTypes.string }).isRequired,
  zona: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  onKoreksi: PropTypes.func.isRequired,
  onMasukUlang: PropTypes.func,
};

export default DialogRiwayatPegawai;
