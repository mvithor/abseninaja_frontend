// Panel "Siapkan sekolah": delapan langkah dalam dua tahap. Isinya dari aturan/penyiapan.js; status dari server.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, Button, Paper, Typography } from '@mui/material';
import { IconAlertTriangle, IconCheck, IconChevronDown, IconChevronUp, IconLock } from '@tabler/icons-react';
import { JUMLAH_LANGKAH, susunPanel } from '../aturan/penyiapan.js';
import { RUTE, RUTE_TETAP, RUTE_UBAH, TAUTAN_LANJUTAN } from '../aturan/tujuan.js';
import { PONSEL } from '../umum/layar.js';
import useTujuanLangkah from '../useTujuanLangkah.js';

const TAUTAN = { minWidth: 0, minHeight: 44, px: 1.25, my: '-6px', [PONSEL]: { ml: '-10px' } };
// .btn-s rancangan.
const TOMBOL_BERIKUT = {
  minHeight: 44, px: '20px', my: '-6px', whiteSpace: 'nowrap', borderRadius: '12px', fontSize: '14px',
  [PONSEL]: { minHeight: 40, px: '16px', fontSize: '13px' },
};

const Aksi = ({ langkah, onBuka, sibuk }) => {
  const { n, status, aksi, alasan, berikut } = langkah;
  if (status === 'terkunci') {
    return (
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'flex-start', gap: 0.75, pt: '5px', whiteSpace: 'nowrap', [PONSEL]: { whiteSpace: 'normal', pt: 0 } }}>
        <Box component="span" aria-hidden sx={{ display: 'inline-flex', pt: '3px' }}><IconLock size={14} stroke={1.8} /></Box>
        <Typography variant="subtitle1" component="span" color="text.secondary">{alasan}</Typography>
      </Box>
    );
  }
  if (status === 'selesai') {
    const lanjutan = TAUTAN_LANJUTAN[n];
    return (
      <>
        <Button variant="text" size="small" sx={TAUTAN} component={Link} to={RUTE_UBAH[n]} aria-label={`Ubah ${langkah.judul}`}>Ubah</Button>
        {lanjutan && <Button variant="text" size="small" sx={TAUTAN} component={Link} to={lanjutan.ke}>{lanjutan.label}</Button>}
      </>
    );
  }
  const tujuan = RUTE_TETAP[n] ? { component: Link, to: RUTE_TETAP[n] } : { onClick: () => onBuka(n), disabled: sibuk };
  return (
    <Button
      {...tujuan}
      size="small"
      variant={berikut ? 'outlined' : 'text'}
      sx={berikut ? TOMBOL_BERIKUT : TAUTAN}
    >
      {aksi}
    </Button>
  );
};
Aksi.propTypes = { langkah: PropTypes.object.isRequired, onBuka: PropTypes.func.isRequired, sibuk: PropTypes.bool.isRequired };

const Nomor = ({ langkah }) => {
  const selesai = langkah.status === 'selesai';
  const terkunci = langkah.status === 'terkunci';
  return (
    <Box
      aria-hidden
      sx={(t) => ({
        display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: '50%',
        border: `1.5px solid ${selesai ? t.admin.merek[600] : terkunci ? t.admin.warna.garis : t.admin.warna.garisKontrol}`,
        bgcolor: selesai ? t.admin.merek[600] : terkunci ? t.admin.warna.kabut : 'transparent',
        color: selesai ? t.admin.merek[50] : t.admin.warna.tinta700,
        fontSize: '0.8125rem', fontWeight: 600,
      })}
    >
      {selesai ? <IconCheck size={16} stroke={2} /> : terkunci ? <IconLock size={15} stroke={1.8} /> : langkah.n}
    </Box>
  );
};
Nomor.propTypes = { langkah: PropTypes.object.isRequired };

const Baris = ({ langkah, onBuka, sibuk }) => (
  <Box
    component="li"
    aria-current={langkah.berikut ? 'step' : undefined}
    sx={(t) => ({
      display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) minmax(0, auto)', gap: '4px 16px', alignItems: 'start',
      p: '14px 16px', mx: '-16px', borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0,
      '&:first-of-type': { borderTopColor: 'transparent' },
      ...(langkah.berikut && { bgcolor: t.admin.merek[50], borderRadius: '12px', borderTopColor: 'transparent', '& + li': { borderTopColor: 'transparent' } }),
      [PONSEL]: { gridTemplateColumns: '32px minmax(0, 1fr)', p: '14px 12px', mx: '-12px' },
    })}
  >
    <Nomor langkah={langkah} />
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2" component="div" sx={{ pt: '3px' }}>
        <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>{`Langkah ${langkah.n}. `}</Box>
        {langkah.judul}
        {langkah.tanda && (
          <Box component="small" sx={(t) => ({ ml: 1, fontSize: '0.75rem', fontWeight: 600, color: t.admin.merek[700] })}>{langkah.tanda}</Box>
        )}
      </Typography>
      <Typography variant="subtitle1" component="div" color="text.secondary">{langkah.syarat}</Typography>
      {langkah.peringatan && (
        <Box sx={(t) => ({ display: 'flex', alignItems: 'flex-start', gap: 1, mt: 1, p: '8px 12px', borderRadius: '6px', bgcolor: t.admin.penanda })}>
          <Box component="span" aria-hidden sx={(t) => ({ display: 'inline-flex', pt: '4px', color: t.admin.status.terlambat })}>
            <IconAlertTriangle size={14} stroke={2} />
          </Box>
          <Typography variant="subtitle1" component="span">{langkah.peringatan}</Typography>
        </Box>
      )}
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.75, minHeight: 32, [PONSEL]: { gridColumn: 2, justifyContent: 'flex-start', minHeight: 0 } }}>
      <Aksi langkah={langkah} onBuka={onBuka} sibuk={sibuk} />
    </Box>
  </Box>
);
Baris.propTypes = { langkah: PropTypes.object.isRequired, onBuka: PropTypes.func.isRequired, sibuk: PropTypes.bool.isRequired };

