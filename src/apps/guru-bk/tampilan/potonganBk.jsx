import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';
import {
  FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, RADIUS_TAG, gayaJudul, gayaKartu, useToken,
} from './tokenBk';

// Potongan tampilan bersama portal Guru BK. Angka disalin dari rancangan `dasbor-guru-bk.html`.
// Aturan rancangan: label status dan chip hanya tulisan, tanpa ikon dan tanpa titik warna.

/**
 * Tag kecil (rancangan .tg): isian lembut, tanpa garis tepi.
 * nada: 'penanda' (amber lembut, bawaan) · 'merek' · 'netral' · 'darurat' (isian penuh) · 'polos' (tulisan saja).
 */
export const Tag = ({ nada = 'penanda', children, sx }) => {
  const t = useToken();
  const warna = {
    penanda: { bg: t.penanda, teks: t.t9 },
    merek: { bg: t.m100, teks: t.m800 },
    netral: { bg: t.kabut, teks: t.t7 },
    darurat: { bg: t.darurat, teks: t.kertas },
    polos: { bg: 'transparent', teks: t.t7 },
  }[nada];

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        minHeight: 24,
        px: nada === 'polos' ? 0 : '8px',
        borderRadius: `${RADIUS_TAG}px`,
        bgcolor: warna.bg,
        color: warna.teks,
        font: `600 12px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
};

Tag.propTypes = {
  nada: PropTypes.oneOf(['penanda', 'merek', 'netral', 'darurat', 'polos']),
  children: PropTypes.node,
  sx: PropTypes.object,
};

/** Status sesi, jurnal, atau pengaduan (rancangan .jd-s, .jr-s, .ad-s): tulisan 13px tebal. */
export const LabelStatusBk = ({ nada = 'utama', children, sx }) => {
  const t = useToken();
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        font: `600 13px/1.4 ${FONT_ISI}`,
        color: { utama: t.t9, sukses: t.sukses, redup: t.t7 }[nada],
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
};

LabelStatusBk.propTypes = {
  nada: PropTypes.oneOf(['utama', 'sukses', 'redup']),
  children: PropTypes.node,
  sx: PropTypes.object,
};

/** Chip faktor perhatian (rancangan .ft): isian kabut. `aktif` = .ft.on, `lembut` = .ft.out. */
export const ChipFaktor = ({ aktif = false, lembut = false, redup = false, children }) => {
  const t = useToken();
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        minHeight: 28,
        px: '10px',
        borderRadius: `${RADIUS_TAG}px`,
        bgcolor: aktif ? t.m100 : lembut ? t.m50 : t.kabut,
        color: aktif || lembut ? t.m800 : t.t9,
        font: `600 12px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        opacity: redup ? 0.35 : 1,
        transition: 'opacity .25s, background-color .14s',
      }}
    >
      {children}
    </Box>
  );
};

ChipFaktor.propTypes = {
  aktif: PropTypes.bool,
  lembut: PropTypes.bool,
  redup: PropTypes.bool,
  children: PropTypes.node,
};

/** Avatar inisial (rancangan .avt): bulat 36px, isian m100. `ukuran={48}` untuk kepala profil. */
export const AvatarInisialBk = ({ inisial, kelompok = false, ukuran = 36 }) => {
  const t = useToken();
  return (
    <Box
      aria-hidden
      sx={{
        flex: `0 0 ${ukuran}px`,
        height: ukuran,
        borderRadius: `${ukuran / 2}px`,
        bgcolor: kelompok ? t.m200 : t.m100,
        color: t.m800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        font: `600 ${ukuran >= 48 ? 15 : 12}px/1 ${FONT_ISI}`,
      }}
    >
      {inisial}
    </Box>
  );
};

AvatarInisialBk.propTypes = { inisial: PropTypes.string, kelompok: PropTypes.bool, ukuran: PropTypes.number };

/** Tautan teks di kepala kartu (rancangan .lk) dengan panah opsional. */
export const TautanKartu = ({ onClick, panah = true, children }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        minHeight: 44,
        px: '4px',
        borderRadius: `${RADIUS_TAG}px`,
        color: t.m600,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        '&:hover': { textDecoration: 'underline' },
      }}
    >
      {children}
      {panah && <IconArrowRight size={14} />}
    </ButtonBase>
  );
};

TautanKartu.propTypes = { onClick: PropTypes.func, panah: PropTypes.bool, children: PropTypes.node };

