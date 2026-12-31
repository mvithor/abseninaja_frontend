// Toast halaman Sesi Mengajar. Toast dasbor disembunyikan selama ada lapisan terbuka, sedangkan rancangan menampilkannya
// di samping panel rincian (di ponsel: di atas), termasuk galat pengingat dari panel. Konteksnya sama, jadi pemakai
// tetap memanggil `useToast`.
import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Paper, Portal } from '@mui/material';
import { IconAlertTriangle, IconCheck, IconX } from '@tabler/icons-react';
import { HURUF_ISI, HURUF_JUDUL } from '../../../theme/admin/token.js';
import { LAMA_TOAST_MS, buangToast, tambahToast } from '../dasbor/umum/antreanToast.js';
import { KonteksToast } from '../dasbor/umum/konteksToast.js';
import { PONSEL } from '../dasbor/umum/layar.js';

/** Lebar panel rincian (480) ditambah jarak rancangan. */
const KANAN_SAMPING_PANEL = 508;

const Toast = ({ toast, onTutup }) => {
  const [dijeda, setDijeda] = useState(false);
  const sisaRef = useRef(LAMA_TOAST_MS);
  const galat = toast.jenis === 'galat';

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
        pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'flex-start', gap: '12px',
        p: '14px 8px 14px 14px', borderRadius: '12px', border: `1px solid ${t.admin.warna.garis}`,
        color: t.admin.warna.tinta900, boxShadow: t.admin.bayanganMenu,
        [PONSEL]: { gap: '10px', p: '12px 6px 12px 12px' },
      })}
    >
      <Box
        aria-hidden
        sx={(t) => ({
          flex: '0 0 28px', height: 28, borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: galat ? t.admin.penanda : t.admin.merek[100], color: galat ? t.admin.status.alpa : t.admin.merek[600],
          [PONSEL]: { flexBasis: '26px', height: 26 },
        })}
      >
        {galat ? <IconAlertTriangle size={16} stroke={2} /> : <IconCheck size={16} stroke={2} />}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, pt: '1px' }}>
        <Box component="b" sx={{ display: 'block', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '14px', lineHeight: 1.4, [PONSEL]: { fontSize: '13.5px' } }}>
          {toast.judul}
        </Box>
        <Box
          component="span"
          sx={(t) => ({
            display: 'block', mt: '2px', overflowWrap: 'anywhere', color: t.admin.warna.tinta700, fontFamily: HURUF_ISI,
            fontSize: '15px', lineHeight: 1.5, [PONSEL]: { fontSize: '14px' },
          })}
        >
          {toast.teks}
        </Box>
      </Box>
      <ButtonBase
        aria-label="Tutup pemberitahuan"
        onClick={() => onTutup(toast.id)}
        sx={(t) => ({
          position: 'relative', flex: '0 0 28px', width: 28, height: 28, borderRadius: '6px', color: t.admin.warna.tinta500,
          '&:hover': { background: t.admin.warna.kabut, color: t.admin.warna.tinta900 },
          '&::after': { content: '""', position: 'absolute', inset: '-8px' },
        })}
      >
        <IconX size={16} stroke={1.6} aria-hidden="true" />
      </ButtonBase>
      <Box
        aria-hidden
        sx={(t) => ({
          position: 'absolute', left: 0, bottom: 0, height: 2, width: '100%', borderRadius: 0, background: t.admin.merek[400],
          transformOrigin: 'left', '@keyframes habisToastSesi': { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
          animation: t.admin.kurangiGerak ? 'none' : `habisToastSesi ${LAMA_TOAST_MS}ms linear forwards`,
          animationPlayState: dijeda ? 'paused' : 'running',
        })}
      />
    </Paper>
  );
};

Toast.propTypes = { toast: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };

export const PenyediaToastSesi = ({ diSampingPanel = false, children }) => {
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
      {/* Dipasang saat dibutuhkan: simpul yang dibuat sesudah panel terbuka tidak disembunyikan dari pembaca layar. */}
      {daftar.length > 0 && (
        <Portal>
          <Box
            sx={(t) => ({
              position: 'fixed', right: diSampingPanel ? KANAN_SAMPING_PANEL : 24, bottom: 24, width: 392,
              maxWidth: `calc(100% - ${diSampingPanel ? KANAN_SAMPING_PANEL + 12 : 32}px)`, zIndex: t.zIndex.snackbar,
              display: 'flex', flexDirection: 'column', gap: '10px', pointerEvents: 'none', borderRadius: 0,
              [PONSEL]: {
                right: 12, left: 12, width: 'auto', maxWidth: 'none',
                ...(diSampingPanel
                  ? { top: 12, bottom: 'auto' }
                  : { bottom: 'calc(12px + env(safe-area-inset-bottom))' }),
              },
            })}
          >
            {daftar.map((toast) => <Toast key={toast.id} toast={toast} onTutup={tutup} />)}
          </Box>
        </Portal>
      )}
    </KonteksToast.Provider>
  );
};

PenyediaToastSesi.propTypes = { diSampingPanel: PropTypes.bool, children: PropTypes.node.isRequired };
