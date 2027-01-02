// Tabel padat sesi (hal 9): lima kolom; di wadah sempit (ponsel) menjadi daftar kartu. Hanya baris yang perlu tindakan
// (`bisaDitindak`) yang bisa diklik, membuka popover "Ingatkan guru" dan "Lihat sesi".
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, Button, ButtonBase, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import { IconCircle, IconCircleCheck, IconCircleDot, IconClock, IconUserOff } from '@tabler/icons-react';
import { useSchoolTimezone } from '../../../../hooks/useSchoolTimezone.js';
import { ambilGenerasiSesi } from '../../../../utils/cacheSesi.js';
import { tujuanSesi } from '../../../../theme/admin/rute.js';
import { keadaanIngatkan, labelSesi, rupaStatus } from '../../sesi/aturan.js';
import { pesanDiantrekan, pesanGalatIngatkan } from '../../sesi/api.js';
import { useIngatkan } from '../../sesi/kueri.js';
import { jamBerzona, jamTampil, teksDurasi } from '../aturan/waktu.js';
import { perluDiingatkan, rentangJam } from '../sumber/sesi.js';
import LapisanPopover from '../umum/LapisanPopover.jsx';
import { useToast } from '../umum/konteksToast.js';
import { hurufJudul, tombolKecil } from '../umum/rancangan.js';
import { Galat } from '../umum/Isian.jsx';

// Menurut `jenis` dari rupaStatus; "Guru izin" dan "Guru sakit" berupa sama dengan "Guru nonaktif".
const IKON = { lewat: IconClock, berlangsung: IconCircleDot, menunggu: IconCircle, diisi: IconCircleCheck, nonaktif: IconUserOff };
const SEMPIT = '@container (max-width: 480px)';
// Jeda dari 429 per sesi (ms), supaya tombol tetap mati saat popover dibuka lagi. Hanya di memori, per sesi masuk.
const tahanan = new Map();

export const StatusSesi = ({ status, alasan, penggantian }) => {
  const { jenis } = rupaStatus(status);
  const Ikon = IKON[jenis];
  return (
    <Box
      component="span"
      sx={(t) => ({
        display: 'inline-flex', alignItems: 'center', gap: 0.75, minWidth: 0, maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere', fontSize: '0.875rem',
        fontWeight: jenis === 'lewat' || jenis === 'berlangsung' ? 700 : 400,
        color: { lewat: t.admin.warna.tinta900, berlangsung: t.admin.warna.tautan }[jenis] ?? t.admin.warna.tinta700,
      })}
    >
      <Ikon size={16} stroke={1.8} aria-hidden style={{ flexShrink: 0 }} />
      <span>{labelSesi(status, alasan, penggantian)}{penggantian?.lengkap === false && <small style={{ display: 'block' }}>Sebagian jam belum berpengganti</small>}</span>
    </Box>
  );
};
StatusSesi.propTypes = { status: PropTypes.string.isRequired, alasan: PropTypes.string, penggantian: PropTypes.object };

const namaGuru = (sesi) => sesi.guru?.nama ?? '-';

// Baris yang bisa diklik: "Belum diisi" yang wajib, atau blok "Sudah diisi" yang menurut server jam guru asalnya masih
// bisa diingatkan (atau sedang dalam jeda pengingat).
const bisaDitindak = (sesi) => perluDiingatkan(sesi) || (sesi.status === 'sudah_diisi' && keadaanIngatkan(sesi).jenis !== 'tanpa');

const teksGalat = (galat) => {
  const { judul, teks } = pesanGalatIngatkan(galat);
  return `${judul}. ${teks}`;
};

