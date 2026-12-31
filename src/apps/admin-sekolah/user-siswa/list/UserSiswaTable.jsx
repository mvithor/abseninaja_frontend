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
import { IconEdit, IconTrash, IconBell, IconKey } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';

const UserSiswaTable = ({
  userSiswa = [],
  page,
  rowsPerPage,
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  handleOpenPrefs,
  handleAturSandi,
  handleDelete,       
  isLoading,
  isError,
  errorMessage
}) => {
  const paged =
    rowsPerPage > 0
      ? userSiswa.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
      : userSiswa;

  return (
    <Paper variant="outlined">
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>No</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Nama</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Email</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Diperbarui</Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 100 }}>
                    <CircularProgress />
                  </Box>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 100 }}>
                    <Typography color="error" variant="h6">{errorMessage}</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (userSiswa?.length ?? 0) === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 100, textAlign: 'center' }}>
                    <Typography variant="h6">Tidak ada pengguna murid ditemukan</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              paged.map((siswaUser, index) => (
                <TableRow key={siswaUser.user_id ?? index}>
                  <TableCell>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {page * rowsPerPage + index + 1}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {siswaUser.name || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {siswaUser.email || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {siswaUser.updated_at || 'Tidak Ada'}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1 }}>
                      <Tooltip title="Preferensi Notifikasi" placement="bottom">
                        <IconButton onClick={() => handleOpenPrefs?.(siswaUser.user_id)}>
                          <IconBell width={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit" placement="bottom">
                        <IconButton aria-label={`Edit ${siswaUser.name || 'murid'}`} onClick={() => handleEdit?.({ userId: siswaUser.user_id, name: siswaUser.name, email: siswaUser.email })}>
                          <IconEdit width={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Atur ulang sandi" placement="bottom">
                        <IconButton
                          aria-label={`Atur ulang sandi ${siswaUser.name || 'murid'}`}
                          onClick={() => handleAturSandi({ userId: siswaUser.user_id, name: siswaUser.name, email: siswaUser.email })}
                        >
                          <IconKey width={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Hapus" placement="bottom">
                        <IconButton onClick={() => handleDelete?.(siswaUser)}>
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
                rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                colSpan={5}
                count={userSiswa?.length ?? 0}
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

UserSiswaTable.propTypes = {
  userSiswa: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func,
  handleOpenPrefs: PropTypes.func,
  handleAturSandi: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string
};

export default UserSiswaTable;
