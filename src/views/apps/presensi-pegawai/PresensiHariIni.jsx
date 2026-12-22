// Portal Presensi Pegawai: layar "Presensi Hari Ini". Satu panggilan GET /hari-ini; Masuk dan Pulang memperbarui
// hasil dari jawaban. Koordinat hanya dibaca saat tombol Masuk atau Pulang ditekan dan tidak disimpan di mana pun.
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { IconLogin2, IconLogout2 } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { kunciHariIni, bacaGalat } from 'src/apps/presensi-pegawai/apiPresensiPegawai';
import { opsiHariIni } from 'src/apps/presensi-pegawai/kueriPresensi';
import { rekamSesi } from 'src/utils/cacheSesi';
import { buatPenjagaKirim, presensiMasuk, presensiPulang, teksGalatPresensi, terapkanHasilPresensi } from 'src/apps/presensi-pegawai/alurPresensi';
import { keteranganTanpaLokasi } from 'src/apps/presensi-pegawai/geolokasi';
import {
  PESAN_FITUR_MATI, adalahTanpaKeterangan, adalahTanpaPulang, aturanMasuk, aturanPulang, catatanMasuk, catatanPulang, daftarTanda, formatTanggal, jamDiZona, jamRencana, jamSekarangDiZona,
  kendaliHariIni, labelLokasi, labelZona, tanpaLokasiSekolah,
} from 'src/apps/presensi-pegawai/aturanPresensi';
import KartuPresensi from 'src/apps/presensi-pegawai/KartuPresensi';
import ChipStatusPresensi from 'src/apps/presensi-pegawai/ChipStatusPresensi';
import CatatanPemantauan from 'src/apps/presensi-pegawai/CatatanPemantauan';
import InfoPengalihan from 'src/apps/presensi-pegawai/InfoPengalihan';
import { PanelGalat, PanelMemuat } from 'src/apps/presensi-pegawai/PanelKeadaan';
import useJedaTombol from 'src/apps/presensi-pegawai/useJedaTombol';
import useMuatSaatJamPulang from 'src/apps/presensi-pegawai/useMuatSaatJamPulang';

const Butir = ({ label, nilai, keterangan }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="h4" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{nilai ?? '-'}</Typography>
    {keterangan && <Typography variant="caption" color="text.secondary" component="div">{keterangan}</Typography>}
  </Box>
);

/** Jam sekarang dengan timer lokal (tanpa panggilan server). */
const JamSekarang = ({ zona }) => {
  const [jam, setJam] = useState(() => jamSekarangDiZona(zona));
  useEffect(() => {
    setJam(jamSekarangDiZona(zona));
    const pewaktu = setInterval(() => setJam(jamSekarangDiZona(zona)), 1000);
    return () => clearInterval(pewaktu);
  }, [zona]);
  return <span>{jam} {labelZona(zona)}</span>;
};