const IsiPopover = ({ sesi, meta, onTutup }) => {
  const zonaAkun = useSchoolTimezone();
  const zona = meta?.zona ?? zonaAkun;
  const toast = useToast();
  const [galat, setGalat] = useState('');
  // Dua ketukan sebelum status mutasi sempat tergambar tidak boleh mengirim dua kali.
  const terkirimRef = useRef(false);
  const kunciTahan = `${ambilGenerasiSesi()}:${sesi.sesiId}`;
  const kirim = useIngatkan(sesi.sesiId, {
    saatSelesai: () => { terkirimRef.current = false; },
    saatBerhasil: (hasil) => {
      if (!hasil) {
        setGalat(teksGalat(null));
        return;
      }
      toast(pesanDiantrekan(zona, sesi.guru, hasil.bolehLagiPada));
      onTutup();
    },
    saatGagal: (err) => {
      // Batas server (termasuk pengingat yang sudah diantrekan admin lain). Dibaca mentah: jedanya bisa 30 menit.
      const detik = err?.response?.status === 429 ? Number(err.response.headers?.['retry-after']) : 0;
      if (detik > 0) tahanan.set(kunciTahan, Date.now() + detik * 1000);
      setGalat(teksGalat(err));
    },
  });

  const kini = Date.now();
  const keadaan = keadaanIngatkan(sesi, kini);
  const batas = [keadaan.jenis === 'tunggu' ? Date.parse(keadaan.bolehLagiPada) : 0, tahanan.get(kunciTahan) ?? 0]
    .filter((waktu) => waktu > kini);
  const tungguSampai = batas.length ? Math.max(...batas) : null;
  const adaTombol = bisaDitindak(sesi) && (keadaan.jenis !== 'tanpa' || tungguSampai !== null);
  const diingatkan = jamBerzona(zona, sesi.diingatkanPada);
  const fakta = [
    ['Status', [labelSesi(sesi.status, sesi.guru?.alasan, sesi.penggantian), sesi.penggantian?.lengkap === false && 'Sebagian jam belum berpengganti'].filter(Boolean).join(', ')],
    ...(sesi.lewatMenit === null ? [] : [['Terlambat', teksDurasi(sesi.lewatMenit)]]),
    ...(diingatkan ? [['Diingatkan', diingatkan]] : []),
  ];

  let teksIngatkan = sesi.diingatkanPada && tungguSampai !== null ? 'Sudah diingatkan' : 'Ingatkan guru';
  if (kirim.isPending) teksIngatkan = 'Mengirim';

  const tekan = () => {
    if (terkirimRef.current) return;
    terkirimRef.current = true;
    setGalat('');
    kirim.mutate(sesi);
  };

  return (
    <>
      <Box component="h3" sx={{ m: '0 0 2px', ...hurufJudul('15px') }}>{`${sesi.mapel.nama}, ${sesi.kelas.nama}`}</Box>
      <Box sx={(t) => ({ fontSize: '14px', color: t.admin.warna.tinta500 })}>{`${rentangJam(sesi)} · ${namaGuru(sesi)}`}</Box>
      <Box component="dl" sx={{ m: 0 }}>
        {fakta.map(([label, nilai]) => (
          <Box key={label} sx={(t) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', p: '8px 0', borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, fontSize: '15px' })}>
            <dt>{label}</dt>
            <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 700 }}>{nilai}</Box>
          </Box>
        ))}
      </Box>
      <Galat>{galat}</Galat>
      {tungguSampai !== null && (
        <Box sx={(t) => ({ mt: '8px', fontSize: '14px', color: t.admin.warna.tinta500 })}>{`Bisa diingatkan lagi ${jamBerzona(zona, tungguSampai)}.`}</Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mt: '12px' }}>
        {adaTombol && (
          <Button
            autoFocus={tungguSampai === null}
            size="small"
            variant="outlined"
            sx={tombolKecil(false)}
            disabled={kirim.isPending || tungguSampai !== null}
            startIcon={kirim.isPending ? <CircularProgress size={12} color="inherit" /> : null}
            onClick={tekan}
          >
            {teksIngatkan}
          </Button>
        )}
        <Button
          autoFocus={!adaTombol || tungguSampai !== null}
          size="small"
          variant="text"
          sx={tombolKecil(true)}
          component={Link}
          to={tujuanSesi(sesi.sesiId)}
          onClick={onTutup}
        >
          Lihat sesi
        </Button>
      </Box>
    </>
  );
};
IsiPopover.propTypes = { sesi: PropTypes.object.isRequired, meta: PropTypes.object, onTutup: PropTypes.func.isRequired };

