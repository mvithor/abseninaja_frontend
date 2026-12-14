// Toast 392 px di kanan bawah, di atas dialog. Waktu berhenti saat kursor atau fokus di atasnya.
// Pakai: bungkus halaman dengan <PenyediaToast>, lalu `useToast` dari konteksToast.js.
import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, IconButton, Paper, Portal, Typography } from '@mui/material';
import { IconAlertCircle, IconCircleCheck, IconX } from '@tabler/icons-react';
import { LAMA_TOAST_MS, buangToast, tambahToast } from './antreanToast.js';
import { KonteksToast } from './konteksToast.js';
import { PONSEL } from './layar.js';

const Toast = ({ toast, onTutup }) => {
  const [dijeda, setDijeda] = useState(false);
  const sampai = toast.aksi?.sampai;
  const mulaiAksi = toast.aksi?.mulai;
  // Aksi yang baru boleh dipakai nanti (`Retry-After`) menahan toast sampai sesudah aksinya aktif.
  const [lama] = useState(() => (mulaiAksi
    ? Math.max(LAMA_TOAST_MS, Math.min(mulaiAksi - Date.now() + LAMA_TOAST_MS, sampai - Date.now()))
    : LAMA_TOAST_MS));
  const sisaRef = useRef(lama);
  const galat = toast.jenis === 'galat';
  const [lewat, setLewat] = useState(false);
  const [menunggu, setMenunggu] = useState(() => Boolean(mulaiAksi) && mulaiAksi > Date.now());

  useEffect(() => {
    if (!menunggu) return undefined;
    const pengatur = setTimeout(() => setMenunggu(false), Math.max(0, mulaiAksi - Date.now()));
    return () => clearTimeout(pengatur);
  }, [menunggu, mulaiAksi]);

  // Aksi bertenggat (Urungkan) hilang begitu jendela server habis, walau toast ditahan kursor.
  useEffect(() => {
    if (!sampai) return undefined;
    const pengatur = setTimeout(() => setLewat(true), Math.max(0, sampai - Date.now()));
    return () => clearTimeout(pengatur);
  }, [sampai]);

  useEffect(() => {
    if (dijeda) return undefined;
    const mulai = Date.now();
    const pengatur = setTimeout(() => onTutup(toast.id), sisaRef.current);
    return () => {
      clearTimeout(pengatur);
      sisaRef.current = Math.max(0, sisaRef.current - (Date.now() - mulai));
    };
  }, [dijeda, onTutup, toast.id]);

  return (
    <Paper
      role={galat ? 'alert' : 'status'}
      onMouseEnter={() => setDijeda(true)}
      onMouseLeave={() => setDijeda(false)}
      onFocus={() => setDijeda(true)}
      onBlur={() => setDijeda(false)}
      sx={(t) => ({
        pointerEvents: 'auto', position: 'relative', overflow: 'hidden', borderRadius: '12px',
        boxShadow: t.admin?.bayanganMenu, border: '1px solid', borderColor: 'divider',
        display: 'flex', gap: 1.25, p: '14px 12px 16px 16px',
      })}
    >
      <Box aria-hidden sx={{ color: galat ? 'error.main' : 'primary.main', pt: '2px' }}>
        {galat ? <IconAlertCircle size={20} /> : <IconCircleCheck size={20} />}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle2">{toast.judul}</Typography>
        {toast.teks && <Typography variant="body2" color="text.secondary">{toast.teks}</Typography>}
        {toast.aksi && !lewat && (
          <Button
            size="small"
            variant="text"
            sx={{ ml: -1, mt: 0.25 }}
            disabled={menunggu}
            onClick={() => {
              onTutup(toast.id);
              toast.aksi.jalankan();
            }}
          >
            {toast.aksi.label}
          </Button>
        )}
      </Box>
      <IconButton size="small" aria-label="Tutup pemberitahuan" onClick={() => onTutup(toast.id)} sx={{ alignSelf: 'flex-start' }}>
        <IconX size={16} />
      </IconButton>
      <Box
        aria-hidden
        sx={(t) => ({
          position: 'absolute', left: 0, bottom: 0, height: 3, width: '100%', bgcolor: 'primary.main', transformOrigin: 'left',
          '@keyframes habisToast': { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
          animation: t.admin?.kurangiGerak ? 'none' : `habisToast ${lama}ms linear forwards`,
          animationPlayState: dijeda ? 'paused' : 'running',
        })}
      />
    </Paper>
  );
};

Toast.propTypes = { toast: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };

export const PenyediaToast = ({ children }) => {
  const [daftar, setDaftar] = useState([]);
  const nomorRef = useRef(0);
  const kirim = useCallback((toast) => {
    nomorRef.current += 1;
    const id = nomorRef.current;
    setDaftar((lama) => tambahToast(lama, { ...toast, id }));
  }, []);
  const tutup = useCallback((id) => setDaftar((lama) => buangToast(lama, id)), []);

  return (
    <KonteksToast.Provider value={kirim}>
      {children}
      <Portal>
        <Box
          sx={(t) => ({
            position: 'fixed', right: 24, bottom: 24, width: 392, maxWidth: 'calc(100% - 12px)', zIndex: t.zIndex.snackbar,
            display: 'flex', flexDirection: 'column', gap: 1, pointerEvents: 'none',
            [PONSEL]: { right: 6, left: 6, width: 'auto', bottom: 'calc(8px + env(safe-area-inset-bottom))' },
          })}
        >
          {daftar.map((toast) => <Toast key={toast.id} toast={toast} onTutup={tutup} />)}
        </Box>
      </Portal>
    </KonteksToast.Provider>
  );
};

PenyediaToast.propTypes = { children: PropTypes.node.isRequired };
