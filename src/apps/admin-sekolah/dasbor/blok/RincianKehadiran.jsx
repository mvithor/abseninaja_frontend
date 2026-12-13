// Blok 4 (hal 10): batang proporsional dan legenda berangka. Legenda memakai ikon (hal 14 butir 2), bukan kotak.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Tooltip, Typography } from '@mui/material';
import { IconCircleCheck, IconClock, IconFileText, IconHelpCircle, IconStethoscope } from '@tabler/icons-react';
import { formatAngka } from '../sumber/muat.js';
import { persenSegmen } from '../sumber/statistik.js';
import { kueriKehadiran, useHariSekolah } from '../kueri.js';
import Kartu, { IsiKueri } from '../umum/Kartu.jsx';

const IKON = { hadir: IconCircleCheck, sakit: IconStethoscope, izin: IconFileText, alpa: IconHelpCircle, terlambat: IconClock };

const teksTooltip = (jumlah, total) => `${formatAngka(jumlah)} murid, ${persenSegmen(jumlah, total)}`;

const Isi = ({ segmen, terlambat, total }) => {
  const [sorot, setSorot] = useState(null);
  // Terlambat sudah termasuk yang hadir: menyorotnya meninggalkan segmen hadir tetap terang.
  const terang = (kunci) => !sorot || sorot === kunci || (sorot === 'terlambat' && kunci === 'hadir');
  const sentuh = (kunci) => ({
    onMouseEnter: () => setSorot(kunci),
    onMouseLeave: () => setSorot(null),
    onFocus: () => setSorot(kunci),
    onBlur: () => setSorot(null),
  });
  const baris = [...segmen, { kunci: 'terlambat', label: 'Terlambat, termasuk yang hadir', jumlah: terlambat }];

  return (
    <>
      {/* Batang hanya gambaran; angkanya dibaca dari legenda. */}
      <Box aria-hidden sx={(t) => ({ display: 'flex', gap: '3px', height: 12, borderRadius: '6px', bgcolor: total ? 'transparent' : t.admin.warna.kabut, mb: 1.5 })}>
        {segmen.filter((s) => s.jumlah > 0).map((s) => (
          <Tooltip key={s.kunci} title={teksTooltip(s.jumlah, total)} placement="top" describeChild>
            <Box
              {...sentuh(s.kunci)}
              sx={(t) => ({
                flex: `${s.jumlah} 1 0`, minWidth: 6, borderRadius: '4px', bgcolor: t.admin.status[s.kunci],
                opacity: terang(s.kunci) ? 1 : 0.3, transition: 'opacity 140ms ease',
              })}
            />
          </Tooltip>
        ))}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {baris.map((b) => {
          const Ikon = IKON[b.kunci];
          return (
            <Tooltip key={b.kunci} title={teksTooltip(b.jumlah, total)} placement="left" describeChild>
              <Box
                component="li"
                tabIndex={0}
                {...sentuh(b.kunci)}
                sx={(t) => ({
                  display: 'flex', alignItems: 'center', gap: 1, minHeight: 34, borderRadius: '6px',
                  color: b.kunci === 'terlambat' ? t.admin.warna.tinta500 : t.admin.warna.tinta900,
                  '&:focus-visible': { outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: 1 },
                })}
              >
                <Box component="span" aria-hidden sx={(t) => ({ color: t.admin.status[b.kunci], display: 'inline-flex' })}>
                  <Ikon size={16} stroke={1.8} />
                </Box>
                <Typography variant="body2" component="span" sx={{ flex: 1 }}>{b.label}</Typography>
                <Typography variant="subtitle2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatAngka(b.jumlah)}
                </Typography>
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      {total === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Belum ada kehadiran tercatat hari ini.</Typography>
      )}
    </>
  );
};

const RincianKehadiran = () => {
  const hariIni = useHariSekolah();
  const kueri = useQuery(kueriKehadiran(hariIni));
  return (
    <Kartu judul="Rincian kehadiran murid hari ini" idJudul="judul-rincian" kecil>
      <IsiKueri kueri={kueri} tinggi={200} hariIni={hariIni}>{(data) => <Isi {...data} />}</IsiKueri>
    </Kartu>
  );
};

export default RincianKehadiran;
