// Dialog koreksi presensi oleh kepala sekolah. Jam diisi sebagai jam dinding sekolah dan dikirim sebagai timestamp
// dengan offset zona sekolah. Server tetap memutuskan (400 WAKTU_KOREKSI_TIDAK_SAH, 404 TIDAK_DITEMUKAN, 409
// SEBELUM_PRESENSI_MULAI): `msg`-nya ditampilkan di dalam dialog, kecuali galat batas tanggal yang sudah tampil sebagai
// teks bantu di bawah Tanggal. Tombol terkunci selama mengirim.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import 'src/apps/kepala-sekolah/desain/dasar.css';
import 'src/apps/kepala-sekolah/desain/kx.css';
import { bacaGalat, kirimKoreksi, pesanGalatTulis } from '../apiPresensiPegawai';
import { batasKoreksi, pesanBatasKoreksi, tampilkanGalatServerKoreksi } from '../presensiMulai';
import useJedaTombol from '../useJedaTombol';
import { PANJANG_ALASAN_KOREKSI, hariIniDiZona, validasiAlasan, validasiKoreksi } from '../aturanPresensi';

/** Label isian rancangan: 13 px tebal. */
const LABEL = { fontSize: 13, fontWeight: 600 };

const DialogKoreksi = ({
  buka, nama, pegawaiId, zona, awal, presensiMulai, onTutup, onBerhasil,
}) => {
  const queryClient = useQueryClient();
  const hariIni = hariIniDiZona(zona);
  const [tanggal, setTanggal] = useState(awal?.tanggal ?? hariIni);
  const [masuk, setMasuk] = useState(awal?.masuk ?? '');
  const [pulang, setPulang] = useState(awal?.pulang ?? '');
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const [kodeGalat, setKodeGalat] = useState(null);
  const sedangKirim = useRef(false);
  const petakGalat = useRef(null);
  const petakTanggal = useRef(null);
  const { sisaDetik, mulaiJeda } = useJedaTombol();
  const hitung = validasiAlasan(alasan).jumlah;
  const batas = batasKoreksi(presensiMulai, hariIni);
  // Tampil langsung saat mengetik, tidak menunggu Simpan: pemilih menandai isiannya tanpa menyebut tanggal batas.
  const pesanBatas = pesanBatasKoreksi(presensiMulai, tanggal, hariIni);
  const tampilGalat = Boolean(galatServer) && tampilkanGalatServerKoreksi(kodeGalat, pesanBatas);

  // Alert ada di dasar isi yang bergulir: pada layar sempit dialog bisa sedang tergulir ke atas saat Simpan ditekan.
  useEffect(() => {
    if (tampilGalat) petakGalat.current?.scrollIntoView?.({ block: 'nearest' });
  }, [tampilGalat, galatServer]);

  // Alert 409 batas tanggal disembunyikan karena teks bantu di bawah Tanggal sudah menjelaskannya: gulirkan ke sana
  // supaya penjelasan pengganti terlihat (layar sempit), lalu lepaskan galat lama agar tidak bangkit lagi bila tanggal dibetulkan.
  useEffect(() => {
    if (!galatServer || tampilkanGalatServerKoreksi(kodeGalat, pesanBatas)) return;
    petakTanggal.current?.scrollIntoView?.({ block: 'nearest' });
    setGalatServer('');
    setKodeGalat(null);
  }, [galatServer, kodeGalat, pesanBatas]);

  const mutasi = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: (badan) => kirimKoreksi(axiosInstance, badan),
    onSuccess: (hasil) => {
      // Server menyarankan memuat ulang riwayat agar lapisan izin ikut tampil; rekap ikut dimuat ulang.
      queryClient.invalidateQueries({ queryKey: ['kehadiran-pegawai'] });
      onBerhasil(hasil);
    },
    onError: (err) => {
      const info = bacaGalat(err);
      setGalatServer(pesanGalatTulis(info));
      setKodeGalat(info.kode ?? null);
      if (info.jedaMs) mulaiJeda(info.jedaMs);
      // Batas di layar basi bila server menolaknya: rekap dimuat ulang.
      if (info.hasilTidakPasti || info.kode === 'SEBELUM_PRESENSI_MULAI') {
        queryClient.invalidateQueries({ queryKey: ['kehadiran-pegawai'] });
      }
    },
    onSettled: () => { sedangKirim.current = false; },
  });
  const mengirim = mutasi.isPending;

  const simpan = () => {
    if (sedangKirim.current || mengirim || sisaDetik > 0) return;
    setGalatServer('');
    setKodeGalat(null);
    const hasil = validasiKoreksi({ pegawaiId, tanggal, masuk, pulang, alasan, presensiMulai }, zona);
    setGalat(hasil.galat);
    if (!hasil.badan) return;
    sedangKirim.current = true;
    mutasi.mutate(hasil.badan);
  };

  const tutup = () => { if (!mengirim) onTutup(); };

  return (
    <Dialog open={buka} onClose={tutup} fullWidth maxWidth="sm" aria-labelledby="judul-koreksi" scroll="paper">
      <DialogTitle id="judul-koreksi" sx={{ pb: 0.5 }}>Koreksi presensi</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{nama}</Typography>

        <Box ref={petakTanggal} id="blok-koreksi-tanggal">
          <CustomFormLabel htmlFor="koreksi-tanggal" sx={{ mt: 2, ...LABEL }}>Tanggal</CustomFormLabel>
          <IsianTanggalString
            id="koreksi-tanggal"
            nilai={tanggal}
            onChange={(v) => {
              setTanggal(v);
              setGalat((g) => ({ ...g, tanggal: undefined }));
              // Galat server dari tanggal sebelumnya tidak berlaku lagi untuk tanggal baru.
              setGalatServer('');
              setKodeGalat(null);
            }}
            minDate={batas ? ymdKeTanggal(batas) : undefined}
            maxDate={ymdKeTanggal(hariIni)}
            disabled={mengirim}
            error={Boolean(pesanBatas ?? galat.tanggal)}
            helperText={pesanBatas ?? galat.tanggal}
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
          <Box>
            <CustomFormLabel htmlFor="koreksi-masuk" sx={{ ...LABEL }}>Jam masuk</CustomFormLabel>
            <PemilihJam
              id="koreksi-masuk"
              value={hmKeTanggal(masuk)}
              onChange={(d) => setMasuk(jamKeHM(d) ?? '')}
              disabled={mengirim}
              error={Boolean(galat.masuk)}
              helperText={galat.masuk}
            />
          </Box>
          <Box>
            <CustomFormLabel htmlFor="koreksi-pulang" sx={{ ...LABEL }}>Jam pulang (opsional)</CustomFormLabel>
            <PemilihJam
              id="koreksi-pulang"
              value={hmKeTanggal(pulang)}
              onChange={(d) => setPulang(jamKeHM(d) ?? '')}
              disabled={mengirim}
              error={Boolean(galat.pulang)}
              helperText={galat.pulang}
              slotProps={{ field: { clearable: true, onClear: () => setPulang('') } }}
            />
          </Box>
        </Box>
        <FormHelperText sx={{ mt: 0.5 }}>Jam dibaca menurut zona waktu sekolah.</FormHelperText>

        <CustomFormLabel htmlFor="koreksi-alasan" sx={{ ...LABEL }}>Alasan koreksi</CustomFormLabel>
        <CustomTextField
          id="koreksi-alasan"
          placeholder="Contoh: mesin presensi gangguan, pegawai sudah hadir"
          fullWidth
          multiline
          minRows={3}
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          disabled={mengirim}
          error={Boolean(galat.alasan)}
          helperText={galat.alasan ?? `${hitung} dari ${PANJANG_ALASAN_KOREKSI.maks} karakter (minimal ${PANJANG_ALASAN_KOREKSI.min})`}
          slotProps={{ formHelperText: { sx: { textAlign: 'right' } } }}
        />

        <div className="kp" style={{ ...VARIABEL, marginTop: 16 }}><div className="kx-nt"><Ikon nama="info" /><span>Koreksi dicatat dan pegawai diberi tahu.</span></div></div>
        <Box ref={petakGalat} role="alert" aria-live="assertive">
          {tampilGalat && <Alert severity="error" sx={{ mt: 2 }}>{galatServer}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button variant="text" color="inherit" onClick={tutup} disabled={mengirim} sx={{ minHeight: 44 }}>
          Batal
        </Button>
        <Button
          variant="contained"
          onClick={simpan}
          disabled={mengirim || sisaDetik > 0}
          aria-disabled={mengirim || sisaDetik > 0}
          startIcon={mengirim ? <CircularProgress size={18} color="inherit" aria-hidden="true" /> : null}
          sx={{ minHeight: 44 }}
        >
          {mengirim ? 'Menyimpan...' : (sisaDetik > 0 ? `Coba lagi dalam ${sisaDetik} detik` : 'Simpan koreksi')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogKoreksi.propTypes = {
  buka: PropTypes.bool.isRequired,
  nama: PropTypes.string,
  pegawaiId: PropTypes.number,
  zona: PropTypes.string.isRequired,
  awal: PropTypes.shape({ tanggal: PropTypes.string, masuk: PropTypes.string, pulang: PropTypes.string }),
  presensiMulai: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogKoreksi;
