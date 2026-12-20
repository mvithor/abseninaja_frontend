// "Guru piket": daftar jadwal piket, tambah, dan cabut.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ButtonBase, Typography } from '@mui/material';
import { IconUserShield } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { tombolKecil } from '../dasbor/umum/rancangan.js';
import { cabutPiket, kunciPiket, opsiPiket } from './api.js';
import { teksJadwalPiket, urutkanPiket } from './aturan.js';
import BingkaiDaftar, { IsiDaftar } from './BingkaiDaftar.jsx';
import DaftarResponsif from './DaftarResponsif.jsx';
import DialogKirim from './DialogKirim.jsx';
import DialogTambahPiket from './DialogTambahPiket.jsx';
import useKirim from './useKirim.js';

const DialogCabut = ({ sasaran, userId, onTutup, onBerhasil }) => {
  const queryClient = useQueryClient();
  const kirim = useKirim({
    kirim: (id) => cabutPiket(axiosInstance, id),
    muatUlang: () => queryClient.invalidateQueries({ queryKey: kunciPiket(userId) }),
    berhasil: onBerhasil,
  });
  return (
    <DialogKirim
      judul="Cabut jadwal piket?"
      keterangan={`Jadwal piket ${sasaran.nama || '-'} (${teksJadwalPiket(sasaran)}) akan dihapus.`}
      tombol="Ya, cabut"
      kirim={kirim}
      onKirim={() => kirim.kirim(sasaran.id)}
      onTutup={onTutup}
    />
  );
};
DialogCabut.propTypes = {
  sasaran: PropTypes.object.isRequired, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

const IsiHalaman = () => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const toast = useToast();
  const [tambah, setTambah] = useState(false);
  const [sasaran, setSasaran] = useState(null);
  const kueri = useQuery(opsiPiket(axiosInstance, userId));

  const kolom = [
    {
      judul: 'Guru',
      lebar: '32%',
      isi: (p) => <Typography variant="subtitle2" component="p">{p.nama || '-'}</Typography>,
    },
    {
      judul: 'Jadwal',
      isi: (p) => (
        <>
          <Typography variant="body2">{teksJadwalPiket(p)}</Typography>
          {p.tanggal && p.tanggal < hariIni && <Typography variant="caption" color="textSecondary">Sudah lewat</Typography>}
        </>
      ),
    },
    { judul: 'Catatan', isi: (p) => <Typography variant="body2">{p.catatan || '-'}</Typography> },
  ];

  return (
    <BingkaiDaftar
      judul="Guru piket"
      keterangan="Guru yang bertugas piket, setiap minggu atau pada satu tanggal."
      tombol="Tambah jadwal piket"
      onTombol={() => setTambah(true)}
      judulKartu="Jadwal piket"
      idJudul="piket-judul-jadwal"
    >
      <IsiDaftar
        kueri={kueri}
        kosong={{ ikon: IconUserShield, judul: 'Belum ada jadwal piket', keterangan: 'Tambahkan guru piket per hari atau per tanggal.' }}
      >
        {(data) => (
          <DaftarResponsif
            label="Daftar jadwal piket"
            satuan="jadwal"
            kolom={kolom}
            baris={urutkanPiket(data)}
            kunci={(p) => p.id}
            aksi={(p) => (
              <ButtonBase
                aria-haspopup="dialog"
                aria-label={`Cabut jadwal piket ${p.nama || ''}, ${teksJadwalPiket(p)}`}
                onClick={() => setSasaran(p)}
                sx={tombolKecil(false)}
              >
                Cabut
              </ButtonBase>
            )}
          />
        )}
      </IsiDaftar>

      {tambah && (
        <DialogTambahPiket
          onTutup={() => setTambah(false)}
          onBerhasil={(nama) => {
            setTambah(false);
            toast({ judul: 'Jadwal piket ditambahkan', teks: nama });
          }}
        />
      )}
      {sasaran && (
        <DialogCabut
          sasaran={sasaran}
          userId={userId}
          onTutup={() => setSasaran(null)}
          onBerhasil={() => {
            toast({ judul: 'Jadwal piket dicabut', teks: sasaran.nama || '' });
            setSasaran(null);
          }}
        />
      )}
    </BingkaiDaftar>
  );
};

const HalamanJadwalPiket = () => (
  <PenyediaToast>
    <IsiHalaman />
  </PenyediaToast>
);

export default HalamanJadwalPiket;
