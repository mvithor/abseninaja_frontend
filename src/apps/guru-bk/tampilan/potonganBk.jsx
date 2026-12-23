import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, gayaJudul, gayaKartu, useToken } from './tokenBk';

/**
 * Tag kecil (prototipe .tg): isian lembut + ikon, tanpa garis tepi.
 * nada: 'penanda' (amber lembut, bawaan) · 'merek' · 'netral' · 'darurat' (isian penuh).
 */
export const Tag = ({ nada = 'penanda', icon: Icon, children, sx }) => {
  const t = useToken();
  const warna = {
    penanda: { bg: t.penanda, teks: t.t9, ikon: t.telat },
    merek: { bg: t.m100, teks: t.m800, ikon: t.m600 },
    netral: { bg: t.kabut, teks: t.t7, ikon: t.t5 },
    darurat: { bg: t.darurat, teks: t.kertas, ikon: t.kertas },
  }[nada];

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        minHeight: 24,
        px: '8px',
        borderRadius: `${RADIUS_TAG}px`,
        bgcolor: warna.bg,
        color: warna.teks,
        font: `600 12px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        '& svg': { color: warna.ikon, flex: '0 0 12px' },
        ...sx,
      }}
    >
      {Icon && <Icon size={12} />}
      {children}
    </Box>
  );
};

Tag.propTypes = {
  nada: PropTypes.oneOf(['penanda', 'merek', 'netral', 'darurat']),
  icon: PropTypes.elementType,
  children: PropTypes.node,
  sx: PropTypes.object,
};

/** Chip faktor perhatian (prototipe .ft): isian kabut, ikon dimensi berwarna merek. */
export const ChipFaktor = ({ icon: Icon, aktif = false, redup = false, children }) => {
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
        bgcolor: aktif ? t.m100 : t.kabut,
        color: aktif ? t.m800 : t.t9,
        font: `600 12px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        opacity: redup ? 0.35 : 1,
        transition: 'opacity .25s, background-color .14s',
        '& svg': { color: t.m600, flex: '0 0 14px' },
      }}
    >
      {Icon && <Icon size={14} />}
      {children}
    </Box>
  );
};

ChipFaktor.propTypes = {
  icon: PropTypes.elementType,
  aktif: PropTypes.bool,
  redup: PropTypes.bool,
  children: PropTypes.node,
};

/** Avatar inisial (prototipe .avt): bulat 36px, isian m100. */
export const AvatarInisialBk = ({ inisial, kelompok = false }) => {
  const t = useToken();
  return (
    <Box
      aria-hidden
      sx={{
        flex: '0 0 36px',
        height: 36,
        borderRadius: '18px',
        bgcolor: kelompok ? t.m200 : t.m100,
        color: t.m800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        font: `600 12px/1 ${FONT_ISI}`,
      }}
    >
      {inisial}
    </Box>
  );
};

AvatarInisialBk.propTypes = { inisial: PropTypes.string, kelompok: PropTypes.bool };

/** Tautan teks di kepala kartu (prototipe .lk) dengan panah opsional. */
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
      }}
    >
      {children}
      {panah && <IconArrowRight size={14} />}
    </ButtonBase>
  );
};

TautanKartu.propTypes = { onClick: PropTypes.func, panah: PropTypes.bool, children: PropTypes.node };

/** Tombol kecil di dalam kartu (prototipe .bk .bt): isian lembut, tanpa garis. */
export const TombolKecil = ({ onClick, children, sx }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        minHeight: 36,
        px: '14px',
        borderRadius: `${RADIUS_TAG}px`,
        bgcolor: t.m50,
        color: t.m800,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        '&:hover': { bgcolor: t.m100 },
        ...sx,
      }}
    >
      {children}
    </ButtonBase>
  );
};

TombolKecil.propTypes = { onClick: PropTypes.func, children: PropTypes.node, sx: PropTypes.object };

