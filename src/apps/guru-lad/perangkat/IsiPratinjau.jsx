import PropTypes from 'prop-types';
import { Link } from 'react-router';
import {
  Alert, Box, Button, Stack, Typography,
} from '@mui/material';
import { tampilAngka } from '../rentang';
import { tanggalPanjang } from '../kehadiran/kehadiran';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalDiSekolah } from 'src/utils/waktuSekolah';
import {
  TEKS_LAIN, labelValidasi, perluRevisi, pisahPeringatan, ringkasIsi, tampilanPratinjau,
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

const uraiBerkas = (x, zona) => [
  x.nama_word ?? 'Belum ada Word (hanya PDF)',
  x.semester ? `semester ${x.semester}` : null,
  x.versi ? `versi ${x.versi}` : null,
  x.diunggah_pada ? `diunggah ${tanggalPanjang(tanggalDiSekolah(x.diunggah_pada, zona))}` : null,
].filter(Boolean).join(', ');

/** Calon yang berbeda (28.4 `pilihan`). Memilih memanggil pratinjau lagi dengan `versi_id` calon itu. */
export function DaftarBerkas({ pilihan, dipakai, nonaktif, onPilih }) {
  const zona = useSchoolTimezone();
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
                <Typography sx={gayaTeks}>{uraiBerkas(x, zona)}</Typography>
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

const LABEL_TANDA = { error: 'Menghalangi', warning: 'Perlu dicek', info: 'Catatan' };
const WARNA_TANDA = { error: 'error.main', warning: 'warning.main', info: 'info.main' };
const gayaAsli = { ...gayaTeks, minWidth: 0 };
const gayaLabel = { fontSize: 12, fontWeight: 700 };

/**
 * Satu TP: hasil bacaan (yang akan disimpan) berdampingan dengan teks asli sel Word (`teks_sumber`), sekali saja bila
 * keduanya sama persis. Peringatan yang menunjuk TP ini ditandai di barisnya.
 */
export function BarisTp({ tp, nomor, tanda }) {
  const asli = typeof tp.teks_sumber === 'string' && tp.teks_sumber !== '' && tp.teks_sumber !== tp.rumusan ? tp.teks_sumber : null;
  return (
    <Box
      component="li"
      data-tp={tp.kode}
      sx={{ display: 'flex', gap: 1, py: 0.5, ...(tanda.length && { borderLeft: 3, borderColor: WARNA_TANDA[tanda[0].severity], pl: 1 }) }}
    >
      <Box component="span" sx={{ ...gayaTeks, fontWeight: 600, flexShrink: 0 }}>{tp.kode || `TP ${nomor}`}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {asli ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={gayaLabel}>Hasil bacaan</Typography>
              <Typography sx={gayaAsli}>{tp.rumusan}</Typography>
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={gayaLabel}>Teks asli di Word</Typography>
              <Typography sx={{ ...gayaAsli, whiteSpace: 'pre-wrap' }}>{asli}</Typography>
            </Box>
          </Box>
        ) : <Typography sx={gayaAsli}>{tp.rumusan}</Typography>}
        {tanda.map((p) => (
          <Typography key={p.kunci} sx={{ ...gayaTeks, fontWeight: 600 }}>{`${LABEL_TANDA[p.severity]}: ${p.teks}`}</Typography>
        ))}
      </Box>
    </Box>
  );
}
BarisTp.propTypes = { tp: PropTypes.object.isRequired, nomor: PropTypes.number.isRequired, tanda: PropTypes.array.isRequired };

/**
 * Isi yang akan ditulis: ambang, lingkup materi, dan TP, lengkap dalam kotak bergulir yang dapat difokus. Dari `bukti`
 * hanya `label_skala` dan `terpotong` yang dibaca; teks bebas dokumen tidak pernah ditampilkan (28.4).
 */
export function IsiKktp({ isi, bukti, perTp }) {
  const lm = isi.lingkup_materi ?? [];
  const sedikit = lm.reduce((n, x) => n + (x.tp?.length ?? 0), 0) <= TP_TERBUKA;
  const a = isi.ambang;
  const skala = bukti?.label_skala ?? [];
  return (
    <Box>
      <Judul>Isi yang akan diterapkan</Judul>
      <Catatan>
        {a
          ? `Batas nilai dari dokumen: Remedial bagian tertentu mulai ${tampilAngka(a.ambang_bagian)}, KKTP mulai ${tampilAngka(a.kktp)}, Pengayaan mulai ${tampilAngka(a.ambang_pengayaan)}.`
          : 'Dokumen tidak memuat ambang yang terbaca; ambang kelas tidak diubah.'}
      </Catatan>
      {skala.length > 0 && (
        <Box>
          <Catatan>Label skala dalam dokumen:</Catatan>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {skala.map((x, i) => <Box component="li" key={i} sx={gayaTeks}>{`${x.interval}: ${x.keterangan}`}</Box>)}
          </Box>
        </Box>
      )}
      <Catatan>{ringkasIsi(isi)}</Catatan>
      {bukti?.terpotong === true && <Catatan>Keterangan: sebagian teks sumber dipotong. Teks lengkapnya ada di dokumen Word asli.</Catatan>}
      <Box
        tabIndex={0}
        role="region"
        aria-label="Lingkup materi dan tujuan pembelajaran"
        sx={{ mt: 1, maxHeight: 320, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: '7px', px: 1.5 }}
      >
        {lm.map((m, i) => (
          // Urutan adalah identitas bab pada pratinjau; nama dapat sama. Bab berisi TP bertanda selalu terbuka.
          <Box component="details" key={i} open={sedikit || (m.tp ?? []).some((t) => perTp.has(t.kode))} sx={{ py: 1, borderBottom: i < lm.length - 1 ? 1 : 0, borderColor: 'divider' }}>
            <Box component="summary" sx={{ ...gayaTeks, fontWeight: 600, cursor: 'pointer', minHeight: 32 }}>
              {`${m.nama} (${m.tp?.length ?? 0} TP)`}
            </Box>
            <Box component="ul" sx={{ m: 0, mt: 0.5, p: 0, listStyle: 'none' }}>
              {(m.tp ?? []).map((t, j) => <BarisTp key={j} tp={t} nomor={j + 1} tanda={perTp.get(t.kode) ?? []} />)}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
IsiKktp.propTypes = { isi: PropTypes.object.isRequired, bukti: PropTypes.object, perTp: PropTypes.instanceOf(Map).isRequired };

/** Peringatan tanpa TP. Yang tentang tulisan tak ditampilkan diberi garis tebal. */
export function Peringatan({ p }) {
  const menonjol = p.kode === TEKS_LAIN;
  return (
    <Alert
      severity={p.severity}
      data-peringatan={p.kode}
      sx={{ ...(menonjol && { border: 2, borderColor: 'warning.main', fontWeight: 700 }), '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }}
    >
      {p.teks}
    </Alert>
  );
}
Peringatan.propTypes = { p: PropTypes.object.isRequired };

/** Satu jawaban pratinjau: keterangan keadaan, sumber, validasi, peringatan, isi, dan pilihan berkas. */
export default function IsiPratinjau({
  data, nonaktif, berkasTerkunci, onPilihBerkas, onIsiManual,
}) {
  const zona = useSchoolTimezone();
  const t = tampilanPratinjau(data, zona);
  const { sumber } = data;
  const label = data.validasi ? labelValidasi(data.validasi.status, sumber?.terkirim) : null;
  const { atas, perTp } = pisahPeringatan(data);
  const pilihan = data.pilihan ?? [];
  return (
    <Stack spacing={2}>
      {t.spanduk && <Alert severity="warning">{t.spanduk}</Alert>}
      {t.teks && <Alert severity={t.severity} sx={{ '& .MuiAlert-message': { minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }}>{t.teks}</Alert>}
      {t.catatan.map((c) => <Catatan key={c}>{c}</Catatan>)}
      {sumber && (
        <Box>
          <Judul>{`Sumber: KKTP ${sumber.nama_kelas}`}</Judul>
          <Catatan>{uraiBerkas(sumber, zona)}</Catatan>
          {label && <Catatan>{`Status: ${label}`}</Catatan>}
        </Box>
      )}
      {perluRevisi(data) && data.validasi.catatan && (
        <Alert severity="warning" sx={{ '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }}>{`Catatan Waka: ${data.validasi.catatan}`}</Alert>
      )}
      {atas.map((p) => <Peringatan key={p.kunci} p={p} />)}
      {data.isi && <IsiKktp isi={data.isi} bukti={data.bukti} perTp={perTp} />}
      {pilihan.length > 0 && <DaftarBerkas pilihan={pilihan} dipakai={sumber?.versi_id} nonaktif={nonaktif || berkasTerkunci} onPilih={onPilihBerkas} />}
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
  /** Hanya pilihan berkas yang terkunci; jalan isi manual tetap terbuka. */
  berkasTerkunci: PropTypes.bool,
  onPilihBerkas: PropTypes.func.isRequired,
  onIsiManual: PropTypes.func.isRequired,
};
