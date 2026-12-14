// Rincian satu pengumuman (hal 10): isi, tujuan, status, pembaca per tujuan, kirim ulang, batalkan, dan tarik.
// Isi ditampilkan sebagai teks polos.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Typography, useTheme } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { opsiTingkat } from '../opsiDropdown.js';
import {
  formatAngka, formatWaktu, keadaanKirimUlang, keteranganStatus, labelTujuan, persenBaca, petaGalat,
} from './aturan.js';
import { KUNCI_PENGUMUMAN, jalankanTindakan, opsiRincian } from './api.js';
import DialogDasbor from '../dasbor/umum/DialogDasbor.jsx';
import { GalatIsian, IkonStatus } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';

const KONFIRMASI = {
  batalkan: {
    judul: 'Batalkan pengumuman?',
    keterangan: ({ judul }) => `Pengumuman "${judul}" tidak akan dikirim.`,
    tombol: 'Ya, batalkan',
    berhasil: 'Pengumuman dibatalkan.',
    merusak: true,
  },
  tarik: {
    judul: 'Tarik pengumuman?',
    keterangan: ({ judul }) => `Pengumuman "${judul}" akan ditarik dari aplikasi penerima.`,
    tombol: 'Ya, tarik',
    berhasil: 'Pengumuman ditarik.',
    merusak: true,
  },
  kirimUlang: {
    judul: 'Kirim ulang pengumuman?',
    keterangan: ({ judul, belum }) => (
      `Pengumuman "${judul}" dikirim ulang ke ${formatAngka(belum)} penerima yang belum membaca. Kirim ulang berikutnya perlu menunggu jeda.`
    ),
    tombol: 'Ya, kirim ulang',
  },
};
const ID_KETERANGAN = 'pgm-ket-konfirmasi';

