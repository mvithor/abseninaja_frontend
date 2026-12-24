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
  CircularProgress,
} from '@mui/material';
import { IconEdit } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import TombolBerkas from 'src/components/berkas/TombolBerkas';

const PerizinanPegawaiTable = ({
  perizinan,
  page,
  rowsPerPage,
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  isLoading,
  isError,
  errorMessage,
  bacaSaja = false,
  tanpaAlasan = false,
  tanpaLampiran = false,
  tanpaCatatan = false,
}) => {
  const jumlahKolom = 13 - [tanpaAlasan, tanpaLampiran, tanpaCatatan, bacaSaja].filter(Boolean).length;
  return (
    <Paper variant='outlined'>
      <TableContainer>
        <Table aria-label="custom pagination table" sx={{ whiteSpace: 'nowrap' }}>
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>No</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Nama</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Kategori Pegawai</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Sub Kategori Pegawai</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Jenis Izin</Typography>
              </TableCell>
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Tanggal Izin</Typography>
              </TableCell>
              {!tanpaAlasan && (
                <TableCell align='center'>
                  <Typography variant="h6" sx={{ fontSize: '1rem' }}>Keterangan</Typography>
                </TableCell>
              )}
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Diajukan</Typography>
              </TableCell>
              {!tanpaLampiran && (
                <TableCell align='center'>
                  <Typography variant="h6" sx={{ fontSize: '1rem' }}>Lampiran</Typography>
                </TableCell>
              )}
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Status</Typography>
              </TableCell>
              {!tanpaCatatan && (
                <TableCell align='center'>
                  <Typography variant="h6" sx={{ fontSize: '1rem' }}>Catatan Admin</Typography>
                </TableCell>
              )}
              <TableCell align='center'>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>Disetujui Oleh</Typography>
              </TableCell>
              {!bacaSaja && (
                <TableCell align='center'>
                  <Typography variant="h6" sx={{ fontSize: '1rem' }}>Aksi</Typography>
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={jumlahKolom}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <CircularProgress />
                  </Box>
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={jumlahKolom}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px' }}>
                    <Typography color="error" variant="h6">
                      {errorMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : perizinan.length === 0 ? (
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
                    <Typography variant="h6">Tidak ada data perizinan</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              (rowsPerPage > 0
                ? perizinan.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : perizinan
              ).map((perizinanPegawai, index) => (
                <TableRow key={perizinanPegawai.id}>
                  <TableCell>
                    <Typography sx={{ fontSize: '1rem' }}>
                      {page * rowsPerPage + index + 1}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.nama_pegawai || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.kategori || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.sub_kategori || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.jenis_izin || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.tanggal_izin || '-'}
                    </Typography>
                  </TableCell>

                  {!tanpaAlasan && (
                    <TableCell align="center">
                      <Typography sx={{ fontSize: '1rem' }}>
                        {perizinanPegawai.alasan || '-'}
                      </Typography>
                    </TableCell>
                  )}

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.createdAt || '-'}
                    </Typography>
                  </TableCell>

                  {/* ==== Lampiran (tombol berkas; tanpa thumbnail otomatis untuk berkas privat) ==== */}
                  {!tanpaLampiran && (
                    <TableCell align="center">
                      <TombolBerkas
                        berkas={perizinanPegawai.berkas}
                        urlLama={perizinanPegawai.lampiran}
                        judulDialog="Lampiran Perizinan Pegawai"
                        teksKosong={<Typography sx={{ fontSize: '1rem' }}>-</Typography>}
                      />
                    </TableCell>
                  )}

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.status || '-'}
                    </Typography>
                  </TableCell>

                  {!tanpaCatatan && (
                    <TableCell align="center">
                      <Typography sx={{ fontSize: '1rem' }}>
                        {perizinanPegawai.catatan_admin || '-'}
                      </Typography>
                    </TableCell>
                  )}

                  <TableCell align="center">
                    <Typography sx={{ fontSize: '1rem' }}>
                      {perizinanPegawai.disetujui_oleh || '-'}
                    </Typography>
                  </TableCell>

                  {!bacaSaja && (
                    <TableCell>
                      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                        <Tooltip title="Edit" placement="bottom">
                          <IconButton onClick={() => handleEdit(perizinanPegawai.id)}>
                            <IconEdit width={18} />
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
                count={perizinan.length}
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

PerizinanPegawaiTable.propTypes = {
  perizinan: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string,
  bacaSaja: PropTypes.bool,
  tanpaAlasan: PropTypes.bool,
  tanpaLampiran: PropTypes.bool,
  tanpaCatatan: PropTypes.bool,
};

export default PerizinanPegawaiTable;
