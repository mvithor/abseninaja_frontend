import { Link } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import { URL_AGENDA } from 'src/apps/agenda-akademik/rute';

/** Tampil di formulir Hari: menu ini hanya pola mingguan; tanggal tertentu diisi di Agenda Akademik. */
const PemberitahuanAgenda = () => (
  <Alert
    severity="info"
    action={<Button color="inherit" size="small" component={Link} to={URL_AGENDA}>Buka Agenda Akademik</Button>}
  >
    Untuk tanggal tertentu (libur, ujian, pulang cepat), gunakan Agenda Akademik.
  </Alert>
);

export default PemberitahuanAgenda;
