import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { STATUS_JADWAL } from 'src/components/jadwal-bk/jadwalConfig';
import {
  FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, RADIUS_TAG, useToken,
} from '../tampilan/tokenBk';
import PemilihRentangBk from '../tampilan/PemilihRentangBk';
import { pintasanJadwal } from '../tampilan/hariBk';

const LINGKUP_OPSI = [
  { nilai: 'saya', label: 'Jadwal saya' },
  { nilai: 'semua', label: 'Semua BK' },
];

const TAMPILAN_OPSI = [
  { nilai: 'minggu', label: 'Minggu' },
  { nilai: 'hari', label: 'Hari' },
  { nilai: 'bulan', label: 'Bulan' },
  { nilai: 'agenda', label: 'Agenda' },
];

/** Kontrol tersegmen bergaris (rancangan .kseg): wadah putih bergaris, pilihan terpilih berlatar merek muda. */
const SegBergaris = ({ opsi, value, onChange, ariaLabel, sxPonsel }) => {
  const t = useToken();
  return (
    <Box
      role="group"
      aria-label={ariaLabel}
      sx={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        gap: '2px',
        p: '2px',
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        [PONSEL_BK]: { display: 'flex', width: '100%' },
      }}
    >
      {opsi.map((o) => {
        const aktif = o.nilai === value;
        return (
          <ButtonBase
            key={o.nilai}
            onClick={() => onChange(o.nilai)}
            aria-pressed={aktif}
            sx={{
              minHeight: 40,
              px: '16px',
              borderRadius: '10px',
              bgcolor: aktif ? t.m100 : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
              [PONSEL_BK]: { flex: '1 1 0', ...sxPonsel },
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

SegBergaris.propTypes = {
  opsi: PropTypes.array.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string.isRequired,
  sxPonsel: PropTypes.object,
};

/**
 * Bilah alat Jadwal Konseling (rancangan .jd-fl dan .jd-tb): pemilih lingkup, penyaring status
 * berpenghitung, pemilih rentang tanggal, dan pemilih tampilan kalender.
 */
const BilahJadwal = ({
  isKoordinator,
  lingkup,
  onLingkup,
  hitungStatus,
  statusAktif,
  onStatus,
  dari,
  sampai,
  hariIni,
  onRentang,
  tampilan,
  onTampilan,
}) => {
  const t = useToken();

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 20px', mb: '20px' }}>
        {isKoordinator && (
          <SegBergaris ariaLabel="Lingkup jadwal" opsi={LINGKUP_OPSI} value={lingkup} onChange={onLingkup} />
        )}
        <Box role="group" aria-label="Saring menurut status" sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {STATUS_JADWAL.map((s) => {
            const aktif = statusAktif === s.kode;
            return (
              <ButtonBase
                key={s.kode}
                onClick={() => onStatus(aktif ? '' : s.kode)}
                aria-pressed={aktif}
                aria-label={`${s.label}${hitungStatus ? `: ${hitungStatus[s.kode] || 0} sesi` : ''}. ${aktif ? 'Hapus saringan' : 'Saring'}`}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  minHeight: 40,
                  p: '0 8px 0 16px',
                  border: `1px solid ${aktif ? t.m300 : t.garis}`,
                  borderRadius: '8px',
                  bgcolor: aktif ? t.m100 : t.kertas,
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                  '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                  [KASAR_BK]: { minHeight: 44 },
                }}
              >
                {s.label}
                {/* Angka (termasuk nol) hanya tampil sesudah jadwal berhasil dimuat. */}
                {hitungStatus && (
                  <Box
                    component="b"
                    sx={{
                      minWidth: 28,
                      p: '4px 6px',
                      borderRadius: `${RADIUS_TAG}px`,
                      bgcolor: aktif ? t.kertas : t.kabut,
                      color: t.t9,
                      font: `600 12px/1.2 ${FONT_ISI}`,
                      textAlign: 'center',
                    }}
                  >
                    {hitungStatus[s.kode] || 0}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px 16px',
          mb: '20px',
          [PONSEL_BK]: { alignItems: 'stretch' },
        }}
      >
        <Box sx={{ borderRadius: '0px', [PONSEL_BK]: { width: '100%' } }}>
          <PemilihRentangBk
            dari={dari}
            sampai={sampai}
            hariIni={hariIni}
            pintasan={pintasanJadwal(hariIni)}
            onPilih={onRentang}
          />
        </Box>
        <SegBergaris
          ariaLabel="Tampilan kalender"
          opsi={TAMPILAN_OPSI}
          value={tampilan}
          onChange={onTampilan}
          sxPonsel={{ px: '6px' }}
        />
      </Box>
    </>
  );
};

BilahJadwal.propTypes = {
  isKoordinator: PropTypes.bool,
  lingkup: PropTypes.string.isRequired,
  onLingkup: PropTypes.func.isRequired,
  hitungStatus: PropTypes.object,
  statusAktif: PropTypes.string,
  onStatus: PropTypes.func.isRequired,
  dari: PropTypes.string.isRequired,
  sampai: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onRentang: PropTypes.func.isRequired,
  tampilan: PropTypes.string.isRequired,
  onTampilan: PropTypes.func.isRequired,
};

export default BilahJadwal;
