// Isian rancangan: label (.fld), kartu pilihan (.opt), dua kolom (.opt2), dan galat (.err).
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertCircle } from '@tabler/icons-react';
import { PONSEL } from './layar.js';
import { huruf } from './rancangan.js';

const GAYA_LABEL = {
  display: 'block', m: '0 0 6px', p: 0, ...huruf('13px', { fontWeight: 600, lineHeight: 1.4 }), [PONSEL]: { fontSize: '12.5px' },
};

const Penghitung = ({ children }) => (
  <Box component="span" sx={(t) => ({ float: 'right', fontWeight: 400, color: t.admin.warna.tinta500 })}>{children}</Box>
);
Penghitung.propTypes = { children: PropTypes.node.isRequired };

/** `kelompok`: fieldset dengan legend (pilihan); selain itu div dengan label. `tanpaJarak`: isian terakhir. */
export const Bidang = ({ label, untuk, idLabel, penghitung, kelompok = false, children, ...lainnya }) => (
  <Box component={kelompok ? 'fieldset' : 'div'} {...lainnya} sx={{ m: '0 0 16px', border: 0, p: 0, minWidth: 0 }}>
    <Box component={kelompok ? 'legend' : 'label'} htmlFor={untuk} id={idLabel} sx={GAYA_LABEL}>
      {label}
      {penghitung && <>{' '}<Penghitung>{penghitung}</Penghitung></>}
    </Box>
    {children}
  </Box>
);
Bidang.propTypes = {
  label: PropTypes.string.isRequired,
  untuk: PropTypes.string,
  idLabel: PropTypes.string,
  penghitung: PropTypes.string,
  kelompok: PropTypes.bool,
  children: PropTypes.node,
};

export const DuaKolom = ({ children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', '& > label': { m: 0 } }}>{children}</Box>
);
DuaKolom.propTypes = { children: PropTypes.node.isRequired };

/** Kartu radio atau kotak centang. `keterangan`: catatan kecil di kanan (mis. "Belum tersedia"). */
export const KartuPilih = ({ jenis = 'radio', nama, nilai, dipilih, onUbah, nonaktif = false, fokusAwal = false, keterangan, children }) => (
  <Box
    component="label"
    sx={(t) => {
      const w = t.admin.warna;
      return {
        display: 'flex', alignItems: 'center', gap: '10px', minHeight: 44, p: '0 12px', m: '0 0 8px',
        border: `1px solid ${w.garis}`, borderRadius: '12px', cursor: nonaktif ? 'not-allowed' : 'pointer',
        '&:hover': { backgroundColor: nonaktif ? 'transparent' : w.kabut },
        '&:has(input:checked)': { borderColor: w.fokus, backgroundColor: w.tekan },
        [PONSEL]: { minHeight: 40, fontSize: '15px', p: '0 10px' },
      };
    }}
  >
    <Box
      component="input"
      type={jenis}
      name={nama}
      value={nilai}
      checked={dipilih}
      disabled={nonaktif}
      autoFocus={fokusAwal}
      onChange={onUbah}
      sx={(t) => ({ width: 18, height: 18, m: 0, flex: 'none', accentColor: t.admin.warna.fokus })}
    />
    {/* Keterangan turun ke baris kedua bila sempit, tanpa menambah tinggi kartu. */}
    <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: '8px', lineHeight: keterangan ? 1.25 : 'inherit' }}>
      <Box component="span" sx={{ opacity: nonaktif ? 0.55 : 1 }}>{children}</Box>
      {keterangan && (
        <Box component="span" sx={(t) => ({ fontSize: '13px', color: t.admin.warna.tinta500, whiteSpace: 'nowrap', [PONSEL]: { fontSize: '12px' } })}>
          {keterangan}
        </Box>
      )}
    </Box>
  </Box>
);
KartuPilih.propTypes = {
  jenis: PropTypes.oneOf(['radio', 'checkbox']),
  nama: PropTypes.string,
  nilai: PropTypes.string,
  dipilih: PropTypes.bool.isRequired,
  onUbah: PropTypes.func.isRequired,
  nonaktif: PropTypes.bool,
  fokusAwal: PropTypes.bool,
  keterangan: PropTypes.string,
  children: PropTypes.node.isRequired,
};

/** .err: teks gelap dengan ikon merah (bukan warna saja). Tanpa pesan tidak digambar. */
export const Galat = ({ id, children }) => (children ? (
  <Box id={id} role="alert" sx={(t) => ({ display: 'flex', alignItems: 'center', gap: '6px', mt: '6px', fontSize: '14px', color: t.admin.warna.tinta900 })}>
    <Box component="span" sx={(t) => ({ display: 'flex', flex: '0 0 14px', color: t.admin.status.alpa })}>
      <IconAlertCircle size={14} stroke={2} aria-hidden="true" />
    </Box>
    {children}
  </Box>
) : null);
Galat.propTypes = { id: PropTypes.string, children: PropTypes.node };