const Petunjuk = ({ aktif, teks, children }) => (aktif ? <Tooltip title={teks} describeChild>{children}</Tooltip> : children);
Petunjuk.propTypes = { aktif: PropTypes.bool.isRequired, teks: PropTypes.string.isRequired, children: PropTypes.element.isRequired };

const TabelSesi = ({ baris, meta, label }) => {
  const [pilihan, setPilihan] = useState(null);
  const sesiPilihan = pilihan && baris.find((s) => s.kunci === pilihan.kunci);
  // Sesi lain hanya tampil: tidak disorot dan tidak bisa diingatkan.
  const bisaDiklik = bisaDitindak;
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
                onClick={bisaDiklik(s) ? buka(s) : undefined}
                sx={(t) => ({
                  height: 46, '& td': { px: 1 },
                  ...(bisaDiklik(s) && { bgcolor: t.admin.penanda, cursor: 'pointer' }),
                })}
              >
                <Petunjuk aktif={!bisaDiklik(s)} teks={rentangJam(s)}>
                  <TableCell align="center" sx={(t) => ({ color: t.admin.warna.tinta700 })}>{jamTampil(s.jamMulai)}</TableCell>
                </Petunjuk>
                <TableCell align="center" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{s.kelas.nama}</TableCell>
                <TableCell align="center">{s.mapel.nama}</TableCell>
                <TableCell align="center" sx={(t) => ({ color: t.admin.warna.tinta700 })}>{namaGuru(s)}</TableCell>
                <TableCell align="center">
                  {bisaDiklik(s) ? (
                    <ButtonBase aria-haspopup="dialog" aria-label={`${labelSesi(s.status, s.guru?.alasan, s.penggantian)}${s.penggantian?.lengkap === false ? ', Sebagian jam belum berpengganti' : ''}, ${s.mapel.nama} ${s.kelas.nama}`} sx={{ borderRadius: '6px', minHeight: 34 }}>
                      <StatusSesi status={s.status} alasan={s.guru?.alasan} penggantian={s.penggantian} />
                    </ButtonBase>
                  ) : (
                    <Tooltip title={rentangJam(s)} describeChild><span tabIndex={0}><StatusSesi status={s.status} alasan={s.guru?.alasan} penggantian={s.penggantian} /></span></Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      <Box component="ul" aria-label={label} sx={{ display: 'none', listStyle: 'none', m: 0, p: 0, [SEMPIT]: { display: 'block' } }}>
        {baris.map((s) => (
          <Box component="li" key={s.kunci} sx={{ borderBottom: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
            <Box
              {...(bisaDiklik(s) ? { component: ButtonBase, onClick: buka(s), 'aria-haspopup': 'dialog' } : {})}
              sx={(t) => ({
                display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', textAlign: 'left', p: '10px 6px',
                ...(bisaDiklik(s) && { bgcolor: t.admin.penanda }),
              })}
            >
              <Typography variant="body2" component="span" sx={{ width: 42, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                {jamTampil(s.jamMulai)}
              </Typography>
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>{`${s.kelas.nama} · ${s.mapel.nama}`}</Typography>
                <Typography variant="body2" component="span" color="text.secondary" sx={{ display: 'block' }}>{namaGuru(s)}</Typography>
              </Box>
              <StatusSesi status={s.status} alasan={s.guru?.alasan} penggantian={s.penggantian} />
            </Box>
          </Box>
        ))}
      </Box>

      <LapisanPopover anchorEl={sesiPilihan ? pilihan.anchor : null} onClose={() => setPilihan(null)} label="Tindakan sesi">
        {sesiPilihan && <IsiPopover sesi={sesiPilihan} meta={meta} onTutup={() => setPilihan(null)} />}
      </LapisanPopover>
    </Box>
  );
};

TabelSesi.propTypes = {
  baris: PropTypes.arrayOf(PropTypes.object).isRequired,
  meta: PropTypes.object,
  label: PropTypes.string.isRequired,
};

export default TabelSesi;
