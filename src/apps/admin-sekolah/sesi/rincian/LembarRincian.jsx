// Isi panel rincian: judul, badan bergulir, dan kaki (rancangan `dKepala`, `rinci`, `dFoot`). Mengambil rincian satu
// sesi; dilepas bersama panel sesudah transisi tutup, jadi tidak ada penyegaran selagi panel tertutup.
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconX } from '@tabler/icons-react';
import { useSchoolTimezone } from '../../../../hooks/useSchoolTimezone.js';
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { PONSEL, useSekarang } from '../../dasbor/umum/layar.js';
import { tanggalRingkas } from '../aturan.js';
import { useRincianSesi } from '../kueri.js';
import { usePortalSesi } from '../konteksPortal.js';
import TombolIngatkan from '../TombolIngatkan.jsx';
import { bentukMeta, bentukSesi } from '../bentuk.js';
import { dataGagal, petunjukKaki, tanpaDataPribadi } from './aturanRincian.js';
import KepalaGuru from './KepalaGuru.jsx';
import BagianRincian from './BagianRincian.jsx';
import { Gagal, Memuat, PesanSegar } from './KeadaanRincian.jsx';

export const ID_JUDUL = 'sesi-rincian-judul';
export const ID_KETERANGAN = 'sesi-rincian-keterangan';

const LembarRincian = ({ sesiId, tanggal, sesiAwal = null, meta: metaDaftar = null, onTutup }) => {
  const { hanyaBaca = false, bolehIngatkan = !hanyaBaca, useRincian = useRincianSesi } = usePortalSesi();
  const kueri = useRincian(sesiId, tanggal);
  const zonaAkun = useSchoolTimezone();
  const sekarang = useSekarang();
  const galat = dataGagal(kueri);
  const rincian = galat?.buang ? null : kueri.data?.rincian ?? null;
  // Baris daftar mengisi kepala dan kaki sebelum rincian tiba.
  const sesi = galat?.buang ? null : rincian ?? sesiAwal;
  const meta = kueri.data?.meta ?? metaDaftar;
  const zona = meta?.zona ?? zonaAkun;
  const petunjuk = sesi && bolehIngatkan ? petunjukKaki(sesi, zona, sekarang.getTime()) : '';
  const ulang = { galat, sibuk: kueri.isFetching, onUlang: () => kueri.refetch() };

  return (
    <>
      <Box
        sx={{
          flex: 'none', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', p: '28px 24px 12px',
          [PONSEL]: { p: '24px 16px 8px' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box component="h2" id={ID_JUDUL} sx={{ m: 0, fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '18px', lineHeight: 1.4 }}>
            Rincian sesi
          </Box>
          <Box component="p" id={ID_KETERANGAN} sx={(t) => ({ m: '2px 0 0', fontSize: '15px', color: t.admin.warna.tinta500, overflowWrap: 'anywhere' })}>
            {[sesi?.kelas.nama, tanggalRingkas(tanggal)].filter(Boolean).join(' · ')}
          </Box>
        </Box>
        <ButtonBase
          autoFocus
          aria-label="Tutup rincian"
          onClick={onTutup}
          sx={(t) => ({
            flex: '0 0 44px', width: 44, height: 44, m: '-8px -10px 0 0', borderRadius: '12px', color: t.admin.warna.tinta700,
            '&:hover': { background: t.admin.warna.kabut },
          })}
        >
          <IconX size={18} stroke={1.8} aria-hidden="true" />
        </ButtonBase>
      </Box>

      {/* Bisa difokus supaya daftar panjang bisa digulir dengan papan ketik. */}
      <Box
        role="region"
        aria-label="Isi rincian"
        tabIndex={0}
        sx={(t) => ({
          flex: 1, minHeight: 0, overflowY: 'auto', p: '12px 24px 24px', [PONSEL]: { p: '8px 16px 16px' },
          '&:focus-visible': { outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: '-2px' },
        })}
      >
        {rincian && galat && <PesanSegar {...ulang} />}
        {sesi && <KepalaGuru sesi={sesi} />}
        {rincian && <BagianRincian rincian={rincian} meta={meta} zona={zona} />}
        {!rincian && (galat ? <Gagal {...ulang} /> : <Memuat />)}
      </Box>

      <Box
        sx={{
          flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '12px',
          p: '16px 24px 24px', [PONSEL]: { p: '14px 16px calc(20px + env(safe-area-inset-bottom))' },
        }}
      >
        {petunjuk && (
          <Box component="span" sx={(t) => ({ flex: '1 1 100%', fontSize: '15px', lineHeight: 1.5, color: t.admin.warna.tinta500 })}>
            {petunjuk}
          </Box>
        )}
        {sesi && bolehIngatkan && <TombolIngatkan sesi={tanpaDataPribadi(sesi)} meta={meta ?? undefined} besar />}
        <ButtonBase
          onClick={onTutup}
          sx={(t) => ({
            position: 'relative', minHeight: 44, p: '0 20px', borderRadius: '12px', color: t.admin.warna.tinta700,
            fontFamily: 'inherit', fontWeight: 600, fontSize: '14px', lineHeight: 1,
            '&:hover': { background: t.admin.warna.kabut },
            '&:active': { background: t.admin.merek[50] },
            [PONSEL]: { minHeight: 40, p: '0 16px', fontSize: '13px', '&::after': { content: '""', position: 'absolute', inset: '-2px 0' } },
          })}
        >
          Tutup
        </ButtonBase>
      </Box>
    </>
  );
};

LembarRincian.propTypes = {
  sesiId: PropTypes.string.isRequired,
  tanggal: PropTypes.string.isRequired,
  sesiAwal: bentukSesi,
  meta: bentukMeta,
  onTutup: PropTypes.func.isRequired,
};

export default LembarRincian;
