// Satu sumber tampilan dropdown pilihan untuk semua kerangka: panel `Select` dan `Autocomplete`, barisnya, warna
// terpilih, dan centang di kanan. Acuannya apps/admin-sekolah/dasbor/umum/Dropdown.jsx. Menu aksi (role="menu") tidak
// tersentuh: semua selektor di sini terikat pada `listbox` dan `option`. Uji: src/theme/gayaDropdown.test.js.
import { alpha, darken } from '@mui/material/styles';
import { BAYANGAN_MENU, MEREK, RADIUS } from './admin/token.js';

const CENTANG = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'black\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M5 12l5 5l10 -10\'/%3E%3C/svg%3E")';

export function warnaPilihan(palette) {
  const { main, dark } = palette.primary;
  // Warna utama bawaan adalah warna merek rancangan: token acuan dipakai apa adanya.
  if (main.toUpperCase() === MEREK[500]) return { latar: MEREK[100], teks: MEREK[800], centang: MEREK[600] };
  // Tema warna lain (pengaturan tampilan) dan mode gelap: diturunkan dari warna utama yang sedang dipakai.
  // 0,16 = `selected` bawaan MUI; lebih pekat membuat keterangan `text.secondary` di baris tersorot di bawah 4,5:1.
  if (palette.mode === 'dark') return { latar: alpha(main, 0.16), teks: palette.text.primary, centang: main };
  return { latar: alpha(main, 0.12), teks: darken(main, 0.4), centang: dark };
}

const gayaPanel = (palette) => ({
  border: `1px solid ${palette.divider}`,
  borderRadius: RADIUS.tombol,
  boxShadow: BAYANGAN_MENU,
});

function gayaBaris(warna) {
  const sorot = { backgroundColor: warna.latar, color: warna.teks };
  return {
    minHeight: 40,
    padding: '6px 10px',
    borderRadius: RADIUS.tag,
    whiteSpace: 'normal',
    // Bukan 'anywhere': itu membuat kolom nama menyusut satu huruf per baris bila baris punya keterangan di kanan.
    overflowWrap: 'break-word',
    // Ruang centang selalu disediakan supaya teks tidak bergeser; 26 = centang 16 ditambah jarak 10.
    '&::after': {
      content: '""',
      flex: '0 0 26px',
      height: 16,
      marginLeft: 'auto',
      backgroundColor: warna.centang,
      maskImage: CENTANG,
      maskPosition: 'right center',
      maskRepeat: 'no-repeat',
      maskSize: '16px 16px',
      visibility: 'hidden',
      '@media (forced-colors: active)': { backgroundColor: 'CanvasText' },
    },
    '&:hover': sorot,
    '&[aria-selected="true"]': { ...sorot, fontWeight: 600 },
    '&[aria-selected="true"]::after': { visibility: 'visible' },
    '& .MuiListItemText-primary': { fontWeight: 'inherit' },
    // Baris berkotak centang (pilih ganda) sudah punya tanda sendiri.
    '&:has(.MuiCheckbox-root)::after': { display: 'none' },
  };
}

export default function gayaDropdown(theme) {
  const { palette } = theme;
  const warna = warnaPilihan(palette);
  const sorot = { backgroundColor: warna.latar, color: warna.teks };
  const panel = gayaPanel(palette);
  const catatan = { padding: '16px 10px', textAlign: 'center', color: palette.text.secondary };
  const baris = gayaBaris(warna);

  return {
    MuiMenu: {
      styleOverrides: {
        paper: {
          // Hanya menu milik Select (daftarnya `listbox`); menu aksi dan menu profil tetap.
          '&:has(> [role="listbox"])': { ...panel, marginTop: 6, '& > [role="listbox"]': { padding: 6 } },
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          '&[role="option"]': {
            ...baris,
            '&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible': sorot,
            '&.Mui-focusVisible': { ...sorot, outline: `2px solid ${palette.primary.main}`, outlineOffset: -2 },
            '&.Mui-disabled': { opacity: 0.55 },
            // Petunjuk "Pilih ..." bernilai kosong bukan pilihan: tanpa latar dan tanpa centang.
            '&.Mui-disabled[data-value=""]': {
              backgroundColor: 'transparent', color: 'inherit', fontWeight: 400, '&::after': { visibility: 'hidden' },
            },
          },
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: panel,
        popper: {
          '&[data-popper-placement*="bottom"] .MuiAutocomplete-paper': { marginTop: 6 },
          '&[data-popper-placement*="top"] .MuiAutocomplete-paper': { marginBottom: 6 },
        },
        listbox: {
          padding: 6,
          '& .MuiAutocomplete-option': {
            ...baris,
            justifyContent: 'flex-start',
            '&.Mui-focused, &.Mui-focusVisible': sorot,
            '&[aria-selected="true"], &[aria-selected="true"].Mui-focused, &[aria-selected="true"].Mui-focusVisible': sorot,
            '&.Mui-focusVisible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: -2 },
            '&[aria-disabled="true"]': { opacity: 0.55 },
          },
        },
        groupLabel: {
          padding: '10px 10px 4px',
          fontSize: '0.75rem',
          fontWeight: 600,
          lineHeight: 1.4,
          color: palette.text.secondary,
          backgroundColor: palette.background.paper,
        },
        groupUl: { '& .MuiAutocomplete-option': { paddingLeft: 10 } },
        noOptions: catatan,
        loading: catatan,
      },
    },
  };
}
