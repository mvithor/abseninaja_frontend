// Tema portal Admin Sekolah, dirakit DI ATAS tema aplikasi yang sedang berlaku (ThemeProvider bersarang). Tanpa React.
// Mode terang memakai token desain. Mode gelap tidak dirancang: palet gelap yang ada dipertahankan dan hanya huruf,
// bentuk, ukuran, serta tata letak yang diterapkan.
import _ from 'lodash';
import { createTheme } from '@mui/material/styles';
import components from '../Components.jsx';
import {
  BAYANGAN_MENU, DURASI_CEPAT_MS, GRADASI_MEREK, HURUF_ISI, HURUF_JUDUL, LATAR_GELAP_DIALOG, MEDIA, MEREK, PERMUKAAN,
  RADIUS, STATUS, TINTA,
} from './token.js';

/** Warna menurut peran di layar. Komponen admin hanya membaca ini, jadi mode gelap ikut tanpa percabangan. */
export function peranWarna(palette) {
  if (palette.mode === 'dark') {
    return {
      kertas: palette.background.paper,
      latarHalaman: palette.background.default,
      kabut: palette.action.hover,
      tekan: palette.action.hover,
      garis: palette.divider,
      garisKontrol: palette.grey[200],
      tinta900: palette.text.primary,
      tinta700: palette.text.primary,
      tinta500: palette.text.secondary,
      aktifLatar: palette.primary.main,
      aktifTeks: palette.primary.contrastText,
      aktifIkon: palette.primary.contrastText,
      fokus: palette.primary.main,
      cincinIsian: palette.action.hover,
      utama: palette.primary.main,
      utamaHover: palette.primary.dark,
      utamaTeks: palette.primary.contrastText,
      tautan: palette.primary.main,
      avatarLunakLatar: palette.action.hover,
      avatarLunakTeks: palette.text.primary,
      tooltipLatar: palette.text.primary,
      tooltipTeks: palette.background.paper,
    };
  }
  return {
    kertas: PERMUKAAN.kertas,
    latarHalaman: PERMUKAAN.kertas,
    kabut: PERMUKAAN.kabut,
    tekan: MEREK[50],
    garis: PERMUKAAN.garis,
    garisKontrol: PERMUKAAN.garisKontrol,
    tinta900: TINTA[900],
    tinta700: TINTA[700],
    tinta500: TINTA[500],
    aktifLatar: MEREK[100],
    aktifTeks: MEREK[800],
    aktifIkon: MEREK[500],
    fokus: MEREK[500],
    cincinIsian: MEREK[100],
    utama: MEREK[500],
    utamaHover: MEREK[600],
    utamaTeks: PERMUKAAN.kertas,
    tautan: MEREK[600],
    avatarLunakLatar: MEREK[100],
    avatarLunakTeks: MEREK[800],
    tooltipLatar: TINTA[900],
    tooltipTeks: PERMUKAAN.kertas,
  };
}

const PALET_TERANG = {
  primary: { main: MEREK[500], light: MEREK[50], dark: MEREK[600], contrastText: PERMUKAAN.kertas },
  text: { primary: TINTA[900], secondary: TINTA[500] },
  background: { paper: PERMUKAAN.kertas, default: PERMUKAAN.kertas },
  divider: PERMUKAAN.garis,
  action: { hover: PERMUKAAN.kabut },
};

const PONSEL = `@media ${MEDIA.ponsel}`;

// Skala huruf hal 4 (desktop) dan hal 13 (ponsel). Teks tidak di bawah 13px kecuali label tebal 12px.
function susunHuruf() {
  const judul = (px, lebih) => ({ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: `${px / 16}rem`, lineHeight: 1.25, ...lebih });
  const isi = (px, berat, lebih) => ({ fontFamily: HURUF_ISI, fontWeight: berat, fontSize: `${px / 16}rem`, lineHeight: 1.6, ...lebih });
  const judulPonsel = { [PONSEL]: { fontSize: 'clamp(1.0625rem, 4.8vw, 1.25rem)' } };
  return {
    fontFamily: HURUF_ISI,
    fontWeightRegular: 400,
    fontWeightMedium: 600,
    fontWeightBold: 700,
    h1: judul(28, { [PONSEL]: { fontSize: 'clamp(1.25rem, 5.6vw, 1.375rem)' } }),
    h2: judul(26, judulPonsel),
    h3: judul(26, judulPonsel),
    h4: judul(20),
    h5: judul(18, { [PONSEL]: { fontSize: `${15 / 16}rem` } }),
    h6: judul(15),
    body1: isi(14, 400),
    body2: isi(14, 400),
    subtitle1: isi(15, 400),
    subtitle2: isi(14, 600),
    button: isi(13, 600, { textTransform: 'none' }),
    caption: isi(13, 400),
    overline: isi(12, 600, { textTransform: 'none', letterSpacing: 0 }),
  };
}

