import { warnaTeksStatus } from './kontras.js';
import { gayaFokusIsian, gayaPaginasi } from './gayaBersama.js';
import gayaDropdown from './gayaDropdown.js';

const BERSTATUS = ['success', 'error', 'info', 'warning'];
const PILIHAN_AKSI = '& .MuiAlert-action .MuiButton-root:not(.MuiButton-contained):not(:hover)';
const huruf = (nama) => nama[0].toUpperCase() + nama.slice(1);

// Tombol text dan outlined diisi warna utama saat hover, sehingga tulisannya mengikuti `contrastText`.
function gayaTombol(palette) {
  const latarHalaman = [palette.background.paper, palette.background.default];
  const gaya = {};
  for (const c of ['primary', 'secondary', ...BERSTATUS]) {
    const { main, light, contrastText } = palette[c];
    const hover = { '&:hover': { backgroundColor: main, color: contrastText } };
    gaya[`text${huruf(c)}`] = { backgroundColor: light, ...hover };
    gaya[`outlined${huruf(c)}`] = { ...hover };
    if (BERSTATUS.includes(c)) {
      gaya[`text${huruf(c)}`].color = warnaTeksStatus(palette, c, [light]);
      gaya[`outlined${huruf(c)}`].color = warnaTeksStatus(palette, c, latarHalaman);
    }
  }
  gaya.textWarning.color = palette.text.primary;
  gaya.outlinedWarning.color = palette.text.primary;
  return gaya;
}

function gayaChipBergaris(palette) {
  const latarHalaman = [palette.background.paper, palette.background.default];
  return Object.fromEntries(
    BERSTATUS.map((c) => [`outlined${huruf(c)}`, { color: warnaTeksStatus(palette, c, latarHalaman) }]),
  );
}

function gayaAlert(palette) {
  const latarHalaman = [palette.background.paper, palette.background.default];
  const gaya = {};
  for (const c of BERSTATUS) {
    const { main, light, contrastText } = palette[c];
    gaya[`filled${huruf(c)}`] = { color: contrastText };
    gaya[`standard${huruf(c)}`] = { backgroundColor: light, color: warnaTeksStatus(palette, c, [light]) };
    gaya[`outlined${huruf(c)}`] = { borderColor: main, color: warnaTeksStatus(palette, c, latarHalaman) };
  }
  // Peringatan memakai warna teks biasa pada kedua mode; amber tinggal pada ikon dan garis.
  for (const slot of ['standardWarning', 'outlinedWarning']) {
    gaya[slot].color = palette.text.primary;
    gaya[slot][PILIHAN_AKSI] = { color: palette.text.primary };
  }
  return gaya;
}

