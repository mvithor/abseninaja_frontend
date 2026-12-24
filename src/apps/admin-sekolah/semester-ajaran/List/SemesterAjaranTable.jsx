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
  Chip
} from '@mui/material';
import { IconCopy, IconEdit, IconEye } from '@tabler/icons-react';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { periodeBaris, statusBarisSemester } from './barisSemester';
import { bolehSalinKe } from '../salin/salinSemester';

const JUMLAH_KOLOM = 7;

const SemesterAjaranTable = ({
  semester,
  page,
  rowsPerPage,
  handleChangePage,
  handleChangeRowsPerPage,
  handleEdit,
  handleSalin,
  adaSemesterLain = false,
  isLoading,
  isError,
  errorMessage,
  hanyaPratinjau = false,
}) => {
  // Hanya pratinjau (portal Waka): tanpa tombol ubah dan "Isi tanggal"; `handleEdit` tidak diberikan.
  const namaSalin = hanyaPratinjau ? 'Pratinjau salin dari semester lain' : 'Salin dari semester lain';
  const IkonSalin = hanyaPratinjau ? IconEye : IconCopy;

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
                  Semester
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                  Tahun Ajaran
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                  Periode
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                  Status Semester
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                  Status Penguncian
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                  Aksi
                </Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={JUMLAH_KOLOM}>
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
                <TableCell colSpan={JUMLAH_KOLOM}>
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
            ) : semester.length === 0 ? (
              <TableRow>
                <TableCell colSpan={JUMLAH_KOLOM}>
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
                      Semester dan Tahun Ajaran Belum Tersedia
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              (rowsPerPage > 0
                ? semester.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : semester
              ).map((item, index) => {
                const tahunAjaranLabel = item?.TahunAjaran?.tahun_ajaran || 'Tidak ditemukan';
                const status = statusBarisSemester(item);
                const periode = periodeBaris(item);
                const bolehSalin = adaSemesterLain && bolehSalinKe(item);
                let petunjukSalin = namaSalin;
                if (!adaSemesterLain) petunjukSalin = 'Belum ada semester lain untuk disalin';
                else if (!bolehSalin) petunjukSalin = 'Semester atau tahun ajarannya terkunci';

                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Typography sx={{ fontSize: '1rem' }}>
                        {page * rowsPerPage + index + 1}
                      </Typography>
                    </TableCell>

                    <TableCell align="center">
                      <Typography sx={{ fontSize: '1rem' }}>
                        {item?.semester || 'Tidak ditemukan'}
                      </Typography>
                    </TableCell>

                    <TableCell align="center">
                      <Typography sx={{ fontSize: '1rem' }}>
                        {tahunAjaranLabel}
                      </Typography>
                    </TableCell>

                    <TableCell align="center" sx={{ minWidth: 180 }}>
                      <Typography sx={{ fontSize: '1rem' }}>
                        {periode.teks}
                      </Typography>
                      {periode.perluDiisi && handleEdit && (
                        <Tooltip title="Semester aktif belum bertanggal; rekap mengikuti tanggal ini" placement="bottom">
                          <Chip
                            label="Isi tanggal"
                            color="warning"
                            size="small"
                            onClick={() => handleEdit(item.id)}
                            sx={{ mt: 0.5, fontWeight: 600 }}
                          />
                        </Tooltip>
                      )}
                    </TableCell>

                    <TableCell align="center">
                      <Chip
                        label={status.labelStatus}
                        size="medium"
                        sx={{
                          borderRadius: '8px',
                          backgroundColor: status.aktif ? '#34C759' : '#E0E0E0',
                          color: status.aktif ? '#fff' : '#424242',
                          fontWeight: 600
                        }}
                      />
                    </TableCell>

                    <TableCell align="center">
                      <Chip
                        label={status.labelKunci}
                        size="medium"
                        sx={{
                          borderRadius: '8px',
                          backgroundColor: status.terkunci ? '#FF3B30' : '#007AFF',
                          color: '#fff',
                          fontWeight: 600
                        }}
                      />
                    </TableCell>

                    <TableCell align="center">
                      <Box
                        sx={{
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          height: '100%',
                        }}
                      >
                        {handleEdit && (
                          <Tooltip title="Edit" placement="bottom">
                            <IconButton onClick={() => handleEdit(item.id)}>
                              <IconEdit width={18} />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title={petunjukSalin} placement="bottom">
                          <span>
                            <IconButton
                              aria-label={namaSalin}
                              disabled={!bolehSalin}
                              onClick={() => handleSalin(item.id)}
                            >
                              <IkonSalin width={18} />
                            </IconButton>
                          </span>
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
                colSpan={JUMLAH_KOLOM}
                count={semester.length}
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

SemesterAjaranTable.propTypes = {
  semester: PropTypes.array.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  handleChangePage: PropTypes.func.isRequired,
  handleChangeRowsPerPage: PropTypes.func.isRequired,
  handleEdit: PropTypes.func,
  handleSalin: PropTypes.func.isRequired,
  adaSemesterLain: PropTypes.bool,
  isLoading: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  errorMessage: PropTypes.string,
  hanyaPratinjau: PropTypes.bool,
};

export default SemesterAjaranTable;