/** Tombol kecil di dalam kartu (rancangan .bk .bt): isian lembut, tanpa garis. */
export const TombolKecil = ({ onClick, children, sx, ...lainnya }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      {...lainnya}
      sx={{
        minHeight: 36,
        px: '14px',
        borderRadius: `${RADIUS_TAG}px`,
        bgcolor: t.m50,
        color: t.m800,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        '&:hover': { bgcolor: t.m100 },
        '&:active': { bgcolor: t.m200 },
        '&.Mui-disabled': { opacity: 0.55 },
        [PONSEL_BK]: { fontSize: '12.5px' },
        ...sx,
      }}
    >
      {children}
    </ButtonBase>
  );
};

TombolKecil.propTypes = { onClick: PropTypes.func, children: PropTypes.node, sx: PropTypes.object };

/**
 * Kartu (rancangan .kt): garis tipis, judul Poppins 18px, penanda dan tautan aksi di kanan kepala,
 * keterangan opsional di bawah judul.
 */
export const Kartu = ({ judul, aksiLabel, onAksi, keterangan, tandaJudul, children, sx }) => {
  const t = useToken();
  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: '24px 28px', [PONSEL_BK]: { p: '16px 14px' }, ...sx }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          mb: keterangan ? '6px' : '12px',
          [PONSEL_BK]: { flexWrap: 'wrap' },
        }}
      >
        <Box component="h2" sx={{ ...gayaJudul(t), minWidth: 0 }}>
          {judul}
        </Box>
        {(tandaJudul || aksiLabel) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 'none' }}>
            {tandaJudul}
            {aksiLabel && <TautanKartu onClick={onAksi}>{aksiLabel}</TautanKartu>}
          </Box>
        )}
      </Box>
      {keterangan && (
        <Box sx={{ mb: '14px', fontSize: 15, lineHeight: 1.5, color: t.t5 }}>{keterangan}</Box>
      )}
      {children}
    </Box>
  );
};

Kartu.propTypes = {
  judul: PropTypes.node.isRequired,
  aksiLabel: PropTypes.string,
  onAksi: PropTypes.func,
  keterangan: PropTypes.node,
  tandaJudul: PropTypes.node,
  children: PropTypes.node,
  sx: PropTypes.object,
};

const GAYA_TOMBOL = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  minHeight: 44,
  px: '20px',
  borderRadius: `${RADIUS}px`,
  font: `600 14px/1 ${FONT_ISI}`,
  whiteSpace: 'nowrap',
  '&.Mui-disabled': { opacity: 0.55 },
  [PONSEL_BK]: { minHeight: 40, px: '16px', fontSize: '13px' },
  [KASAR_BK]: { minHeight: 44 },
};

const buatTombol = (nama, warna) => {
  const Tombol = ({ onClick, icon: Icon, children, sx, ...lainnya }) => {
    const t = useToken();
    return (
      <ButtonBase onClick={onClick} {...lainnya} sx={{ ...GAYA_TOMBOL, ...warna(t), ...sx }}>
        {Icon && <Icon size={16} />}
        {children}
      </ButtonBase>
    );
  };
  Tombol.propTypes = {
    onClick: PropTypes.func,
    icon: PropTypes.elementType,
    children: PropTypes.node,
    sx: PropTypes.object,
  };
  Tombol.displayName = nama;
  return Tombol;
};

/** Tombol aksi utama (rancangan .btn-p): isian merek padat, tanpa garis tepi. */
export const TombolUtama = buatTombol('TombolUtama', (t) => ({
  bgcolor: t.tombolIsi,
  color: '#fff',
  '&:hover': { bgcolor: t.tombolTekan },
  '&:active': { bgcolor: t.m800 },
}));

/** Tombol sekunder (rancangan .btn-s): garis merek, isian kertas. */
export const TombolGaris = buatTombol('TombolGaris', (t) => ({
  border: `1px solid ${t.m500}`,
  bgcolor: t.kertas,
  color: t.m600,
  '&:hover': { bgcolor: t.m50 },
  '&:active': { bgcolor: t.m100 },
}));

/** Tombol Batal dan sejenisnya: garis abu tipis, tidak polos. */
export const TombolBatal = buatTombol('TombolBatal', (t) => ({
  border: `1px solid ${t.garis}`,
  bgcolor: t.kertas,
  color: t.t7,
  '&:hover': { bgcolor: t.kabut },
}));

