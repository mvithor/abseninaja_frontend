import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Typography,
} from '@mui/material';
import { rekamSesi } from 'src/utils/cacheSesi';
import { aksesDitolak } from '../galat';
import { cocokkanRdm } from './api';
import { pesanBerkas, ringkasBanding, tambahBerkas } from './berkas';
import Bagian from './Bagian';
import DaftarMasalah from './DaftarMasalah';
import PemilihBerkas from './PemilihBerkas';

const angka = (v) => (v === null || v === undefined || v === '' ? 'kosong' : v);
const BAGIAN_LEMBAR = { KKTP: 'KKTP', KALIMAT: 'kalimat rapor' };
const JUDUL_MASALAH = { menghalangi: 'Menghalangi perbandingan', perlu_setuju: 'Perlu diperiksa' };

function Daftar({ judul, butir }) {
  if (!butir?.length) return null;
  return (
    <Alert severity="warning" icon={false}>
      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{judul}</Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, borderRadius: 0 }}>
        {butir.map((t, i) => <Typography component="li" key={`${i}-${t}`} sx={{ fontSize: 14, lineHeight: 1.6, overflowWrap: 'anywhere' }}>{t}</Typography>)}
      </Box>
    </Alert>
  );
}
Daftar.propTypes = { judul: PropTypes.string.isRequired, butir: PropTypes.arrayOf(PropTypes.string) };

function HasilBanding({ hasil, petaMurid }) {
  return (
    <>
      <Alert severity={hasil.sesuai ? 'success' : 'warning'} role="status">
        {ringkasBanding(hasil)}
      </Alert>
      <Daftar
        judul="Nilai berbeda"
        butir={(hasil.berbeda ?? []).map((b) => `${b.nama} (di RDM ${b.nama_rdm}), ${b.lembar}: Abseninaja ${angka(b.nilai_kita)}, RDM ${angka(b.nilai_rdm)}`)}
      />
      <Daftar
        judul="KKTP atau kalimat berbeda"
        butir={(hasil.lembar_berbeda ?? []).map((l) => `${l.lembar}, ${BAGIAN_LEMBAR[l.bagian] ?? l.bagian}: Abseninaja ${angka(l.kita)}, RDM ${angka(l.rdm)}`)}
      />
      <Daftar judul="Baris RDM yang belum berpasangan (pilih muridnya di langkah 3, lalu bandingkan lagi)" butir={(hasil.belum_berpasangan ?? []).map((b) => b.nama_rdm)} />
      <Daftar judul="Murid yang tidak ada di ekspor RDM" butir={(hasil.murid_tidak_ada ?? []).map((m) => m.nama)} />
      <Daftar judul="Kolom yang belum ada di RDM" butir={hasil.lembar_kurang} />
      <Daftar judul="Kolom di RDM yang tidak dikirim dari sini" butir={hasil.lembar_lebih} />
      {/* Tetap tampil walau sesuai, mis. ejaan nama mapel yang berbeda. */}
      <DaftarMasalah masalah={hasil.masalah} petaMurid={petaMurid} judul={JUDUL_MASALAH} />
    </>
  );
}
HasilBanding.propTypes = { hasil: PropTypes.object.isRequired, petaMurid: PropTypes.instanceOf(Map).isRequired };

