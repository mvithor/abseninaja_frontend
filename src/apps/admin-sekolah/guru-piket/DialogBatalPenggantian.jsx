// Konfirmasi pembatalan penggantian; alasan opsional.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { batalkanPenggantian } from './api.js';
import { MAKS_ALASAN, kelasBesertaJam, rentangJam } from './aturan.js';
import { DialogPengganti, Label } from './bagianDialog.jsx';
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
    <DialogPengganti
      judul="Batalkan penggantian?"
      sub={formatTanggal(sasaran.tanggal)}
      tombol="Ya, batalkan"
      teksBatal="Kembali"
      bahaya
      kirim={kirim}
      onKirim={() => kirim.kirim({ kelompokId: sasaran.kelompok_id, alasan })}
      onTutup={onTutup}
    >
      <p className="gg-pt">
        {`${sasaran.pengganti?.nama || '-'} tidak lagi menggantikan ${sasaran.guru_asal?.nama || '-'} di ${kelasBesertaJam(sasaran) ?? `${sasaran.kelas || '-'}, ${rentangJam(sasaran)}`}.`}
      </p>
      <div className="gg-f">
        <Label untuk="piket-alasan-batal" teks="Alasan pembatalan (opsional)"><span className="gg-n">{alasan.length}/{MAKS_ALASAN}</span></Label>
        <textarea
          id="piket-alasan-batal"
          rows={2}
          maxLength={MAKS_ALASAN}
          value={alasan}
          onChange={(e) => { kirim.hapusGalat(); setAlasan(e.target.value); }}
        />
      </div>
    </DialogPengganti>
  );
};

DialogBatalPenggantian.propTypes = {
  sasaran: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

export default DialogBatalPenggantian;
