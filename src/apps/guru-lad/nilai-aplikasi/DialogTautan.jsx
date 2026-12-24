import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormGroup, FormHelperText,
  MenuItem, Stack, Typography,
} from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import KolomIsian from '../komponen/KolomIsian';
import { pesanGalat } from '../api';
import { judulLm, labelTp } from '../label';
import { KEPASTIAN, kepastianSimpan, teksTidakPasti } from '../kepastian';
import {
  CARA, MAKS_TP, PILIHAN, butirTautan, isianDariTautan,
} from './pilihan';
import { ringkasPenilaian } from './aturan';

const SARAN = {
  FORMATIF: 'Latihan, tidak masuk nilai TP',
  SAS: 'Penilaian akhir semester (PAS)',
};

const pesanTautanGagal = (error) => {
  if (kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI) return teksTidakPasti('tautan');
  if (error?.response?.data?.kode === 'BOBOT_CAMPUR') {
    return 'Penilaian lain pada TP itu memakai bobot, sedangkan bobot belum bisa diisi di halaman ini. Pilih TP lain.';
  }
  return pesanGalat(error, 'Tautan belum tersimpan. Coba lagi.');
};

/**
 * Dialog "penilaian ini dipakai untuk apa?" (kontrak rute web bagian 8). Dipasang baru tiap dibuka.
 * `onSimpan(butir, konfirmasiTimpa)` dan `onLepas(tautanId)` mengembalikan promise dan melempar galat axios apa adanya.
 */