/** Langkah 5, boleh dilewati: bandingkan hasil Ekspor dari RDM dengan nilai di sini. Tidak mengubah apa pun. */
export default function Bandingkan({
  kelasId, konfirmasi, dasar, bacaan, petaMurid, onDitolak,
}) {
  const [berkas, setBerkas] = useState([]);
  const [pesanPilih, setPesanPilih] = useState('');
  // Laporan diikat ke pilihan murid dan versi data saat dikirim: { data, tanda, dasar, bacaan, tanpaPilihan }.
  const [laporan, setLaporan] = useState(null);
  const tanda = JSON.stringify(konfirmasi);
  const usang = Boolean(laporan)
    && (laporan.tanda !== tanda || laporan.dasar !== dasar || laporan.bacaan !== bacaan);
  const [galat, setGalat] = useState(null); // { teks, pilihanDitolak }
  const [sibuk, setSibuk] = useState(false);
  const [status, setStatus] = useState('');
  const berjalan = useRef(false);
  const generasi = useRef(0);
  const terpasang = useRef(true);
  const pengontrol = useRef(null);
  // Halaman ditinggalkan: kiriman yang berjalan dibatalkan, termasuk yang sedang menunggu dikirim ulang.
  useEffect(() => {
    terpasang.current = true;
    return () => {
      terpasang.current = false;
      pengontrol.current?.abort();
    };
  }, []);

  const ganti = (daftar) => {
    generasi.current += 1;
    setBerkas(daftar);
    setLaporan(null);
    setGalat(null);
  };
  const tambah = (baru) => {
    const pilih = tambahBerkas(berkas, baru);
    setPesanPilih(pilih.valid ? '' : pilih.pesan);
    if (pilih.valid && pilih.daftar !== berkas) ganti(pilih.daftar);
  };

  const bandingkan = async (dipakai) => {
    if (berjalan.current) return;
    berjalan.current = true;
    const milik = generasi.current;
    const masihSah = rekamSesi();
    const sah = () => terpasang.current && masihSah() && generasi.current === milik;
    const kendali = new AbortController();
    pengontrol.current = kendali;
    setSibuk(true);
    setGalat(null);
    setLaporan(null);
    const dikirim = {
      tanda, dasar, bacaan, tanpaPilihan: dipakai.length === 0 && konfirmasi.length > 0,
    };
    try {
      const jawaban = await cocokkanRdm(kelasId, berkas, dipakai, {
        signal: kendali.signal,
        onStatus: (s) => { if (sah()) setStatus(s.tahap === 'menunggu_ulang' ? s.pesan : ''); },
      });
      if (sah()) setLaporan({ ...dikirim, data: jawaban });
    } catch (error) {
      if (sah() && !error.infoUnggah?.dibatalkan) {
        setGalat({
          teks: pesanBerkas(error, 'Berkas belum dapat dibandingkan. Coba lagi.', berkas.map((f) => f.name)),
          pilihanDitolak: dipakai.length > 0 && error.response?.data?.kode === 'KONFIRMASI_TIDAK_SAH',
        });
        if (aksesDitolak(error)) onDitolak();
      }
    } finally {
      berjalan.current = false;
      setSibuk(false);
      setStatus('');
    }
  };

  return (
    <Bagian
      judul="5. Bandingkan (boleh dilewati)"
      keterangan="Sesudah berkas masuk ke RDM, unduh Ekspor dari RDM lalu masukkan ke sini. Dianjurkan bila berkas diunggah ulang."
    >
      <PemilihBerkas
        label="Pilih ekspor RDM (.xlsx)"
        daftar={berkas}
        onTambah={tambah}
        onHapus={(nama) => { setPesanPilih(''); ganti(berkas.filter((f) => f.name !== nama)); }}
        disabled={sibuk}
      />
      {pesanPilih && <Alert severity="warning">{pesanPilih}</Alert>}
      <Box>
        <Button variant="contained" disabled={berkas.length === 0 || sibuk} onClick={() => bandingkan(konfirmasi)}>
          {sibuk ? 'Membandingkan...' : 'Bandingkan'}
        </Button>
      </Box>
      {status && <Alert severity="info">{status}</Alert>}
      {galat && (
        <Alert
          severity="error"
          action={galat.pilihanDitolak ? <Button color="inherit" onClick={() => bandingkan([])}>Bandingkan tanpa pilihan murid</Button> : undefined}
        >
          {galat.teks}
        </Alert>
      )}
      {usang && (
        <Alert severity="warning" role="status">
          Pilihan murid berubah atau nilai dibaca ulang sejak perbandingan ini dikirim, jadi hasilnya tidak berlaku. Tekan Bandingkan lagi.
        </Alert>
      )}
      {laporan?.tanpaPilihan && !usang && <Alert severity="info">Hasil di bawah dibandingkan tanpa pilihan murid dari langkah 3.</Alert>}
      {laporan && !usang && <HasilBanding hasil={laporan.data} petaMurid={petaMurid} />}
    </Bagian>
  );
}

Bandingkan.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  konfirmasi: PropTypes.arrayOf(PropTypes.object).isRequired,
  /** Identitasnya berubah bila nilai atau pengaturan di server dibaca ulang. */
  dasar: PropTypes.any,
  /** Berubah pada setiap bacaan baru, walau isinya sama. */
  bacaan: PropTypes.string,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  /** Server menolak akses: keadaan rapor dibaca ulang supaya data murid ikut disembunyikan. */
  onDitolak: PropTypes.func.isRequired,
};
