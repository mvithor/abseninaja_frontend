// Panel "Panduan alur" web demo: cerita sekolah dari ujung ke ujung, per peran.
// Tombolnya berada di aliran halaman (bukan melayang), jadi tidak menutupi kendali atau spanduk di lebar apa pun; ditaruh
// di kanan supaya tidak tertutup sidebar tetap. Daftarnya laci modal: fokus dikurung, Esc menutup, fokus kembali ke tombol.
// Komponen dipasang di luar <App />, jadi tema desain (terang) dirakit sendiri.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { Alert, Box, Button, Drawer, IconButton, ThemeProvider, Typography, useMediaQuery } from '@mui/material';
import { IconRoute, IconX } from '@tabler/icons-react';
import { susunTema } from '../../theme/susunTema.js';
import { susunTemaAdmin } from '../../theme/admin/susunTemaAdmin.js';
import { MEDIA, TAUTAN_HURUF } from '../../theme/admin/token.js';
import DaftarCerita from './DaftarCerita.jsx';
import { bacaDibuka, kelompokkanPerPeran, rapikanCerita, simpanDibuka } from './susunCerita.js';

const PanduanAlur = ({ cerita, peranAktif = null, daftarPeran, onPilih }) => {
  const [buka, setBuka] = useState(false);
  const [dibuka, setDibuka] = useState(bacaDibuka);
  const [sedang, setSedang] = useState(null);
  const [gagal, setGagal] = useState(false);
  const berjalan = useRef(false);
  const id = useId();
  const kurangiGerak = useMediaQuery(MEDIA.kurangiGerak, { noSsr: true });
  const tema = useMemo(
    () => susunTemaAdmin(susunTema({ mode: 'light', borderRadius: 7, direction: 'ltr' }), { kurangiGerak }),
    [kurangiGerak],
  );

  useEffect(() => { simpanDibuka(dibuka); }, [dibuka]);

  const daftar = rapikanCerita(cerita);
  if (daftar.length === 0) return null;

  const tersedia = daftar.filter((butir) => butir.bisaDibuka);
  const jumlahDibuka = tersedia.filter((butir) => dibuka.has(butir.kunci)).length;
  const idLaci = `${id}-laci`;
  const idJudul = `${id}-judul`;
  const idKeterangan = `${id}-keterangan`;

  const pilih = async (butir) => {
    // Masuk sebagai peran lain butuh waktu: pilihan kedua diabaikan sampai yang pertama selesai.
    if (berjalan.current) return;
    berjalan.current = true;
    setSedang(butir.kunci);
    setGagal(false);
    try {
      await onPilih(butir.asli);
      setDibuka((lama) => new Set(lama).add(butir.kunci));
      setBuka(false);
    } catch {
      setGagal(true);
    } finally {
      berjalan.current = false;
      setSedang(null);
    }
  };

  return (
    <ThemeProvider theme={tema}>
      <Helmet>
        <link rel="stylesheet" href={TAUTAN_HURUF} />
      </Helmet>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          px: 1.5,
          py: 0.5,
          // Menang atas radius global `.MuiBox-root` dari tema aplikasi.
          '&&': { borderRadius: 0 },
          borderBottom: (t) => `1px solid ${t.admin.warna.garis}`,
          backgroundColor: (t) => t.admin.warna.kabut,
        }}
      >
        <Button
          type="button"
          variant="outlined"
          color="primary"
          startIcon={<IconRoute size={18} aria-hidden="true" />}
          aria-haspopup="dialog"
          aria-expanded={buka}
          aria-controls={buka ? idLaci : undefined}
          onClick={() => setBuka((lama) => !lama)}
          sx={{ minHeight: 44, backgroundColor: (t) => t.admin.warna.kertas }}
        >
          Panduan alur
        </Button>
      </Box>

      <Drawer
        anchor="right"
        open={buka}
        onClose={() => setBuka(false)}
        transitionDuration={kurangiGerak ? 0 : undefined}
        slotProps={{
          paper: {
            id: idLaci,
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': idJudul,
            'aria-describedby': idKeterangan,
            sx: { width: 420, maxWidth: '100%', borderRadius: 0, boxSizing: 'border-box' },
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 2, borderBottom: (t) => `1px solid ${t.admin.warna.garis}`, '&&': { borderRadius: 0 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography id={idJudul} component="h2" variant="h4" sx={{ m: 0 }}>Panduan alur</Typography>
            <Typography id={idKeterangan} variant="body2" sx={{ mt: 0.5, color: (t) => t.admin.warna.tinta700 }}>
              Pilih cerita untuk masuk sebagai perannya dan membuka halamannya.
            </Typography>
            {tersedia.length > 0 && (
              <Typography role="status" variant="caption" sx={{ display: 'block', mt: 0.5, color: (t) => t.admin.warna.tinta500 }}>
                {sedang === null ? `${jumlahDibuka} dari ${tersedia.length} cerita sudah dibuka` : 'Membuka cerita...'}
              </Typography>
            )}
          </Box>
          <IconButton type="button" aria-label="Tutup panduan" onClick={() => setBuka(false)} sx={{ width: 44, height: 44 }}>
            <IconX size={20} aria-hidden="true" />
          </IconButton>
        </Box>
        {/* Di luar area gulir, supaya terlihat di mana pun posisi daftar. */}
        {gagal && <Alert severity="error" sx={{ mx: 2, mt: 2 }}>Cerita belum dapat dibuka. Coba lagi.</Alert>}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2 }}>
          <DaftarCerita
            kelompok={kelompokkanPerPeran(daftar, daftarPeran, peranAktif)}
            dibuka={dibuka}
            sedang={sedang}
            onPilih={pilih}
            idDasar={id}
          />
        </Box>
      </Drawer>
    </ThemeProvider>
  );
};

// Isi `cerita` dan `daftarPeran` sengaja longgar: datanya dari berkas rekaman dan disaring di susunCerita.js.
PanduanAlur.propTypes = {
  cerita: PropTypes.array,
  peranAktif: PropTypes.string,
  daftarPeran: PropTypes.array,
  onPilih: PropTypes.func.isRequired,
};

export default PanduanAlur;
