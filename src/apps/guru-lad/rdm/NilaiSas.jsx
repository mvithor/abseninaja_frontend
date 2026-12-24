import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconLock } from '@tabler/icons-react';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { rekamSesi } from 'src/utils/cacheSesi';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';
import BilahSimpan from '../komponen/BilahSimpan';
import { pesanGalat } from '../api';
import { aksesDitolak } from '../galat';
import { KEPASTIAN, kepastianSimpan, pesanSimpanGagal } from '../kepastian';
import useSelTerkunci from '../nilai-aplikasi/useSelTerkunci';
import { muatUlangKelas } from '../nilai-aplikasi/api';
import { teksDitolakTerkunci, terkunciAbsenin } from '../nilai-aplikasi/aturan';
import { kunciNilaiSas, simpanNilaiSas } from './api';
import Bagian from './Bagian';
import useTahanTutup from './useTahanTutup';
import {
  bacaNilaiSel, isianSasBerlaku, istilahMurid, jumlahDikosongkan, petaNilaiSas, selSas, tampilNilai, terkunciSas, ubahSelSas,
} from './aturan';

/** Nilai SAS per murid. Sel yang disalin dari aplikasi terkunci: tidak bisa diketik dan tidak pernah dikirim. */
export default function NilaiSas({
  kelasId, sas, petaMurid, onKotor,
}) {
  const qc = useQueryClient();
  const w = warnaRingkasan(useTheme());
  const daftar = sas.nilai_sas;
  const server = useMemo(() => petaNilaiSas(daftar), [daftar]);
  const terkunciServer = useMemo(() => terkunciSas(daftar), [daftar]);
  const [edit, setEdit] = useState({});
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [konfirmasiKosong, setKonfirmasiKosong] = useState(0);
  const mengirim = useRef(false);
  const wadah = useRef(null);
  const { terkunci, tandai } = useSelTerkunci({ dariServer: terkunciServer, edit, setEdit, setPesan });

  const berlaku = useMemo(() => isianSasBerlaku(edit, server), [edit, server]);
  const jumlahKotor = Object.keys(berlaku).length;
  const adaGalat = Object.values(berlaku).some((t) => bacaNilaiSel(t).galat);
  // Data server baru: draf yang tidak berlaku lagi dibuang dari state, supaya tidak muncul kembali kemudian.
  useEffect(() => {
    setEdit((lama) => {
      const sisa = isianSasBerlaku(lama, server);
      return Object.keys(sisa).length === Object.keys(lama).length ? lama : sisa;
    });
  }, [server]);
  useTahanTutup(jumlahKotor > 0);
  useEffect(() => { onKotor(jumlahKotor); }, [jumlahKotor, onKotor]);
  useEffect(() => () => onKotor(0), [onKotor]);

  const ubah = (id, isi) => setEdit((lama) => ubahSelSas(lama, server, id, isi));
  const fokus = (i) => {
    const el = wadah.current?.querySelector(`input[data-baris="${i}"]`);
    if (el) { el.focus(); el.select(); }
  };
  const tombol = (e, i) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); fokus(i + (e.shiftKey ? -1 : 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); fokus(i - 1); }
  };

  const simpan = async () => {
    setKonfirmasiKosong(0);
    if (mengirim.current) return;
    const sel = selSas(edit, server, terkunci);
    if (sel.length === 0) return;
    mengirim.current = true;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    const kunci = kunciNilaiSas(kelasId);
    try {
      await simpanNilaiSas(kelasId, sel, masihSah);
      if (!masihSah()) return;
      const baru = new Map(sel.map((s) => [s.siswa_id, s.nilai]));
      await qc.cancelQueries({ queryKey: kunci });
      if (!masihSah()) return;
      qc.setQueryData(kunci, (lama) => lama && {
        ...lama,
        nilai_sas: lama.nilai_sas.map((n) => (baru.has(n.siswa_id) ? { ...n, nilai: baru.get(n.siswa_id) } : n)),
      });
      setEdit({});
      setPesan({ jenis: 'success', teks: `Nilai SAS ${sel.length} murid disimpan.` });
      // Kesiapan rapor dihitung dari nilai tersimpan, jadi dibaca ulang.
      muatUlangKelas(qc, kelasId);
    } catch (error) {
      if (!masihSah()) return;
      if (terkunciAbsenin(error)) {
        const ditolak = (error.response.data.galat ?? [])
          .map((g) => (typeof g.indeks === 'number' ? sel[g.indeks] : null))
          .filter(Boolean)
          .map((s) => String(s.siswa_id));
        tandai(ditolak);
        setEdit((lama) => Object.fromEntries(Object.entries(lama).filter(([k]) => !ditolak.includes(k))));
        setPesan({ jenis: 'warning', teks: teksDitolakTerkunci(ditolak.length, false, sel.length > ditolak.length) });
        muatUlangKelas(qc, kelasId);
        return;
      }
      setPesan(pesanSimpanGagal(error, { teksPasti: istilahMurid(pesanGalat(error, 'Nilai SAS belum tersimpan. Coba lagi.')), objek: 'nilai SAS' }));
      if (kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI || aksesDitolak(error)) muatUlangKelas(qc, kelasId);
    } finally {
      mengirim.current = false;
      setSibuk(false);
    }
  };

  // Mengosongkan nilai tersimpan tidak bisa dibatalkan, jadi diminta konfirmasi dulu.
  const mintaSimpan = () => {
    const kosong = jumlahDikosongkan(selSas(edit, server, terkunci), server);
    if (kosong > 0) setKonfirmasiKosong(kosong); else simpan();
  };

  return (
    <Bagian
      judul="Nilai SAS"
      keterangan={sas.penilaian_tertaut > 0
        ? `${sas.penilaian_tertaut} penilaian di aplikasi tertaut sebagai SAS. Nilainya disalin otomatis dan terkunci.`
        : 'Belum ada penilaian aplikasi yang tertaut sebagai SAS. Isi nilainya di sini.'}
    >
      {daftar.length === 0 && <Alert severity="info">Belum ada murid aktif di kelas ini.</Alert>}
      <Box component="ol" ref={wadah} sx={{ m: 0, p: 0, maxWidth: 720, display: 'flex', flexDirection: 'column', borderRadius: 0 }}>
        {daftar.map((n, i) => {
          const kunci = String(n.siswa_id);
          const murid = petaMurid.get(n.siswa_id);
          const nama = murid?.nama ?? `Murid ${i + 1}`;
          const kunciMati = terkunci.has(kunci);
          const isi = !kunciMati && kunci in berlaku ? berlaku[kunci] : tampilNilai(n.nilai);
          const galat = !kunciMati && kunci in berlaku ? bacaNilaiSel(berlaku[kunci]).galat : undefined;
          const idGalat = `rdm-sas-galat-${n.siswa_id}`;
          return (
            <Box
              component="li"
              key={n.siswa_id}
              sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) 96px', gap: 1.5, alignItems: 'center', py: 0.75, borderBottom: `1px solid ${w.garis}`, borderRadius: 0 }}
            >
              <Typography sx={{ fontSize: 14, color: w.sekunder, textAlign: 'right' }}>{i + 1}</Typography>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, color: w.ink, overflowWrap: 'anywhere' }}>{nama}</Typography>
                <Typography id={idGalat} role={galat ? 'alert' : undefined} sx={{ fontSize: 13, color: galat ? 'error.main' : w.sekunder }}>
                  {galat ?? (murid?.nisn ? `NISN ${murid.nisn}` : 'Tanpa NISN')}
                </Typography>
                {kunciMati && (
                  <Typography sx={{ fontSize: 13, color: w.sekunder, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <IconLock size={14} aria-hidden="true" />
                    Dari aplikasi, terkunci
                  </Typography>
                )}
              </Box>
              <CustomOutlinedInput
                value={isi}
                onChange={(e) => ubah(n.siswa_id, e.target.value)}
                onKeyDown={(e) => tombol(e, i)}
                disabled={kunciMati || sibuk}
                error={Boolean(galat)}
                inputProps={{
                  inputMode: 'decimal',
                  'data-baris': i,
                  'aria-label': `Nilai SAS ${nama}${kunciMati ? ', terkunci' : ''}`,
                  'aria-invalid': galat ? 'true' : undefined,
                  'aria-describedby': galat ? idGalat : undefined,
                }}
              />
            </Box>
          );
        })}
      </Box>
      {pesan && <AlertOtomatis severity={pesan.jenis} pemicu={pesan} tombolTutup onTutup={() => setPesan(null)}>{pesan.teks}</AlertOtomatis>}
      <BilahSimpan
        jumlahKotor={jumlahKotor}
        sibuk={sibuk}
        adaGalat={adaGalat}
        onBuang={() => { setEdit({}); setPesan(null); }}
        onSimpan={mintaSimpan}
        labelSimpan="Simpan nilai SAS"
        labelSel="nilai"
      />
      <Dialog open={konfirmasiKosong > 0} onClose={() => setKonfirmasiKosong(0)} maxWidth="xs" fullWidth>
        <DialogTitle>Kosongkan nilai?</DialogTitle>
        <DialogContent>
          <DialogContentText>{`${konfirmasiKosong} nilai SAS yang sudah tersimpan akan dikosongkan.`}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKonfirmasiKosong(0)}>Batal</Button>
          <Button variant="contained" color="error" onClick={simpan}>Kosongkan dan simpan</Button>
        </DialogActions>
      </Dialog>
    </Bagian>
  );
}

NilaiSas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  sas: PropTypes.shape({ nilai_sas: PropTypes.array, penilaian_tertaut: PropTypes.number }).isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  onKotor: PropTypes.func.isRequired,
};
