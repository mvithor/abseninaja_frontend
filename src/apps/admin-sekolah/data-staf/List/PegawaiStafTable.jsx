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
import { IconEdit, IconTrash, IconUserOff } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';

const PegawaiStafTable = ({
  staf,
  page,
  rowsPerPage,
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  handleDelete,
  handleNonaktifkan,
  isLoading,
  isError,
  errorMessage
}) => {

  const getNama = (row) => row?.User?.name || '-';
  const getNip = (row) => (row?.nip && String(row.nip).trim() !== '' ? row.nip : '-');
  const getJabatan = (row) => row?.SubKategoriPegawai?.nama_subkategori || 'Tidak Ada';
  const getTelepon = (row) => (row?.nomor_telepon && String(row.nomor_telepon).trim() !== '' ? row.nomor_telepon : '-');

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
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>NIP</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Jabatan</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Telepon</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      minHeight: '100px'
                    }}
                  >
                    <CircularProgress />
                  </Box>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      minHeight: '100px'
                    }}
                  >
                    <Typography color="error" variant="h6">
                      {errorMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (staf || []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      height: '100%',
                      minHeight: '100px',
                      textAlign: 'center'
                    }}
                  >
                    <Typography variant="h6">
                      Tidak ada data staf yang tersedia
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              (rowsPerPage > 0
                ? staf.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : staf
              ).map((pegawaiStaf, index) => (
                <TableRow key={pegawaiStaf.id}>
                  <TableCell>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {page * rowsPerPage + index + 1}
                    </Typography>
                  </TableCell>

                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {getNama(pegawaiStaf)}
                    </Typography>
                  </TableCell>

                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {getNip(pegawaiStaf)}
                    </Typography>
                  </TableCell>

                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {getJabatan(pegawaiStaf)}
                    </Typography>
                  </TableCell>

                  <TableCell align='center'>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {getTelepon(pegawaiStaf)}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <Tooltip title="Edit" placement="bottom">
                        <IconButton onClick={() => handleEdit(pegawaiStaf.id)}>
                          <IconEdit width={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Nonaktifkan" placement="bottom">
                        <IconButton
                          onClick={() => handleNonaktifkan(pegawaiStaf.id, getNama(pegawaiStaf))}
                          aria-label="Nonaktifkan pegawai"
                        >
                          <IconUserOff width={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Hapus" placement="bottom">
                        <IconButton onClick={() => handleDelete(pegawaiStaf)}>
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
                rowsPerPageOptions={[5, 10, 25, { label: 'Semua', value: -1 }]}
                colSpan={6}
                count={(staf || []).length}
                rowsPerPage={rowsPerPage}
                page={page}
                SelectProps={{
                  inputProps: { 'aria-label': 'baris per halaman' },
                  native: true,
                }}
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

PegawaiStafTable.propTypes = {
  staf: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  handleNonaktifkan: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string
};

export default PegawaiStafTable;
