// Blok 3 (hal 7): satu wadah, empat angka, selisih terhadap hari yang sama pekan lalu, dan garis tujuh hari.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, ButtonBase, Paper, Tooltip, Typography } from '@mui/material';
import { IconArrowDown, IconArrowUp, IconEqual } from '@tabler/icons-react';
import { adalahTanpaSemesterAktif } from '../../../../utils/semesterKosong.js';
import { stripBelumAda, stripLibur } from '../aturan/keadaan.js';
import { hariSelesai, susunSel } from '../sumber/ringkasan.js';
import { useSchoolTimezone } from '../../../../hooks/useSchoolTimezone.js';
import { kueriJamPulang, kueriRingkasan, useHariSekolah } from '../kueri.js';
import { PONSEL, usePonsel } from '../umum/layar.js';
import { IsiKueri } from '../umum/Kartu.jsx';
import useKeadaan from '../useKeadaan.js';
import Sparkline from './Sparkline.jsx';

const IKON_ARAH = { naik: IconArrowUp, turun: IconArrowDown, sama: IconEqual };
const RUTE_ABSENSI = '/dashboard/admin-sekolah/absensi-siswa';
const DUA_BARIS = '@media (max-width:900px)';

const gayaSel = (i) => (t) => ({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start',
  textAlign: 'left', textDecoration: 'none', color: 'inherit', minWidth: 0, width: '100%', borderRadius: 0,
  p: '20px clamp(14px, 1.8vw, 28px) 18px',
  borderLeft: i > 0 ? `1px solid ${t.admin.warna.garis}` : 0,
  '&:hover': { bgcolor: t.admin.warna.kabut },
  '&.Mui-focusVisible, &:focus-visible': { outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: -2 },
  [DUA_BARIS]: {
    borderLeft: i % 2 ? `1px solid ${t.admin.warna.garis}` : 0,
    borderTop: i > 1 ? `1px solid ${t.admin.warna.garis}` : 0,
  },
  [PONSEL]: { p: '12px 12px 12px' },
});

/** Fokus papan ketik saja (bukan klik tetikus atau ketukan). */
const fokusPapanKetik = (elemen) => {
  try {
    return elemen.matches(':focus-visible');
  } catch {
    return true;
  }
};

const Sel = ({ sel, indeks, onSesi }) => {
  const ponsel = usePonsel();
  // Catatan "belum final" muncul saat baris selisih diarahkan, atau sel difokuskan lewat papan ketik: baris itu sendiri
  // tidak bisa difokuskan karena berada di dalam tautan.
  const [diarahkan, setDiarahkan] = useState(false);
  const [difokus, setDifokus] = useState(false);
  const Ikon = IKON_ARAH[sel.selisih.arah];
  const idRiwayat = `riwayat-${sel.kunci}`;
  const pemicu = sel.kunci === 'sesiBelumDiisi'
    ? { component: ButtonBase, onClick: onSesi, 'aria-haspopup': 'dialog' }
    : { component: Link, to: RUTE_ABSENSI };

  return (
    <Box
      {...pemicu}
      aria-describedby={idRiwayat}
      onFocus={(e) => setDifokus(fokusPapanKetik(e.target))}
      onBlur={() => setDifokus(false)}
      sx={gayaSel(indeks)}
    >
      <Box component="span" sx={{ position: 'absolute', top: 16, right: 'clamp(10px, 1.4vw, 24px)', [PONSEL]: { top: 30, right: 8 } }}>
        <Sparkline seri={sel.seri} />
      </Box>
      <Typography variant="button" component="span" sx={{ display: 'block', color: 'text.secondary', pr: '64px', [PONSEL]: { pr: 0 } }}>
        {sel.label}
      </Typography>
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 0.75, [PONSEL]: { pr: '56px' } }}>
        <Typography variant="h1" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{sel.nilai}</Typography>
        <Typography variant="subtitle1" component="span" sx={(t) => ({ color: t.admin.warna.tinta700 })}>
          {ponsel ? sel.satuanRingkas : sel.satuan}
        </Typography>
      </Box>
      <Tooltip
        title={sel.catatan ?? ''}
        open={Boolean(sel.catatan) && (diarahkan || difokus)}
        onOpen={() => setDiarahkan(true)}
        onClose={() => setDiarahkan(false)}
        describeChild
        disableTouchListener
      >
        <Typography
          variant="body2"
          component="span"
          sx={(t) => ({ display: 'flex', alignItems: 'flex-start', gap: 0.5, mt: 1, color: t.admin.warna.tinta700 })}
        >
          {Ikon && <Box component="span" aria-hidden sx={{ display: 'inline-flex', pt: '3px' }}><Ikon size={15} stroke={1.6} /></Box>}
          {sel.selisih.teks}
        </Typography>
      </Tooltip>
      <span id={idRiwayat} hidden>{[sel.catatan, ...sel.seri.map((s) => s.teks)].filter(Boolean).join(', ')}</span>
    </Box>
  );
};

