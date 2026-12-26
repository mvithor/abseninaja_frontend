// Ganti guru pengganti pada satu penggantian. Server membuat kelompok baru; daftar dimuat ulang.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { gantiPengganti } from './api.js';
import { kelasBesertaJam, kelasPenggantian, mapelPenggantian, rentangJam } from './aturan.js';
import { DialogPengganti } from './bagianDialog.jsx';
import PilihKandidat from './PilihKandidat.jsx';
import muatUlangPenggantian from './muatUlangPenggantian.js';
import useKandidat from './useKandidat.js';
import useKirim from './useKirim.js';

const DialogGantiPengganti = ({ sasaran, onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const queryClient = useQueryClient();
  const kandidat = useKandidat({
    tanggal: sasaran.tanggal, jadwalIds: sasaran.jadwal_ids ?? [], kecualikan: sasaran.pengganti?.pegawai_id,
  });
  const [sudahCoba, setSudahCoba] = useState(false);
  const kirim = useKirim({
    kirim: (badan) => gantiPengganti(axiosInstance, badan),
    muatUlang: (berhasil) => muatUlangPenggantian(queryClient, userId, berhasil),
    berhasil: (hasil) => onBerhasil(hasil?.pengganti?.nama || kandidat.terpilih?.nama || '-'),
  });
  const simpan = () => {
    setSudahCoba(true);
    if (kandidat.idSah) kirim.kirim({ kelompokId: sasaran.kelompok_id, penggantiId: kandidat.idSah });
  };

  return (
    <DialogPengganti
      judul="Ganti pengganti"
      sub={formatTanggal(sasaran.tanggal)}
      tombol="Simpan pengganti"
      kirim={kirim}
      tunggu={kandidat.memeriksa}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <div className="gg-subjek">
        <b>{kelasPenggantian(sasaran)}, {mapelPenggantian(sasaran)}</b>
        <small>{`${kelasBesertaJam(sasaran) ?? rentangJam(sasaran)}. Pengganti sekarang ${sasaran.pengganti?.nama || '-'}`}</small>
      </div>
      <PilihKandidat
        kandidat={kandidat}
        tanggal={sasaran.tanggal}
        onPilih={(id) => { kirim.hapusGalat(); kandidat.pilih(id); }}
        galat={sudahCoba && !kandidat.terpilih ? 'Pilih guru pengganti.' : ''}
      />
    </DialogPengganti>
  );
};

DialogGantiPengganti.propTypes = {
  sasaran: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

export default DialogGantiPengganti;
