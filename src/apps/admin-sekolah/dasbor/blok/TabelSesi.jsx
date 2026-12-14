// Tabel padat sesi (hal 9): lima kolom; di wadah sempit (ponsel) menjadi daftar kartu. Hanya baris "Belum diisi" yang
// bisa diklik, membuka popover "Ingatkan guru" dan "Lihat sesi".
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import { IconCircle, IconCircleCheck, IconCircleDot, IconClock, IconUserOff } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { bacaRetryAfterDetik } from 'src/utils/galatUnggah';
import { ambilGenerasiSesi, jagaMutasiSesi } from 'src/utils/cacheSesi';
import { jamBerzona, jamTampil, teksDurasi } from '../aturan/waktu.js';
import {
  JALUR_INGATKAN, LABEL_STATUS_SESI, bolehIngatkanPada, pesanGalatIngatkan, petakanIngatkan, rentangJam,
} from '../sumber/sesi.js';
import LapisanPopover from '../umum/LapisanPopover.jsx';
import { useToast } from '../umum/konteksToast.js';
import { hurufJudul, tombolKecil } from '../umum/rancangan.js';
import { Galat } from '../umum/Isian.jsx';

const IKON = { belum_diisi: IconClock, berlangsung: IconCircleDot, belum_mulai: IconCircle, terisi: IconCircleCheck, nonaktif: IconUserOff };
const SEMPIT = '@container (max-width: 480px)';
// `boleh_lagi_pada` dari kiriman, sampai `diingatkan_pada` muncul di daftar. Hanya di memori, per sesi masuk.
const bolehLagi = new Map();

export const StatusSesi = ({ status }) => {
  const Ikon = IKON[status];
  return (
    <Box
      component="span"
      sx={(t) => ({
        display: 'inline-flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap', fontSize: '0.875rem',
        fontWeight: status === 'belum_diisi' || status === 'berlangsung' ? 700 : 400,
        color: { belum_diisi: t.admin.warna.tinta900, berlangsung: t.admin.warna.tautan }[status] ?? t.admin.warna.tinta700,
      })}
    >
      <Ikon size={16} stroke={1.8} aria-hidden />
      {LABEL_STATUS_SESI[status]}
    </Box>
  );
};
StatusSesi.propTypes = { status: PropTypes.string.isRequired };

