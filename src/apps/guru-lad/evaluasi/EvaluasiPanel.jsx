import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, CircularProgress, Collapse,
  FormControlLabel, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconChevronDown } from '@tabler/icons-react';
import { bacaEvaluasi, bacaSaranKelas, kunciLad, pesanGalat } from '../api';
import { ringkasKeputusan } from '../saran/saran';
import IkonRentang from '../komponen/IkonRentang';
import JudulTab from '../komponen/JudulTab';
import { gayaKartu, warnaRingkasan } from '../ringkasan/gayaRingkasan';
import { adaKktpTp, legendaRentang } from '../rentang';
import {
  KODE_POLA, POLA_INFO, alasanBelumCukup, barisKonteks, dataDibutuhkan, definisiPola, hitungGolongan, hitungRingkasan,
} from './penjelasan';
import {
  MODE_URUT, bagiGolongan, legendaWarnaSel, siapkanKonteks, susunKolom, susunRincian,
} from './matriks';
import MatriksPerhatian from './MatriksPerhatian';
import RincianSiswa from './RincianSiswa';
import PilKode from './PilKode';

/**
 * Tab Perlu Perhatian: matriks siswa dan capaian dengan penanda di sampingnya, dan panel rincian satu siswa.
 * Keputusan penanda sepenuhnya dari server; panel ini hanya menyusun tampilan dari `evaluasi` dan data
 * kelas yang sudah dimuat halaman (`nilaiTp`, `proyek`, `kehadiran`, dan seterusnya).
 */
