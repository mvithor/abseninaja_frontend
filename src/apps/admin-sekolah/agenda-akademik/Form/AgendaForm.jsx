// Bentuknya meniru HariForm. Dipakai halaman tambah (`agenda` null) dan edit.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, FormHelperText, InputAdornment, MenuItem } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarEvent } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import { kirimAgenda, kunciAgendaAdmin, kunciKalenderAdmin } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  JENIS_AGENDA, LABEL_SIFAT, PANJANG_JUDUL, PANJANG_KETERANGAN_MAKS, gantiJenis, hariIniDiZona, isianAgenda,
  keteranganPilihan, menyentuhLampau, sifatUntukJenis, susunBadanAgenda, susunHasil, validasiAgenda,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { URL_AGENDA, namaKunciAgenda } from 'src/apps/agenda-akademik/rute';
import DialogAlasanLampau from '../DialogAlasanLampau';

const SX_LABEL = { mt: 1.85 };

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
  const ubahDariPeristiwa = (bidang) => (e) => ubah(bidang)(e.target.value);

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

  const pilihanSifat = sifatUntukJenis(isian.jenis);

  return (
    <>
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: -4 }}>
        {kunci.entri ? (
          <Box sx={{ pt: 4 }}>
            <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="daftar agenda" onMuatUlang={() => keDaftar({})} />
          </Box>
        ) : null}
        {galat ? <Alert severity="error" sx={{ mt: 4 }}>{galat}</Alert> : null}
        <Grid container spacing={2} rowSpacing={1}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CustomFormLabel id="label-agenda-jenis" sx={SX_LABEL}>Jenis Agenda</CustomFormLabel>
            <CustomSelect
              labelId="label-agenda-jenis"
              name="jenis"
              value={isian.jenis}
              onChange={(e) => setIsian((lama) => gantiJenis(lama, e.target.value))}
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
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel htmlFor="judul" sx={SX_LABEL}>Judul</CustomFormLabel>
            <CustomOutlinedInput
              id="judul"
              name="judul"
              value={isian.judul}
              onChange={ubahDariPeristiwa('judul')}
              placeholder="Contoh: Libur semester ganjil"
              startAdornment={<InputAdornment position="start"><IconCalendarEvent /></InputAdornment>}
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
              onChange={ubah('tanggal_mulai')}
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
              onChange={ubah('tanggal_selesai')}
              error={Boolean(galatBidang.tanggal_selesai)}
              helperText={galatBidang.tanggal_selesai ?? 'Untuk satu hari, samakan dengan tanggal mulai.'}
              required
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel htmlFor="keterangan" sx={SX_LABEL}>Keterangan (boleh kosong)</CustomFormLabel>
            <CustomOutlinedInput
              id="keterangan"
              name="keterangan"
              value={isian.keterangan}
              onChange={ubahDariPeristiwa('keterangan')}
              inputProps={{ maxLength: PANJANG_KETERANGAN_MAKS }}
              error={Boolean(galatBidang.keterangan)}
              multiline
              rows={3}
              fullWidth
            />
            {galatBidang.keterangan ? <FormHelperText error>{galatBidang.keterangan}</FormHelperText> : null}
          </Grid>
        </Grid>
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
