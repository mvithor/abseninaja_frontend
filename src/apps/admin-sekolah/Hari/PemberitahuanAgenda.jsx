import { Link } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import { URL_AGENDA } from 'src/apps/agenda-akademik/rute';

/** Tampil di formulir Hari: libur pada tanggal tertentu diisi di Agenda Akademik. */
const PemberitahuanAgenda = () => (
  <Alert
    severity="info"
    action={<Button color="inherit" size="small" component={Link} to={URL_AGENDA}>Buka Agenda Akademik</Button>}
  >
    Libur pada tanggal tertentu diisi di menu Agenda Akademik.
  </Alert>
);

export default PemberitahuanAgenda;
