// Alasan tolak wajib dipilih; "Lainnya" wajib ditulis. Hasilnya dikirim sebagai `catatan_admin`.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress } from '@mui/material';
import { ALASAN_LAINNYA, ALASAN_TOLAK, CATATAN_MAKS, validasiTolak } from '../sumber/izin.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import { Bidang, Galat, KartuPilih } from '../umum/Isian.jsx';
import { isianKotak } from '../umum/rancangan.js';

/** `sibuk`: sedang dikirim. `jeda`: server meminta menunggu (429); Batal tetap bisa. */
const DialogTolak = ({ butir, sibuk, jeda, galatKirim, onBatal, onKirim }) => {
  const [alasan, setAlasan] = useState('');
  const [tulisan, setTulisan] = useState('');
  const [dicoba, setDicoba] = useState(false);
  const hasil = validasiTolak({ alasan, tulisan });
  const galat = dicoba ? hasil.galat : {};
  const penerima = butir.jenis === 'murid' ? 'wali murid' : 'pegawai';

  const kirim = () => {
    setDicoba(true);
    if (hasil.sah) onKirim(hasil.catatan);
  };

  return (
    <DialogDasbor
      open
      onClose={onBatal}
      sibuk={sibuk}
      judul={`Tolak izin ${butir.nama}`}
      keterangan={`Alasan penolakan dikirim ke ${penerima} lewat aplikasi.`}
      batal={<Button variant="text" disabled={sibuk} onClick={onBatal}>Batal</Button>}
      utama={(
        <Button variant="contained" disabled={sibuk || jeda} onClick={kirim} startIcon={sibuk ? <CircularProgress size={16} color="inherit" /> : null}>
          Tolak izin
        </Button>
      )}
    >
      <Bidang label="Alasan" kelompok aria-describedby={galat.alasan ? 'tolak-galat-alasan' : undefined}>
        {ALASAN_TOLAK.map((pilihan) => (
          <KartuPilih key={pilihan} nama="alasan-tolak" nilai={pilihan} dipilih={alasan === pilihan} onUbah={() => setAlasan(pilihan)}>
            {pilihan}
          </KartuPilih>
        ))}
        <Galat id="tolak-galat-alasan">{galat.alasan}</Galat>
      </Bidang>
      {alasan === ALASAN_LAINNYA && (
        <Bidang label="Tulis alasan" untuk="tolak-tulisan" penghitung={`${tulisan.length}/${CATATAN_MAKS}`}>
          <Box
            component="textarea"
            id="tolak-tulisan"
            autoFocus
            maxLength={CATATAN_MAKS}
            value={tulisan}
            onChange={(e) => setTulisan(e.target.value)}
            aria-invalid={Boolean(galat.tulisan)}
            aria-describedby={galat.tulisan ? 'tolak-galat-tulisan' : undefined}
            sx={(t) => ({ ...isianKotak(t), display: 'inline-block', p: '10px 14px', minHeight: 96, resize: 'vertical' })}
          />
          <Galat id="tolak-galat-tulisan">{galat.tulisan}</Galat>
        </Bidang>
      )}
      <Galat>{galatKirim}</Galat>
      {jeda && <Box role="status" sx={{ mt: '8px' }}>Tombol aktif lagi sebentar lagi.</Box>}
    </DialogDasbor>
  );
};

DialogTolak.propTypes = {
  butir: PropTypes.object.isRequired,
  sibuk: PropTypes.bool.isRequired,
  jeda: PropTypes.bool,
  galatKirim: PropTypes.string,
  onBatal: PropTypes.func.isRequired,
  onKirim: PropTypes.func.isRequired,
};

export default DialogTolak;
