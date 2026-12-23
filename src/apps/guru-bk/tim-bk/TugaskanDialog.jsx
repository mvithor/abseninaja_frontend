import { useState } from 'react';
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown';
import { Galat } from '../../admin-sekolah/dasbor/umum/Isian';
import { useToken } from '../tampilan/tokenBk';
import DialogTim from './DialogTim';
import { Isian, Petunjuk } from './IsianTim';
import { namaPendek } from './timUtil';

/** Menugaskan satu kelas yang belum punya guru BK. Pengirimannya lewat `onTugaskan` (pindah-kelas bersyarat). */
const TugaskanDialog = ({ kelas, anggota, sibuk = false, onClose, onTugaskan }) => {
  const t = useToken();
  const [anggotaId, setAnggotaId] = useState('');
  const [galat, setGalat] = useState('');
  const aktif = anggota.filter((a) => a.aktif);
  const dipilih = aktif.find((a) => a.id === anggotaId);

  return (
    <DialogTim
      judul={`Tugaskan ${kelas.nama}`}
      keterangan={`${kelas.jumlah_siswa ?? 0} murid belum punya guru BK.`}
      labelUtama="Tugaskan"
      onUtama={() => (dipilih ? onTugaskan(dipilih.id) : setGalat('Pilih guru BK.'))}
      onClose={onClose}
      sibuk={sibuk}
    >
      <Isian label="Guru BK">
        <Dropdown
          abaikanPilihUlang
          id="tm-tugaskan"
          label="Guru BK"
          teks={dipilih ? namaPendek(dipilih.pegawai?.nama) : 'Pilih guru BK'}
          fokusAwal
          galat={Boolean(galat)}
          sxTombol={dipilih ? undefined : { color: t.t5 }}
          opsi={aktif.map((a) => ({
            nilai: a.id,
            teks: namaPendek(a.pegawai?.nama),
            kecil: `${a.kelas?.length || 0} kelas · ${a.jumlah_siswa || 0} murid`,
            dipilih: a.id === anggotaId,
          }))}
          onPilih={(v) => {
            setAnggotaId(v);
            setGalat('');
          }}
        />
        <Petunjuk>Kelas ini akan muncul di daftar tanggung jawab guru yang dipilih.</Petunjuk>
        <Galat>{galat}</Galat>
      </Isian>
    </DialogTim>
  );
};

TugaskanDialog.propTypes = {
  kelas: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nama: PropTypes.string, jumlah_siswa: PropTypes.number }).isRequired,
  anggota: PropTypes.array.isRequired,
  sibuk: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onTugaskan: PropTypes.func.isRequired,
};

export default TugaskanDialog;
