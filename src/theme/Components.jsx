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
          // Ikon Alert diatur per varian di MuiAlert (warna "*-ink"), bukan diwarisi dari teks.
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
          textPrimary: {
            backgroundColor: theme.palette.primary.light,
            '&:hover': {
              backgroundColor: theme.palette.primary.main,
              color: 'white',
            },
          },
          textSecondary: {
            backgroundColor: theme.palette.secondary.light,
            '&:hover': {
              backgroundColor: theme.palette.secondary.main,
              color: 'white',
            },
          },
          textSuccess: {
            backgroundColor: theme.palette.success.light,
            '&:hover': {
              backgroundColor: theme.palette.success.main,
              color: 'white',
            },
          },
          textError: {
            backgroundColor: theme.palette.error.light,
            '&:hover': {
              backgroundColor: theme.palette.error.main,
              color: 'white',
            },
          },
          textInfo: {
            backgroundColor: theme.palette.info.light,
            '&:hover': {
              backgroundColor: theme.palette.info.main,
              color: 'white',
            },
          },
          textWarning: {
            backgroundColor: theme.palette.warning.light,
            '&:hover': {
              backgroundColor: theme.palette.warning.main,
              color: 'white',
            },
          },
          outlinedPrimary: {
            '&:hover': {
              backgroundColor: theme.palette.primary.main,
              color: 'white',
            },
          },
          outlinedSecondary: {
            '&:hover': {
              backgroundColor: theme.palette.secondary.main,
              color: 'white',
            },
          },
          outlinedError: {
            '&:hover': {
              backgroundColor: theme.palette.error.main,
              color: 'white',
            },
          },
          outlinedSuccess: {
            '&:hover': {
              backgroundColor: theme.palette.success.main,
              color: 'white',
            },
          },
          outlinedInfo: {
            '&:hover': {
              backgroundColor: theme.palette.info.main,
              color: 'white',
            },
          },
          outlinedWarning: {
            '&:hover': {
              backgroundColor: theme.palette.warning.main,
              color: 'white',
            },
          },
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
  
      // Chip design system: 13px 600, radius 6, tinggi kecil 26px. Teks/garis status memakai `.dark`
      // ("*-ink") supaya lolos kontras; isian status = varian "soft" (latar .light + teks .dark).
      // Isian merah tegas (`error.strong`) hanya untuk Darurat.
      MuiChip: {
        styleOverrides: {
          root: ({ ownerState }) => {
            const warna = ownerState.color;
            const status = ['success', 'info', 'warning', 'error'].includes(warna);
            return {
              fontWeight: 600,
              fontSize: '0.8125rem',
              borderRadius: 6,
              ...(status && ownerState.variant === 'outlined'
                ? {
                    color: theme.palette[warna].dark,
                    borderColor: theme.palette[warna].dark,
                    '& .MuiChip-icon': { color: 'inherit' },
                  }
                : {}),
              ...(status && ownerState.variant !== 'outlined' && warna !== 'error'
                ? {
                    backgroundColor: theme.palette[warna].light,
                    color: theme.palette[warna].dark,
                    '& .MuiChip-icon': { color: 'inherit' },
                  }
                : {}),
              ...(warna === 'error' && ownerState.variant !== 'outlined'
                ? {
                    backgroundColor: theme.palette.error.strong,
                    color: theme.custom.onErrorStrong,
                    '& .MuiChip-icon': { color: 'inherit' },
                  }
                : {}),
            };
          },
          sizeSmall: {
            height: 26,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          filledSuccess: {
            color: 'white',
          },
          filledInfo: {
            color: 'white',
          },
          filledError: {
            color: 'white',
          },
          filledWarning: {
            color: 'white',
          },
          // Banner design system: latar "*-soft", teks ink, ikon "*-ink". Warna .main tidak dipakai
          // untuk teks karena kontrasnya di bawah 3:1.
          standardSuccess: {
            backgroundColor: theme.palette.success.light,
            color: theme.palette.text.primary,
            '& .MuiAlert-icon': { color: theme.palette.success.dark },
          },
          standardError: {
            backgroundColor: theme.palette.error.light,
            color: theme.palette.text.primary,
            '& .MuiAlert-icon': { color: theme.palette.error.dark },
          },
          standardWarning: {
            backgroundColor: theme.palette.warning.light,
            color: theme.palette.text.primary,
            '& .MuiAlert-icon': { color: theme.palette.warning.dark },
          },
          standardInfo: {
            backgroundColor: theme.palette.info.light,
            color: theme.palette.text.primary,
            '& .MuiAlert-icon': { color: theme.palette.info.dark },
          },
          outlinedSuccess: {
            borderColor: theme.palette.success.dark,
            color: theme.palette.success.dark,
            '& .MuiAlert-icon': { color: 'inherit' },
          },
          outlinedWarning: {
            borderColor: theme.palette.warning.dark,
            color: theme.palette.warning.dark,
            '& .MuiAlert-icon': { color: 'inherit' },
          },
          outlinedError: {
            borderColor: theme.palette.error.dark,
            color: theme.palette.error.dark,
            '& .MuiAlert-icon': { color: 'inherit' },
          },
          outlinedInfo: {
            borderColor: theme.palette.info.dark,
            color: theme.palette.info.dark,
            '& .MuiAlert-icon': { color: 'inherit' },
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
          },
          input: {
            padding: '12px 14px',
          },
          inputSizeSmall: {
            padding: '8px 14px',
          },
        },
      },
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
    };
  }  