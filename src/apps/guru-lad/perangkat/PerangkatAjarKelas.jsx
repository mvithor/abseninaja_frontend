import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { bacaPerangkatAjar } from '../api';
import DialogPerangkat from './DialogPerangkat';
import { perangkatTersedia } from './perangkat';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

const AWAL = Object.freeze({
  id: null, buka: false, memuat: false, data: null,
});

/**
 * "Gunakan perangkat ajar" pada satu kelas dari Abseninaja (28.4). GET pratinjau mengurai berkas di server, jadi hanya
 * dikirim oleh tindakan guru: tidak oleh render, fokus jendela, atau pemuatan ulang data kelas.
 *
 * `tampil`: tombolnya ditampilkan (tab Struktur, atau kelas yang strukturnya masih kosong).
 */
export default function PerangkatAjarKelas({
  kelasId, kelas, kemampuan, tampil,
}) {
  // Seluruh keadaan menempel pada kelas yang dibuka (`id`): kelas lain mulai dari awal.
  const [status, setStatus] = useState({ ...AWAL, id: kelasId });
  const s = status.id === kelasId ? status : { ...AWAL, id: kelasId };
  const ubah = (id, perubahan) => setStatus((lama) => (lama.id === id ? { ...lama, ...perubahan } : lama));
  /** Permintaan GET yang jawabannya sedang ditunggu layar. */
  const diminta = useRef(null);

  useEffect(() => {
    setStatus((lama) => (lama.id === kelasId ? lama : { ...AWAL, id: kelasId }));
  }, [kelasId]);

  if (!perangkatTersedia(kelas, kemampuan)) return null;

  const muat = (versiId) => {
    const id = kelasId;
    const permintaan = { id, versiId, sesi: sesi() };
    diminta.current = permintaan;
    ubah(id, { memuat: true, data: null });
    bacaPerangkatAjar(id, versiId).then((data) => ubah(id, { memuat: false, data }), () => ubah(id, { memuat: false }));
  };

  const buka = () => {
    // Ref, bukan state: dua ketukan sebelum render ulang tetap satu permintaan.
    if (diminta.current?.id === kelasId) return;
    ubah(kelasId, { buka: true });
    muat(null);
  };
  const tutup = () => {
    diminta.current = null;
    ubah(kelasId, { ...AWAL });
  };

  if (!tampil && !s.buka) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={buka} sx={{ minHeight: 40, textTransform: 'none', width: { xs: '100%', sm: 'auto' } }}>
          Gunakan perangkat ajar
        </Button>
      </Box>
      <DialogPerangkat buka={s.buka} kelas={kelas} keadaan={s} onTutup={tutup} />
    </Box>
  );
}

PerangkatAjarKelas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  kemampuan: PropTypes.arrayOf(PropTypes.string),
  tampil: PropTypes.bool.isRequired,
};
