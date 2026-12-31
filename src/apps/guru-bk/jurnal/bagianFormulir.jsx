// Potongan formulir catatan (rancangan #jr-fm): bagian berjudul, isian berlabel dengan galatnya, pemilih, status,
// daftar murid terpilih, dan sakelar rahasia.
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconAlertCircle, IconX } from '@tabler/icons-react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk } from '../tampilan/potonganBk';

export const Bagian = ({ judul, keterangan, children }) => {
  const t = useToken();
  return (
    <Box component="section" sx={{ mb: '32px', borderRadius: '0px', '&:last-of-type': { mb: 0 } }}>
      <Box component="h4" sx={{ m: keterangan ? '0 0 4px' : '0 0 16px', font: `600 15px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
        {judul}
      </Box>
      {keterangan && (
        <Box component="p" sx={{ m: '0 0 16px', fontSize: 14, lineHeight: 1.7, color: t.t5 }}>
          {keterangan}
        </Box>
      )}
      {children}
    </Box>
  );
};

Bagian.propTypes = { judul: PropTypes.string.isRequired, keterangan: PropTypes.string, children: PropTypes.node };

export const Opsional = () => {
  const t = useToken();
  return (
    <Box component="span" sx={{ fontWeight: 400, fontSize: 14, lineHeight: 1, color: t.t5 }}>
      {' '}
      opsional
    </Box>
  );
};

/** Pembungkus satu isian: jarak bawah dan pesan galatnya. */
export const Isian = ({ galat, children }) => {
  const t = useToken();
  return (
    <Box sx={{ mb: '16px', minWidth: 0, borderRadius: '0px' }}>
      {children}
      {galat && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '6px', mt: '6px', fontSize: 14, color: t.darurat }}>
          <IconAlertCircle size={14} aria-hidden="true" />
          {galat}
        </Box>
      )}
    </Box>
  );
};

Isian.propTypes = { galat: PropTypes.string, children: PropTypes.node };

/** Dropdown rancangan untuk isian formulir; `onChange` menerima bentuk peristiwa seperti isian lain. */
export const Pilih = ({ name, label, value, kosong, opsi, galat = false, nonaktif = false, onChange, sxTombol }) => {
  const t = useToken();
  return (
    <Dropdown
      abaikanPilihUlang
      id={`jr-f-${name}`}
      label={label}
      teks={opsi.find((o) => o.kode === value)?.label ?? kosong}
      galat={Boolean(galat)}
      nonaktif={nonaktif}
      opsi={opsi.map((o) => ({ nilai: o.kode, teks: o.label, dipilih: o.kode === value }))}
      onPilih={(nilai) => onChange({ target: { name, value: nilai } })}
      sxTombol={{ minHeight: 44, ...(value ? null : { color: t.t5 }), ...sxTombol }}
    />
  );
};

Pilih.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  kosong: PropTypes.string,
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  galat: PropTypes.bool,
  nonaktif: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  sxTombol: PropTypes.object,
};

/** Status sebagai tombol bersegmen (.jr-fst): radio asli, jadi bisa dipindah dengan tombol panah. */
export const PilihStatus = ({ value, opsi, onChange }) => {
  const t = useToken();
  return (
    <Box
      role="radiogroup"
      aria-label="Status"
      sx={{ display: 'flex', gap: '2px', p: '2px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}
    >
      {opsi.map((o) => {
        const aktif = value === o.kode;
        return (
          <Box
            component="label"
            key={o.kode}
            sx={{
              position: 'relative',
              display: 'flex',
              flex: '1 1 0',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 40,
              px: '8px',
              borderRadius: '10px',
              cursor: 'pointer',
              textAlign: 'center',
              bgcolor: aktif ? t.m100 : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1.3 ${FONT_ISI}`,
              '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
              '&:focus-within': { outline: `2px solid ${t.m500}` },
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            <Box
              component="input"
              type="radio"
              name="status"
              value={o.kode}
              checked={aktif}
              onChange={onChange}
              sx={{ position: 'absolute', opacity: 0, width: 1, height: 1, m: 0 }}
            />
            {o.label}
          </Box>
        );
      })}
    </Box>
  );
};

PilihStatus.propTypes = {
  value: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  onChange: PropTypes.func.isRequired,
};