/** Tahap yang semua langkahnya selesai terciut sampai diminta. */
export const Tahap = ({ tahap, onBuka, sibuk }) => {
  const [terbuka, setTerbuka] = useState(false);
  const tampil = !tahap.semua || terbuka;
  const idDaftar = `penyiapan-tahap-${tahap.kode}`;
  return (
    <Box sx={(t) => ({ borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, pt: 2, mt: 1 })}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, [PONSEL]: { flexDirection: 'column', gap: 0.75 } }}>
        <Box>
          <Typography variant="h6" component="h3">{tahap.judul}</Typography>
          <Typography variant="subtitle1" component="p" color="text.secondary">{tahap.sub}</Typography>
        </Box>
        <Box sx={(t) => ({ display: 'inline-flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap', color: t.admin.warna.tinta700 })}>
          {tahap.semua && <Box component="span" aria-hidden sx={(t) => ({ display: 'inline-flex', color: t.admin.merek[600] })}><IconCheck size={14} stroke={2} /></Box>}
          <Typography variant="button" component="span">{`${tahap.jumlah} dari ${tahap.total}${tahap.semua ? ' selesai' : ''}`}</Typography>
        </Box>
      </Box>
      {tahap.semua && (
        <Button
          variant="text"
          size="small"
          aria-expanded={tampil}
          aria-controls={tampil ? idDaftar : undefined}
          endIcon={tampil ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
          onClick={() => setTerbuka((v) => !v)}
          sx={{ minHeight: 44, px: 1.25, ml: -1.25, mt: 0.5 }}
        >
          {tampil ? 'Sembunyikan langkah' : `Lihat ${tahap.total} langkah`}
        </Button>
      )}
      {tampil && (
        <Box component="ol" id={idDaftar} sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}>
          {tahap.langkah.map((l) => <Baris key={l.n} langkah={l} onBuka={onBuka} sibuk={sibuk} />)}
        </Box>
      )}
    </Box>
  );
};
Tahap.propTypes = { tahap: PropTypes.object.isRequired, onBuka: PropTypes.func.isRequired, sibuk: PropTypes.bool.isRequired };

const tautanKaki = (t) => ({ color: t.admin.warna.tautan, textDecoration: 'underline' });

/** `penyiapan`: jawaban yang sah atau null. Panel tidak tampil tanpa jawaban atau bila delapan langkah selesai. */
const PanelPenyiapan = ({ penyiapan }) => {
  const panel = susunPanel(penyiapan);
  const { buka, sibuk } = useTujuanLangkah();
  if (!panel) return null;
  const persen = (panel.jumlah / JUMLAH_LANGKAH) * 100;
  const hitungan = `${panel.jumlah} dari ${JUMLAH_LANGKAH}`;

  return (
    <Paper variant="outlined" component="section" aria-labelledby="judul-penyiapan" sx={{ borderRadius: '12px', p: '24px 28px', [PONSEL]: { p: '18px 16px' } }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2.5, mb: 2, '@media (max-width:900px)': { flexDirection: 'column', gap: 1 } }}>
        <Box>
          <Typography id="judul-penyiapan" variant="h5" component="h2">Siapkan sekolah</Typography>
          <Typography variant="subtitle1" component="p" color="text.secondary">{panel.keterangan}</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: '0 0 240px', pt: 0.75, '@media (max-width:900px)': { flex: 'none', width: '100%', pt: 0 } }}>
          <Box
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={JUMLAH_LANGKAH}
            aria-valuenow={panel.jumlah}
            aria-label={`${hitungan} langkah selesai`}
            sx={(t) => ({ flex: 1, height: 8, borderRadius: '4px', bgcolor: t.admin.warna.garis, overflow: 'hidden' })}
          >
            <Box sx={(t) => ({ width: `${persen}%`, height: '100%', borderRadius: '4px', bgcolor: t.admin.merek[500] })} />
          </Box>
          <Typography variant="button" component="span" sx={{ whiteSpace: 'nowrap' }}>{hitungan}</Typography>
        </Box>
      </Box>
      {panel.tahap.map((t) => <Tahap key={t.kode} tahap={t} onBuka={buka} sibuk={sibuk} />)}
      <Typography
        variant="subtitle1"
        component="p"
        color="text.secondary"
        sx={(t) => ({ borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, mt: 1.5, pt: 1.75 })}
      >
        <Box component="strong" sx={(t) => ({ fontWeight: 600, color: t.admin.warna.tinta700 })}>Sesudahnya, tidak wajib di awal:</Box>
        {' '}
        <Box component={Link} to={RUTE.waliMurid} sx={tautanKaki}>akun wali murid</Box>
        {' untuk izin dan notifikasi, lalu '}
        <Box component={Link} to={RUTE.agenda} sx={tautanKaki}>kalender akademik</Box>
        .
      </Typography>
    </Paper>
  );
};

PanelPenyiapan.propTypes = { penyiapan: PropTypes.object };

export default PanelPenyiapan;
