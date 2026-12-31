import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconAlertTriangle, IconLayoutGrid } from '@tabler/icons-react';
import { persen } from 'src/components/dashboard-guru-bk/bkUi';
import { PONSEL_BK, gayaTabelBk, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

const LABEL_MURID = 'Murid';
const LABEL_PERLU = 'Perlu perhatian';

/**
 * Perbandingan antarkelas (rancangan .kb-t): nama kelas + guru BK di bawahnya, jumlah murid,
 * lalu meter "perlu perhatian" dengan angka dan persen. Klik nama kelas membuka Pemetaan Murid
 * terfilter ke kelas itu. Di ponsel tiap kelas menjadi satu kartu dengan label di kiri.
 *
 * Kolom wali kelas, "Prioritas", dan "Terlambat" pada rancangan belum dipasang: ringkasan pemetaan
 * server hanya mengirim jumlah_siswa, perlu_perhatian, dan guru BK per kelas.
 */
const TabelKelasBinaan = ({ perKelas, isLoading, tampilkanBk, onPilihKelas, galat, onCobaLagi }) => {
  const t = useToken();

  return (
    <Kartu
      judul="Kelas binaan"
      keterangan={perKelas.length && !galat ? 'Murid perlu perhatian di tiap kelas. Persen dihitung dari jumlah murid kelas.' : undefined}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={200} />
      ) : galat ? (
        <GalatPanel judul="Kelas binaan gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : perKelas.length === 0 ? (
        <KeadaanKosongBk icon={IconLayoutGrid} judul="Belum ada kelas binaan" ringkas>
          Ringkasan tiap kelas muncul setelah kelas binaan dipilih dan murid dipetakan.
        </KeadaanKosongBk>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Box
            component="table"
            sx={{
              ...gayaTabelBk(t),
              '& thead th:first-of-type, & tbody td:first-of-type': { paddingLeft: 0 },
              '& thead th:last-of-type, & tbody td:last-of-type': { paddingRight: 0 },
              [PONSEL_BK]: {
                display: 'block',
                '& thead': { display: 'none' },
                '& tbody': { display: 'block' },
                '& tbody tr': { display: 'block', padding: '14px 0', borderBottom: `1px solid ${t.garis}` },
                '& tbody tr:first-of-type': { paddingTop: 0 },
                '& tbody tr:last-of-type': { borderBottom: 0, paddingBottom: 0 },
                '& tbody td': {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  minHeight: 32,
                  padding: 0,
                  border: 0,
                },
                '& tbody td:first-of-type': { display: 'block', marginBottom: '4px' },
                '& tbody td[data-l]::before': {
                  content: 'attr(data-l)',
                  flex: '0 0 auto',
                  fontSize: 14,
                  lineHeight: 1.3,
                  color: t.t5,
                },
              },
            }}
          >
            <thead>
              <tr>
                <th scope="col">{tampilkanBk ? 'Kelas dan guru BK' : 'Kelas'}</th>
                <th scope="col">{LABEL_MURID}</th>
                <th scope="col">{LABEL_PERLU}</th>
              </tr>
            </thead>
            <tbody>
              {perKelas.map((p) => {
                const pct = persen(p.perlu_perhatian, p.jumlah_siswa);
                return (
                  <tr key={p.kelas.id}>
                    <td>
                      <ButtonBase
                        onClick={() => onPilihKelas(p.kelas.id)}
                        aria-label={`${p.kelas.nama}: ${p.perlu_perhatian} dari ${p.jumlah_siswa} murid perlu perhatian. Buka pemetaan kelas ini`}
                        sx={{
                          display: 'block',
                          textAlign: 'left',
                          minHeight: 28,
                          color: t.t9,
                          font: 'inherit',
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
                    </td>
                    <td data-l={LABEL_MURID}>
                      <span>{p.jumlah_siswa}</span>
                    </td>
                    <td data-l={LABEL_PERLU}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', [PONSEL_BK]: { flex: 1, justifyContent: 'flex-end' } }}>
                        <Box
                          aria-hidden
                          sx={{ flex: 1, minWidth: 72, maxWidth: 180, height: 8, borderRadius: '4px', bgcolor: t.kabut, overflow: 'hidden', [PONSEL_BK]: { minWidth: 0, maxWidth: 110 } }}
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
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
