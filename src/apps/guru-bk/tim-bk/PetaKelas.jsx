import PropTypes from 'prop-types';
import { Box, InputBase, MenuItem, Skeleton } from '@mui/material';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { FONT_ISI, FONT_JUDUL, RADIUS, gayaKartu, useToken } from '../tampilan/tokenBk';

const TANPA_BK = '';

/**
 * Kartu kanan Tim BK (prototipe opsi C "Peta kelas"): seluruh kelas sekolah dikelompokkan per
 * tingkat, dan guru BK penanggung jawab dipilih langsung di barisnya. Memindahkan kelas berarti
 * melepasnya dari pemegang lama lalu memberikannya ke pemegang baru.
 */
const PetaKelas = ({ kelas, anggota, isLoading, bolehKelola, sedangSimpan, sorot, onPilihBk }) => {
  const t = useToken();

  const tingkatUrut = [...new Set(kelas.map((k) => k.tingkat || '-'))];
  const total = kelas.length;
  const aktif = anggota.filter((a) => a.aktif);

  return (
    <Box component="section" aria-label="Peta kelas" sx={{ ...gayaKartu(t), p: { xs: '16px', sm: '24px 28px' } }}>
      <Box component="h2" sx={{ m: 0, font: `600 18px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>
        Peta kelas
      </Box>
      <Box sx={{ mt: '2px', mb: '16px', fontSize: 15, color: t.t5 }}>
        {total} kelas
        {bolehKelola ? ' · pilih guru BK langsung di tiap baris' : ' · hanya koordinator yang dapat mengubah'}
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: `${RADIUS}px` }} />
          ))}
        </Box>
      ) : total === 0 ? (
        <Box sx={{ p: '24px 12px', textAlign: 'center', fontSize: 14, color: t.t5 }}>
          Belum ada kelas pada tahun ajaran ini.
        </Box>
      ) : (
        tingkatUrut.map((tingkat) => {
          const isi = kelas.filter((k) => (k.tingkat || '-') === tingkat);
          const murid = isi.reduce((n, k) => n + (k.jumlah_siswa || 0), 0);
          return (
            <Box key={tingkat} sx={{ mb: '20px', '&:last-of-type': { mb: 0 } }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', mb: '8px' }}>
                <Box component="h3" sx={{ m: 0, font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
                  Kelas {tingkat}
                </Box>
                <Box component="small" sx={{ fontSize: 14, color: t.t5 }}>
                  {isi.length} kelas · {murid} murid
                </Box>
              </Box>

              {isi.map((k, i) => {
                const disorot = sorot === k.id;
                return (
                  <Box
                    key={k.id}
                    id={`kelas-${k.id}`}
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px 16px',
                      p: '12px 8px',
                      borderTop: i === 0 ? 0 : `1px solid ${t.garis}`,
                      borderRadius: disorot ? `${RADIUS}px` : 0,
                      bgcolor: disorot ? t.m50 : 'transparent',
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9 }}>{k.nama}</Box>
                      <Box sx={{ fontSize: 14, color: t.t5 }}>{k.jumlah_siswa || 0} murid</Box>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {!k.bk && (
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 13, color: t.t5, whiteSpace: 'nowrap' }}>
                          <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: t.telat }} />
                          Belum ada guru
                        </Box>
                      )}
                      {bolehKelola ? (
                        <CustomSelect variant="standard"
                          value={k.bk?.id || TANPA_BK}
                          onChange={(e) => onPilihBk(k, e.target.value)}
                          displayEmpty
                          disabled={sedangSimpan}
                          input={
                            <InputBase
                              sx={{
                                minHeight: 40,
                                minWidth: 180,
                                px: '14px',
                                borderRadius: `${RADIUS}px`,
                                border: `1px solid ${k.bk ? t.garis : t.t4}`,
                                bgcolor: t.kertas,
                                color: k.bk ? t.t9 : t.t5,
                                fontFamily: FONT_ISI,
                                fontSize: 14,
                              }}
                            />
                          }
                          inputProps={{ 'aria-label': `Guru BK untuk ${k.nama}` }}
                        >
                          <MenuItem value={TANPA_BK}>Belum ada guru</MenuItem>
                          {aktif.map((a) => (
                            <MenuItem key={a.id} value={a.id}>
                              {a.pegawai?.nama}
                            </MenuItem>
                          ))}
                        </CustomSelect>
                      ) : (
                        <Box sx={{ fontSize: 14, color: k.bk ? t.t9 : t.t5, whiteSpace: 'nowrap' }}>
                          {k.bk?.nama || 'Belum ada guru'}
                        </Box>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          );
        })
      )}
    </Box>
  );
};

PetaKelas.propTypes = {
  kelas: PropTypes.array.isRequired,
  anggota: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  bolehKelola: PropTypes.bool,
  sedangSimpan: PropTypes.bool,
  sorot: PropTypes.any,
  onPilihBk: PropTypes.func.isRequired,
};

export default PetaKelas;