/**
 * Kartu dasbor: garis tipis, judul Poppins 18px, satu tautan aksi di kanan atas,
 * keterangan opsional di bawah judul.
 */
export const Kartu = ({ judul, aksiLabel, onAksi, keterangan, tandaJudul, children, sx }) => {
  const t = useToken();
  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: { xs: '20px', sm: '24px 28px' }, ...sx }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          mb: keterangan ? '6px' : '12px',
        }}
      >
        <Box component="h2" sx={{ ...gayaJudul(t), display: 'flex', alignItems: 'center', gap: '8px' }}>
          {judul}
          {tandaJudul}
        </Box>
        {aksiLabel && (
          <TautanKartu onClick={onAksi}>{aksiLabel}</TautanKartu>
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

/**
 * Keadaan kosong di dalam kartu: ikon besar netral, judul, penjelasan, dan satu ajakan opsional.
 * Mengikuti pola "panduan penyiapan" prototipe: kosong terasa wajar, bukan rusak.
 */
export const KeadaanKosongBk = ({ icon: Icon, judul, children, aksiLabel, onAksi }) => {
  const t = useToken();
  return (
    <Box sx={{ py: '28px', textAlign: 'center' }}>
      {Icon && (
        <Box sx={{ display: 'flex', justifyContent: 'center', color: t.t5, mb: '10px' }}>
          <Icon size={40} stroke={1.5} />
        </Box>
      )}
      <Box sx={{ font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      {children && (
        <Box sx={{ mt: '6px', fontSize: 14, lineHeight: 1.6, color: t.t5, maxWidth: 360, mx: 'auto' }}>
          {children}
        </Box>
      )}
      {aksiLabel && (
        <Box sx={{ mt: '14px' }}>
          <TombolKecil onClick={onAksi}>{aksiLabel}</TombolKecil>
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
};

/** Rangka memuat seukuran isi (prototipe: skeleton sebesar baris aslinya). */
export const RangkaBaris = ({ jumlah = 3, tinggi = 56 }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    {Array.from({ length: jumlah }, (_, i) => (
      <Skeleton key={i} variant="rounded" height={tinggi} sx={{ borderRadius: `${RADIUS}px` }} />
    ))}
  </Box>
);

RangkaBaris.propTypes = { jumlah: PropTypes.number, tinggi: PropTypes.number };

/** Baris yang bisa diklik di dalam kartu (prototipe .pg-i / .tj-i). */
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
 * Kontrol tersegmen (prototipe .bk-sc / .jd-seg / .jd-vw): wadah berlatar kabut,
 * opsi terpilih berlatar kertas. Dipakai pemilih lingkup dan pemilih tampilan kalender.
 */
export const Segmen = ({ opsi, value, onChange, penuhDiPonsel = false, ariaLabel }) => {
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
        width: penuhDiPonsel ? { xs: '100%', sm: 'auto' } : 'auto',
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
              flex: penuhDiPonsel ? { xs: 1, sm: '0 0 auto' } : '0 0 auto',
              minHeight: 40,
              px: '16px',
              borderRadius: '10px',
              bgcolor: aktif ? t.kertas : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: aktif ? t.kertas : t.m50 },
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
};

/** Tombol aksi utama (prototipe .btn-p): isian merek padat, tanpa garis tepi. */
export const TombolUtama = ({ onClick, icon: Icon, children, sx }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        minHeight: 40,
        px: '20px',
        borderRadius: `${RADIUS}px`,
        bgcolor: t.tombolIsi,
        color: '#fff',
        '&:hover': { bgcolor: t.tombolTekan },
        font: `600 15px/1 ${FONT_ISI}`,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {Icon && <Icon size={18} />}
      {children}
    </ButtonBase>
  );
};

TombolUtama.propTypes = {
  onClick: PropTypes.func,
  icon: PropTypes.elementType,
  children: PropTypes.node,
  sx: PropTypes.object,
};