export default function EvaluasiPanel({
  kelasId, kelas, siswa, lm, nilaiTp, proyek, nilaiProyek, remedial, pertemuan, kehadiran,
}) {
  const [tampilTanpa, setTampilTanpa] = useState(false);
  const [pola, setPola] = useState([]);
  const [urut, setUrut] = useState(MODE_URUT.PRIORITAS);
  const [terpilihId, setTerpilihId] = useState(null);
  const [legenda, setLegenda] = useState(true);
  const navigate = useNavigate();
  const tema = useTheme();
  const w = warnaRingkasan(tema);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: kunciLad.evaluasi(kelasId),
    queryFn: () => bacaEvaluasi(kelasId),
    retry: false,
  });

  // Keputusan saran per siswa, hanya untuk keterangan kecil di matriks. Gagal memuatnya tidak boleh mengganggu tab.
  const saranKelas = useQuery({
    queryKey: kunciLad.saranKelas(kelasId),
    queryFn: () => bacaSaranKelas(kelasId),
    retry: false,
  });
  const keputusan = useMemo(() => ringkasKeputusan(saranKelas.data?.saran), [saranKelas.data]);

  const ctx = useMemo(() => ({ lm, parameter: data?.parameter ?? {} }), [lm, data]);
  const ringkasan = useMemo(() => (data ? hitungRingkasan(data) : null), [data]);
  const golongan = useMemo(() => (data ? hitungGolongan(data.hasil) : null), [data]);
  const bagi = useMemo(() => (data ? bagiGolongan(data.hasil, { pola, urut }) : null), [data, pola, urut]);
  const konteks = useMemo(
    () => siapkanKonteks({ nilaiTp, nilaiProyek, remedial, kehadiran, pertemuan, siswa }),
    [nilaiTp, nilaiProyek, remedial, kehadiran, pertemuan, siswa],
  );
  const kolom = useMemo(() => susunKolom(lm, proyek), [lm, proyek]);
  const semuaSiswaId = useMemo(() => siswa.map((s) => s.id), [siswa]);
  const konteksKelas = useMemo(() => (data ? barisKonteks(data.konteks_kelas, lm) : []), [data, lm]);
  const legendaBaris = useMemo(() => legendaRentang(kelas), [kelas]);
  const legendaWarna = useMemo(() => legendaWarnaSel(kelas), [kelas]);

  const hasilTerpilih = useMemo(
    () => (data && terpilihId !== null ? data.hasil.find((h) => h.siswa_id === terpilihId) ?? null : null),
    [data, terpilihId],
  );
  const rincian = useMemo(
    () => (hasilTerpilih ? susunRincian(hasilTerpilih, ctx, konteks, Number(kelas.kktp)) : null),
    [hasilTerpilih, ctx, konteks, kelas.kktp],
  );

  // Siswa yang sedang dibuka bisa hilang (dihapus, atau data dimuat ulang); tutup panelnya.
  useEffect(() => {
    if (data && terpilihId !== null && !hasilTerpilih) setTerpilihId(null);
  }, [data, terpilihId, hasilTerpilih]);

  const bukaSiswa = useCallback((id) => setTerpilihId(id), []);
  const tutupRincian = useCallback(() => setTerpilihId(null), []);

  if (isLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={28} /></Box>;
  if (error) {
    return (
      <Alert severity="error" action={<Button onClick={() => refetch()} disabled={isFetching}>Coba lagi</Button>}>
        {pesanGalat(error, 'Evaluasi kelas belum dapat dimuat.')}
      </Alert>
    );
  }

  const gantiPola = (kode) => setPola((prev) => (prev.includes(kode) ? prev.filter((k) => k !== kode) : [...prev, kode]));
  const belumCukup = KODE_POLA.filter((k) => ringkasan.belumCukup[k] > 0);
  const adaBaris = bagi.perhatian.length + bagi.pengayaan.length + (tampilTanpa ? bagi.tanpa.length : 0) > 0;
  const ambang = { ambang_bagian: kelas.ambang_bagian, kktp: kelas.kktp, ambang_pengayaan: kelas.ambang_pengayaan };

  return (
    <Stack spacing={3}>
      <JudulTab
        judul="Murid perlu perhatian"
        keterangan={(
          <>
            Penanda adalah peringatan dini dari data kelas ini, bukan diagnosis; keputusan tetap pada guru.
            Klik nama murid untuk melihat alasan dan buktinya. Aturan versi {data.aturan_versi}, dihitung ulang setiap data berubah.
          </>
        )}
      />

      {data.struktur_kosong && (
        <Alert severity="info">Kelas ini belum memiliki lingkup materi dan TP, jadi belum ada yang dapat dievaluasi.</Alert>
      )}
      {ringkasan.jumlahGalat > 0 && (
        <Alert severity="warning">
          {`${ringkasan.jumlahGalat} murid tidak dapat dievaluasi karena datanya bermasalah. Mereka tidak berarti aman: `}
          {data.galat.slice(0, 5).map((g) => g.nama ?? `ID ${g.siswa_id}`).join(', ')}
          {ringkasan.jumlahGalat > 5 ? ', dan lainnya.' : '.'}
        </Alert>
      )}

      <Box sx={{ ...gayaKartu(w), p: { xs: 2, md: 2.5 } }}>
        <Stack spacing={2}>
          <Box sx={{ borderRadius: 0 }}>
            <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, lineHeight: '1.625rem', color: w.ink }}>
              {`${ringkasan.ditandai} dari ${ringkasan.jumlahSiswa} murid memiliki penanda`}
            </Typography>
            <Typography sx={{ fontSize: '1rem', lineHeight: '1.5rem', color: w.sekunder }}>
              {`${golongan.perhatian} perlu perhatian · ${golongan.pengayaan} peluang pengayaan · ${golongan.tanpa} tanpa penanda`}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap role="group" aria-label="Saring menurut penanda">
            {KODE_POLA.map((k) => (
              <PilKode
                key={k}
                kode={k}
                panjang
                jumlah={ringkasan.perPola[k]}
                className={pola.includes(k) ? 'pilih' : undefined}
                onClick={() => gantiPola(k)}
                aria-pressed={pola.includes(k)}
              />
            ))}
            {pola.length > 0 && <Button size="small" onClick={() => setPola([])}>Hapus saringan</Button>}
          </Stack>
        </Stack>
      </Box>

      {belumCukup.length > 0 && (
        <Alert severity="info">
          <Typography variant="body2" fontWeight={600} gutterBottom>
            Sebagian penanda belum dapat dinilai karena datanya belum cukup. Ini bukan berarti murid aman.
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {belumCukup.map((k) => (
              <Typography key={k} component="li" variant="body2">
                {`${k} ${POLA_INFO[k].judul}: ${ringkasan.belumCukup[k]} murid. Dibutuhkan ${dataDibutuhkan(k, data.parameter)}.`}
                {alasanBelumCukup(data.hasil, k) ? ` Alasan tersering: ${alasanBelumCukup(data.hasil, k)}` : ''}
              </Typography>
            ))}
          </Box>
        </Alert>
      )}

      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1.5}>
        <FormControlLabel
          control={<Switch checked={tampilTanpa} onChange={(e) => setTampilTanpa(e.target.checked)} />}
          label={`Tampilkan juga ${golongan.tanpa} murid tanpa penanda`}
        />
        <Button variant="outlined" onClick={() => setLegenda((v) => !v)} aria-expanded={legenda} aria-controls="legenda-rentang">
          Arti ikon dan warna sel
        </Button>
      </Stack>
      <Collapse in={legenda} unmountOnExit>
        <Box sx={{ ...gayaKartu(w), p: { xs: 2, md: 2.5 } }} id="legenda-rentang">
          <Stack spacing={1.5}>
            <Stack component="ul" aria-label="Keterangan ikon" direction="row" columnGap={3.5} rowGap={1.25} flexWrap="wrap" useFlexGap sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {legendaBaris.map((l) => (
                <Stack component="li" key={l.rentang} direction="row" spacing={1} alignItems="center">
                  <IkonRentang rentang={l.rentang} teksBaca={false} ukuran={22} />
                  <Typography variant="body2" sx={{ fontSize: 14 }}>
                    {l.teks}
                    {' '}
                    <Box component="small" sx={{ fontSize: 13, color: w.sekunder }}>{l.batas}</Box>
                  </Typography>
                </Stack>
              ))}
            </Stack>
            {legendaWarna.length > 0 && (
              <Stack component="ul" aria-label="Warna sel" direction="row" columnGap={3.5} rowGap={1.25} flexWrap="wrap" useFlexGap sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {legendaWarna.map((l) => (
                  <Stack component="li" key={l.kunci} direction="row" spacing={1} alignItems="center">
                    <Box
                      component="span"
                      aria-hidden="true"
                      sx={{
                        width: 28, height: 14, borderRadius: '3px', flex: 'none', boxShadow: 'none',
                        border: `1px solid ${w.garis}`,
                        bgcolor: l.kunci === 'merah' ? w.selGalat : w.selPeringatan,
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }}
                    />
                    <Typography variant="body2">{l.teks}</Typography>
                  </Stack>
                ))}
              </Stack>
            )}
            <Typography variant="body2" sx={{ color: w.sekunder }}>
              Setiap sel adalah nilai TP yang sebenarnya, bukan nilai remedial; tanda R menunjukkan ada remedial.
              Titik tengah (·) berarti belum dinilai, bukan nol.
              Bukti lengkap tiap penanda ada di rincian murid.
              {adaKktpTp(lm) ? ' Pada TP yang punya KKTP sendiri, ikon dan warna sel memakai KKTP TP itu; angkanya ada di baris jumlah murid yang belum mencapai KKTP.' : ''}
            </Typography>
          </Stack>
        </Box>
      </Collapse>

      {!adaBaris ? (
        <Alert severity="info">
          {pola.length > 0
            ? 'Tidak ada murid dengan penanda yang dipilih.'
            : 'Tidak ada murid yang memenuhi aturan penanda saat ini.'}
        </Alert>
      ) : (
        <MatriksPerhatian
          bagi={bagi}
          kolom={kolom}
          konteks={konteks}
          ambang={ambang}
          kktp={kelas.kktp}
          semuaSiswaId={semuaSiswaId}
          urut={urut}
          onUrut={setUrut}
          terpilihId={terpilihId}
          onBuka={bukaSiswa}
          tampilTanpa={tampilTanpa}
          keputusan={keputusan}
        />
      )}

      <Accordion disableGutters variant="outlined" sx={{ ...gayaKartu(w), '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<IconChevronDown size={20} />}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.0625rem' }}>Pembanding kelas (dipakai oleh penanda Capaian menurun)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          {konteksKelas.length === 0 ? (
            <Typography variant="body2" color="text.secondary">Belum ada lingkup materi yang terhitung pada kelas ini.</Typography>
          ) : (
            <Table size="small" aria-label="Rata-rata kelas per lingkup materi">
              <TableHead>
                <TableRow>
                  <TableCell>Lingkup materi</TableCell>
                  <TableCell align="right">Murid terhitung</TableCell>
                  <TableCell align="right">Rata-rata kelas</TableCell>
                  <TableCell>Dipakai sebagai pembanding</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {konteksKelas.map((r) => (
                  <TableRow key={r.lm}>
                    <TableCell>{r.nama}</TableCell>
                    <TableCell align="right">{r.jumlahSiswa}</TableCell>
                    <TableCell align="right">{r.rata}</TableCell>
                    <TableCell>{r.dipakai ? 'Ya' : `Tidak (kurang dari ${data.parameter.kelas_min} murid)`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion disableGutters variant="outlined" sx={{ ...gayaKartu(w), '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<IconChevronDown size={20} />}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.0625rem' }}>Aturan yang dipakai</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={1.5}>
            {KODE_POLA.map((k) => (
              <Box key={k}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{`${k} ${POLA_INFO[k].judul}`}</Typography>
                <Typography variant="body2" color="text.secondary">{definisiPola(k, data.parameter, lm)}</Typography>
              </Box>
            ))}
          </Stack>
        </AccordionDetails>
      </Accordion>

      <RincianSiswa
        rincian={rincian}
        onTutup={tutupRincian}
        onBukaProfil={(id) => navigate(`/dashboard/guru-lad/kelas/${kelasId}/siswa/${id}`)}
      />
    </Stack>
  );
}

EvaluasiPanel.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  siswa: PropTypes.array.isRequired,
  lm: PropTypes.array.isRequired,
  nilaiTp: PropTypes.array.isRequired,
  proyek: PropTypes.array.isRequired,
  nilaiProyek: PropTypes.array.isRequired,
  remedial: PropTypes.array.isRequired,
  pertemuan: PropTypes.array.isRequired,
  kehadiran: PropTypes.array.isRequired,
};