Sel.propTypes = { sel: PropTypes.object.isRequired, indeks: PropTypes.number.isRequired, onSesi: PropTypes.func.isRequired };

/** Sel tanpa angka (sekolah baru, menunggu absensi pertama, hari libur): bukan tautan, garis putus, dan keterangan. */
export const SelKosong = ({ sel, indeks }) => (
  <Box sx={[gayaSel(indeks), { '&:hover': { bgcolor: 'transparent' } }]}>
    <Box
      aria-hidden
      sx={(t) => ({
        position: 'absolute', top: 36, right: 'clamp(10px, 1.4vw, 24px)', width: 96, borderRadius: 0,
        borderTop: `2px dashed ${t.admin.warna.garis}`, [PONSEL]: { top: 38, right: 8, width: 44 },
      })}
    />
    <Typography variant="button" component="span" sx={{ display: 'block', color: 'text.secondary' }}>{sel.label}</Typography>
    <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', columnGap: 0.75 }}>
      <Typography variant="h1" component="span" color="text.secondary">{sel.nilai}</Typography>
      <Typography variant="subtitle1" component="span" sx={(t) => ({ color: t.admin.warna.tinta700 })}>{sel.satuan}</Typography>
    </Box>
    <Typography variant="body2" component="span" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{sel.keterangan}</Typography>
  </Box>
);
SelKosong.propTypes = { sel: PropTypes.object.isRequired, indeks: PropTypes.number.isRequired };

const Kisi = ({ children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', [DUA_BARIS]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }}>
    {children}
  </Box>
);
Kisi.propTypes = { children: PropTypes.node.isRequired };

const Ringkasan = ({ onSesi }) => {
  const hariIni = useHariSekolah();
  const kueri = useQuery(kueriRingkasan(hariIni));
  const jam = useQuery(kueriJamPulang);
  const zona = useSchoolTimezone();
  const keadaan = useKeadaan();
  const kosong = (daftar) => <Kisi>{daftar.map((sel, i) => <SelKosong key={sel.kunci} sel={sel} indeks={i} />)}</Kisi>;

  // Sekolah baru tanpa semester aktif: server menolak ringkasan, tetapi "belum ada murid" tetap benar.
  const isi = keadaan.baru && kueri.data === undefined && adalahTanpaSemesterAktif(kueri.error) ? kosong(stripBelumAda(keadaan)) : (
    <IsiKueri kueri={kueri} tinggi={120} hariIni={hariIni}>
      {(ringkasan) => {
        if (keadaan.baru) return kosong(stripBelumAda(keadaan));
        if (keadaan.libur) return kosong(stripLibur(ringkasan));
        const belum = keadaan.awal ? stripBelumAda(keadaan) : null;
        return (
          <Kisi>
            {susunSel(ringkasan, { selesai: !jam.isError && hariSelesai(ringkasan, jam.data, zona) }).map((sel, i) => (belum && !(sel.kunci === 'sesiBelumDiisi' && (keadaan.jadwalSelesai || ringkasan.hariIni.sesiWajib > 0))
              ? <SelKosong key={sel.kunci} sel={belum[i]} indeks={i} />
              : <Sel key={sel.kunci} sel={sel} indeks={i} onSesi={onSesi} />))}
          </Kisi>
        );
      }}
    </IsiKueri>
  );

  return (
    <Paper variant="outlined" component="section" aria-label="Ringkasan hari ini" sx={{ borderRadius: '12px', overflow: 'hidden', minHeight: 122 }}>
      {isi}
    </Paper>
  );
};

Ringkasan.propTypes = { onSesi: PropTypes.func.isRequired };

export default Ringkasan;
