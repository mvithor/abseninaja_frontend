import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconAlertTriangle, IconLock } from '@tabler/icons-react';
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
import { bacaNilaiSas, kunciNilaiSas, simpanNilaiSas } from './api';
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
  const [konfirmasi, setKonfirmasi] = useState(null);
  // Nilai tersimpan saat tiap isian mulai diketik, untuk mengenali nilai yang masuk sesudahnya (misalnya salinan).
  const [asal, setAsal] = useState({});
  const mengirim = useRef(false);
  const wadah = useRef(null);
  const { terkunci, tandai } = useSelTerkunci({ dariServer: terkunciServer, edit, setEdit, setPesan });

  const berlaku = useMemo(() => isianSasBerlaku(edit, server), [edit, server]);
  const jumlahKotor = Object.keys(berlaku).length;
  const adaGalat = Object.values(berlaku).some((t) => bacaNilaiSel(t).galat);
  const bergeser = new Set(Object.keys(berlaku).filter((k) => !terkunci.has(k) && k in asal && asal[k] !== (server.get(k) ?? null)));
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

  const ubah = (id, isi) => {
    const kunci = String(id);
    if (!(kunci in berlaku)) setAsal((lama) => ({ ...lama, [kunci]: server.get(kunci) ?? null }));
    setEdit((lama) => ubahSelSas(lama, server, id, isi));
  };
  const fokus = (i) => {
    const el = wadah.current?.querySelector(`input[data-baris="${i}"]`);
    if (el) { el.focus(); el.select(); }
  };
  const tombol = (e, i) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); fokus(i + (e.shiftKey ? -1 : 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); fokus(i - 1); }
  };

  // Salinan bisa disetujui admin kapan saja, juga atas permintaan dari tab lain yang belum terbaca di sini. Karena itu
  // server tanpa `cek_nilai_sebelum` dibaca dulu pada setiap simpan. Server yang punya memeriksanya sendiri di dalam PUT.
  const nilaiBergeser = async (sel, masihSah) => {
    const kunci = kunciNilaiSas(kelasId);
    let baru;
    try {
      baru = await bacaNilaiSas(kelasId);
    } catch (error) {
      if (!masihSah()) return true;
      setPesan({ jenis: 'error', teks: 'Nilai terbaru tidak dapat diperiksa, jadi isian belum disimpan. Coba lagi.' });
      if (aksesDitolak(error)) muatUlangKelas(qc, kelasId);
      return true;
    }
    if (!masihSah()) return true;
    const peta = petaNilaiSas(baru.nilai_sas);
    if (!baru.hanya_baca && sel.every((s) => (peta.get(String(s.siswa_id)) ?? null) === (server.get(String(s.siswa_id)) ?? null))) return false;
    await qc.cancelQueries({ queryKey: kunci });
    if (!masihSah()) return true;
    qc.setQueryData(kunci, baru);
    setPesan({ jenis: 'warning', teks: 'Ada nilai SAS yang baru masuk, jadi isian belum disimpan. Periksa barisnya, lalu simpan lagi.' });
    return true;
  };

  // PUT ditolak utuh karena ada nilai tersimpan yang sudah lain: draf dipertahankan, nilai terbaru ditampilkan.
  const tampilkanBentrok = async (error, kirim, masihSah) => {
    const kunci = kunciNilaiSas(kelasId);
    const bentrok = (error.response.data.galat ?? [])
      .filter((g) => kirim[g.indeks])
      .map((g) => ({ ...kirim[g.indeks], nilai_sekarang: g.nilai_sekarang ?? null }));
    await qc.cancelQueries({ queryKey: kunci });
    if (!masihSah()) return;
    const sekarang = new Map(bentrok.map((s) => [s.siswa_id, s.nilai_sekarang]));
    // Nilai asal diganti dengan yang dikirim, supaya simpan berikutnya pasti meminta konfirmasi ganti.
    setAsal((lama) => ({ ...lama, ...Object.fromEntries(bentrok.map((s) => [String(s.siswa_id), s.nilai_sebelum])) }));
    qc.setQueryData(kunci, (lama) => lama && {
      ...lama,
      nilai_sas: lama.nilai_sas.map((n) => (sekarang.has(n.siswa_id) ? { ...n, nilai: sekarang.get(n.siswa_id) } : n)),
    });
    setPesan({ jenis: 'warning', teks: `${bentrok.length} nilai SAS sudah berubah sejak tampil di layar, jadi belum ada yang disimpan. Periksa barisnya, lalu simpan lagi.` });
    muatUlangKelas(qc, kelasId);
  };

  const simpan = async () => {
    setKonfirmasi(null);
    if (mengirim.current) return;
    const sel = selSas(edit, server, terkunci);
    if (sel.length === 0) return;
    mengirim.current = true;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    const kunci = kunciNilaiSas(kelasId);
    // Server lama menolak kunci asing, jadi `nilai_sebelum` hanya dikirim bila diminta tegas.
    const diperiksaServer = sas.cek_nilai_sebelum === true;
    const kirim = diperiksaServer ? sel.map((s) => ({ ...s, nilai_sebelum: server.get(String(s.siswa_id)) ?? null })) : sel;
    try {
      // Hanya server yang punya salin SAS yang mengirim `hanya_baca`.
      if (!diperiksaServer && sas.hanya_baca === false && await nilaiBergeser(sel, masihSah)) return;
      await simpanNilaiSas(kelasId, kirim, masihSah);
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
      if (error?.response?.data?.kode === 'NILAI_BERUBAH') {
        await tampilkanBentrok(error, kirim, masihSah);
        return;
      }
      setPesan(pesanSimpanGagal(error, { teksPasti: istilahMurid(pesanGalat(error, 'Nilai SAS belum tersimpan. Coba lagi.')), objek: 'nilai SAS' }));
      if (kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI || aksesDitolak(error)) muatUlangKelas(qc, kelasId);
    } finally {
      mengirim.current = false;
      setSibuk(false);
    }
  };

  // Sel yang akan dikirim beserta nilai tersimpannya: konfirmasi hanya berlaku untuk keadaan yang persis ini.
  const sidik = (sel) => JSON.stringify(sel.map((s) => [s.siswa_id, s.nilai, server.get(String(s.siswa_id)) ?? null]));

  // Mengosongkan atau mengganti nilai yang baru masuk tidak bisa dibatalkan, jadi diminta konfirmasi dulu.
  const mintaSimpan = () => {
    const sel = selSas(edit, server, terkunci);
    const kosong = jumlahDikosongkan(sel, server);
    const timpa = sel.filter((s) => bergeser.has(String(s.siswa_id))).length;
    if (kosong > 0 || timpa > 0) setKonfirmasi({ kosong, timpa, sidik: sidik(sel) }); else simpan();
  };

  const setujui = () => {
    if (sidik(selSas(edit, server, terkunci)) === konfirmasi.sidik) { simpan(); return; }
    setKonfirmasi(null);
    setPesan({ jenis: 'warning', teks: 'Nilai SAS berubah sesudah konfirmasi dibuka, jadi belum disimpan. Periksa barisnya, lalu simpan lagi.' });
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
          const nama = murid?.nama ?? n.nama ?? `Murid ${i + 1}`;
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
                {bergeser.has(kunci) && (
                  <Typography sx={{ fontSize: 13, color: w.ink, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box component="span" sx={{ display: 'flex', flexShrink: 0, color: 'warning.garis' }}>
                      <IconAlertTriangle size={14} aria-hidden="true" />
                    </Box>
                    {`Tersimpan sekarang: ${tampilNilai(n.nilai) || 'kosong'}. Isian di kotak belum disimpan.`}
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
      {bergeser.size > 0 && (
        <Alert severity="warning">{`${bergeser.size} isian belum disimpan berbeda dengan nilai yang baru masuk. Periksa barisnya sebelum menyimpan.`}</Alert>
      )}
      <BilahSimpan
        jumlahKotor={jumlahKotor}
        sibuk={sibuk}
        adaGalat={adaGalat}
        onBuang={() => { setEdit({}); setPesan(null); }}
        onSimpan={mintaSimpan}
        labelSimpan="Simpan nilai SAS"
        labelSel="nilai"
      />
      <Dialog open={konfirmasi !== null} onClose={() => setKonfirmasi(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{konfirmasi?.timpa ? 'Ganti nilai yang baru masuk?' : 'Kosongkan nilai?'}</DialogTitle>
        <DialogContent>
          {konfirmasi?.timpa > 0 && (
            <DialogContentText>{`${konfirmasi.timpa} nilai SAS berubah sesudah isian diketik. Menyimpan akan menggantinya dengan isian di layar.`}</DialogContentText>
          )}
          {konfirmasi?.kosong > 0 && (
            <DialogContentText>{`${konfirmasi.kosong} nilai SAS yang sudah tersimpan akan dikosongkan.`}</DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKonfirmasi(null)}>Batal</Button>
          <Button variant="contained" color="error" onClick={setujui}>{konfirmasi?.timpa ? 'Ganti dan simpan' : 'Kosongkan dan simpan'}</Button>
        </DialogActions>
      </Dialog>
    </Bagian>
  );
}

NilaiSas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  sas: PropTypes.shape({
    nilai_sas: PropTypes.array, penilaian_tertaut: PropTypes.number, hanya_baca: PropTypes.bool, cek_nilai_sebelum: PropTypes.bool,
  }).isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  onKotor: PropTypes.func.isRequired,
};