const IsiPopover = ({ sesi, onLihat, onTutup }) => {
  const zona = useSchoolTimezone();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState('');
  const kunciJeda = `${ambilGenerasiSesi()}:${sesi.jadwalId}`;
  const tungguSampai = bolehIngatkanPada(sesi, bolehLagi.get(kunciJeda));
  const kirim = useMutation(jagaMutasiSesi({
    mutationFn: async () => petakanIngatkan((await axiosInstance.post(JALUR_INGATKAN, { jadwal_id: sesi.jadwalId })).data),
    onSuccess: (hasil) => {
      queryClient.invalidateQueries({ queryKey: ['dasbor', 'sesi'] });
      if (!hasil) {
        setGalat('Pengiriman pengingat belum dapat dipastikan. Muat ulang halaman untuk memeriksa.');
        return;
      }
      bolehLagi.set(kunciJeda, hasil.bolehLagiPada);
      const lagi = jamBerzona(zona, hasil.bolehLagiPada);
      toast({ judul: 'Pengingat diantrekan', teks: `Untuk ${sesi.guru}.${lagi ? ` Bisa diingatkan lagi ${lagi}.` : ''}` });
      onTutup();
    },
    onError: (err) => {
      // Batas server (termasuk pengingat yang sudah diantrekan admin lain): tombol tetap mati sampai tenggatnya.
      const detik = err?.response?.status === 429 ? bacaRetryAfterDetik(err.response.headers) : null;
      if (detik) bolehLagi.set(kunciJeda, new Date(Date.now() + detik * 1000).toISOString());
      setGalat(pesanGalatIngatkan(err));
    },
  }));
  const diingatkan = jamBerzona(zona, sesi.diingatkanPada);
  const fakta = [
    ['Status', LABEL_STATUS_SESI[sesi.status]],
    ...(sesi.lewatMenit === null ? [] : [['Terlambat', teksDurasi(sesi.lewatMenit)]]),
    ...(diingatkan ? [['Diingatkan', diingatkan]] : []),
  ];

  const sudahTerkirim = Boolean(sesi.diingatkanPada) && tungguSampai !== null;
  let teksIngatkan = sudahTerkirim ? 'Pengingat terkirim' : 'Ingatkan guru';
  if (kirim.isPending) teksIngatkan = 'Mengirim';

  return (
    <>
      <Box component="h3" sx={{ m: '0 0 2px', ...hurufJudul('15px') }}>{`${sesi.mapel}, ${sesi.kelas}`}</Box>
      <Box sx={(t) => ({ fontSize: '14px', color: t.admin.warna.tinta500 })}>{`${rentangJam(sesi)} · ${sesi.guru}`}</Box>
      <Box component="dl" sx={{ m: 0 }}>
        {fakta.map(([label, nilai]) => (
          <Box key={label} sx={(t) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', p: '8px 0', borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, fontSize: '15px' })}>
            <dt>{label}</dt>
            <Box component="dd" sx={{ m: 0, fontWeight: 700 }}>{nilai}</Box>
          </Box>
        ))}
      </Box>
      <Galat>{galat}</Galat>
      {tungguSampai !== null && (
        <Box sx={(t) => ({ mt: '8px', fontSize: '14px', color: t.admin.warna.tinta500 })}>{`Bisa diingatkan lagi ${jamBerzona(zona, tungguSampai)}.`}</Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mt: '12px' }}>
        {/* Tanpa `jadwal_id` dari server, pengingat tidak bisa dikirim sehingga tombolnya tidak ada. */}
        {sesi.jadwalId !== null && sesi.wajibIsi !== false && (
          <Button
            autoFocus={tungguSampai === null}
            size="small"
            variant="outlined"
            sx={tombolKecil(false)}
            disabled={kirim.isPending || tungguSampai !== null}
            startIcon={kirim.isPending ? <CircularProgress size={12} color="inherit" /> : null}
            onClick={() => { setGalat(''); kirim.mutate(); }}
          >
            {teksIngatkan}
          </Button>
        )}
        <Button
          autoFocus={sesi.jadwalId === null || tungguSampai !== null}
          size="small"
          variant="text"
          sx={tombolKecil(true)}
          onClick={() => { onTutup(); onLihat(sesi.kunci); }}
        >
          Lihat sesi
        </Button>
      </Box>
    </>
  );
};
IsiPopover.propTypes = { sesi: PropTypes.object.isRequired, onLihat: PropTypes.func.isRequired, onTutup: PropTypes.func.isRequired };

const gayaSorot = (t) => ({ outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: -2 });
const keTampilan = (simpul) => simpul?.scrollIntoView?.({ block: 'center' });

const Petunjuk = ({ aktif, teks, children }) => (aktif ? <Tooltip title={teks} describeChild>{children}</Tooltip> : children);
Petunjuk.propTypes = { aktif: PropTypes.bool.isRequired, teks: PropTypes.string.isRequired, children: PropTypes.element.isRequired };

const TabelSesi = ({ baris, label, sorot, onLihat }) => {
  const [pilihan, setPilihan] = useState(null);
  const sesiPilihan = pilihan && baris.find((s) => s.kunci === pilihan.kunci);
  // Sesi yang tidak wajib diisi hanya tampil: tidak disorot dan tidak bisa diingatkan.
  const bisaDiklik = (s) => s.status === 'belum_diisi' && s.wajibIsi !== false;
  useEffect(() => {
    if (pilihan && !sesiPilihan) setPilihan(null);
  }, [pilihan, sesiPilihan]);
  const buka = (s) => (e) => setPilihan({ kunci: s.kunci, anchor: e.currentTarget });

  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box sx={{ overflowX: 'auto', [SEMPIT]: { display: 'none' } }}>
        <Table size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {['Jam', 'Kelas', 'Mata pelajaran', 'Guru', 'Status'].map((kolom) => (
                <TableCell key={kolom} align="center" sx={{ height: 40, px: 1 }}>{kolom}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {baris.map((s) => (
              <TableRow
                key={s.kunci}
                ref={s.kunci === sorot ? keTampilan : undefined}
                aria-current={s.kunci === sorot ? 'true' : undefined}
                onClick={bisaDiklik(s) ? buka(s) : undefined}
                sx={(t) => ({
                  height: 46, '& td': { px: 1 },
                  ...(bisaDiklik(s) && { bgcolor: t.admin.penanda, cursor: 'pointer' }),
                  ...(s.kunci === sorot && gayaSorot(t)),
                })}
              >
                <Petunjuk aktif={!bisaDiklik(s)} teks={rentangJam(s)}>
                  <TableCell align="center" sx={(t) => ({ color: t.admin.warna.tinta700 })}>{jamTampil(s.jamMulai)}</TableCell>
                </Petunjuk>
                <TableCell align="center" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{s.kelas}</TableCell>
                <TableCell align="center">{s.mapel}</TableCell>
                <TableCell align="center" sx={(t) => ({ color: t.admin.warna.tinta700 })}>{s.guru}</TableCell>
                <TableCell align="center">
                  {bisaDiklik(s) ? (
                    <ButtonBase aria-haspopup="dialog" aria-label={`Belum diisi, ${s.mapel} ${s.kelas}`} sx={{ borderRadius: '6px', minHeight: 34 }}>
                      <StatusSesi status={s.status} />
                    </ButtonBase>
                  ) : (
                    <Tooltip title={rentangJam(s)} describeChild><span tabIndex={0}><StatusSesi status={s.status} /></span></Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      <Box component="ul" aria-label={label} sx={{ display: 'none', listStyle: 'none', m: 0, p: 0, [SEMPIT]: { display: 'block' } }}>
        {baris.map((s) => (
          <Box component="li" key={s.kunci} ref={s.kunci === sorot ? keTampilan : undefined} sx={{ borderBottom: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
            <Box
              {...(bisaDiklik(s) ? { component: ButtonBase, onClick: buka(s), 'aria-haspopup': 'dialog' } : {})}
              sx={(t) => ({
                display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', textAlign: 'left', p: '10px 6px',
                ...(bisaDiklik(s) && { bgcolor: t.admin.penanda }),
                ...(s.kunci === sorot && gayaSorot(t)),
              })}
            >
              <Typography variant="body2" component="span" sx={{ width: 42, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                {jamTampil(s.jamMulai)}
              </Typography>
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>{`${s.kelas} · ${s.mapel}`}</Typography>
                <Typography variant="body2" component="span" color="text.secondary" sx={{ display: 'block' }}>{s.guru}</Typography>
              </Box>
              <StatusSesi status={s.status} />
            </Box>
          </Box>
        ))}
      </Box>

      <LapisanPopover anchorEl={sesiPilihan ? pilihan.anchor : null} onClose={() => setPilihan(null)} label="Tindakan sesi">
        {sesiPilihan && <IsiPopover sesi={sesiPilihan} onLihat={onLihat} onTutup={() => setPilihan(null)} />}
      </LapisanPopover>
    </Box>
  );
};

TabelSesi.propTypes = {
  baris: PropTypes.arrayOf(PropTypes.object).isRequired,
  label: PropTypes.string.isRequired,
  sorot: PropTypes.string,
  onLihat: PropTypes.func.isRequired,
};

export default TabelSesi;
