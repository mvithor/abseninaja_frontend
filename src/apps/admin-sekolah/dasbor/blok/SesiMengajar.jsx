// Blok 6 (hal 9): delapan sesi yang perlu perhatian, dan dialog berisi seluruh sesi (tidak ada halaman daftar sesi).
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { IconArrowRight, IconCalendar } from '@tabler/icons-react';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { teksSekolahBerikutnya } from '../aturan/keadaan.js';
import { RUTE } from '../aturan/tujuan.js';
import { menitDiZona } from '../aturan/waktu.js';
import { catatanSesi, pilihSesi, urutkanSesi } from '../sumber/sesi.js';
import { kueriSesi, useHariSekolah } from '../kueri.js';
import Kartu, { IsiKueri, Keterangan } from '../umum/Kartu.jsx';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import Kosong from '../umum/Kosong.jsx';
import useKeadaan from '../useKeadaan.js';
import { AKSI_KARTU, useSekarang } from '../umum/layar.js';
import TabelSesi from './TabelSesi.jsx';

const lihatJadwal = <Button variant="outlined" component={Link} to={RUTE.jadwal}>Lihat jadwal pelajaran</Button>;

/** Blok kosong sesi: hari libur, jadwal belum ada, atau memang tidak ada sesi hari ini. */
export const SesiKosong = ({ keadaan }) => {
  if (keadaan.libur) {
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
  return (
    <Kosong
      ikon={IconCalendar}
      judul={keadaan.belumAdaJadwal ? 'Belum ada jadwal pelajaran' : 'Tidak ada sesi hari ini'}
      keterangan="Sesi harian dibuat otomatis dari jadwal pelajaran."
      aksi={keadaan.belumAdaJadwal ? undefined : lihatJadwal}
    />
  );
};
SesiKosong.propTypes = { keadaan: PropTypes.object.isRequired };

/** `dialog`: null, atau `{ sorot }` (kunci sesi yang disorot). */
const SesiMengajar = ({ dialog, onDialog }) => {
  const zona = useSchoolTimezone();
  const sekarang = useSekarang();
  const hariIni = useHariSekolah();
  const kueri = useQuery(kueriSesi(hariIni));
  const segar = Boolean(kueri.data?.daftar) && (!kueri.data.tanggal || kueri.data.tanggal === hariIni);
  const semua = segar ? urutkanSesi(kueri.data.daftar, menitDiZona(zona, sekarang)) : null;
  const lihat = (sorot) => onDialog({ sorot });
  const keadaan = useKeadaan();
  // Tanpa jadwal sama sekali tidak ada "semua sesi" untuk dibuka.
  const tanpaAksi = keadaan.belumAdaJadwal && !keadaan.libur && !semua?.length;

  return (
    <Box id="sesi-mengajar">
      <Kartu
        judul="Sesi mengajar hari ini"
        idJudul="judul-sesi"
        aksi={tanpaAksi ? null : (
          <Button variant="text" size="small" sx={AKSI_KARTU} aria-haspopup="dialog" disabled={!semua || (!semua.length && !keadaan.libur)} endIcon={<IconArrowRight size={16} />} onClick={() => lihat(null)}>
            Lihat semua sesi
          </Button>
        )}
      >
        <IsiKueri kueri={kueri} tinggi={240} hariIni={hariIni} tanpaSemester={keadaan.baru ? <SesiKosong keadaan={keadaan} /> : undefined}>
          {() => (semua.length === 0 ? <SesiKosong keadaan={keadaan} /> : (
            <>
              <TabelSesi baris={pilihSesi(semua)} label="Sesi mengajar hari ini" onLihat={lihat} />
              <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 1.5 }}>
                {catatanSesi(pilihSesi(semua).length, semua.length)}
              </Typography>
            </>
          ))}
        </IsiKueri>
      </Kartu>
      {dialog && (
        <DialogDasbor
          open
          onClose={() => onDialog(null)}
          judul="Semua sesi hari ini"
          keterangan={semua ? `${semua.length} sesi` : undefined}
          batal={<Button variant="text" onClick={() => onDialog(null)}>Tutup</Button>}
        >
          {semua?.length
            ? <TabelSesi baris={semua} label="Semua sesi hari ini" sorot={dialog.sorot ?? undefined} onLihat={lihat} />
            : <Keterangan>{semua ? 'Tidak ada sesi mengajar hari ini.' : 'Data belum tersedia'}</Keterangan>}
        </DialogDasbor>
      )}
    </Box>
  );
};

SesiMengajar.propTypes = { dialog: PropTypes.shape({ sorot: PropTypes.string }), onDialog: PropTypes.func.isRequired };

export default SesiMengajar;
