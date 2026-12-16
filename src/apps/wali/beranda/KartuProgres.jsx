import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconArrowRight, IconCircleCheckFilled } from '@tabler/icons-react';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { isiBergaris, lavender, permukaanDasborRingan, RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';
import { TombolPil } from 'src/components/glass/KartuDasbor';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';

// Waktu menurut zona sekolah, mis. "13 Nov 2026, 11.12".
const fmtWaktu = (iso, timeZone) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(d) : null;
};

const isiSelesai = {
  backgroundColor: '#2F9E44',
  backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.16) 0 6px, transparent 6px 12px), linear-gradient(180deg, #37B24D 0%, #2B8A3E 100%)',
};

// Kartu utama Beranda (pola "Formation status" referensi): status, progress bar bergaris, bagian berikutnya,
// dan satu tombol pil yang jelas ("Lanjutkan").
const KartuProgres = ({ nama, kelas, nis, lengkap, total, labelBerikut, diperbarui, onLanjut }) => {
  const waktu = fmtWaktu(diperbarui, useSchoolTimezone());
  const selesai = lengkap >= total;
  const pct = total ? Math.round((lengkap / total) * 100) : 0;

  return (
    <Box sx={(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: 2.5, ...masukBertahap(0) })}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontWeight: 600, fontSize: 20, lineHeight: 1.3, letterSpacing: '-0.01em' }}>
            Status pengisian
          </Typography>
          <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25 }}>
            Data milik <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>{nama}</Box>
          </Typography>
          {/* kelas dan NIS boleh null (PRD Portal Wali Web §8.1) */}
          <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25 }}>
            {kelas || 'Belum ada kelas'}
            {nis ? ` · NIS ${nis}` : ''}
          </Typography>
        </Box>
        {selesai && (
          <Box aria-hidden sx={{ color: 'success.dark', display: 'inline-flex' }}>
            <IconCircleCheckFilled size={30} />
          </Box>
        )}
      </Box>

      <Box
        role="progressbar"
        aria-valuenow={lengkap}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${lengkap} dari ${total} bagian lengkap`}
        sx={(theme) => ({
          mt: 2.5,
          height: 44,
          p: '4px',
          borderRadius: '999px',
          bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : lavender(theme.palette.mode),
        })}
      >
        <Box
          sx={{
            height: '100%',
            width: `${Math.max(pct, 8)}%`,
            borderRadius: '999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            pr: 1.5,
            ...(selesai ? isiSelesai : isiBergaris),
            transition: 'width .7s cubic-bezier(.2,.8,.2,1)',
          }}
        >
          {pct >= 25 && (
            <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{lengkap}/{total}</Typography>
          )}
        </Box>
      </Box>

      <Box sx={{ mt: 2.5 }}>
        <Typography sx={{ fontWeight: 600, fontSize: 18, lineHeight: 1.3 }}>
          {selesai ? 'Semua data sudah lengkap' : `Berikutnya: ${labelBerikut}`}
        </Typography>
        <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25 }}>
          {selesai ? 'Terima kasih, Bapak/Ibu!' : `${total - lengkap} bagian lagi. Hanya beberapa menit.`}
        </Typography>
        {waktu && <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>Terakhir diperbarui {waktu}</Typography>}
      </Box>

      {!selesai && (
        <TombolPil onClick={onLanjut} endIcon={<IconArrowRight size={20} />} sx={{ mt: 2.5, minHeight: 54, textTransform: 'none' }}>
          {lengkap === 0 ? 'Mulai mengisi' : 'Lanjutkan'}: {labelBerikut}
        </TombolPil>
      )}
    </Box>
  );
};

KartuProgres.propTypes = {
  nama: PropTypes.string.isRequired,
  kelas: PropTypes.string,
  nis: PropTypes.string,
  lengkap: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  labelBerikut: PropTypes.string,
  diperbarui: PropTypes.string,
  onLanjut: PropTypes.func.isRequired,
};

export default KartuProgres;
