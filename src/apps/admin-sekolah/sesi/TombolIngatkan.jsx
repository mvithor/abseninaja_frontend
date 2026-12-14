// Tombol pengingat satu sesi: kecil di baris daftar, `besar` di panel rincian (kelas .sx-bt rancangan). Tidak
// menggambar apa pun bila sesi tidak bisa diingatkan. Harus berada di bawah <PenyediaToastSesi>.
import { useRef } from 'react';
import PropTypes from 'prop-types';
import { ButtonBase } from '@mui/material';
import { IconBell, IconCheck } from '@tabler/icons-react';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { HURUF_ISI } from '../../../theme/admin/token.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { useSekarang } from '../dasbor/umum/layar.js';
import { jamDiZona, keadaanIngatkan, namaTanpaGelar } from './aturan.js';
import { pesanGalatIngatkan } from './api.js';
import { useIngatkan } from './kueri.js';
import { bentukMeta, bentukSesi } from './bentuk.js';

const gaya = (besar) => (t) => {
  const { warna: w, merek: m } = t.admin;
  return {
    position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap',
    minHeight: besar ? 44 : 36, p: besar ? '0 18px' : '0 12px', borderRadius: '12px', background: m[50], color: m[800],
    fontFamily: HURUF_ISI, fontWeight: 600, fontSize: besar ? '14px' : '13px', lineHeight: 1,
    '&::after': { content: '""', position: 'absolute', inset: '-4px -2px' },
    '&:hover': { background: m[100] },
    '&:active': { background: m[200] },
    '&[aria-disabled="true"]': { background: w.kabut, color: w.tinta500, cursor: 'not-allowed', '& svg': { color: m[600] } },
  };
};

const TombolIngatkan = ({ sesi, meta, besar = false }) => {
  const toast = useToast();
  const sekarang = useSekarang();
  const zonaAkun = useSchoolTimezone();
  const zona = meta?.zona ?? zonaAkun;
  const nama = sesi.guru ? namaTanpaGelar(sesi.guru.nama) : 'guru';
  // Dua ketukan sebelum status mutasi sempat tergambar tidak boleh mengirim dua kali.
  const terkirimRef = useRef(false);

  const kirim = useIngatkan({
    saatBerhasil: (hasil) => {
      terkirimRef.current = false;
      if (!hasil) {
        toast({ ...pesanGalatIngatkan(null), jenis: 'galat' });
        return;
      }
      const pukul = jamDiZona(zona, hasil.dikirimPada);
      const lagi = jamDiZona(zona, hasil.bolehLagiPada);
      toast({
        judul: 'Pengingat diantrekan',
        teks: [
          `Notifikasi ke ${nama}${pukul && ` pukul ${pukul}`}.`,
          lagi && `Pengingat berikutnya bisa dikirim pukul ${lagi}.`,
        ].filter(Boolean).join(' '),
      });
    },
    saatGagal: (galat) => {
      terkirimRef.current = false;
      toast({ ...pesanGalatIngatkan(galat), jenis: 'galat' });
    },
  });

  const keadaan = keadaanIngatkan(sesi, sekarang.getTime());
  if (keadaan.jenis === 'tanpa') return null;

  const menunggu = keadaan.jenis === 'tunggu';
  const konteks = `untuk sesi ${sesi.mapel.nama} ${sesi.kelas.nama}`;
  const terakhir = jamDiZona(zona, keadaan.diingatkanPada);
  const lagi = jamDiZona(zona, keadaan.bolehLagiPada);
  let teks = 'Ingatkan';
  let label = `Ingatkan ${nama} ${konteks}`;
  if (kirim.isPending) {
    teks = 'Mengirim';
    label = `Mengirim pengingat ke ${nama} ${konteks}`;
  } else if (menunggu) {
    teks = terakhir ? `Diingatkan ${terakhir}` : 'Diingatkan';
    label = `Sudah diingatkan${terakhir && ` pukul ${terakhir}`}. Bisa diingatkan lagi pukul ${lagi}, ${konteks}`;
  }

  const tekan = (e) => {
    // Tombol berada di dalam baris yang bisa diklik.
    e.stopPropagation();
    if (kirim.isPending || terkirimRef.current) return;
    if (menunggu) {
      toast({
        jenis: 'galat',
        judul: 'Batas pengingat tercapai',
        teks: `${nama} sudah diingatkan${terakhir && ` pukul ${terakhir}`}. Pengingat berikutnya bisa dikirim pukul ${lagi}.`,
      });
      return;
    }
    terkirimRef.current = true;
    kirim.mutate(sesi);
  };

  return (
    <ButtonBase
      aria-disabled={menunggu || kirim.isPending ? 'true' : undefined}
      aria-label={label}
      onClick={tekan}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}
      sx={gaya(besar)}
    >
      {menunggu && !kirim.isPending
        ? <IconCheck size={16} stroke={2} aria-hidden="true" />
        : <IconBell size={16} stroke={1.6} aria-hidden="true" />}
      {teks}
    </ButtonBase>
  );
};

TombolIngatkan.propTypes = { sesi: bentukSesi.isRequired, meta: bentukMeta, besar: PropTypes.bool };

export default TombolIngatkan;
