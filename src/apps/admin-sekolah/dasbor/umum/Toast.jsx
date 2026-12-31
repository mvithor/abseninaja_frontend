// Toast rancangan: 392 px di kanan bawah. Waktu berhenti saat kursor atau fokus di atasnya. Selama ada dialog, lembar,
// menu, atau popover terbuka, toast disembunyikan dan waktunya berhenti: tombolnya tidak boleh berbagi area tekan dengan
// lapisan itu.
// Pakai: bungkus halaman dengan <PenyediaToast>, lalu `useToast` dari konteksToast.js.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, ButtonBase, Paper, Portal } from '@mui/material';
import { IconAlertTriangle, IconCheck, IconX } from '@tabler/icons-react';
import { LAMA_TOAST_MS, buangToast, tambahToast } from './antreanToast.js';
import { KonteksToast } from './konteksToast.js';
import { PONSEL } from './layar.js';
import { huruf, hurufJudul } from './rancangan.js';
import { useAdaLapisan } from './lapisan.js';

const Toast = ({ toast, tertahan = false, onTutup }) => {
  const [ditunjuk, setDijeda] = useState(false);
  const dijeda = ditunjuk || tertahan;
  const sampai = toast.aksi?.sampai;
  const mulaiAksi = toast.aksi?.mulai;
  // Aksi yang baru boleh dipakai nanti (`Retry-After`) menahan toast sampai sesudah aksinya aktif.
  const [lama] = useState(() => (mulaiAksi
    ? Math.max(LAMA_TOAST_MS, Math.min(mulaiAksi - Date.now() + LAMA_TOAST_MS, sampai - Date.now()))
    : LAMA_TOAST_MS));
  const sisaRef = useRef(lama);
  const galat = toast.jenis === 'galat';
  const [lewat, setLewat] = useState(() => Boolean(sampai) && sampai <= Date.now());
  const diberiWaktuBacaRef = useRef(false);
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

  useLayoutEffect(() => {
    if (tertahan) setDijeda(false);
  }, [tertahan]);

  useEffect(() => {
    // Keterangan "tenggat habis" mendapat satu waktu baca penuh, juga bila toast sedang ditahan atau disembunyikan.
    // Diisi di sini, sesudah cleanup hitungan sebelumnya mengurangi sisa lamanya.
    if (lewat && !diberiWaktuBacaRef.current) {
      diberiWaktuBacaRef.current = true;
      sisaRef.current = LAMA_TOAST_MS;
    }
    if (dijeda) return undefined;
    const mulai = Date.now();
    const pengatur = setTimeout(() => {
      // Toast yang usianya habis tepat pada tenggat menunggu keterangannya tampil dulu.
      if (sampai && Date.now() >= sampai && !diberiWaktuBacaRef.current) return;
      onTutup(toast.id);
    }, sisaRef.current);
    return () => {
      clearTimeout(pengatur);
      sisaRef.current = Math.max(0, sisaRef.current - (Date.now() - mulai));
    };
  }, [dijeda, lewat, sampai, onTutup, toast.id]);

  return (
    <Paper
      role={galat ? 'alert' : 'status'}
      onMouseEnter={() => setDijeda(true)}
      onMouseLeave={() => setDijeda(false)}
      onFocus={() => setDijeda(true)}
      onBlur={() => setDijeda(false)}
      sx={(t) => ({
        pointerEvents: 'auto', position: 'relative', overflow: 'hidden', borderRadius: '12px', color: t.admin.warna.tinta900,
        boxShadow: t.admin.bayanganMenu, border: `1px solid ${t.admin.warna.garis}`,
        display: 'flex', alignItems: 'flex-start', gap: '12px', p: '14px 8px 14px 14px',
        '@keyframes masukToast': { from: { opacity: 0, transform: 'translateX(16px)' }, to: { opacity: 1, transform: 'none' } },
        animation: t.admin.kurangiGerak ? 'none' : 'masukToast 200ms ease-out',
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
        <Box component="b" sx={{ display: 'block', ...hurufJudul('14px'), [PONSEL]: { fontSize: '13.5px' } }}>{toast.judul}</Box>
        {toast.teks && (
          <Box component="span" sx={(t) => ({ display: 'block', mt: '2px', overflowWrap: 'anywhere', color: t.admin.warna.tinta700, ...huruf('15px', { lineHeight: 1.5 }), [PONSEL]: { fontSize: '14px' } })}>
            {toast.teks}
          </Box>
        )}
        {toast.aksi && lewat && (
          <Box component="span" sx={(t) => ({ display: 'block', mt: '6px', color: t.admin.warna.tinta700, ...huruf('15px', { lineHeight: 1.5 }), [PONSEL]: { fontSize: '14px' } })}>
            Waktu untuk mengurungkan sudah habis.
          </Box>
        )}
        {toast.aksi && !lewat && (
          <Box sx={{ mt: '6px', ml: '-8px' }}>
            <Button
              variant="text"
              sx={(t) => ({
                position: 'relative', minHeight: 36, minWidth: 0, p: '0 8px', borderRadius: '6px', background: 'transparent',
                color: t.admin.merek[600], ...huruf('13px', { fontWeight: 600, lineHeight: 1 }),
                '&:hover': { background: t.admin.merek[50], color: t.admin.merek[600] },
                '&:active': { background: t.admin.merek[100] },
                '&::after': { content: '""', position: 'absolute', inset: '-4px -2px' },
              })}
              disabled={menunggu}
              onClick={() => {
                onTutup(toast.id);
                toast.aksi.jalankan();
              }}
            >
              {toast.aksi.label}
            </Button>
          </Box>
        )}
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
        key={lewat ? 'lewat' : 'aktif'}
        aria-hidden
        sx={(t) => ({
          position: 'absolute', left: 0, bottom: 0, height: 2, width: '100%', background: t.admin.merek[400], borderRadius: 0,
          transformOrigin: 'left', '@keyframes habisToast': { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
          animation: t.admin.kurangiGerak ? 'none' : `habisToast ${lewat ? LAMA_TOAST_MS : lama}ms linear forwards`,
          animationPlayState: dijeda ? 'paused' : 'running',
        })}
      />
    </Paper>
  );
};

Toast.propTypes = { toast: PropTypes.object.isRequired, tertahan: PropTypes.bool, onTutup: PropTypes.func.isRequired };

export const PenyediaToast = ({ children }) => {
  const [daftar, setDaftar] = useState([]);
  const nomorRef = useRef(0);
  const kirim = useCallback((toast) => {
    nomorRef.current += 1;
    const id = nomorRef.current;
    setDaftar((lama) => tambahToast(lama, { ...toast, id }));
  }, []);
  const tutup = useCallback((id) => setDaftar((lama) => buangToast(lama, id)), []);
  const tertahan = useAdaLapisan(daftar.length > 0);

  return (
    <KonteksToast.Provider value={kirim}>
      {children}
      <Portal>
        <Box
          sx={(t) => ({
            position: 'fixed', right: 24, bottom: 24, width: 392, maxWidth: 'calc(100% - 32px)', zIndex: t.zIndex.snackbar,
            display: 'flex', flexDirection: 'column', gap: '10px', pointerEvents: 'none', borderRadius: 0,
            visibility: tertahan ? 'hidden' : 'visible',
            [PONSEL]: { right: 12, left: 12, width: 'auto', maxWidth: 'none', bottom: 'calc(12px + env(safe-area-inset-bottom))' },
          })}
        >
          {daftar.map((toast) => <Toast key={toast.id} toast={toast} tertahan={tertahan} onTutup={tutup} />)}
        </Box>
      </Portal>
    </KonteksToast.Provider>
  );
};

PenyediaToast.propTypes = { children: PropTypes.node.isRequired };
