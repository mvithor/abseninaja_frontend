import PropTypes from 'prop-types';
import { Link } from 'react-router';
import {
  Alert, Box, Button, Stack, Typography,
} from '@mui/material';
import { tampilAngka } from '../rentang';
import { tanggalPanjang } from '../kehadiran/kehadiran';
import {
  daftarPeringatan, labelValidasi, perluRevisi, ringkasIsi, tampilanPratinjau,
} from './perangkat';

const PERANGKAT_SAYA = '/dashboard/guru-sekolah/perangkat-ajar';
/** Lebih dari sekian TP, bab dilipat supaya guru melihat daftarnya dulu. */
const TP_TERBUKA = 40;

const gayaTeks = { fontSize: 14, lineHeight: 1.5, overflowWrap: 'anywhere' };
const gayaTombol = { minHeight: 40, textTransform: 'none' };

export function Catatan({ children }) {
  return <Typography sx={gayaTeks}>{children}</Typography>;
}
Catatan.propTypes = { children: PropTypes.node.isRequired };

const Judul = ({ children }) => (
  <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, mb: 0.75 }}>{children}</Typography>
);
Judul.propTypes = { children: PropTypes.node.isRequired };

const uraiBerkas = (x) => [
  x.nama_word ?? 'Belum ada Word (hanya PDF)',
  x.semester ? `semester ${x.semester}` : null,
  x.versi ? `versi ${x.versi}` : null,
  x.diunggah_pada ? `diunggah ${tanggalPanjang(String(x.diunggah_pada).slice(0, 10))}` : null,
].filter(Boolean).join(', ');