/** Murid terpilih sebagai daftar di bawah pencarian (.jr-sel). */
export const DaftarTerpilih = ({ siswa, onKeluarkan }) => {
  const t = useToken();
  if (!siswa.length) return null;
  return (
    <Box component="ul" aria-label="Murid dipilih" sx={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', m: '12px 0 0', p: 0 }}>
      {siswa.map((s) => (
        <Box component="li" key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '8px 8px 8px 12px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
          <AvatarInisialBk inisial={inisial(s.nama)} />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
            <Box component="b" sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflowWrap: 'anywhere' }}>{s.nama}</Box>
            <Box component="small" sx={{ fontSize: 14, lineHeight: 1.4, color: t.t5 }}>{s.kelas?.nama || '-'}</Box>
          </Box>
          <ButtonBase
            onClick={() => onKeluarkan(s.id)}
            aria-label={`Keluarkan ${s.nama}`}
            sx={{ ml: 'auto', flex: '0 0 36px', width: 36, height: 36, borderRadius: '8px', color: t.t7, '&:hover': { bgcolor: t.kertas }, [KASAR_BK]: { flexBasis: 44, width: 44, height: 44 } }}
          >
            <IconX size={16} aria-hidden="true" />
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
};

DaftarTerpilih.propTypes = { siswa: PropTypes.array.isRequired, onKeluarkan: PropTypes.func.isRequired };

/** Kotak Privasi dengan sakelar (.jr-pv, .jr-sw). */
export const SakelarRahasia = ({ aktif, onUbah, keterangan }) => {
  const t = useToken();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '20px', p: '16px 20px', borderRadius: `${RADIUS}px`, bgcolor: aktif ? t.m50 : t.kabut }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="b" id="jr-l-rahasia" sx={{ font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>Catatan rahasia</Box>
        <Box component="p" sx={{ m: '4px 0 0', fontSize: 14, lineHeight: 1.7, color: t.t5 }}>{keterangan}</Box>
      </Box>
      <ButtonBase
        role="switch"
        aria-checked={aktif}
        aria-labelledby="jr-l-rahasia"
        onClick={() => onUbah(!aktif)}
        sx={{
          position: 'relative',
          flex: '0 0 44px',
          width: 44,
          height: 26,
          borderRadius: '8px',
          bgcolor: aktif ? t.m500 : t.t4,
          transition: 'background-color .15s ease',
          '&::after': { content: '""', position: 'absolute', inset: '-9px -4px' },
          '&.Mui-focusVisible': { outline: `2px solid ${t.m500}`, outlineOffset: '2px' },
        }}
      >
        <Box
          component="i"
          aria-hidden
          sx={{ position: 'absolute', left: 3, top: 3, width: 20, height: 20, borderRadius: '6px', bgcolor: '#fff', transform: aktif ? 'translateX(18px)' : 'none', transition: 'transform .15s ease' }}
        />
      </ButtonBase>
    </Box>
  );
};

SakelarRahasia.propTypes = { aktif: PropTypes.bool.isRequired, onUbah: PropTypes.func.isRequired, keterangan: PropTypes.string.isRequired };

/** Kaki formulir (.dlg-f): menempel di dasar dialog, galat tetap terlihat walau isi digulir. */
export const KakiFormulir = ({ galat, children }) => {
  const t = useToken();
  return (
    <Box
      sx={{
        position: 'sticky',
        bottom: '-8px',
        zIndex: 2,
        mt: '24px',
        mb: '-8px',
        pt: '12px',
        pb: '24px',
        bgcolor: t.kertas,
        borderRadius: '0px',
        [PONSEL_BK]: { pb: 'calc(16px + env(safe-area-inset-bottom))' },
      }}
    >
      {galat && <Box sx={{ maxHeight: '40vh', overflow: 'auto', mb: '12px', borderRadius: '0px' }}>{galat}</Box>}
      <Box
        sx={{
          display: 'flex',
          // Di DOM Simpan lebih dulu; dibalik supaya tampil di kanan (dan di atas pada ponsel).
          justifyContent: 'flex-start',
          flexDirection: 'row-reverse',
          gap: '12px',
          borderRadius: '0px',
          '& .MuiButton-root': { minHeight: 40, height: 'auto', p: '0 20px', borderRadius: `${RADIUS}px`, font: `600 15px/1 ${FONT_ISI}`, [KASAR_BK]: { minHeight: 44 } },
          '& .MuiButton-root.MuiButton-contained': { bgcolor: t.tombolIsi, color: '#fff', boxShadow: 'none', '&:hover': { bgcolor: t.tombolTekan } },
          '& .MuiButton-root.Mui-disabled': { opacity: 0.55 },
          '& .MuiButton-root.MuiButton-outlined': { border: `1px solid ${t.garis}`, bgcolor: t.kertas, color: t.t7, '&:hover': { bgcolor: t.kabut } },
          [PONSEL_BK]: { flexDirection: 'column', '& .MuiButton-root': { width: '100%', minHeight: 44 } },
        }}
      >
        {children}
      </Box>
    </Box>
  );
};

KakiFormulir.propTypes = { galat: PropTypes.node, children: PropTypes.node };
