import PropTypes from 'prop-types';
import { Box, ButtonBase, InputBase, Skeleton, Switch, Tooltip } from '@mui/material';
import { IconSearch, IconSettings } from '@tabler/icons-react';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, RADIUS, RADIUS_TAG, gayaKartu, useToken } from '../tampilan/tokenBk';
import { Segmen } from '../tampilan/potonganBk';

/**
 * Kartu kiri Tim BK (prototipe opsi C): pencarian, saringan status, dan daftar anggota tim
 * beserta jumlah kelas dan murid binaannya. Koordinator dapat mengatur kelas atau menonaktifkan
 * anggota langsung dari baris ini.
 */
const DaftarAnggota = ({
  anggota,
  isLoading,
  cari,
  onCari,
  status,
  onStatus,
  bolehKelola,
  bkSaya,
  onAturKelas,
  onToggleAktif,
}) => {
  const t = useToken();

  return (
    <Box component="section" aria-label="Anggota Tim BK" sx={{ ...gayaKartu(t), p: { xs: '16px', sm: '20px' }, display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Box sx={{ position: 'relative' }}>
        <Box aria-hidden sx={{ position: 'absolute', left: 14, top: 11, color: t.t5, display: 'flex', pointerEvents: 'none' }}>
          <IconSearch size={18} />
        </Box>
        <InputBase
          value={cari}
          onChange={(e) => onCari(e.target.value)}
          placeholder="Cari nama, NIP, atau kelas"
          inputProps={{ 'aria-label': 'Cari nama, NIP, atau kelas' }}
          sx={{
            minHeight: 40,
            width: '100%',
            pl: '40px',
            pr: '14px',
            borderRadius: `${RADIUS}px`,
            border: `1px solid ${t.t4}`,
            bgcolor: t.kertas,
            color: t.t9,
            fontFamily: FONT_ISI,
            fontSize: 15,
          }}
        />
      </Box>

      <Segmen
        ariaLabel="Status anggota"
        penuhDiPonsel
        opsi={[
          { nilai: 'semua', label: 'Semua' },
          { nilai: 'aktif', label: 'Aktif' },
          { nilai: 'nonaktif', label: 'Nonaktif' },
        ]}
        value={status}
        onChange={onStatus}
      />

      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: `${RADIUS}px` }} />
          ))}
        </Box>
      ) : anggota.length === 0 ? (
        <Box sx={{ p: '24px 12px', textAlign: 'center', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
          Tidak ada anggota yang cocok.
        </Box>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {anggota.map((a) => (
            <Box
              component="li"
              key={a.id}
              sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '10px 4px', borderRadius: `${RADIUS}px`, opacity: a.aktif ? 1 : 0.7 }}
            >
              <Box
                aria-hidden
                sx={{ flex: '0 0 36px', height: 36, borderRadius: '18px', bgcolor: t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 12px/1 ${FONT_ISI}` }}
              >
                {inisial(a.pegawai?.nama)}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.pegawai?.nama}
                </Box>
                {/* Peran dan penanda "Kamu" turun ke baris kedua supaya nama tidak terpotong di panel sempit. */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 8px', mt: '2px', fontSize: 14, color: t.t5, minWidth: 0 }}>
                  <Box component="span">
                    {a.aktif
                      ? `${a.kelas?.length || 0} kelas · ${a.jumlah_siswa || 0} murid`
                      : 'Nonaktif'}
                  </Box>
                  {a.id === bkSaya && (
                    <Box component="span" sx={{ flex: '0 0 auto', px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.m100, color: t.m800, font: `600 11px/20px ${FONT_ISI}` }}>
                      Kamu
                    </Box>
                  )}
                  <Box
                    component="span"
                    sx={{ flex: '0 0 auto', px: '8px', minHeight: 22, display: 'inline-flex', alignItems: 'center', borderRadius: `${RADIUS_TAG}px`, bgcolor: a.is_koordinator ? t.m100 : t.kabut, color: a.is_koordinator ? t.m800 : t.t7, font: `600 12px/1 ${FONT_ISI}`, whiteSpace: 'nowrap' }}
                  >
                    {a.is_koordinator ? 'Koordinator' : 'Anggota'}
                  </Box>
                </Box>
              </Box>
              {bolehKelola && (
                <>
                  <Tooltip title="Atur kelas tanggung jawab">
                    <ButtonBase
                      onClick={() => onAturKelas(a)}
                      aria-label={`Atur kelas ${a.pegawai?.nama}`}
                      sx={{ width: 36, height: 36, borderRadius: '8px', color: t.m600, '&:hover': { bgcolor: t.m50 } }}
                    >
                      <IconSettings size={18} />
                    </ButtonBase>
                  </Tooltip>
                  <Tooltip title={a.is_koordinator ? 'Koordinator tidak bisa dinonaktifkan' : a.aktif ? 'Nonaktifkan' : 'Aktifkan'}>
                    <span>
                      <Switch
                        size="small"
                        checked={Boolean(a.aktif)}
                        disabled={a.is_koordinator}
                        onChange={() => onToggleAktif(a)}
                        inputProps={{ 'aria-label': `Status aktif ${a.pegawai?.nama}` }}
                      />
                    </span>
                  </Tooltip>
                </>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

DaftarAnggota.propTypes = {
  anggota: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  status: PropTypes.string,
  onStatus: PropTypes.func.isRequired,
  bolehKelola: PropTypes.bool,
  bkSaya: PropTypes.string,
  onAturKelas: PropTypes.func.isRequired,
  onToggleAktif: PropTypes.func.isRequired,
};

export default DaftarAnggota;