const cincinFokus = (warna) => ({ outline: `2px solid ${warna.fokus}`, outlineOffset: 2 });

function komponenAdmin(theme) {
  const w = theme.admin.warna;
  const gerakMati = theme.admin.kurangiGerak ? { transition: 'none !important', animation: 'none !important' } : {};
  const transisi = theme.transitions.create(['background-color', 'border-color', 'color', 'box-shadow'], {
    duration: DURASI_CEPAT_MS,
    easing: 'ease',
  });
  const melayang = { boxShadow: theme.admin.bayanganMenu, borderRadius: RADIUS.tombol };
  return {
    MuiButtonBase: {
      defaultProps: theme.admin.kurangiGerak ? { disableRipple: true } : {},
      styleOverrides: { root: { '&.Mui-focusVisible': cincinFokus(w), ...gerakMati } },
    },
    // Dialog, menu, dan popover dipasang di portal: huruf harus menempel pada permukaannya sendiri.
    MuiPaper: { styleOverrides: { root: { fontFamily: HURUF_ISI, ...gerakMati }, outlined: { borderColor: w.garis } } },
    MuiBackdrop: { styleOverrides: { root: { '&:not(.MuiBackdrop-invisible)': { backgroundColor: LATAR_GELAP_DIALOG }, ...gerakMati } } },
    MuiPopover: { styleOverrides: { paper: melayang } },
    MuiDialog: { styleOverrides: { paper: melayang } },
    MuiDialogTitle: { styleOverrides: { root: { fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '1.125rem' } } },
    MuiTooltip: {
      defaultProps: { enterDelay: 350 },
      styleOverrides: {
        tooltip: { background: w.tooltipLatar, color: w.tooltipTeks, fontFamily: HURUF_ISI, fontSize: '0.8125rem', borderRadius: RADIUS.tag },
      },
    },
    // Kartu tidak berbayangan; bayangan hanya untuk lapisan melayang.
    MuiCard: {
      styleOverrides: { root: { boxShadow: 'none', border: `1px solid ${w.garis}`, borderRadius: RADIUS.tombol, padding: '24px 28px' } },
    },
    MuiCardContent: { styleOverrides: { root: { padding: 0, '&:last-child': { paddingBottom: 0 } } } },
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: RADIUS.tombol, transition: transisi, ...gerakMati },
        sizeSmall: { borderRadius: RADIUS.tag, minHeight: 34 },
        containedPrimary: { backgroundColor: w.utama, color: w.utamaTeks, '&:hover': { backgroundColor: w.utamaHover } },
        outlinedPrimary: { borderColor: w.utama, color: w.tautan, '&:hover': { backgroundColor: w.tekan, color: w.tautan, borderColor: w.utama } },
        textPrimary: { backgroundColor: 'transparent', color: w.tautan, '&:hover': { backgroundColor: w.kabut, color: w.tautan } },
      },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: RADIUS.tag } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: RADIUS.tombol } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', minHeight: 44, fontSize: '0.8125rem', fontWeight: 600 } } },
    MuiTableCell: {
      styleOverrides: {
        root: { fontSize: '0.9375rem', borderBottomColor: w.garis },
        head: { fontSize: '0.875rem', fontWeight: 600, color: w.tinta500 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: RADIUS.tombol,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: w.garisKontrol },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: w.tinta700 },
          '&.Mui-focused': { boxShadow: `0 0 0 3px ${w.cincinIsian}` },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: w.fokus, borderWidth: 1 },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.error.main },
        },
        input: { [PONSEL]: { fontSize: '1rem' } },
      },
    },
  };
}

export function susunTemaAdmin(temaDasar, { kurangiGerak = false } = {}) {
  const gelap = temaDasar.palette.mode === 'dark';
  const theme = createTheme({
    direction: temaDasar.direction,
    palette: gelap ? _.cloneDeep(temaDasar.palette) : _.merge(_.cloneDeep(temaDasar.palette), PALET_TERANG),
    shape: { borderRadius: RADIUS.tombol },
    shadows: temaDasar.shadows,
    typography: susunHuruf(),
    ...(kurangiGerak && { transitions: { create: () => 'none' } }),
  });
  theme.custom = { ...temaDasar.custom };
  theme.admin = {
    warna: peranWarna(theme.palette),
    status: STATUS,
    merek: MEREK,
    penanda: gelap ? theme.palette.action.hover : PERMUKAAN.penanda,
    gradasiMerek: GRADASI_MEREK,
    bayanganMenu: gelap ? theme.shadows[8] : BAYANGAN_MENU,
    kurangiGerak,
  };
  theme.components = _.merge(components(theme), komponenAdmin(theme));
  return theme;
}