export default function components(theme) {
    return {
      MuiCssBaseline: {
        styleOverrides: {
          '*': {
            boxSizing: 'border-box',
          },
          html: {
            height: '100%',
            width: '100%',
          },
          a: {
            textDecoration: 'none',
          },
          body: {
            height: '100%',
            margin: 0,
            padding: 0,
          },
          '#root': {
            height: '100%',
          },
          "*[dir='rtl'] .buyNowImg": {
            transform: 'scaleX(-1)',
          },
          '.border-none': {
            border: '0px',
            td: {
              border: '0px',
            },
          },
          '.btn-xs': {
            minWidth: '30px !important',
            width: '30px',
            height: '30px',
            borderRadius: '6px !important',
            padding: '0px !important',
          },
          '.hover-text-primary:hover .text-hover': {
            color: theme.palette.primary.main,
          },
          '.hoverCard:hover': {
            scale: '1.01',
            transition: ' 0.1s ease-in',
          },
          '.signup-bg': {
            position: 'absolute',
            top: 0,
            right: 0,
            height: '100%',
          },
          '.MuiBox-root': {
            borderRadius: theme.shape.borderRadius,
          },
          '.MuiCardHeader-action': {
            alignSelf: 'center !important',
          },
          '.emoji-picker-react .emoji-scroll-wrapper': {
            overflowX: 'hidden',
          },
          '.scrollbar-container': {
            borderRight: '0 !important',
          },
          '.theme-timeline .MuiTimelineOppositeContent-root': {
            minWidth: '90px',
          },
          '.MuiAlert-root .MuiAlert-icon': {
            color: 'inherit!important',
          },
          // Tulisan peringatan memakai warna teks biasa; ikonnya tetap amber.
          '.MuiAlert-root.MuiAlert-colorWarning:not(.MuiAlert-filled) .MuiAlert-icon': {
            color: `${theme.palette.warning.main}!important`,
          },
          '.MuiTimelineConnector-root': {
            width: '1px !important',
          },
          ' .simplebar-scrollbar:before': {
            background: `${theme.palette.grey[300]} !important`,
          },
          '@keyframes gradient': {
            '0%': {
              backgroundPosition: '0% 50%',
            },
            '50%': {
              backgroundPosition: ' 100% 50%',
            },
            '100% ': {
              backgroundPosition: ' 0% 50%',
            },
          },
        },
      },
      MuiButtonGroup: {
        styleOverrides: {
          root: {
            boxShadow: 'none',
          },
        },
      },
      MuiAccordion: {
        styleOverrides: {
          root: {
            ':before': {
              backgroundColor: theme.palette.grey[100],
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            // border: `1px solid ${theme.palette.divider}`,
            backgroundImage: 'none',
          },
        },
      },
      MuiStepConnector: {
        styleOverrides: {
          line: {
            borderColor: theme.palette.divider,
          },
        },
      },
      MuiFab: {
        styleOverrides: {
          root: {
            boxShadow: 'none',
          },
          sizeSmall: {
            width: 30,
            height: 30,
            minHeight: 30,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            boxShadow: 'none',
          },
          text: {
            padding: '5px 15px',
          },
          ...gayaTombol(theme.palette),
        },
      },
      MuiCardHeader: {
        styleOverrides: {
          root: {
            padding: '16px 24px',
          },
          title: {
            fontSize: '1.125rem',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            width: '100%',
            padding: '15px',
            backgroundImage: 'none',
          },
        },
      },
      MuiCardContent: {
        styleOverrides: {
          root: {
            padding: '24px',
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${theme.palette.divider}`,
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:last-child td': {
              borderBottom: 0,
            },
          },
        },
      },
      MuiGridItem: {
        styleOverrides: {
          root: {
            paddingTop: '30px',
            paddingLeft: '30px !important',
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            backgroundColor: theme.palette.grey[200],
            borderRadius: '6px',
          },
        },
      },
      MuiTimelineConnector: {
        styleOverrides: {
          root: {
            backgroundColor: theme.palette.divider,
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: theme.palette.divider,
          },
        },
      },
  
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            fontSize: '0.75rem',
          },
          ...gayaChipBergaris(theme.palette),
        },
      },
      MuiAlert: {
        styleOverrides: {
          ...gayaAlert(theme.palette),
          successIcon: {
            color: theme.palette.info.main,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor:
                theme.palette.mode === 'dark' ? theme.palette.grey[200] : theme.palette.grey[300],
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: theme.palette.grey[300],
            },
            ...gayaFokusIsian(theme.palette.primary.main),
          },
          input: {
            padding: '12px 14px',
          },
          inputSizeSmall: {
            padding: '8px 14px',
          },
        },
      },
      // Baris per halaman rancangan untuk semua TablePagination: teks Indonesia, menu di kiri, rentang dan tombol pertama,
      // sebelumnya, berikutnya, terakhir di kanan. Tidak mengubah perilaku paginasi.
      ...gayaPaginasi(),
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            color: theme.palette.background.paper,
            background: theme.palette.text.primary,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            borderColor: `${theme.palette.divider}`,
          },
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: {
            fontSize: '1.25rem',
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            boxShadow: theme.shadows[9],
          },
        },
      },
      // Panel dan baris Select serta Autocomplete (acuan dropdown rancangan).
      ...gayaDropdown(theme),
    };
  }  