// Blok "Pengumuman sekolah" di dasbor admin (hal 7.4 / 10). Tanpa prop: dipasang di kolom kanan dasbor.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Button, ButtonBase, Card, IconButton, Paper, Skeleton, Snackbar, Typography, useTheme,
} from '@mui/material';
import { IconCheck, IconX } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { MEDIA } from '../../../theme/admin/token.js';
import { PESAN_BELUM_TERSEDIA, buatPenyimpanKunciKirim, formatWaktu, keteranganStatus, petaGalat } from './aturan.js';
import { JUMLAH_TERBARU, opsiDaftar } from './api.js';
import DialogBuatPengumuman from './DialogBuatPengumuman.jsx';
import DialogRincianPengumuman from './DialogRincianPengumuman.jsx';
import { IkonStatus } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';

export const CATATAN_PENYEBARAN = 'Pengumuman disebar ke aplikasi wali murid, murid, dan guru.';
const PONSEL = `@media ${MEDIA.ponsel}`;

const KartuPengumuman = () => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const zona = useSchoolTimezone();
  // Hidup selama kartu terpasang: dialog yang ditutup lalu dibuka lagi tetap memakai kunci yang sama untuk isian sama.
  const [penyimpanKunci] = useState(() => buatPenyimpanKunciKirim());
  const [buat, setBuat] = useState({ buka: false, urut: 0 });
  const [rincian, setRincian] = useState({ buka: false, id: null, cakupan: '', urut: 0 });
  const [toast, setToast] = useState({ buka: false, judul: '', keterangan: '' });

  const daftar = useQuery(opsiDaftar(axiosInstance));
  const galat = daftar.isError ? petaGalat(daftar.error) : null;
  const belumTersedia = Boolean(galat?.belumTersedia);
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint memang tidak ada.
  const butir = belumTersedia ? null : daftar.data?.slice(0, JUMLAH_TERBARU);

  const tutupToast = (_e, alasan) => { if (alasan !== 'clickaway') setToast((lama) => ({ ...lama, buka: false })); };
  const berhasilKirim = (badan) => {
    setBuat((lama) => ({ ...lama, buka: false }));
    setToast({
      buka: true,
      judul: badan.jadwal_kirim_at ? 'Pengumuman dijadwalkan' : 'Pengumuman dikirim',
      keterangan: badan.jadwal_kirim_at ? `${badan.judul}. Dikirim ${formatWaktu(badan.jadwal_kirim_at, zona)}.` : badan.judul,
    });
  };

  let isi;
  if (butir) {
    isi = butir.length === 0 ? (
      <Typography variant="body2" color="textSecondary" sx={{ py: 2 }}>Belum ada pengumuman. Mulai lewat tombol Buat pengumuman.</Typography>
    ) : (
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {butir.map((p, i) => (
          // CSS global membulatkan setiap .MuiBox-root: tanpa borderRadius 0 garis pemisah ikut melengkung.
          <Box component="li" key={p.id} sx={{ borderTop: i ? `1px solid ${w.garis}` : 0, borderRadius: 0 }}>
            <ButtonBase
              onClick={() => setRincian((lama) => ({ buka: true, id: p.id, cakupan: p.cakupan, urut: lama.urut + 1 }))}
              aria-haspopup="dialog"
              sx={{
                display: 'block', width: '100%', textAlign: 'left', py: 1.5, borderRadius: '6px', fontFamily: 'inherit',
                overflowWrap: 'anywhere', '&:hover': { backgroundColor: w.kabut },
              }}
            >
              <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>{p.judul}</Typography>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                <IkonStatus status={p.status} />
                <Typography variant="body2" component="span" color="textSecondary">{keteranganStatus(p, zona)}</Typography>
              </Box>
            </ButtonBase>
          </Box>
        ))}
      </Box>
    );
  } else if (belumTersedia) {
    isi = <Typography variant="body2" color="textSecondary" sx={{ py: 2 }}>{PESAN_BELUM_TERSEDIA}</Typography>;
  } else if (galat) {
    isi = (
      <Box role="alert" sx={{ py: 1.5 }}>
        <Typography variant="body2" color="textSecondary">{galat.pesan}</Typography>
        <Button size="small" variant="text" onClick={() => daftar.refetch()} sx={{ ...AREA_SENTUH, mt: 0.5 }}>Coba lagi</Button>
      </Box>
    );
  } else {
    isi = (
      <Box role="status" aria-busy="true" aria-label="Memuat pengumuman" sx={{ py: 0.5 }}>
        {[0, 1, 2].map((n) => (
          <Box key={n} sx={{ py: 1 }}>
            <Skeleton variant="text" width="70%" animation={theme.admin.kurangiGerak ? false : 'pulse'} />
            <Skeleton variant="text" width="90%" animation={theme.admin.kurangiGerak ? false : 'pulse'} />
          </Box>
        ))}
      </Box>
    );
  }

  return (
    <Card component="section" aria-labelledby="pgm-judul-kartu" sx={{ [PONSEL]: { padding: '16px' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
        {/* Judul kartu kolom kanan pada gambar hal 1 dan 10: 15px, tinta-500. */}
        <Typography id="pgm-judul-kartu" variant="h6" component="h2" sx={{ color: w.tinta500 }}>Pengumuman sekolah</Typography>
        <Button
          variant="outlined"
          color="primary"
          size="small"
          aria-haspopup="dialog"
          disabled={belumTersedia || (daftar.isPending && !butir)}
          onClick={() => setBuat((lama) => ({ buka: true, urut: lama.urut + 1 }))}
          sx={AREA_SENTUH}
        >
          Buat pengumuman
        </Button>
      </Box>

      {isi}

      <Typography variant="body2" component="p" color="textSecondary" sx={{ borderTop: `1px solid ${w.garis}`, pt: 1.5, mt: 0.5 }}>
        {CATATAN_PENYEBARAN}
      </Typography>

      {buat.urut > 0 && (
        <DialogBuatPengumuman
          key={`buat-${buat.urut}`}
          open={buat.buka}
          onClose={() => setBuat((lama) => ({ ...lama, buka: false }))}
          penyimpanKunci={penyimpanKunci}
          onBerhasil={berhasilKirim}
        />
      )}
      {rincian.urut > 0 && (
        <DialogRincianPengumuman
          key={`rinci-${rincian.urut}`}
          id={rincian.id}
          cakupanAwal={rincian.cakupan}
          open={rincian.buka}
          onClose={() => setRincian((lama) => ({ ...lama, buka: false }))}
        />
      )}

      <Snackbar
        open={toast.buka}
        autoHideDuration={6000}
        onClose={tutupToast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transitionDuration={theme.admin.kurangiGerak ? 0 : undefined}
        sx={{ [PONSEL]: { left: 6, right: 6, bottom: 'calc(6px + env(safe-area-inset-bottom, 0px))' } }}
      >
        <Paper
          role="status"
          sx={{
            display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2, width: 392, maxWidth: '100%',
            borderRadius: '12px', boxShadow: theme.admin.bayanganMenu, [PONSEL]: { width: '100%' },
          }}
        >
          <Box sx={{ color: w.aktifIkon, display: 'inline-flex', mt: '2px' }}><IconCheck size={18} stroke={1.6} aria-hidden="true" /></Box>
          <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2" component="p">{toast.judul}</Typography>
            <Typography variant="body2" color="textSecondary">{toast.keterangan}</Typography>
          </Box>
          <IconButton aria-label="Tutup" onClick={tutupToast} sx={{ width: 44, height: 44, m: -1 }}><IconX size={16} stroke={1.6} aria-hidden="true" /></IconButton>
        </Paper>
      </Snackbar>
    </Card>
  );
};

export default KartuPengumuman;