const BatangBaca = ({ label, penerima, dibaca }) => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const persen = persenBaca({ penerima, dibaca });
  const teks = `${formatAngka(dibaca)} dari ${formatAngka(penerima)} sudah membaca`;
  return (
    <Box sx={{ mt: 1.25 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" component="span">{label}</Typography>
        <Typography variant="body2" component="span" color="textSecondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{teks}</Typography>
      </Box>
      <Box
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={persen}
        aria-valuetext={teks}
        sx={{ mt: 0.5, height: 8, borderRadius: '3px', overflow: 'hidden', bgcolor: w.kabut, border: `1px solid ${w.garis}` }}
      >
        <Box sx={{ height: '100%', width: `${persen}%`, bgcolor: w.utama }} />
      </Box>
    </Box>
  );
};
BatangBaca.propTypes = { label: PropTypes.string.isRequired, penerima: PropTypes.number.isRequired, dibaca: PropTypes.number.isRequired };

/** Merender ulang saat `waktu` tercapai, supaya tombol kirim ulang aktif tanpa memuat ulang halaman. */
function useRenderUlangPada(waktu) {
  const [putaran, setPutaran] = useState(0);
  useEffect(() => {
    if (waktu === null) return undefined;
    const t = setTimeout(() => setPutaran((n) => n + 1), Math.min(Math.max(waktu - Date.now(), 0) + 500, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [waktu, putaran]);
}

const DialogRincianPengumuman = ({ open, onClose, id, cakupanAwal }) => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const zona = useSchoolTimezone();
  const queryClient = useQueryClient();
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [tindakanKonfirmasi, setTindakanKonfirmasi] = useState('batalkan');
  const [berhasil, setBerhasil] = useState('');
  const [galatTindakan, setGalatTindakan] = useState('');
  const sedangJalan = useRef(false);

  const rincian = useQuery({ ...opsiRincian(axiosInstance, id), enabled: open });
  const data = rincian.data;
  // Cakupan sudah diketahui dari daftar: nama tingkat diminta berbarengan dengan rincian, bukan sesudahnya.
  const tingkat = useQuery(opsiTingkat(axiosInstance, { enabled: open && (data?.cakupan ?? cakupanAwal) === 'tingkat' }));

  const muatUlang = () => queryClient.invalidateQueries({ queryKey: [KUNCI_PENGUMUMAN] });
  const mutasi = useMutation(jagaMutasiSesi({
    mutationFn: ({ jenis }) => jalankanTindakan(axiosInstance, jenis, id),
    onSuccess: (hasil, { jenis }) => {
      setBerhasil(jenis === 'kirimUlang' ? `Kirim ulang untuk ${formatAngka(hasil)} penerima sudah diantrekan.` : KONFIRMASI[jenis].berhasil);
      // Ditunggu: tombol tetap nonaktif sampai status terbaru termuat.
      return muatUlang();
    },
    onError: (galat) => {
      const hasil = petaGalat(galat, 'tindakan');
      setGalatTindakan(hasil.pesan);
      if (hasil.muatUlang) muatUlang();
    },
    onSettled: () => { sedangJalan.current = false; },
  }));

  const jalankan = (jenis) => {
    setKonfirmasi(null);
    if (sedangJalan.current) return;
    sedangJalan.current = true;
    setBerhasil('');
    setGalatTindakan('');
    mutasi.mutate({ jenis });
  };
  const minta = (jenis) => { setTindakanKonfirmasi(jenis); setKonfirmasi(jenis); };

  const ulang = data ? keadaanKirimUlang(data) : { tampil: false, aktif: false, mulai: null };
  useRenderUlangPada(ulang.mulai);
  const sibuk = mutasi.isPending;
  const putar = (jenis) => (sibuk && mutasi.variables?.jenis === jenis ? <CircularProgress size={16} color="inherit" /> : null);

  let cakupan = '';
  if (data?.cakupan === 'semua') cakupan = 'Semua';
  if (data?.cakupan === 'tingkat') {
    const nama = (Array.isArray(tingkat.data) ? tingkat.data : []).find((t) => t.id === data.tingkatId)?.nama_tingkat;
    cakupan = nama ? `Tingkat ${nama}` : 'Satu tingkat';
  }
  if (data?.cakupan === 'kelas') cakupan = data.kelas.map((k) => k.nama).filter(Boolean).join(', ') || 'Kelas tertentu';

  const berbaca = data && ['terkirim', 'mengirim', 'ditarik'].includes(data.status);
  const netral = { borderColor: w.garis };
  const teksKonfirmasi = KONFIRMASI[tindakanKonfirmasi];
  const sasaran = { judul: data?.judul ?? '', belum: Math.max((data?.penerima ?? 0) - (data?.dibaca ?? 0), 0) };

  return (
    <>
      <DialogDasbor
        open={open}
        onClose={onClose}
        sibuk={sibuk}
        judul={data?.judul || 'Rincian pengumuman'}
        galat={galatTindakan ? <GalatIsian pesan={galatTindakan} /> : null}
        batal={<Button variant="outlined" color="inherit" onClick={onClose} disabled={sibuk} sx={netral}>Tutup</Button>}
        utama={(
          <>
            {data?.status === 'terjadwal' && (
              <Button variant="outlined" color="inherit" sx={netral} disabled={sibuk} startIcon={putar('batalkan')} onClick={() => minta('batalkan')}>
                Batalkan pengumuman
              </Button>
            )}
            {['terkirim', 'mengirim'].includes(data?.status) && (
              <Button variant="outlined" color="inherit" sx={netral} disabled={sibuk} startIcon={putar('tarik')} onClick={() => minta('tarik')}>
                Tarik pengumuman
              </Button>
            )}
            {ulang.tampil && (
              <Button
                variant="contained"
                color="primary"
                disabled={sibuk || !ulang.aktif}
                startIcon={putar('kirimUlang')}
                onClick={() => minta('kirimUlang')}
              >
                Kirim ulang ke yang belum membaca
              </Button>
            )}
          </>
        )}
      >
        <Typography role="status" variant="subtitle2" component="p" sx={{ mb: berhasil ? 1.5 : 0 }}>{berhasil}</Typography>

        {!data && rincian.isPending && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress aria-label="Memuat rincian" /></Box>
        )}
        {!data && rincian.isError && (
          <Box sx={{ py: 1 }}>
            <GalatIsian pesan={petaGalat(rincian.error).pesan} />
            <Button size="small" variant="text" onClick={() => rincian.refetch()} sx={{ ...AREA_SENTUH, mt: 1 }}>Coba lagi</Button>
          </Box>
        )}

        {data && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}>
              <Box sx={{ mt: '3px' }}><IkonStatus status={data.status} /></Box>
              <Typography variant="body2" color="textSecondary">
                {keteranganStatus(data, zona)}
              </Typography>
            </Box>

            <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{data.isi}</Typography>

            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, mt: 2, mb: 0 }}>
              <Typography component="dt" variant="body2" color="textSecondary">Tujuan</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>{data.tujuan.map(labelTujuan).join(', ')}</Typography>
              <Typography component="dt" variant="body2" color="textSecondary">Cakupan</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>{cakupan}</Typography>
            </Box>

            {berbaca && (
              <Box sx={{ mt: 2, borderTop: `1px solid ${w.garis}`, borderRadius: 0, pt: 0.5 }}>
                <BatangBaca label="Semua penerima" penerima={data.penerima} dibaca={data.dibaca} />
                {data.perTujuan.map((p) => (
                  <BatangBaca key={p.tujuan} label={labelTujuan(p.tujuan)} penerima={p.penerima} dibaca={p.dibaca} />
                ))}
              </Box>
            )}

            {ulang.tampil && ulang.mulai !== null && (
              <Typography variant="caption" component="p" color="textSecondary" sx={{ mt: 1.5 }}>
                Bisa dikirim ulang mulai {formatWaktu(data.bolehKirimUlangPada, zona)}.
              </Typography>
            )}
          </>
        )}
      </DialogDasbor>

      <DialogDasbor
        open={open && konfirmasi !== null}
        onClose={() => setKonfirmasi(null)}
        judul={teksKonfirmasi.judul}
        lebar={420}
        // Fokus awal pada tombol aman, yang dibacakan bersama keterangan akibatnya.
        batal={(
          <Button autoFocus aria-describedby={ID_KETERANGAN} variant="outlined" color="inherit" onClick={() => setKonfirmasi(null)} sx={netral}>
            Kembali
          </Button>
        )}
        utama={(
          <Button
            variant="contained"
            onClick={() => jalankan(tindakanKonfirmasi)}
            sx={teksKonfirmasi.merusak
              ? { backgroundColor: theme.admin.status.alpa, color: w.utamaTeks, '&:hover': { backgroundColor: theme.admin.status.alpa, filter: 'brightness(.92)' } }
              : undefined}
          >
            {teksKonfirmasi.tombol}
          </Button>
        )}
      >
        <Typography id={ID_KETERANGAN} variant="body2" sx={{ overflowWrap: 'anywhere' }}>{teksKonfirmasi.keterangan(sasaran)}</Typography>
      </DialogDasbor>
    </>
  );
};

DialogRincianPengumuman.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  cakupanAwal: PropTypes.string,
};

export default DialogRincianPengumuman;
