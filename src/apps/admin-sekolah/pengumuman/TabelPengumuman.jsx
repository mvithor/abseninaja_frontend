// Daftar satu halaman pengumuman: tabel lima kolom; di wadah sempit (ponsel) menjadi daftar baris. Seluruh baris membuka
// rincian; judulnya tombol, jadi terjangkau papan ketik.
import PropTypes from 'prop-types';
import { Box, ButtonBase, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { keteranganDibaca, labelStatus, tujuanRinci, waktuButir } from './aturan.js';
import { IkonStatus } from './Penanda.jsx';

const SEMPIT = '@container (max-width: 860px)';

// Daftar tidak memuat nama tingkat dan kelas (hanya rincian): disebut "satu tingkat" atau "kelas tertentu".
const sasaranButir = (p) => tujuanRinci({ ...p, kelas: [] });

const Status = ({ status }) => (
  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap' }}>
    <IkonStatus status={status} />
    {labelStatus(status)}
  </Box>
);
Status.propTypes = { status: PropTypes.string.isRequired };

const TabelPengumuman = ({ butir, zona, onBuka }) => (
  <Box sx={{ containerType: 'inline-size' }}>
    <Box sx={{ [SEMPIT]: { display: 'none' } }}>
      <Table size="small" aria-label="Daftar pengumuman">
        <TableHead>
          <TableRow>
            {['Judul', 'Status', 'Waktu', 'Tujuan', 'Dibaca'].map((kolom) => (
              <TableCell key={kolom} sx={{ height: 40, px: 1 }}>{kolom}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {butir.map((p) => (
            <TableRow key={p.id} hover onClick={() => onBuka(p)} sx={{ height: 52, cursor: 'pointer', '& td': { px: 1, py: 1 } }}>
              <TableCell sx={{ width: '34%', overflowWrap: 'anywhere' }}>
                <ButtonBase
                  aria-haspopup="dialog"
                  sx={{ textAlign: 'left', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 700, borderRadius: '6px', minHeight: 34 }}
                >
                  {p.judul}
                </ButtonBase>
              </TableCell>
              <TableCell><Status status={p.status} /></TableCell>
              <TableCell sx={(t) => ({ color: t.admin.warna.tinta700, whiteSpace: 'nowrap' })}>{waktuButir(p, zona)}</TableCell>
              <TableCell sx={(t) => ({ color: t.admin.warna.tinta700 })}>{sasaranButir(p)}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{keteranganDibaca(p)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>

    <Box component="ul" aria-label="Daftar pengumuman" sx={{ display: 'none', listStyle: 'none', m: 0, p: 0, [SEMPIT]: { display: 'block' } }}>
      {butir.map((p, i) => (
        // CSS global membulatkan setiap .MuiBox-root: tanpa borderRadius 0 garis pemisah ikut melengkung.
        <Box component="li" key={p.id} sx={{ borderTop: i ? '1px solid' : 0, borderColor: 'divider', borderRadius: 0 }}>
          <ButtonBase
            onClick={() => onBuka(p)}
            aria-haspopup="dialog"
            sx={{ display: 'block', width: '100%', textAlign: 'left', py: 1.5, borderRadius: '6px', fontFamily: 'inherit', overflowWrap: 'anywhere' }}
          >
            <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>{p.judul}</Typography>
            <Typography variant="body2" component="span" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5, mt: 0.5 }}>
              <Status status={p.status} />
              <Box component="span">{waktuButir(p, zona)}</Box>
            </Typography>
            <Typography variant="body2" component="span" color="textSecondary" sx={{ display: 'block', mt: 0.5 }}>
              {sasaranButir(p)}
            </Typography>
            <Typography variant="body2" component="span" color="textSecondary" sx={{ display: 'block' }}>
              {`Dibaca: ${keteranganDibaca(p)}`}
            </Typography>
          </ButtonBase>
        </Box>
      ))}
    </Box>
  </Box>
);

TabelPengumuman.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.object).isRequired,
  zona: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
};

export default TabelPengumuman;
