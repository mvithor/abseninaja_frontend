// Bentuknya meniru HariTable.
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableFooter,
  TableHead, TablePagination, TableRow, Tooltip, Typography,
} from '@mui/material';
import { IconEdit, IconTrash } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import { labelJenisLibur, labelNaungan, namaLiburTampil } from 'src/apps/agenda-akademik/aturanLiburNasional';

const JUDUL_KOLOM = ['No', 'Tanggal', 'Nama Libur', 'Jenis', 'Berlaku Untuk', 'Aksi'];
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

const LiburTable = ({
  libur, page, rowsPerPage, handleChangePage, handleChangeRowsPerPage, handleEdit, handleDelete,
  isLoading, errorMessage = '', onCobaLagi, pesanKosong, nonaktif = false,
}) => {
  const tampil = rowsPerPage > 0 ? libur.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) : libur;

  return (
    <Paper variant="outlined">
      <TableContainer>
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
              <BarisPenuh><CircularProgress aria-label="Memuat libur nasional" /></BarisPenuh>
            ) : errorMessage ? (
              <BarisPenuh>
                <Typography color="error" variant="h6">{errorMessage}</Typography>
                <Button size="small" onClick={onCobaLagi}>Coba lagi</Button>
              </BarisPenuh>
            ) : libur.length === 0 ? (
              <BarisPenuh><Typography variant="h6">{pesanKosong}</Typography></BarisPenuh>
            ) : (
              tampil.map((butir, indeks) => (
                <TableRow key={butir.id}>
                  <TableCell>
                    <Typography sx={SX_ISI}>{page * Math.max(rowsPerPage, 0) + indeks + 1}</Typography>
                  </TableCell>
                  <TableCell align="center"><Typography sx={SX_ISI}>{formatTanggal(butir.tanggal)}</Typography></TableCell>
                  <TableCell align="center" sx={{ overflowWrap: 'anywhere' }}>
                    <Typography sx={SX_ISI}>{namaLiburTampil(butir.nama)}</Typography>
                  </TableCell>
                  <TableCell align="center"><Typography sx={SX_ISI}>{labelJenisLibur(butir.jenis)}</Typography></TableCell>
                  <TableCell align="center">
                    <Typography sx={SX_ISI}>{labelNaungan(butir.berlaku_naungan)}</Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <Tooltip title="Edit" placement="bottom">
                        <span>
                          <IconButton aria-label={`Edit ${namaLiburTampil(butir.nama)}`} onClick={() => handleEdit(butir)} disabled={nonaktif}>
                            <IconEdit width={18} aria-hidden="true" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Hapus" placement="bottom">
                        <span>
                          <IconButton aria-label={`Hapus ${namaLiburTampil(butir.nama)}`} onClick={() => handleDelete(butir)} disabled={nonaktif}>
                            <IconTrash width={18} aria-hidden="true" />
                          </IconButton>
                        </span>
                      </Tooltip>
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
                count={libur.length}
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

LiburTable.propTypes = {
  libur: PropTypes.array.isRequired,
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
};

export default LiburTable;