/** Calon yang berbeda (28.4 `pilihan`). Memilih memanggil pratinjau lagi dengan `versi_id` calon itu. */
export function DaftarBerkas({ pilihan, dipakai, nonaktif, onPilih }) {
  return (
    <Box>
      <Judul>Berkas KKTP yang dapat dipakai</Judul>
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {pilihan.map((x) => {
          const label = labelValidasi(x.validasi_status, x.terkirim);
          return (
            <Box
              component="li"
              key={x.versi_id}
              sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between', border: 1, borderColor: 'divider', borderRadius: '7px', p: 1.5 }}
            >
              <Box sx={{ minWidth: 0, flex: '1 1 220px' }}>
                <Typography sx={{ ...gayaTeks, fontWeight: 600 }}>{x.nama_kelas}</Typography>
                <Typography sx={gayaTeks}>{uraiBerkas(x)}</Typography>
                {label && <Typography sx={gayaTeks}>{label}</Typography>}
              </Box>
              {x.versi_id === dipakai
                ? <Typography sx={{ ...gayaTeks, fontWeight: 600 }}>Sedang dilihat</Typography>
                : (
                  <Button variant="outlined" disabled={nonaktif} onClick={() => onPilih(x.versi_id)} aria-label={`Pakai berkas ${x.nama_kelas}`} sx={gayaTombol}>
                    Pakai berkas ini
                  </Button>
                )}
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
DaftarBerkas.propTypes = {
  pilihan: PropTypes.array.isRequired,
  dipakai: PropTypes.string,
  nonaktif: PropTypes.bool,
  onPilih: PropTypes.func.isRequired,
};

/** Isi yang akan ditulis: ambang, lingkup materi, dan TP, lengkap dalam kotak bergulir yang dapat difokus. */
export function IsiKktp({ isi }) {
  const lm = isi.lingkup_materi ?? [];
  const terbuka = lm.reduce((n, x) => n + (x.tp?.length ?? 0), 0) <= TP_TERBUKA;
  const a = isi.ambang;
  return (
    <Box>
      <Judul>Isi yang akan diterapkan</Judul>
      <Catatan>
        {a
          ? `Batas nilai dari dokumen: Remedial bagian tertentu mulai ${tampilAngka(a.ambang_bagian)}, KKTP mulai ${tampilAngka(a.kktp)}, Pengayaan mulai ${tampilAngka(a.ambang_pengayaan)}.`
          : 'Dokumen tidak memuat ambang yang terbaca; ambang kelas tidak diubah.'}
      </Catatan>
      <Catatan>{ringkasIsi(isi)}</Catatan>
      <Box
        tabIndex={0}
        role="region"
        aria-label="Lingkup materi dan tujuan pembelajaran"
        sx={{ mt: 1, maxHeight: 320, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: '7px', px: 1.5 }}
      >
        {lm.map((m, i) => (
          // Urutan adalah identitas bab pada pratinjau; nama dapat sama.
          <Box component="details" key={i} open={terbuka} sx={{ py: 1, borderBottom: i < lm.length - 1 ? 1 : 0, borderColor: 'divider' }}>
            <Box component="summary" sx={{ ...gayaTeks, fontWeight: 600, cursor: 'pointer', minHeight: 32 }}>
              {`${m.nama} (${m.tp?.length ?? 0} TP)`}
            </Box>
            <Box component="ul" sx={{ m: 0, mt: 0.5, p: 0, listStyle: 'none' }}>
              {(m.tp ?? []).map((t, j) => (
                <Box component="li" key={j} sx={{ ...gayaTeks, display: 'flex', gap: 1, py: 0.25 }}>
                  <Box component="span" sx={{ fontWeight: 600, flexShrink: 0 }}>{t.kode || `TP ${j + 1}`}</Box>
                  <Box component="span" sx={{ minWidth: 0 }}>{t.rumusan}</Box>
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
IsiKktp.propTypes = { isi: PropTypes.object.isRequired };

/** Satu jawaban pratinjau: keterangan keadaan, sumber, validasi, peringatan, isi, dan pilihan berkas. */
export default function IsiPratinjau({
  data, nonaktif, onPilihBerkas, onIsiManual,
}) {
  const t = tampilanPratinjau(data);
  const { sumber } = data;
  const label = data.validasi ? labelValidasi(data.validasi.status, sumber?.terkirim) : null;
  const peringatan = daftarPeringatan(data.peringatan);
  const pilihan = data.pilihan ?? [];
  return (
    <Stack spacing={2}>
      {t.spanduk && <Alert severity="warning">{t.spanduk}</Alert>}
      {t.teks && <Alert severity={t.severity} sx={{ '& .MuiAlert-message': { minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }}>{t.teks}</Alert>}
      {t.catatan.map((c) => <Catatan key={c}>{c}</Catatan>)}
      {sumber && (
        <Box>
          <Judul>{`Sumber: KKTP ${sumber.nama_kelas}`}</Judul>
          <Catatan>{uraiBerkas(sumber)}</Catatan>
          {label && <Catatan>{`Status: ${label}`}</Catatan>}
        </Box>
      )}
      {perluRevisi(data) && data.validasi.catatan && (
        <Alert severity="warning" sx={{ '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }}>{`Catatan Waka: ${data.validasi.catatan}`}</Alert>
      )}
      {peringatan.map((p) => <Alert key={p.kunci} severity={p.severity}>{p.teks}</Alert>)}
      {data.isi && <IsiKktp isi={data.isi} />}
      {pilihan.length > 0 && <DaftarBerkas pilihan={pilihan} dipakai={sumber?.versi_id} nonaktif={nonaktif} onPilih={onPilihBerkas} />}
      {(t.tautanPerangkat || t.manual) && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {t.tautanPerangkat && <Button component={Link} to={PERANGKAT_SAYA} variant="outlined" sx={gayaTombol}>Buka Perangkat Ajar Saya</Button>}
          {t.manual && <Button variant="outlined" disabled={nonaktif} onClick={onIsiManual} sx={gayaTombol}>Isi struktur manual</Button>}
        </Box>
      )}
    </Stack>
  );
}
IsiPratinjau.propTypes = {
  data: PropTypes.object.isRequired,
  nonaktif: PropTypes.bool,
  onPilihBerkas: PropTypes.func.isRequired,
  onIsiManual: PropTypes.func.isRequired,
};
