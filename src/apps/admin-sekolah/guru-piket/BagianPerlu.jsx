// "Perlu pengganti": jam guru yang izin atau sakit yang belum ada penggantinya, dari satu permintaan. Rentangnya ditentukan
// server (hari ini sampai 14 hari ke depan). Server lama menjawab 404: bagian ini tidak digambar sama sekali.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { ButtonBase } from '@mui/material';
import { IconUserCheck } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import Kartu from '../dasbor/umum/Kartu.jsx';
import { tombolKecil } from '../dasbor/umum/rancangan.js';
import { adalahBelumTersedia } from '../dasbor/sumber/muat.js';
import { opsiPerlu } from './api.js';
import { rentangJam, teksKosongPerlu, urutkanPenggantian } from './aturan.js';
import { IsiDaftar } from './BingkaiDaftar.jsx';
import DaftarResponsif from './DaftarResponsif.jsx';
import { KOLOM_PERLU } from './kolomPenggantian.jsx';
import PenggantiTidakTersedia from './PenggantiTidakTersedia.jsx';

const BagianPerlu = ({ onPilih, aksiGanti, lewat }) => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const kueri = useQuery(opsiPerlu(axiosInstance, userId, sekolahId));
  if (adalahBelumTersedia(kueri.data)) return null;

  const aksi = (p) => (lewat(p) ? null : (
    <ButtonBase
      aria-haspopup="dialog"
      aria-label={`Pilih pengganti untuk ${p.guru_asal?.nama || '-'} di ${p.kelas || '-'}, ${formatTanggal(p.tanggal)}, ${rentangJam(p)}`}
      onClick={() => onPilih(p)}
      sx={tombolKecil(false)}
    >
      Pilih pengganti
    </ButtonBase>
  ));

  return (
    <Kartu judul="Perlu pengganti" idJudul="piket-judul-perlu">
      {kueri.data?.dari && kueri.data?.sampai && (
        <PenggantiTidakTersedia dari={kueri.data.dari} sampai={kueri.data.sampai} aksi={aksiGanti} />
      )}
      <IsiDaftar
        kueri={{ data: kueri.data?.baris, error: kueri.error, refetch: kueri.refetch }}
        kosong={{ ikon: IconUserCheck, ...teksKosongPerlu(kueri.data?.alasanKosong) }}
      >
        {(data) => (
          <DaftarResponsif
            label="Perlu pengganti"
            satuan="baris"
            kolom={KOLOM_PERLU}
            baris={urutkanPenggantian(data)}
            kunci={(p) => `${p.tanggal}:${(p.jadwal_ids ?? []).join()}`}
            aksi={aksi}
          />
        )}
      </IsiDaftar>
    </Kartu>
  );
};

BagianPerlu.propTypes = {
  onPilih: PropTypes.func.isRequired,
  /** Tombol Ganti satu penggantian, atau null; aturannya sama dengan tabel. */
  aksiGanti: PropTypes.func.isRequired,
  /** Benar bila batas menunjuk satu baris sudah lewat. */
  lewat: PropTypes.func.isRequired,
};

export default BagianPerlu;
