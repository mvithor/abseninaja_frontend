import PropTypes from 'prop-types';
import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';

const KOLOM = ['Guru', 'Mapel', 'Kelas', 'Jenis', 'Tenggat', 'Alasan', 'Diminta Pada', 'Aksi'];

const Sel = ({ children, sx }) => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100px', textAlign: 'center', ...sx }}>
    {children}
  </Box>
);

Sel.propTypes = { children: PropTypes.node, sx: PropTypes.object };

// Aksi tetap terlihat saat tabel perlu digeser. Di layar sempit tidak menempel supaya kolom lain tidak tertutup.
const AKSI_MENEMPEL = { position: { md: 'sticky' }, right: 0, bgcolor: 'background.paper' };

const TabelPermintaan = ({
  daftar,
  total,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  onSetujui,
  onTolak,
  isLoading,
  timezone,
  emptyMessage,
  bisaSetujui = true,
  usang = false,
}) => (
  <Paper variant="outlined">
    <TableContainer>
      {/* Delapan kolom dirapatkan agar muat di samping menu pada layar desktop. */}
      <Table sx={{ '& th, & td': { px: 1.5 } }}>
        <TableHead>
          <TableRow>
            {KOLOM.map((judul) => (
              <TableCell key={judul} align={judul === 'Aksi' ? 'center' : 'left'} sx={judul === 'Aksi' ? AKSI_MENEMPEL : undefined}>
                <Typography variant="h6" sx={{ fontSize: '1rem' }}>{judul}</Typography>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>

        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={KOLOM.length}>
                <Sel><CircularProgress /></Sel>
              </TableCell>
            </TableRow>
          ) : daftar.length === 0 ? (
            <TableRow>
              <TableCell colSpan={KOLOM.length}>
                {/* Menempel di kiri saat tabel digeser, supaya terbaca di layar sempit. */}
                <Sel sx={{ position: 'sticky', left: 0, maxWidth: 'calc(100vw - 96px)' }}>
                  <Typography variant="h6">{emptyMessage}</Typography>
                </Sel>
              </TableCell>
            </TableRow>
          ) : (
            daftar.map((butir) => (
              <TableRow key={butir.id} hover>
                <TableCell sx={{ minWidth: 120 }}>{butir.guru?.nama || '-'}</TableCell>
                <TableCell sx={{ minWidth: 90 }}>{butir.mapel?.nama || '-'}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{butir.kelas?.nama || '-'}</TableCell>
                <TableCell>{butir.jenis?.label || '-'}</TableCell>
                <TableCell sx={{ minWidth: 100 }}>{formatTanggalWaktu(butir.dokumen?.tenggat, timezone)}</TableCell>
                <TableCell sx={{ minWidth: 170, maxWidth: 320, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {butir.alasan || '-'}
                </TableCell>
                <TableCell sx={{ minWidth: 100 }}>{formatTanggalWaktu(butir.diminta_pada, timezone)}</TableCell>
                <TableCell align="center" sx={AKSI_MENEMPEL}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'stretch' }}>
                    <Button
                      size="small"
                      variant="contained"
                      disabled={!bisaSetujui || usang}
                      onClick={() => onSetujui(butir)}
                    >
                      Setujui
                    </Button>
                    <Button size="small" variant="outlined" color="error" disabled={usang} onClick={() => onTolak(butir)}>
                      Tolak
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>

        <TableFooter>
          <TableRow>
            <TablePagination
              rowsPerPageOptions={[5, 10, 20, 25]}
              colSpan={KOLOM.length}
              count={total}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={onPageChange}
              onRowsPerPageChange={onRowsPerPageChange}
              ActionsComponent={TablePaginationActions}
            />
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  </Paper>
);

TabelPermintaan.propTypes = {
  daftar: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onRowsPerPageChange: PropTypes.func.isRequired,
  onSetujui: PropTypes.func.isRequired,
  onTolak: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  timezone: PropTypes.string,
  emptyMessage: PropTypes.string,
  bisaSetujui: PropTypes.bool,
  usang: PropTypes.bool,
};

export default TabelPermintaan;
