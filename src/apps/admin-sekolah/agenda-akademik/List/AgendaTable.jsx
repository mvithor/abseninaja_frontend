// Bentuknya meniru HariTable.
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableFooter,
  TableHead, TablePagination, TableRow, Tooltip, Typography,
} from '@mui/material';
import { IconEdit, IconTrash } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatRentang, judulAgendaTampil, labelJenis, labelSifatHari } from 'src/apps/agenda-akademik/aturanAgenda';
import { SASARAN_KOSONG, labelCakupan } from 'src/apps/agenda-akademik/aturanCakupan';

const JUDUL_KOLOM = ['No', 'Tanggal', 'Agenda', 'Untuk', 'Jenis', 'Pada Hari Itu', 'Aksi'];
const SX_ISI = { fontSize: '1rem' };

const BarisPenuh = ({ children }) => (
  <TableRow>
    <TableCell colSpan={JUDUL_KOLOM.length}>
      <Box
        sx={{
          display: 'flex', flexDirection: 'column', gap: 1, justifyContent: 'center', alignItems: 'center',
          minHeight: '100px', textAlign: 'center',
        }}
      >
        {children}
      </Box>
    </TableCell>
  </TableRow>
);

BarisPenuh.propTypes = { children: PropTypes.node };

const AgendaTable = ({
  agenda, page, rowsPerPage, handleChangePage, handleChangeRowsPerPage, handleEdit, handleDelete,
  isLoading, errorMessage = '', onCobaLagi, pesanKosong, nonaktif = false, sasaran = SASARAN_KOSONG,
  bisaUbah = () => true,
}) => {
  const tampil = rowsPerPage > 0 ? agenda.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) : agenda;

  return (
    <Paper variant="outlined">
      {/* Wilayah gulir mendatar (360 px): bernama dan dapat difokuskan agar pengguna papan ketik dapat menggulirnya. */}
      <TableContainer
        role="region"
        aria-label="Tabel agenda, dapat digulir ke samping"
        tabIndex={0}
        sx={{ '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-2px' } }}
      >
        <Table>
          <TableHead>
            <TableRow>
              {JUDUL_KOLOM.map((judul) => (
                <TableCell key={judul} align={judul === 'No' ? 'left' : 'center'}>
                  <Typography variant="h6" sx={SX_ISI}>{judul}</Typography>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <BarisPenuh><CircularProgress aria-label="Memuat agenda" /></BarisPenuh>
            ) : errorMessage ? (
              <BarisPenuh>
                <Typography color="error" variant="h6" role="alert">{errorMessage}</Typography>
                <Button size="small" onClick={onCobaLagi}>Coba lagi</Button>
              </BarisPenuh>
            ) : agenda.length === 0 ? (
              <BarisPenuh><Typography variant="h6">{pesanKosong}</Typography></BarisPenuh>
            ) : (
              tampil.map((butir, indeks) => (
                <TableRow key={butir.id} data-baris-agenda="">
                  <TableCell>
                    <Typography sx={SX_ISI}>{page * Math.max(rowsPerPage, 0) + indeks + 1}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={SX_ISI}>{formatRentang(butir.tanggal_mulai, butir.tanggal_selesai)}</Typography>
                  </TableCell>
                  <TableCell align="center" sx={{ overflowWrap: 'anywhere' }}>
                    <Typography sx={SX_ISI}>{judulAgendaTampil(butir.judul)}</Typography>
                  </TableCell>
                  {/* Teks lengkap, tanpa tooltip: terbaca pengguna papan ketik dan pembaca layar. */}
                  <TableCell align="center" sx={{ maxWidth: 260, overflowWrap: 'anywhere' }}>
                    <Typography sx={SX_ISI}>{labelCakupan(butir, sasaran).lengkap}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={SX_ISI}>{labelJenis(butir.jenis)}</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography sx={SX_ISI}>{labelSifatHari(butir.sifat_hari, butir.jam_pulang)}</Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      {!bisaUbah(butir) ? (
                        <Typography variant="caption" color="text.secondary">Hanya Admin Sekolah</Typography>
                      ) : (
                      <>
                      <Tooltip title="Edit" placement="bottom">
                        <span>
                          <IconButton aria-label={`Edit ${judulAgendaTampil(butir.judul)}`} data-aksi="edit" onClick={() => handleEdit(butir)} disabled={nonaktif}>
                            <IconEdit width={18} aria-hidden="true" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Hapus" placement="bottom">
                        <span>
                          <IconButton aria-label={`Hapus ${judulAgendaTampil(butir.judul)}`} data-aksi="hapus" onClick={() => handleDelete(butir)} disabled={nonaktif}>
                            <IconTrash width={18} aria-hidden="true" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      </>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                colSpan={JUDUL_KOLOM.length}
                count={agenda.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                ActionsComponent={TablePaginationActions}
              />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    </Paper>
  );
};

AgendaTable.propTypes = {
  agenda: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string,
  onCobaLagi: PropTypes.func.isRequired,
  pesanKosong: PropTypes.string.isRequired,
  nonaktif: PropTypes.bool,
  bisaUbah: PropTypes.func,
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }),
};

export default AgendaTable;
