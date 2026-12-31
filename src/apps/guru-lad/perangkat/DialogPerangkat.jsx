import PropTypes from 'prop-types';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import IsiPratinjau from './IsiPratinjau';
import DaftarSasaran from './DaftarSasaran';
import KonfirmasiGanti from './KonfirmasiGanti';
import DokumenAsli from './DokumenAsli';
import {
  TEKS_LAIN, ambangDokumen, barisAmbang, barisSasaran, daftarGanti, daftarPeringatan, halanganTerapkan, perluRevisi,
  sasaranTerpilih, tawarkanAmbang, tawarkanTerapkan, urlWordAsli,
} from './perangkat';

const LABEL_ULANG = { sama: 'Coba lagi', bawaan: 'Muat ulang pratinjau' };

/** Dialog pratinjau perangkat ajar satu kelas. Seluruh keadaannya milik pemanggil. */
export default function DialogPerangkat({
  buka, kelasId, kelas, keadaan, mengunduh, onBukaWord, onTutup, onPilihBerkas, onCobaLagi, onIsiManual,
  onCentangSasaran, onDiperiksa, onRevisi, onPakaiAmbang, onTerapkan, onSetujuGanti, onBatalGanti, onUlangKirim, onTutupCatatan,
}) {
  const {
    memuat, data, galatBaca, jeda, pilih, diperiksa, revisi, pakaiAmbang, konfirmasi, sibuk, catatan, tertunda, buntu, galatWord,
  } = keadaan;
  const tampilTerapkan = !memuat && tawarkanTerapkan(data);
  const halangan = tampilTerapkan && !tertunda && !buntu ? halanganTerapkan(data, kelasId, keadaan) : null;
  const labelUlang = tertunda?.belumPasti ? 'Kirim ulang' : 'Coba lagi';
  // Terapkan selalu terlihat di kaki dialog, jadi bila ada pernyataan, ini diletakkan di atas centangnya.
  const dokumenAsli = !memuat && data?.isi ? (
    <DokumenAsli
      teksLain={daftarPeringatan(data.peringatan).filter((p) => p.kode === TEKS_LAIN)}
      bisaDibuka={Boolean(urlWordAsli(data.sumber))}
      mengunduh={mengunduh}
      galat={galatWord}
      onBuka={onBukaWord}
    />
  ) : null;
  return (
    <Dialog
      open={buka}
      onClose={sibuk ? undefined : onTutup}
      maxWidth="md"
      fullWidth
      aria-labelledby="judul-perangkat"
      PaperProps={{ sx: { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: '100%' } } }}
    >
      <DialogTitle id="judul-perangkat" sx={{ overflowWrap: 'anywhere' }}>{`Gunakan perangkat ajar untuk ${kelas.nama_kelas} · ${kelas.mapel}`}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          {catatan && (
            <AlertOtomatis
              severity={catatan.severity}
              durasi={0}
              tombolTutup
              pemicu={catatan}
              onTutup={onTutupCatatan}
              sx={{ '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }}
            >
              <Typography sx={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{catatan.teks}</Typography>
              {catatan.rincian.length > 0 && (
                <Box component="ul" tabIndex={0} aria-label="Kelas yang bermasalah" sx={{ m: 0, mt: 0.5, pl: 2.5, maxHeight: 160, overflowY: 'auto' }}>
                  {catatan.rincian.map((r) => <li key={r}>{r}</li>)}
                </Box>
              )}
              {jeda && tertunda && <Typography sx={{ fontSize: 14, mt: 0.5 }}>{`${labelUlang} dapat dipilih dalam ${jeda.detik} detik.`}</Typography>}
            </AlertOtomatis>
          )}
          {buntu && (
            <Box>
              <Button variant="outlined" onClick={onIsiManual} sx={{ minHeight: 40, textTransform: 'none' }}>Isi struktur manual</Button>
            </Box>
          )}
          {memuat && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} role="status">
              <CircularProgress size={20} />
              <Typography sx={{ fontSize: 14 }}>Membaca perangkat ajar.</Typography>
            </Box>
          )}
          {!memuat && galatBaca && (
            <Alert
              severity={galatBaca.severity}
              action={galatBaca.ulang
                ? (
                  <Button color="inherit" disabled={Boolean(jeda)} onClick={onCobaLagi} sx={{ whiteSpace: 'nowrap' }}>
                    {LABEL_ULANG[galatBaca.ulang]}
                  </Button>
                )
                : undefined}
            >
              {jeda ? `${galatBaca.teks} Coba lagi dapat dipilih dalam ${jeda.detik} detik.` : galatBaca.teks}
            </Alert>
          )}
          {!memuat && data && (
            <IsiPratinjau data={data} nonaktif={sibuk} berkasTerkunci={Boolean(tertunda)} onPilihBerkas={onPilihBerkas} onIsiManual={onIsiManual} />
          )}
          {tampilTerapkan && (
            <DaftarSasaran
              baris={barisSasaran(data, kelasId, pilih, pakaiAmbang)}
              ambang={tawarkanAmbang(data) ? { baru: ambangDokumen(data), baris: barisAmbang(data) } : null}
              pakaiAmbang={pakaiAmbang}
              onPakaiAmbang={onPakaiAmbang}
              diperiksa={diperiksa}
              perluRevisi={perluRevisi(data)}
              revisi={revisi}
              nonaktif={sibuk || Boolean(tertunda)}
              sebelumPernyataan={dokumenAsli}
              onCentang={onCentangSasaran}
              onDiperiksa={onDiperiksa}
              onRevisi={onRevisi}
            />
          )}
          {!tampilTerapkan && dokumenAsli}
          {halangan && <Typography id="halangan-terapkan" sx={{ fontSize: 14 }}>{halangan}</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: { xs: 2, sm: 3 } }}>
        <Button onClick={onTutup} disabled={sibuk}>Tutup</Button>
        {tertunda && (
          <Button variant="contained" onClick={onUlangKirim} disabled={Boolean(jeda)}>{labelUlang}</Button>
        )}
        {tampilTerapkan && !tertunda && (
          <Button variant="contained" onClick={onTerapkan} disabled={sibuk || buntu || Boolean(halangan)} aria-describedby={halangan ? 'halangan-terapkan' : undefined}>
            {sibuk ? 'Menerapkan' : 'Terapkan'}
          </Button>
        )}
      </DialogActions>
      {tampilTerapkan && (
        <KonfirmasiGanti
          buka={konfirmasi}
          daftar={daftarGanti(data, sasaranTerpilih(data, kelasId, pilih), pakaiAmbang)}
          onSetuju={onSetujuGanti}
          onBatal={onBatalGanti}
        />
      )}
    </Dialog>
  );
}

DialogPerangkat.propTypes = {
  buka: PropTypes.bool.isRequired,
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  keadaan: PropTypes.object.isRequired,
  mengunduh: PropTypes.bool.isRequired,
  onBukaWord: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onPilihBerkas: PropTypes.func.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
  onIsiManual: PropTypes.func.isRequired,
  onCentangSasaran: PropTypes.func.isRequired,
  onDiperiksa: PropTypes.func.isRequired,
  onRevisi: PropTypes.func.isRequired,
  onPakaiAmbang: PropTypes.func.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  onSetujuGanti: PropTypes.func.isRequired,
  onBatalGanti: PropTypes.func.isRequired,
  onUlangKirim: PropTypes.func.isRequired,
  onTutupCatatan: PropTypes.func.isRequired,
};
