import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { FONT_ISI, MINI_BK, PONSEL_BK, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { ID_PANEL, idTab } from './idTab';

/**
 * Pemilih bagian dasbor sebagai tab bergaris bawah (rancangan .tabs). Lencana merah "⚠ n" pada tab
 * Layanan Hari Ini terlihat dari bagian mana pun, sesuai batasan keselamatan murid. `galat` (kode -> pesan)
 * menandai tab yang angkanya gagal dimuat, supaya tanda yang hilang tidak terbaca sebagai nol.
 * Panah kiri dan kanan berpindah tab (melingkar).
 */
const TabBagian = ({ bagianList, value, onChange, darurat = 0, jumlah = {}, galat = {} }) => {
  const t = useToken();
  const wadah = useRef(null);
  const jumlahAktif = jumlah[value];

  // Di ponsel deret tab bisa digeser: tab aktif digulirkan agar terlihat (mis. saat dibuka lewat ?bagian=).
  useEffect(() => {
    const deret = wadah.current;
    const tab = deret?.querySelector?.(`#${idTab(value)}`);
    if (!tab) return;
    const a = deret.getBoundingClientRect();
    const b = tab.getBoundingClientRect();
    if (b.right > a.right - 40) deret.scrollLeft += b.right - a.right + 40;
    else if (b.left < a.left) deret.scrollLeft -= a.left - b.left + 8;
    // Angka dan lencana yang datang belakangan melebarkan tab, jadi posisinya dihitung ulang.
  }, [value, darurat, jumlahAktif]);

  const pindah = (e) => {
    const arah = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    const n = bagianList.findIndex((b) => b.kode === value);
    const tujuan = bagianList[(n + arah + bagianList.length) % bagianList.length].kode;
    onChange(tujuan);
    e.currentTarget.querySelector(`#${idTab(tujuan)}`)?.focus();
  };

  return (
    <Box
      ref={wadah}
      role="tablist"
      aria-label="Bagian dasbor"
      onKeyDown={pindah}
      sx={{
        display: 'flex',
        flex: 'none',
        gap: '4px',
        borderRadius: '0px',
        borderBottom: `1px solid ${t.garis}`,
        [PONSEL_BK]: {
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          // Ujung kanan memudar sebagai tanda masih ada tab yang bisa digeser.
          maskImage: 'linear-gradient(to right,#000 86%,transparent)',
          p: '0 24px 0 8px',
        },
      }}
    >
      {bagianList.map((b) => {
        const aktif = b.kode === value;
        const n = jumlah[b.kode];
        const adaDarurat = b.kode === 'layanan' && darurat > 0;
        const pesanGalat = adaDarurat ? undefined : galat[b.kode];
        return (
          <ButtonBase
            key={b.kode}
            id={idTab(b.kode)}
            role="tab"
            aria-selected={aktif}
            aria-controls={ID_PANEL}
            tabIndex={aktif ? 0 : -1}
            onClick={() => onChange(b.kode)}
            sx={{
              flex: '0 0 auto',
              px: '14px',
              minHeight: 44,
              font: `600 13px/1.4 ${FONT_ISI}`,
              color: aktif ? t.m600 : t.t5,
              borderBottom: `2px solid ${aktif ? t.m500 : 'transparent'}`,
              mb: '-1px',
              whiteSpace: 'nowrap',
              borderRadius: 0,
              '&:hover': { color: aktif ? t.m600 : t.t9, bgcolor: t.kabut },
              [PONSEL_BK]: { minHeight: 40, px: '12px', fontSize: '12.5px' },
              [MINI_BK]: { px: '10px' },
            }}
          >
            {b.label}
            {adaDarurat && (
              <Box
                component="span"
                aria-label={`${darurat} pengaduan darurat`}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  ml: '6px',
                  px: '5px',
                  py: '1px',
                  borderRadius: `${RADIUS_TAG}px`,
                  bgcolor: t.darurat,
                  color: t.kertas,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <IconAlertTriangle size={12} stroke={2.2} />
                {darurat}
              </Box>
            )}
            {pesanGalat && (
              <Box
                component="span"
                role="img"
                aria-label={pesanGalat}
                title={pesanGalat}
                sx={{ display: 'inline-flex', ml: '6px', color: t.telat }}
              >
                <IconAlertTriangle size={14} stroke={2.2} />
              </Box>
            )}
            {!adaDarurat && !pesanGalat && n > 0 && (
              <Box component="span" sx={{ ml: '6px', fontSize: 13, fontWeight: 600 }}>
                {n}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

TabBagian.propTypes = {
  bagianList: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string }))
    .isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  darurat: PropTypes.number,
  jumlah: PropTypes.object,
  galat: PropTypes.object,
};

export default TabBagian;
