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
  Chip,
  Paper,
  CircularProgress
} from '@mui/material';
import { IconEdit, IconKey, IconRefresh, IconTrash, IconUserCheck, IconUserOff } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { aksiBarisAdmin, infoStatusAkunAdmin } from '../statusAdmin';

const UserAdminTable = ({
    userAdmin,
    page,
    rowsPerPage,
    handleChangePage,
    handleChangeRowsPerPage,
    handleEdit,
    handleAturSandi,
    handleDelete,
    handleUbahStatus,
    tampilkanStatus = false,
    isLoading,
    isError,
    errorMessage
}) => {
    const jumlahKolom = tampilkanStatus ? 6 : 5;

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
                            <Typography variant="h6" sx={{ fontSize: '1rem' }}>Email</Typography>
                        </TableCell>
                        {tampilkanStatus && (
                        <TableCell align='center'>
                            <Typography variant="h6" sx={{ fontSize: '1rem' }}>Status</Typography>
                        </TableCell>
                        )}
                        <TableCell align='center'>
                            <Typography variant="h6" sx={{ fontSize: '1rem' }}>Diperbarui</Typography>
                        </TableCell>
                        <TableCell align='center'>
                            <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
                        </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                    {isLoading ? (
                        <TableRow>
                        <TableCell colSpan={jumlahKolom}>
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
                        <TableCell colSpan={jumlahKolom}>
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
                    ) : userAdmin.length === 0 ? (  
                        <TableRow>
                        <TableCell colSpan={jumlahKolom}>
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
                                Tidak ada pengguna admin ditemukan
                            </Typography>
                            </Box>
                        </TableCell>
                        </TableRow>
                    ) : (
                        (rowsPerPage > 0
                        ? userAdmin.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                        : userAdmin
                        ).map((adminUser, index) => {
                        const infoStatus = tampilkanStatus ? infoStatusAkunAdmin(adminUser.status_akun) : null;
                        return (
                        <TableRow key={adminUser.user_id || index}>
                            <TableCell>
                                <Typography sx={{ fontSize: '1rem' }}>{page * rowsPerPage + index + 1}</Typography>
                            </TableCell>
                            <TableCell align='center'>
                                <Typography sx={{ fontSize: '1rem' }}>{adminUser.name}</Typography>
                            </TableCell>
                            <TableCell align='center'>
                                <Typography sx={{ fontSize: '1rem' }}>{adminUser.email}</Typography>
                            </TableCell>
                            {tampilkanStatus && (
                            <TableCell align='center'>
                                {infoStatus.status ? (
                                    <Chip
                                        label={infoStatus.label}
                                        color={infoStatus.warna}
                                        size="small"
                                        variant={infoStatus.status === 'aktif' ? 'outlined' : 'filled'}
                                    />
                                ) : (
                                    <Typography sx={{ fontSize: '1rem' }}>-</Typography>
                                )}
                            </TableCell>
                            )}
                            <TableCell align='center'>
                                <Typography sx={{ fontSize: '1rem' }}>{adminUser.updated_at || 'Tidak Ada'}</Typography>
                            </TableCell>
                            <TableCell>
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                {tampilkanStatus && typeof handleUbahStatus === 'function' && aksiBarisAdmin(adminUser).map((aksiBaris) => (
                                    <Tooltip key={`${aksiBaris.aksi}-${aksiBaris.ulang}`} title={aksiBaris.label} placement="bottom">
                                        <IconButton
                                            aria-label={aksiBaris.ariaLabel}
                                            color={aksiBaris.warna}
                                            onClick={() => handleUbahStatus(adminUser, aksiBaris)}
                                        >
                                            {aksiBaris.ikon === 'aktifkan' ? (
                                                <IconUserCheck width={18} />
                                            ) : aksiBaris.ikon === 'ulang' ? (
                                                <IconRefresh width={18} />
                                            ) : (
                                                <IconUserOff width={18} />
                                            )}
                                        </IconButton>
                                    </Tooltip>
                                ))}
                                <Tooltip title="Edit" placement="bottom">
                                <IconButton onClick={() => handleEdit({ userId: adminUser.user_id, name: adminUser.name, email: adminUser.email })} aria-label={`Edit ${adminUser.name || 'admin'}`}>
                                    <IconEdit width={18} />
                                </IconButton>
                                </Tooltip>
                                <Tooltip title="Atur ulang sandi" placement="bottom">
                                  <IconButton
                                    aria-label={`Atur ulang sandi ${adminUser.name || 'admin'}`}
                                    onClick={() => handleAturSandi({ userId: adminUser.user_id, name: adminUser.name, email: adminUser.email })}
                                  >
                                    <IconKey width={18} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Hapus" placement="bottom">
                                <IconButton onClick={() => handleDelete(adminUser)} aria-label={`Hapus ${adminUser.name || 'admin'}`}>
                                    <IconTrash width={18} />
                                </IconButton>
                                </Tooltip>
                            </Box>
                            </TableCell>
                        </TableRow>
                        );
                        })
                    )}
                    </TableBody>
                    <TableFooter>
                        <TableRow>
                        <TablePagination
                            rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                            colSpan={jumlahKolom}
                            count={userAdmin.length}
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

UserAdminTable.propTypes = {
    userAdmin: PropTypes.array.isRequired,
    page: PropTypes.number.isRequired,
    rowsPerPage: PropTypes.number.isRequired,
    handleChangePage: PropTypes.func.isRequired,
    handleChangeRowsPerPage: PropTypes.func.isRequired,
    handleEdit: PropTypes.func.isRequired,
    handleAturSandi: PropTypes.func.isRequired,
    handleDelete: PropTypes.func.isRequired,
    handleUbahStatus: PropTypes.func,
    tampilkanStatus: PropTypes.bool,
    isLoading: PropTypes.bool.isRequired, 
    isError: PropTypes.bool.isRequired, 
    errorMessage: PropTypes.string 
};

export default UserAdminTable;