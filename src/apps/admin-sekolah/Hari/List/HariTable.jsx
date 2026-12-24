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
import { IconEdit, IconTrash } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import { tanggalLamaKeYMD } from '../aturanHari.js';

const HariTable = ({
    hari,
    page,
    rowsPerPage,
    handleChangePage,
    handleChangeRowsPerPage,
    handleEdit,
    handleDelete,
    isLoading,
    isError,
    errorMessage,
    denganTanggal = false,
    bacaSaja = false,
}) => {
    // Kolom tanggal hanya milik tabel "Data lama".
    const jumlahKolom = (denganTanggal ? 8 : 7) - (bacaSaja ? 1 : 0);

    return (
        <Paper variant='outlined'>
            <TableContainer>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    No
                                </Typography>
                            </TableCell>
                            <TableCell align="center">
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    Hari
                                </Typography>
                            </TableCell>
                            <TableCell align="center">
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    Kategori
                                </Typography>
                            </TableCell>
                            <TableCell align="center">
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    Tipe 
                                </Typography>
                            </TableCell>
                            <TableCell align="center">
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    Deskripsi
                                </Typography>
                            </TableCell>
                            <TableCell align="center">
                                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                    Status
                                </Typography>
                            </TableCell>
                            {denganTanggal && (
                                <TableCell align="center">
                                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                        Tanggal Khusus
                                    </Typography>
                                </TableCell>
                            )}
                            {!bacaSaja && (
                                <TableCell align="center">
                                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                                        Aksi
                                    </Typography>
                                </TableCell>
                            )}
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
                                            minHeight: '100px',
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
                                            minHeight: '100px',
                                        }}
                                    >
                                        <Typography color="error" variant="h6">
                                            {errorMessage}
                                        </Typography>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ) : hari.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={jumlahKolom}>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'center',
                                            alignItems: 'center',
                                            height: '100%',
                                            minHeight: '100px',
                                            textAlign: 'center',
                                        }}
                                    >
                                        <Typography variant="h6">
                                            Tidak ada hari tersedia
                                        </Typography>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ) : (
                            (rowsPerPage > 0
                                ? hari.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                : hari
                            ).map((hariSekolah, index) => (
                                <TableRow key={hariSekolah.id}>
                                    <TableCell>
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {page * rowsPerPage + index + 1}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {hariSekolah.nama_hari || 'Tidak ditemukan'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {hariSekolah.kategori_hari || 'Tidak ditemukan'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {hariSekolah.tipe_hari || 'Tidak ditemukan'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {hariSekolah.deskripsi_hari || 'Tidak tersedia'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Typography sx={{ fontSize: '1rem' }}>
                                            {hariSekolah.is_aktif ? "Aktif" : "Nonaktif"}
                                        </Typography>
                                    </TableCell>
                                    {denganTanggal && (
                                        <TableCell align="center">
                                            <Typography sx={{ fontSize: '1rem' }}>
                                                {formatTanggal(tanggalLamaKeYMD(hariSekolah.tanggal_khusus))}
                                            </Typography>
                                        </TableCell>
                                    )}
                                    {!bacaSaja && (
                                        <TableCell>
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    justifyContent: 'center',
                                                    alignItems: 'center',
                                                    height: '100%',
                                                }}
                                            >
                                                <Tooltip title="Edit" placement="bottom">
                                                    <IconButton onClick={() => handleEdit(hariSekolah.id)}>
                                                        <IconEdit width={18} />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Hapus" placement="bottom">
                                                    <IconButton onClick={() => handleDelete(hariSekolah.id)}>
                                                        <IconTrash width={18} />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                    <TableFooter>
                        <TableRow>
                            <TablePagination
                                rowsPerPageOptions={[10, 25, 50, { label: 'Semua', value: -1 }]}
                                colSpan={jumlahKolom}
                                count={hari.length}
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

HariTable.propTypes = {
    hari: PropTypes.array.isRequired,
    page: PropTypes.number.isRequired,
    rowsPerPage: PropTypes.number.isRequired,
    handleChangePage: PropTypes.func.isRequired,
    handleChangeRowsPerPage: PropTypes.func.isRequired,
    handleEdit: PropTypes.func.isRequired,
    handleDelete: PropTypes.func.isRequired,
    isLoading: PropTypes.bool.isRequired,
    isError: PropTypes.bool.isRequired,
    errorMessage: PropTypes.string,
    denganTanggal: PropTypes.bool,
    bacaSaja: PropTypes.bool,
};

export default HariTable;