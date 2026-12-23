// Konfirmasi pembatalan penggantian; alasan opsional.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Box } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { Bidang } from '../dasbor/umum/Isian.jsx';
import { isianKotak } from '../dasbor/umum/rancangan.js';
import { batalkanPenggantian } from './api.js';
import { MAKS_ALASAN } from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import muatUlangPenggantian from './muatUlangPenggantian.js';
import useKirim from './useKirim.js';

const DialogBatalPenggantian = ({ sasaran, onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const queryClient = useQueryClient();
  const [alasan, setAlasan] = useState('');
  const kirim = useKirim({
    kirim: (badan) => batalkanPenggantian(axiosInstance, badan),
    muatUlang: (berhasil) => muatUlangPenggantian(queryClient, userId, berhasil),
    berhasil: () => onBerhasil(),
  });

  return (
    <DialogKirim
      judul="Batalkan penggantian?"
      keterangan={`${sasaran.pengganti?.nama || '-'} tidak lagi menggantikan ${sasaran.guru_asal?.nama || '-'} di ${sasaran.kelas || '-'}, ${formatTanggal(sasaran.tanggal)}.`}
      tombol="Ya, batalkan"
      teksBatal="Kembali"
      kirim={kirim}
      onKirim={() => kirim.kirim({ kelompokId: sasaran.kelompok_id, alasan })}
      onTutup={onTutup}
    >
      <Box inert={kirim.mengirim}>
        <Bidang label="Alasan pembatalan (opsional)" untuk="piket-alasan-batal" penghitung={`${alasan.length}/${MAKS_ALASAN}`}>
          <Box
            component="textarea"
            id="piket-alasan-batal"
            maxLength={MAKS_ALASAN}
            value={alasan}
            onChange={(e) => { kirim.hapusGalat(); setAlasan(e.target.value); }}
            sx={(t) => ({ ...isianKotak(t), display: 'inline-block', p: '10px 14px', minHeight: 80, resize: 'vertical' })}
          />
        </Bidang>
      </Box>
    </DialogKirim>
  );
};

DialogBatalPenggantian.propTypes = {
  sasaran: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

export default DialogBatalPenggantian;
