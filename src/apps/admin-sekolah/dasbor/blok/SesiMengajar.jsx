// Blok 6 (hal 9): delapan sesi yang perlu perhatian, dan dialog berisi seluruh sesi (tidak ada halaman daftar sesi).
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { menitDiZona } from '../aturan/waktu.js';
import { catatanSesi, pilihSesi, urutkanSesi } from '../sumber/sesi.js';
import { kueriSesi, useHariSekolah } from '../kueri.js';
import Kartu, { IsiKueri, Keterangan } from '../umum/Kartu.jsx';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import { AKSI_KARTU, useSekarang } from '../umum/layar.js';
import TabelSesi from './TabelSesi.jsx';

/** `dialog`: null, atau `{ sorot }` (kunci sesi yang disorot). */
const SesiMengajar = ({ dialog, onDialog }) => {
  const zona = useSchoolTimezone();
  const sekarang = useSekarang();
  const hariIni = useHariSekolah();
  const kueri = useQuery(kueriSesi(hariIni));
  const segar = Boolean(kueri.data?.daftar) && (!kueri.data.tanggal || kueri.data.tanggal === hariIni);
  const semua = segar ? urutkanSesi(kueri.data.daftar, menitDiZona(zona, sekarang)) : null;
  const lihat = (sorot) => onDialog({ sorot });

  return (
    <Box id="sesi-mengajar">
      <Kartu
        judul="Sesi mengajar hari ini"
        idJudul="judul-sesi"
        aksi={(
          <Button variant="text" size="small" sx={AKSI_KARTU} aria-haspopup="dialog" disabled={!semua?.length} endIcon={<IconArrowRight size={16} />} onClick={() => lihat(null)}>
            Lihat semua sesi
          </Button>
        )}
      >
        <IsiKueri kueri={kueri} tinggi={240} hariIni={hariIni}>
          {() => (semua.length === 0 ? <Keterangan tinggi={160}>Tidak ada sesi mengajar hari ini.</Keterangan> : (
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
