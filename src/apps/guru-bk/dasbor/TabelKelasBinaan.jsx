import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconAlertTriangle, IconSchool } from '@tabler/icons-react';
import { persen } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

/**
 * Perbandingan antarkelas (prototipe .kb-t): nama kelas + guru BK di bawahnya, jumlah murid,
 * lalu meter "perlu perhatian" dengan angka dan persen. Klik baris membuka Pemetaan Murid
 * terfilter ke kelas itu.
 *
 * Kolom "Prioritas" dan "Terlambat" di prototipe belum dipasang: ringkasan pemetaan server
 * hanya mengirim jumlah_siswa, perlu_perhatian, dan guru BK per kelas.
 */
const TabelKelasBinaan = ({ perKelas, isLoading, tampilkanBk, onPilihKelas, galat, onCobaLagi }) => {
  const t = useToken();

  const Judul = ({ children, angka }) => (
    <Box
      component="th"
      scope="col"
      sx={{
        height: 36,
        px: '10px',
        font: `600 12px/1.4 ${FONT_ISI}`,
        color: t.t5,
        textAlign: angka ? 'right' : 'left',
        borderBottom: `1px solid ${t.garis}`,
        '&:first-of-type': { pl: 0 },
        '&:last-of-type': { pr: 0 },
      }}
    >
      {children}
    </Box>
  );
  Judul.propTypes = { children: PropTypes.node, angka: PropTypes.bool };

  return (
    <Kartu
      judul="Kelas binaan"
      keterangan="Murid perlu perhatian di tiap kelas. Persen dihitung dari jumlah murid kelas."
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={200} />
      ) : galat ? (
        <GalatPanel judul="Kelas binaan gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : perKelas.length === 0 ? (
        <KeadaanKosongBk icon={IconSchool} judul="Belum ada kelas tanggung jawab">
          Koordinator BK dapat menugaskan kelas lewat menu Tim BK.
        </KeadaanKosongBk>
      ) : (
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
          <Box component="thead">
            <Box component="tr">
              <Judul>{tampilkanBk ? 'Kelas dan guru BK' : 'Kelas'}</Judul>
              <Judul angka>Murid</Judul>
              <Judul>Perlu perhatian</Judul>
            </Box>
          </Box>
          <Box component="tbody">
            {perKelas.map((p) => {
              const pct = persen(p.perlu_perhatian, p.jumlah_siswa);
              return (
                <Box
                  component="tr"
                  key={p.kelas.id}
                  sx={{
                    '& td': {
                      p: '14px 10px',
                      borderBottom: `1px solid ${t.garis}`,
                      verticalAlign: 'middle',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: 14,
                      color: t.t9,
                    },
                    '& td:first-of-type': { pl: 0 },
                    '& td:last-of-type': { pr: 0 },
                    '&:last-of-type td': { borderBottom: 0 },
                  }}
                >
                  <Box component="td">
                    <ButtonBase
                      onClick={() => onPilihKelas(p.kelas.id)}
                      aria-label={`${p.kelas.nama}: ${p.perlu_perhatian} dari ${p.jumlah_siswa} murid perlu perhatian. Buka pemetaan kelas ini`}
                      sx={{
                        display: 'block',
                        textAlign: 'left',
                        minHeight: 28,
                        color: t.t9,
                        fontSize: 14,
                        fontWeight: 600,
                        '&:hover': { textDecoration: 'underline' },
                      }}
                    >
                      {p.kelas.nama}
                    </ButtonBase>
                    {tampilkanBk && (
                      <Box component="span" sx={{ display: 'block', fontSize: 14, color: t.t5, whiteSpace: 'nowrap' }}>
                        {p.bk?.nama || (
                          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: t.t9, fontWeight: 600 }}>
                            <IconAlertTriangle size={14} style={{ color: t.telat }} /> Belum ada BK
                          </Box>
                        )}
                      </Box>
                    )}
                  </Box>
                  <Box component="td" sx={{ textAlign: 'right' }}>
                    {p.jumlah_siswa}
                  </Box>
                  <Box component="td">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Box
                        aria-hidden
                        sx={{ flex: 1, minWidth: 72, maxWidth: 180, height: 8, borderRadius: '4px', bgcolor: t.kabut, overflow: 'hidden' }}
                      >
                        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: '4px', bgcolor: t.m500 }} />
                      </Box>
                      <Box component="b" sx={{ fontWeight: 600, minWidth: 18, textAlign: 'right' }}>
                        {p.perlu_perhatian}
                      </Box>
                      <Box component="small" sx={{ fontSize: 14, color: t.t5 }}>
                        {pct}%
                      </Box>
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Kartu>
  );
};

TabelKelasBinaan.propTypes = {
  perKelas: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  tampilkanBk: PropTypes.bool,
  onPilihKelas: PropTypes.func.isRequired,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default TabelKelasBinaan;
