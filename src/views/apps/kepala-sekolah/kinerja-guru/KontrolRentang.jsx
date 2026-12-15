import PropTypes from 'prop-types';
import { Alert, Box, Button } from '@mui/material';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { BATAS_TANGGAL } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { HARI_RENTANG_KINERJA_MAKS, pesanRentangKinerja } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';

/**
 * Rentang tanggal untuk tab Peringkat dan Tugas dan Penilaian. Isian disimpan sebagai draf; permintaan baru dikirim
 * hanya lewat "Terapkan rentang", dan hanya bila rentang sah (paling lama 200 hari, tidak terbalik, tidak melewati hari
 * ini). Selama memuat, semua kontrol terkunci.
 */
const KontrolRentang = ({
  idAwalan, draf, hariIni, terkunci, rentangTerapan, onUbah, onTerapkan, onSetelUlang,
}) => {
  // Batas tanggal = aturan `pesanRentangKinerja` (hari ini sah; pada tanggal 1 rentang bawaan adalah hari ini).
  const galat = pesanRentangKinerja(draf, hariIni);
  const berubah = draf.dari !== rentangTerapan.dari || draf.sampai !== rentangTerapan.sampai;
  const ubah = (kunci) => (nilai) => onUbah({ ...draf, [kunci]: tanggalKeYMD(nilai) });
  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ width: { xs: '100%', sm: 200 } }}>
          <PemilihTanggal
            id={`${idAwalan}-dari`}
            name="dari"
            label="Dari"
            value={ymdKeTanggal(draf.dari) ?? null}
            onChange={ubah('dari')}
            disabled={terkunci}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 200 } }}>
          <PemilihTanggal
            id={`${idAwalan}-sampai`}
            name="sampai"
            label="Sampai"
            value={ymdKeTanggal(draf.sampai) ?? null}
            onChange={ubah('sampai')}
            disabled={terkunci}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, pt: { sm: 0.5 } }}>
          <Button variant="contained" onClick={onTerapkan} disabled={terkunci || galat !== null || !berubah}>Terapkan rentang</Button>
          <Button variant="outlined" color="inherit" onClick={onSetelUlang} disabled={terkunci}>Bulan berjalan</Button>
        </Box>
      </Box>
      {galat && (draf.dari || draf.sampai) && <Alert severity="warning" sx={{ mt: 1.5 }}>{galat}</Alert>}
      {!galat && (
        <Box component="p" sx={{ typography: 'caption', color: 'text.secondary', mt: 1, mb: 0 }}>
          {`Rentang paling lama ${HARI_RENTANG_KINERJA_MAKS} hari. Hari berjalan baru ikut dihitung sesudah tercatat dan final.`}
        </Box>
      )}
    </Box>
  );
};

KontrolRentang.propTypes = {
  idAwalan: PropTypes.string.isRequired,
  draf: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  rentangTerapan: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  hariIni: PropTypes.string.isRequired,
  terkunci: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  onSetelUlang: PropTypes.func.isRequired,
};

export default KontrolRentang;
