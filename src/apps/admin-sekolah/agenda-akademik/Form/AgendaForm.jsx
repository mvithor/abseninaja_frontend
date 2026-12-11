// Bentuknya meniru HariForm. Dipakai halaman tambah (`agenda` null) dan edit.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import { kirimAgenda, kunciAgendaAdmin, kunciKalenderAdmin } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  hariIniDiZona, isianAgenda, menyentuhLampau, susunBadanAgenda, susunHasil, validasiAgenda,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { URL_AGENDA, namaKunciAgenda } from 'src/apps/agenda-akademik/rute';
import DialogAlasanLampau from '../DialogAlasanLampau';
import IsianAgenda from './IsianAgenda';

const AgendaForm = ({ userId, agenda = null }) => {
  const navigate = useNavigate();
  const hariIni = hariIniDiZona(useSchoolTimezone());
  // Nilai server saat formulir dibuka: penanda `diperbarui_pada` mengikuti ini walau data dimuat ulang di belakang.
  const [dasar] = useState(agenda);
  const [isian, setIsian] = useState(() => isianAgenda(agenda));
  const [galatBidang, setGalatBidang] = useState({});
  const [galat, setGalat] = useState('');
  const [menungguAlasan, setMenungguAlasan] = useState(null);

  const keDaftar = (state) => navigate(URL_AGENDA, { state });

  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciAgenda(userId),
    daftarKunciKueri: [kunciAgendaAdmin(userId), kunciKalenderAdmin(userId)],
    mutationFn: (permintaan) => kirimAgenda(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => keDaftar({
      bulan: permintaan.badan.tanggal_mulai.slice(0, 7),
      hasil: susunHasil(jawaban, permintaan.aksi),
    }),
    onGagal: (info, permintaan) => {
      if (info.mintaKonfirmasiLampau && !permintaan.alasan) {
        setMenungguAlasan(permintaan);
        return;
      }
      setMenungguAlasan(null);
      // Hasil belum pasti diperiksa di daftar, tempat panel kunci dapat memuat ulang datanya.
      if (info.hasilTidakPasti) keDaftar({ bulan: permintaan.badan.tanggal_mulai.slice(0, 7) });
      else if (info.usang) keDaftar({ galat: info.pesan });
      else setGalat(info.pesan);
    },
  });

  const ubah = (bidang) => (nilai) => {
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    setGalatBidang((lama) => ({ ...lama, [bidang]: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mengirim || kunci.terkunci) return;
    const salah = validasiAgenda(isian);
    setGalatBidang(salah);
    if (Object.keys(salah).length > 0) return;
    setGalat('');
    const badan = susunBadanAgenda(isian, dasar);
    const permintaan = dasar ? { aksi: 'ubah', id: dasar.id, badan } : { aksi: 'tambah', badan };
    if (menyentuhLampau(hariIni, dasar, badan)) setMenungguAlasan(permintaan);
    else kirim(permintaan);
  };

  return (
    <>
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: -4 }}>
        {kunci.entri ? (
          <Box sx={{ pt: 4 }}>
            <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="daftar agenda" onMuatUlang={() => keDaftar({})} />
          </Box>
        ) : null}
        {galat ? <Alert severity="error" sx={{ mt: 4 }}>{galat}</Alert> : null}
        <IsianAgenda
          isian={isian}
          galatBidang={galatBidang}
          onUbahIsian={setIsian}
          onUbahBidang={ubah}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 3 }}>
          <SubmitButton isLoading={mengirim} disabled={kunci.terkunci}>Simpan</SubmitButton>
          <CancelButton onClick={() => navigate(-1)} />
        </Box>
      </Box>

      {menungguAlasan ? (
        <DialogAlasanLampau
          sibuk={mengirim}
          onKonfirmasi={(alasan) => kirim({ ...menungguAlasan, alasan })}
          onTutup={() => setMenungguAlasan(null)}
        />
      ) : null}
    </>
  );
};

AgendaForm.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  agenda: PropTypes.object,
};

export default AgendaForm;
