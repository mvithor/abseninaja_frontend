import PropTypes from 'prop-types';
import {
  Alert, Box, Chip, Skeleton, Typography,
} from '@mui/material';
import { GalatKartu } from '../kepala-sekolah/komponen/KartuDashboard';
import { GAYA_KARTU } from '../kepala-sekolah/komponen/gaya';
import { CAKUPAN } from '../kepala-sekolah/tenggat';
import useSisaTenggat from '../kepala-sekolah/useSisaTenggat';
import { useArahkanBilaTerlarang } from '../kepala-sekolah/usePenggunaKepsek';
import { PESAN_SIAP_COBA_LAGI } from '../kepala-sekolah/apiKinerjaGuru';
import { pesanBatasLaju } from './apiLaporanKalender';
import {
  PESAN_ARSIP, kalimatPeringatan, labelSemester,
} from './aturanLaporanKalender';
import { formatRentang } from './aturanAgenda';

/**
 * Keadaan bersama ketiga laporan: memuat, galat (429 dengan hitung mundur), kepala semester, peringatan, dan isi.
 * Ada tidaknya angka ditentukan HANYA dari `total`, bukan dari peringatan. `children` menerima jawaban server.
 */
const KerangkaLaporan = ({ kueri, peran, children }) => {
  const sisa = useSisaTenggat(CAKUPAN.laporanKalender);
  const tertahan = sisa > 0;
  // Persona dicabut (403): buang seluruh cache privat (termasuk nama murid di tab lain) lalu ke halaman terlarang. Guru tidak
  // dialihkan: 403-nya juga berarti tanpa jadwal mengajar pada semester aktif.
  useArahkanBilaTerlarang(peran !== 'guru' && kueri.isError ? kueri.error : null);

  if (kueri.isError) {
    const galat = kueri.error?.info ?? { pesan: kueri.error?.message, bisaCobaLagi: true };
    let { pesan } = galat;
    if (galat.jenis === 'batas_laju') pesan = tertahan ? pesanBatasLaju(sisa) : PESAN_SIAP_COBA_LAGI;
    return (
      <GalatKartu pesan={pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} terkunci={tertahan} />
    );
  }
  const data = kueri.data;
  if (!data) return <Skeleton variant="rounded" height={160} aria-label="Memuat laporan" />;

  const adaAngka = data.total !== null;
  const { semester } = data;
  return (
    <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }} aria-busy={kueri.isFetching || undefined}>
      {semester && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <Typography variant="subtitle1" component="h2" fontWeight={600}>{`Semester ${labelSemester(semester)}`}</Typography>
          {semester.tanggal_mulai && semester.tanggal_selesai && (
            <Typography variant="body2" color="text.secondary">
              {formatRentang(semester.tanggal_mulai, semester.tanggal_selesai)}
            </Typography>
          )}
          {data.belum_mulai && <Chip size="small" color="info" label="Belum mulai" />}
          {data.arsip && <Chip size="small" label="Arsip" />}
        </Box>
      )}
      {data.arsip && <Alert severity="info">{PESAN_ARSIP}</Alert>}
      {kalimatPeringatan(data.peringatan, { adaAngka }).map((teks) => (
        <Alert key={teks} severity={adaAngka ? 'warning' : 'info'}>{teks}</Alert>
      ))}
      {adaAngka && children(data)}
    </Box>
  );
};

KerangkaLaporan.propTypes = {
  kueri: PropTypes.shape({
    isError: PropTypes.bool, isFetching: PropTypes.bool, error: PropTypes.object, data: PropTypes.object, refetch: PropTypes.func,
  }).isRequired,
  peran: PropTypes.string.isRequired,
  children: PropTypes.func.isRequired,
};

/** Kartu berjudul; `lencana` (opsional) menyebut cakupan isinya di sebelah judul. */
export const KartuBagian = ({ judul, lencana, children }) => (
  <Box component="section" aria-label={lencana ? `${judul}, ${lencana}` : judul} sx={GAYA_KARTU}>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
      <Typography component="h3" variant="subtitle1" fontWeight={600}>{judul}</Typography>
      {lencana && <Chip size="small" variant="outlined" label={lencana} />}
    </Box>
    {children}
  </Box>
);

KartuBagian.propTypes = { judul: PropTypes.string.isRequired, lencana: PropTypes.string, children: PropTypes.node };

/** Deret angka ringkas: { label, nilai, bantu? }. */
export const AngkaRingkas = ({ butir }) => (
  <Box
    component="dl"
    sx={{
      display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2, m: 0,
    }}
  >
    {butir.map((a) => (
      <Box key={a.label} sx={{ minWidth: 0 }}>
        <Typography component="dt" variant="body2" color="text.secondary">{a.label}</Typography>
        <Typography component="dd" variant="h5" fontWeight={700} sx={{ m: 0 }}>{a.nilai}</Typography>
        {a.bantu && (
          <Typography component="dd" variant="caption" color="text.secondary" sx={{ m: 0, display: 'block' }}>{a.bantu}</Typography>
        )}
      </Box>
    ))}
  </Box>
);

AngkaRingkas.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired, nilai: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, bantu: PropTypes.string,
  })).isRequired,
};

export default KerangkaLaporan;
