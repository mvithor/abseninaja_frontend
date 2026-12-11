// Bentuknya meniru HariForm. Dipakai halaman tambah (`libur` null) dan edit.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  ZONA_LIBUR, isianLibur, peringatanTanggal, susunBadanLibur, validasiLibur,
} from 'src/apps/agenda-akademik/aturanLiburNasional';
import IsianLibur from './IsianLibur';
import useSimpanLibur from './useSimpanLibur';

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
        <IsianLibur isian={isian} galatBidang={galatBidang} onUbahBidang={ubah} />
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
