// Blok 6 (hal 9): delapan sesi yang perlu perhatian. Seluruh sesi ada di halaman Sesi Mengajar.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { IconArrowRight, IconCalendar } from '@tabler/icons-react';
import { RUTE_SESI } from '../../../../theme/admin/rute.js';
import { teksSekolahBerikutnya } from '../aturan/keadaan.js';
import { RUTE } from '../aturan/tujuan.js';
import { catatanSesi, pilihSesi, susunSesi } from '../sumber/sesi.js';
import { useHariSekolah, useSesiHariIni } from '../kueri.js';
import Kartu, { IsiKueri } from '../umum/Kartu.jsx';
import Kosong from '../umum/Kosong.jsx';
import useKeadaan from '../useKeadaan.js';
import { AKSI_KARTU } from '../umum/layar.js';
import TabelSesi from './TabelSesi.jsx';

const lihatJadwal = <Button variant="outlined" component={Link} to={RUTE.jadwal}>Lihat jadwal pelajaran</Button>;

/** Jawaban server lebih tahu daripada status penyiapan; tanpa jawaban (mis. semester kosong) dipakai keadaan dasbor. */
const tanpaJadwal = (keadaan, meta) => (meta ? meta.keadaan === 'belum_ada_jadwal' : keadaan.belumAdaJadwal);

/** Blok kosong sesi: hari libur, jadwal belum ada, atau memang tidak ada sesi. */
export const SesiKosong = ({ keadaan, meta }) => {
  if (keadaan.libur || meta?.keadaan === 'libur') {
    const berikut = teksSekolahBerikutnya(keadaan.sekolahBerikutnya, { tahun: true });
    return (
      <Kosong
        ikon={IconCalendar}
        judul="Tidak ada sesi hari ini"
        keterangan={berikut ? `Hari libur. Hari sekolah berikutnya ${berikut}.` : 'Hari libur.'}
        aksi={lihatJadwal}
      />
    );
  }
  const belumAdaJadwal = tanpaJadwal(keadaan, meta);
  return (
    <Kosong
      ikon={IconCalendar}
      judul={belumAdaJadwal ? 'Belum ada jadwal pelajaran' : 'Tidak ada sesi hari ini'}
      keterangan="Sesi harian dibuat otomatis dari jadwal pelajaran."
      aksi={belumAdaJadwal ? undefined : lihatJadwal}
    />
  );
};
SesiKosong.propTypes = { keadaan: PropTypes.object.isRequired, meta: PropTypes.object };

const SesiMengajar = () => {
  const hariIni = useHariSekolah();
  const kueri = useSesiHariIni();
  const keadaan = useKeadaan();
  // Tanpa jadwal sama sekali tidak ada "semua sesi" untuk dibuka.
  const tanpaAksi = tanpaJadwal(keadaan, kueri.data?.meta) && !keadaan.libur && !kueri.data?.daftar?.length;

  return (
    <Box id="sesi-mengajar">
      <Kartu
        judul="Sesi mengajar hari ini"
        idJudul="judul-sesi"
        aksi={tanpaAksi ? null : (
          <Button variant="text" size="small" sx={AKSI_KARTU} component={Link} to={RUTE_SESI} endIcon={<IconArrowRight size={16} />}>
            Lihat semua sesi
          </Button>
        )}
      >
        <IsiKueri kueri={kueri} tinggi={240} hariIni={hariIni} tanpaSemester={keadaan.baru ? <SesiKosong keadaan={keadaan} /> : undefined}>
          {({ daftar, meta }) => {
            const semua = susunSesi(daftar, meta);
            if (semua.length === 0) return <SesiKosong keadaan={keadaan} meta={meta} />;
            return (
              <>
                <TabelSesi baris={pilihSesi(semua)} meta={meta} label="Sesi mengajar hari ini" />
                <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 1.5 }}>
                  {catatanSesi(pilihSesi(semua).length, semua.length)}
                </Typography>
              </>
            );
          }}
        </IsiKueri>
      </Kartu>
    </Box>
  );
};

export default SesiMengajar;
