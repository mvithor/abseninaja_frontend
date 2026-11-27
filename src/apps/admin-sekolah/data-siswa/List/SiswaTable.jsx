import PropTypes from 'prop-types';
import {
  Typography,
  TableHead,
  Table,
  TableBody,
  Tooltip,
  TableCell,
  TablePagination,
  TableRow,
  TableFooter,
  IconButton,
  TableContainer,
  Box,
  Paper,
  CircularProgress
} from '@mui/material';
import { IconEdit, IconTrash, IconUserOff, IconUserX } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { aksiStatusBarisMuridAktif } from '../statusMurid';

const IKON_AKSI_STATUS = Object.freeze({ nonaktifkan: IconUserOff, keluarkan: IconUserX });

const SiswaTable = ({
  siswa,
  page,
  rowsPerPage,
  totalCount,
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  handleDelete,
  handleAksiStatus,
  isLoading,
  isError,
  errorMessage
}) => {
  const baseIndex = rowsPerPage === -1 ? 0 : page * rowsPerPage;

  return (
    <Paper variant='outlined'>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>No</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Nama</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>NISN</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Kelas</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <CircularProgress />
                  </Box>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <Typography color="error" variant="h6">
                      {errorMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (siswa?.length || 0) === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px', textAlign: 'center' }}>
                    <Typography variant="h6">Tidak ada data murid</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              siswa.map((dataSiswa, index) => (
                <TableRow key={dataSiswa.id || index}>
                  <TableCell>
                    <Typography sx={{ fontSize: '1rem' }}>{baseIndex + index + 1}</Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>{dataSiswa?.User?.name || '-'}</Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>{dataSiswa?.nis || '-'}</Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>{dataSiswa?.Kelas?.nama_kelas || 'Tidak ditemukan'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <Tooltip title="Edit" placement="bottom">
                        <IconButton onClick={() => handleEdit(dataSiswa.id)} aria-label={`Edit ${dataSiswa?.User?.name || 'murid'}`}>
                          <IconEdit width={18} />
                        </IconButton>
                      </Tooltip>
                      {typeof handleAksiStatus === 'function' && aksiStatusBarisMuridAktif(dataSiswa).map((aksi) => {
                        const Ikon = IKON_AKSI_STATUS[aksi.ikon];
                        return (
                          <Tooltip key={aksi.tindakan} title={aksi.label} placement="bottom">
                            <IconButton
                              onClick={() => handleAksiStatus(dataSiswa, aksi.tindakan)}
                              aria-label={aksi.ariaLabel}
                            >
                              <Ikon width={18} />
                            </IconButton>
                          </Tooltip>
                        );
                      })}
                      <Tooltip title="Hapus" placement="bottom">
                        <IconButton onClick={() => handleDelete(dataSiswa)} aria-label={`Hapus ${dataSiswa?.User?.name || 'murid'}`}>
                          <IconTrash width={18} />
                        </IconButton>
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
                rowsPerPageOptions={[5, 10, 20, 25, { label: 'All', value: -1 }]}
                colSpan={5}
                count={totalCount}                 // ← total dari server
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                ActionsComponent={TablePaginationActions}
                labelRowsPerPage="Rows per page:"
              />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    </Paper>
  );
};

SiswaTable.propTypes = {
  siswa: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  handleAksiStatus: PropTypes.func,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string
};

export default SiswaTable;