export default function DialogTautan({
  penilaian, lm, proyek, onTutup, onSimpan, onLepas,
}) {
  const lama = penilaian.tautan;
  const [isian, setIsian] = useState(() => isianDariTautan(lama));
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  // Kunci sinkron: klik ganda sebelum `sibuk` sampai ke layar tidak mengirim dua kali.
  const mengirim = useRef(false);
  // Jumlah isian guru yang akan tertimpa; lebih dari 0 berarti sedang menunggu persetujuan.
  const [timpa, setTimpa] = useState(0);
  const { pilihan, tpId, cara } = isian;
  const tpList = lm.flatMap((m) => m.tp);
  const proyekLama = lama?.peran === 'FORMATIF' && lama.proyek_id ? proyek.find((p) => p.id === lama.proyek_id) : null;
  const pilihBanyak = pilihan === PILIHAN.BANYAK && cara === CARA.GABUNG;
  // Yang akan tertimpa mengikuti kegunaan yang dipilih: nilai SAS, proyek lama pada latihan, atau nilai TP.
  let isianTertimpa = 'sel pada TP yang dipilih sudah berisi isian sendiri';
  if (pilihan === PILIHAN.SAS) isianTertimpa = 'nilai SAS sudah diisi sendiri';
  else if (pilihan === PILIHAN.LATIHAN && proyekLama) isianTertimpa = `sel pada proyek "${proyekLama.nama}" sudah berisi isian sendiri`;
  // TP yang ditinggalkan tetap menyimpan angkanya (D8), jadi diberitahukan sebelum disimpan.
  const tpDitinggalkan = lama?.peran === 'SUMATIF_TP' && (
    pilihan !== '' && (![PILIHAN.SATU, PILIHAN.BANYAK].includes(pilihan) || (pilihan === PILIHAN.BANYAK && cara === CARA.SENDIRI)
      || (lama.tp ?? []).some((t) => !tpId.includes(t.tp_id)))
  );

  const ubah = (bagian) => { setIsian((s) => ({ ...s, ...bagian })); setGalat(''); setTimpa(0); };

  const kirim = async (konfirmasiTimpa) => {
    if (mengirim.current) return;
    const { butir, galat: salah } = butirTautan({
      asal: penilaian.asal, asalRef: penilaian.asal_ref, pilihan, tpId, cara, lama,
    });
    if (salah) { setGalat(salah); return; }
    if (!butir && !lama) { onTutup(); return; }
    mengirim.current = true;
    setSibuk(true);
    setGalat('');
    try {
      if (butir) await onSimpan(butir, konfirmasiTimpa);
      else await onLepas(lama.id);
      onTutup();
    } catch (error) {
      if (error?.response?.data?.kode === 'NILAI_MANUAL_ADA') setTimpa(error.response.data.jumlah ?? 1);
      else setGalat(pesanTautanGagal(error));
    } finally {
      mengirim.current = false;
      setSibuk(false);
    }
  };

  return (
    <Dialog open onClose={sibuk ? undefined : onTutup} maxWidth="sm" fullWidth aria-labelledby="judul-tautan">
      <DialogTitle id="judul-tautan" sx={{ overflowWrap: 'anywhere' }}>{`Atur tautan: ${penilaian.judul}`}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography sx={{ fontSize: 14 }}>{ringkasPenilaian(penilaian)}</Typography>
          <KolomIsian
            id="tautan-pilihan"
            label="Penilaian ini dipakai untuk apa?"
            pilih
            value={pilihan}
            disabled={sibuk}
            onChange={(e) => ubah({ pilihan: e.target.value, tpId: e.target.value === PILIHAN.SATU ? tpId.slice(0, 1) : tpId })}
            bantuan={penilaian.peran_saran && SARAN[penilaian.peran_saran] ? `Saran: ${SARAN[penilaian.peran_saran]}.` : undefined}
          >
            <MenuItem value="" disabled>Pilih kegunaan nilai ini</MenuItem>
            <MenuItem value={PILIHAN.LATIHAN}>Latihan, tidak masuk nilai TP</MenuItem>
            <MenuItem value={PILIHAN.SATU}>Menilai satu TP</MenuItem>
            <MenuItem value={PILIHAN.BANYAK}>Menilai dua TP atau lebih</MenuItem>
            <MenuItem value={PILIHAN.SAS}>Penilaian akhir semester (PAS)</MenuItem>
            <MenuItem value={PILIHAN.NANTI}>{lama ? 'Lepaskan tautan' : 'Nanti saja'}</MenuItem>
          </KolomIsian>

          {pilihan === PILIHAN.BANYAK && (
            <KolomIsian
              id="tautan-cara"
              label="Cara mengisi nilai TP"
              pilih
              value={cara}
              disabled={sibuk}
              onChange={(e) => ubah({ cara: e.target.value })}
              bantuan={cara === CARA.GABUNG
                ? 'Angka yang sama masuk ke semua TP yang dipilih.'
                : 'Kolom TP tidak diisi otomatis; nilainya diketik di tabel Nilai TP.'}
            >
              <MenuItem value={CARA.SENDIRI}>Isi sendiri per TP</MenuItem>
              <MenuItem value={CARA.GABUNG}>Pakai angka gabungan</MenuItem>
            </KolomIsian>
          )}

          {pilihan === PILIHAN.SATU && (
            <KolomIsian
              id="tautan-tp"
              label="TP"
              pilih
              value={tpId[0] ?? ''}
              disabled={sibuk}
              onChange={(e) => ubah({ tpId: [e.target.value] })}
              bantuan={tpList.length === 0 ? 'Belum ada TP. Isi dulu di tab Struktur.' : 'Angkanya langsung masuk ke TP ini dan selnya terkunci.'}
            >
              <MenuItem value="" disabled>Pilih TP</MenuItem>
              {tpList.map((t) => (
                <MenuItem key={t.id} value={t.id} sx={{ whiteSpace: 'normal' }}>
                  {t.rumusan ? `${labelTp(t)}: ${t.rumusan}` : labelTp(t)}
                </MenuItem>
              ))}
            </KolomIsian>
          )}

          {pilihBanyak && (
            <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
              <Typography component="legend" sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>{`TP yang dinilai (2 sampai ${MAKS_TP})`}</Typography>
              {tpList.length === 0 && <FormHelperText>Belum ada TP. Isi dulu di tab Struktur.</FormHelperText>}
              {lm.filter((m) => m.tp.length > 0).map((m) => (
                <Box key={m.id} sx={{ mb: 1 }}>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{judulLm(m)}</Typography>
                  <FormGroup>
                    {m.tp.map((t) => (
                      <FormControlLabel
                        key={t.id}
                        label={t.rumusan ? `${labelTp(t)}: ${t.rumusan}` : labelTp(t)}
                        sx={{ alignItems: 'flex-start', '& .MuiFormControlLabel-label': { fontSize: 14, pt: '9px', overflowWrap: 'anywhere' } }}
                        control={(
                          <Checkbox
                            checked={tpId.includes(t.id)}
                            disabled={sibuk || (!tpId.includes(t.id) && tpId.length >= MAKS_TP)}
                            onChange={(e) => ubah({ tpId: e.target.checked ? [...tpId, t.id] : tpId.filter((x) => x !== t.id) })}
                          />
                        )}
                      />
                    ))}
                  </FormGroup>
                </Box>
              ))}
            </Box>
          )}

          {pilihan === PILIHAN.SAS && (
            <Alert severity="info">Angkanya disalin menjadi nilai SAS kelas ini dan terkunci; ubah angkanya di nilai asalnya.</Alert>
          )}
          {pilihan === PILIHAN.LATIHAN && proyekLama && (
            <Alert severity="info">{`Angkanya tetap masuk ke proyek "${proyekLama.nama}".`}</Alert>
          )}
          {tpDitinggalkan && (
            <Alert severity="info">Angka yang sudah masuk ke TP lama tetap ada di tabel dan menjadi isian biasa yang bisa diubah.</Alert>
          )}
          {timpa > 0 && (
            <Alert severity="warning">
              {`${timpa} ${isianTertimpa} dan akan diganti angka dari aplikasi. Angka lama tidak bisa dikembalikan. Lanjutkan?`}
            </Alert>
          )}
          {galat && <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={() => setGalat('')}>{galat}</AlertOtomatis>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3 }}>
        <Button onClick={onTutup} disabled={sibuk}>Batal</Button>
        {timpa > 0 ? (
          <Button variant="contained" color="error" onClick={() => kirim(true)} disabled={sibuk}>Ganti dengan angka aplikasi</Button>
        ) : (
          <Button variant="contained" onClick={() => kirim(false)} disabled={sibuk || pilihan === ''}>
            {sibuk ? 'Menyimpan...' : 'Simpan tautan'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

DialogTautan.propTypes = {
  penilaian: PropTypes.object.isRequired,
  lm: PropTypes.array.isRequired,
  proyek: PropTypes.array.isRequired,
  onTutup: PropTypes.func.isRequired,
  onSimpan: PropTypes.func.isRequired,
  onLepas: PropTypes.func.isRequired,
};