const PresensiHariIni = () => {
  const userId = useSelector((state) => state.user.userId);
  const zonaToken = useSchoolTimezone();
  const queryClient = useQueryClient();
  const keluar = useLogout();
  const kueri = useQuery(opsiHariIni(axiosInstance, userId));
  const data = kueri.data;
  const zona = data?.zona || zonaToken;
  useMuatSaatJamPulang(kueri, zona);

  const penjaga = useRef(buatPenjagaKirim());
  const [fase, setFase] = useState(null); // null | 'MASUK' | 'PULANG'
  const [hasil, setHasil] = useState(null); // { jenis: 'sukses' | 'galat', teks }
  const [tanpaLokasi, setTanpaLokasi] = useState(null);
  const { sisaDetik, mulaiJeda } = useJedaTombol();

  const kendali = kendaliHariIni(data);
  const sibuk = fase !== null;
  const terkunci = sibuk || sisaDetik > 0;
  const tombolPulang = kendali.tombol === 'PULANG';
  const belumBolehPulang = tombolPulang && !aturanPulang(data, zona).boleh;
  const tombolMasuk = kendali.tombol === 'MASUK';
  const belumBolehMasuk = tombolMasuk && !aturanMasuk(data, zona).boleh;
  const belumBoleh = belumBolehPulang || belumBolehMasuk;
  const keterangan = (tombolPulang && catatanPulang(data, ':', zona)) || (tombolMasuk && catatanMasuk(data, zona)) || kendali.keterangan;

  const segarkan = () => queryClient.invalidateQueries({ queryKey: kunciHariIni(userId), exact: true });

  const tekan = async (jenis) => {
    if (terkunci) return;
    // Sesi dicatat saat tombol ditekan: jawaban yang tiba sesudah keluar atau ganti akun tidak menulis cache atau layar.
    const sesiMasihSah = rekamSesi();
    setHasil(null);
    setTanpaLokasi(null);
    await penjaga.current.jalankan(async () => {
      setFase(jenis);
      try {
        const geo = typeof navigator === 'undefined' ? undefined : navigator.geolocation;
        const jawaban = jenis === 'MASUK'
          ? await presensiMasuk({ klien: axiosInstance, geo, masihSah: sesiMasihSah, hariIni: data })
          : await presensiPulang({ klien: axiosInstance, geo, masihSah: sesiMasihSah, hariIni: data });
        if (!terapkanHasilPresensi(queryClient, userId, jawaban.data, sesiMasihSah)) return;
        const zonaJawaban = jawaban.data.zona || zona;
        const jam = jenis === 'MASUK'
          ? jamDiZona(jawaban.data.masuk_at, zonaJawaban)
          : jamDiZona(jawaban.data.pulang_at, zonaJawaban);
        setHasil({ jenis: 'sukses', teks: `${jenis === 'MASUK' ? 'Masuk' : 'Pulang'} tercatat${jam ? ` pukul ${jam} ${labelZona(zonaJawaban)}` : ''}.` });
        if (jawaban.alasanTanpaLokasi) setTanpaLokasi(keteranganTanpaLokasi(jawaban.alasanTanpaLokasi));
      } catch (galat) {
        if (!sesiMasihSah()) return;
        const info = bacaGalat(galat);
        // Sakelar dimatikan di tengah sesi: panel fitur mati yang menjelaskan, bukan teks galat.
        if (!info.fiturMati) setHasil({ jenis: 'galat', teks: teksGalatPresensi(galat, info) });
        if (info.jedaMs) mulaiJeda(info.jedaMs);
        // Keadaan di layar dapat sudah usang (libur, izin, atau catatan sudah ada): ambil yang terbaru.
        if (info.status !== 429) segarkan();
      } finally {
        setFase(null);
      }
    });
  };

  const teksTombol = () => {
    if (fase) return tanpaLokasiSekolah(data) ? 'Mengirim...' : 'Membaca lokasi, lalu mengirim...';
    if (sisaDetik > 0) return `Coba lagi dalam ${sisaDetik} detik`;
    return kendali.tombol === 'MASUK' ? 'Masuk' : 'Pulang';
  };

  let isi;
  if (kueri.isPending) {
    isi = <PanelMemuat teks="Memuat presensi hari ini..." />;
  } else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={keluar}
      />
    );
  } else {
    const masuk = jamDiZona(data.masuk_at, zona);
    const pulang = jamDiZona(data.pulang_at, zona);
    const rencanaMasuk = jamRencana(data.jam_masuk);
    const rencanaPulang = jamRencana(data.jam_pulang);
    const lokasi = data.masuk_at ? labelLokasi(data.hasil_lokasi) : null;
    const tanda = daftarTanda(data.tanda);
    isi = (
      <>
        <KartuPresensi>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, flexWrap: 'wrap' }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{formatTanggal(data.tanggal)}</Typography>
              <Typography variant="body2" color="text.secondary">
                Sekarang <JamSekarang zona={zona} />
              </Typography>
            </Box>
            <ChipStatusPresensi status={data.status} tanpaKeterangan={adalahTanpaKeterangan(data)} tanpaPulang={adalahTanpaPulang(data)} />
          </Box>

          <Typography variant="h5" sx={{ mt: 2.5, fontWeight: 700 }}>{kendali.judul}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{keterangan}</Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, mt: 3 }}>
            <Butir label="Jam masuk" nilai={masuk} keterangan={rencanaMasuk ? `Rencana ${rencanaMasuk}` : null} />
            <Butir label="Jam pulang" nilai={pulang} keterangan={rencanaPulang ? `Rencana ${rencanaPulang}` : null} />
          </Box>
          {!rencanaMasuk && !rencanaPulang && data.keadaan !== 'LIBUR' && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              Jam kerja belum diatur untuk hari ini.
            </Typography>
          )}

          {(lokasi || tanda.length > 0) && (
            <Box sx={{ mt: 2.5 }}>
              {lokasi && <Typography variant="body2">Lokasi: {lokasi}</Typography>}
              {tanda.length > 0 && <Typography variant="body2">Tanda: {tanda.join(', ')}</Typography>}
            </Box>
          )}

          {kendali.tombol && (
            <Button
              variant="contained"
              fullWidth
              size="large"
              disableElevation
              onClick={() => tekan(kendali.tombol)}
              disabled={terkunci || belumBoleh}
              aria-disabled={terkunci || belumBoleh}
              aria-busy={sibuk}
              startIcon={sibuk
                ? <CircularProgress size={22} color="inherit" aria-hidden="true" />
                : (kendali.tombol === 'MASUK' ? <IconLogin2 size={24} aria-hidden="true" /> : <IconLogout2 size={24} aria-hidden="true" />)}
              sx={{ mt: 3, minHeight: 72, fontSize: '1.25rem', fontWeight: 700, borderRadius: '8px' }}
            >
              {teksTombol()}
            </Button>
          )}
          {data.keadaan === 'SELESAI' && (
            <Button variant="outlined" fullWidth size="large" disabled sx={{ mt: 3, minHeight: 72, fontSize: '1.25rem', fontWeight: 700, borderRadius: '8px' }}>
              Selesai
            </Button>
          )}
        </KartuPresensi>
      </>
    );
  }

  return (
    <PageContainer title="Presensi Hari Ini" description="Presensi harian pegawai">
      <Box sx={{ maxWidth: 560, mx: 'auto', display: 'grid', gap: 2 }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Presensi Hari Ini</Typography>
          <InfoPengalihan />
          <CatatanPemantauan sx={{ mt: 1 }} />
        </Box>
        {isi}
        {/* Hasil aksi dan keterangan lokasi diumumkan sopan ke pembaca layar. */}
        <Box role="status" aria-live="polite" sx={{ minHeight: 0 }}>
          {hasil && (
            <Typography
              variant="body2"
              sx={{ fontWeight: 600, color: hasil.jenis === 'sukses' ? 'success.dark' : 'error.main' }}
            >
              {hasil.teks}
            </Typography>
          )}
          {tanpaLokasi && <Typography variant="body2" color="text.secondary">{tanpaLokasi}</Typography>}
        </Box>
      </Box>
    </PageContainer>
  );
};

export default PresensiHariIni;
