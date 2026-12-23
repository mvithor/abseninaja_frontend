import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { IconDownload, IconExternalLink, IconLock } from '@tabler/icons-react';
import DialogBk from 'src/apps/guru-bk/tampilan/DialogBk';
import { KartuPilih } from 'src/apps/admin-sekolah/dasbor/umum/Isian';
import { RADIUS, useToken } from 'src/apps/guru-bk/tampilan/tokenBk';
import { exportProfilBkPdf } from './profilBkExportApi';

// Opsi ekspor PDF profil siswa. Catatan rahasia default TIDAK disertakan; bila dicentang,
// server hanya menyertakan catatan rahasia yang boleh dibaca pengunduh (miliknya sendiri, atau
// milik anggota lain yang sudah memberi izin baca kepada koordinator).
const ExportProfilBkDialog = ({ siswa, onClose }) => {
  const t = useToken();
  const [includeRiwayat, setIncludeRiwayat] = useState(true);
  const [includeRahasia, setIncludeRahasia] = useState(false);
  const [sedang, setSedang] = useState(null);
  const [error, setError] = useState('');

  const jalankan = async (inline) => {
    setSedang(inline ? 'pratinjau' : 'unduh');
    setError('');
    try {
      await exportProfilBkPdf(siswa.id, { includeRiwayat, includeRahasia: includeRiwayat && includeRahasia, inline, namaSiswa: siswa.nama });
      if (!inline) onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSedang(null);
    }
  };

  return (
    <DialogBk
      open={Boolean(siswa)}
      onClose={onClose}
      sibuk={Boolean(sedang)}
      judul={siswa?.nama ? `Unduh profil ${siswa.nama}?` : 'Unduh profil murid'}
      keterangan="Berkas PDF berisi profil pemetaan murid."
      galat={error ? <Alert severity="error">{error}</Alert> : undefined}
      utama={(
        <>
          <Button
            variant="outlined"
            startIcon={sedang === 'pratinjau' ? <CircularProgress size={14} /> : <IconExternalLink size={16} />}
            onClick={() => jalankan(true)}
            disabled={Boolean(sedang)}
          >
            Pratinjau
          </Button>
          <Button
            variant="contained"
            startIcon={sedang === 'unduh' ? <CircularProgress size={14} color="inherit" /> : <IconDownload size={18} />}
            onClick={() => jalankan(false)}
            disabled={Boolean(sedang)}
          >
            Unduh PDF
          </Button>
        </>
      )}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
          mb: '14px',
          p: '10px 12px',
          borderRadius: `${RADIUS}px`,
          bgcolor: t.m50,
          fontSize: 14,
          lineHeight: 1.5,
          color: t.t7,
        }}
      >
        <Box component="span" aria-hidden sx={{ flex: '0 0 14px', display: 'flex', mt: '2px', color: t.m600 }}>
          <IconLock size={14} />
        </Box>
        Berkas memuat data kesehatan dan ekonomi, ditandai RAHASIA. Pengunduhan tercatat di log akses.
      </Box>
      <KartuPilih jenis="checkbox" dipilih={includeRiwayat} onUbah={(e) => setIncludeRiwayat(e.target.checked)}>
        Sertakan riwayat penanganan
      </KartuPilih>
      <KartuPilih
        jenis="checkbox"
        dipilih={includeRiwayat && includeRahasia}
        nonaktif={!includeRiwayat}
        onUbah={(e) => setIncludeRahasia(e.target.checked)}
      >
        Sertakan isi catatan rahasia
      </KartuPilih>
      <Box sx={{ mt: '4px', fontSize: 14, color: t.t5 }}>
        Hanya catatan rahasia yang boleh dibaca akun ini yang ikut tercetak. Catatan rahasia lain ditulis
        &quot;(Catatan rahasia tidak disertakan)&quot;.
      </Box>
    </DialogBk>
  );
};

ExportProfilBkDialog.propTypes = {
  siswa: PropTypes.object,
  onClose: PropTypes.func.isRequired,
};

export default ExportProfilBkDialog;