/**
 * Keadaan kosong (rancangan .em): kotak ikon 48px, judul, penjelasan, dan satu ajakan opsional.
 * `ringkas` = .em.mini. Tombol ajakan memakai gaya `.btn-s`.
 */
export const KeadaanKosongBk = ({ icon: Icon, judul, children, aksiLabel, onAksi, ringkas = false }) => {
  const t = useToken();
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        p: ringkas ? '24px 12px 20px' : '36px 16px 32px',
        [PONSEL_BK]: { p: '28px 8px 24px' },
      }}
    >
      {Icon && (
        <Box
          aria-hidden
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 48,
            height: 48,
            mb: '12px',
            borderRadius: `${RADIUS}px`,
            bgcolor: t.m50,
            border: `1px solid ${t.m100}`,
            color: t.m600,
          }}
        >
          <Icon size={24} stroke={1.6} />
        </Box>
      )}
      <Box component="h3" sx={{ m: 0, font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      {children && (
        <Box sx={{ mt: '4px', fontSize: 15, lineHeight: 1.6, color: t.t5, maxWidth: '40ch' }}>
          {children}
        </Box>
      )}
      {aksiLabel && (
        <Box sx={{ mt: '16px' }}>
          <TombolGaris onClick={onAksi}>{aksiLabel}</TombolGaris>
        </Box>
      )}
    </Box>
  );
};

KeadaanKosongBk.propTypes = {
  icon: PropTypes.elementType,
  judul: PropTypes.string.isRequired,
  children: PropTypes.node,
  aksiLabel: PropTypes.string,
  onAksi: PropTypes.func,
  ringkas: PropTypes.bool,
};

/** Rangka memuat seukuran isi. */
export const RangkaBaris = ({ jumlah = 3, tinggi = 56 }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    {Array.from({ length: jumlah }, (_, i) => (
      <Skeleton key={i} variant="rounded" animation="wave" height={tinggi} sx={{ borderRadius: `${RADIUS}px` }} />
    ))}
  </Box>
);

RangkaBaris.propTypes = { jumlah: PropTypes.number, tinggi: PropTypes.number };

/** Baris yang bisa diklik di dalam kartu (rancangan .pg-i / .tj-i). */
export const BarisKlik = ({ onClick, ariaLabel, children, tinggiMin = 56 }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={ariaLabel}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        width: 'calc(100% + 24px)',
        mx: '-12px',
        p: '12px',
        minHeight: tinggiMin,
        borderRadius: `${RADIUS}px`,
        textAlign: 'left',
        '&:hover, &.Mui-focusVisible': { bgcolor: t.kabut },
      }}
    >
      {children}
    </ButtonBase>
  );
};

BarisKlik.propTypes = {
  onClick: PropTypes.func,
  ariaLabel: PropTypes.string,
  children: PropTypes.node,
  tinggiMin: PropTypes.number,
};

/**
 * Kontrol tersegmen (rancangan .bk-sc / .jd-seg / .jr-seg): wadah berlatar kabut, opsi terpilih berlatar
 * kertas. `tinggi`: 44 untuk pemilih lingkup, 40 bawaan, 36 untuk papan pengaduan.
 */
export const Segmen = ({ opsi, value, onChange, penuhDiPonsel = false, ariaLabel, tinggi = 40 }) => {
  const t = useToken();
  return (
    <Box
      role="group"
      aria-label={ariaLabel}
      sx={{
        display: 'inline-flex',
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kabut,
        p: '3px',
        gap: '2px',
        flex: '0 0 auto',
        ...(penuhDiPonsel && { [PONSEL_BK]: { width: '100%' } }),
      }}
    >
      {opsi.map((o) => {
        const aktif = o.nilai === value;
        return (
          <ButtonBase
            key={o.nilai}
            onClick={() => onChange(o.nilai)}
            aria-pressed={aktif}
            sx={{
              flex: '0 0 auto',
              minHeight: tinggi,
              px: '16px',
              borderRadius: '10px',
              bgcolor: aktif ? t.kertas : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: aktif ? t.kertas : t.m50 },
              ...(penuhDiPonsel && { [PONSEL_BK]: { flex: '1 1 0', px: '8px' } }),
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

Segmen.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.string, label: PropTypes.string })).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  penuhDiPonsel: PropTypes.bool,
  ariaLabel: PropTypes.string,
  tinggi: PropTypes.number,
};
