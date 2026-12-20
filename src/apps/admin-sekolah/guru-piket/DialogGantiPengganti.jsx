// Ganti guru pengganti pada satu penggantian. Server membuat kelompok baru; daftar dimuat ulang.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Box } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { gantiPengganti } from './api.js';
import { rentangJam } from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import PilihKandidat from './PilihKandidat.jsx';
import muatUlangPenggantian from './muatUlangPenggantian.js';
import useKirim from './useKirim.js';

const DialogGantiPengganti = ({ sasaran, onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const queryClient = useQueryClient();
  const [pilihan, setPilihan] = useState({ id: '', nama: '' });
  const [sudahCoba, setSudahCoba] = useState(false);
  const kirim = useKirim({
    kirim: (badan) => gantiPengganti(axiosInstance, badan),
    muatUlang: (berhasil) => muatUlangPenggantian(queryClient, userId, berhasil),
    berhasil: (hasil) => onBerhasil(hasil?.pengganti?.nama || pilihan.nama),
  });
  const simpan = () => {
    setSudahCoba(true);
    if (pilihan.id) kirim.kirim({ kelompokId: sasaran.kelompok_id, penggantiId: pilihan.id });
  };

  return (
    <DialogKirim
      judul="Ganti pengganti"
      keterangan={`${sasaran.kelas || '-'} · ${sasaran.mata_pelajaran || '-'}, ${formatTanggal(sasaran.tanggal)}, ${rentangJam(sasaran)}. Pengganti sekarang: ${sasaran.pengganti?.nama || '-'}.`}
      tombol="Simpan pengganti"
      kirim={kirim}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <Box inert={kirim.mengirim}>
        <PilihKandidat
          tanggal={sasaran.tanggal}
          jadwalIds={sasaran.jadwal_ids ?? []}
          nilai={pilihan.id}
          nama={pilihan.nama}
          onPilih={(id, nama) => { kirim.hapusGalat(); setPilihan({ id, nama }); }}
          kecualikan={sasaran.pengganti?.pegawai_id}
          galat={sudahCoba && !pilihan.id ? 'Pilih guru pengganti.' : ''}
        />
      </Box>
    </DialogKirim>
  );
};

DialogGantiPengganti.propTypes = {
  sasaran: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

export default DialogGantiPengganti;
