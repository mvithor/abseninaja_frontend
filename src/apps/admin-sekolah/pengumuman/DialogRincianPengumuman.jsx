// Rincian satu pengumuman sesuai rancangan: isi, tujuan, dan pembaca, dengan kirim ulang. "Batalkan" dan "Tarik" tidak
// ada di rancangan; dipertahankan sebagai tombol teks di kiri kaki. Isi ditampilkan sebagai teks polos.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Box, Button, CircularProgress } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { opsiTingkat } from '../opsiDropdown.js';
import {
  formatAngka, formatWaktu, keadaanKirimUlang, persenBaca, petaGalat, subjudulRincian, tujuanRinci,
} from './aturan.js';
import { KUNCI_PENGUMUMAN, jalankanTindakan, opsiRincian } from './api.js';
import DialogDasbor from '../dasbor/umum/DialogDasbor.jsx';
import { GalatIsian } from './Penanda.jsx';
import { kotakInfo } from '../dasbor/umum/rancangan.js';
import { PONSEL } from '../dasbor/umum/layar.js';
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
  const zona = useSchoolTimezone();
  const queryClient = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [tindakanKonfirmasi, setTindakanKonfirmasi] = useState('batalkan');
  const [berhasil, setBerhasil] = useState('');
  const [galatTindakan, setGalatTindakan] = useState('');
  const sedangJalan = useRef(false);

  const rincian = useQuery({ ...opsiRincian(axiosInstance, { userId, sekolahId, id }), enabled: open });
  const galat = rincian.isError ? petaGalat(rincian.error) : null;
  const tertutup = Boolean(galat) && (galat.belumTersedia || galat.status === 403);
  // Sama dengan kartu dan halaman: akses dicabut atau endpoint tidak ada berarti data lama dan tindakannya ikut ditutup.
  const data = tertutup ? undefined : rincian.data;
  // Konfirmasi yang sedang terbuka dibuang, supaya tidak muncul lagi saat akses pulih.
  if (tertutup && konfirmasi !== null) setKonfirmasi(null);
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

  const namaTingkat = (Array.isArray(tingkat.data) ? tingkat.data : []).find((t) => t.id === data?.tingkatId)?.nama_tingkat;
  // Terjadwal tanpa hitungan penerima belum punya angka baca yang berarti.
  const berbaca = Boolean(data) && (['terkirim', 'mengirim', 'ditarik'].includes(data.status) || (data.status === 'terjadwal' && data.penerima > 0));
  const persen = berbaca ? persenBaca(data) : 0;
  const teksKonfirmasi = KONFIRMASI[tindakanKonfirmasi];
  const sasaran = { judul: data?.judul ?? '', belum: Math.max((data?.penerima ?? 0) - (data?.dibaca ?? 0), 0) };
  const tenang = data?.status === 'terjadwal' ? 'batalkan' : ['terkirim', 'mengirim'].includes(data?.status) && 'tarik';

  return (
    <>
      <DialogDasbor
        open={open}
        onClose={onClose}
        sibuk={sibuk}
        judul={data?.judul || 'Rincian pengumuman'}
        keterangan={data ? subjudulRincian(data, zona) : undefined}
        galat={galatTindakan ? <GalatIsian pesan={galatTindakan} /> : null}
        kiri={tenang ? (
          // Label pendek: kaki rancangan hanya menyisakan sekitar 110 px di kiri.
          <Button
            variant="text"
            disabled={sibuk}
            startIcon={putar(tenang)}
            aria-label={tenang === 'batalkan' ? 'Batalkan pengumuman' : 'Tarik pengumuman'}
            sx={{ '&&&': { paddingLeft: '12px', paddingRight: '12px' }, ml: { sm: '-12px' } }}
            onClick={() => minta(tenang)}
          >
            {tenang === 'batalkan' ? 'Batalkan' : 'Tarik'}
          </Button>
        ) : null}
        batal={<Button variant="text" onClick={onClose} disabled={sibuk}>Tutup</Button>}
        utama={ulang.tampil ? (
          <Button variant="outlined" disabled={sibuk || !ulang.aktif} startIcon={putar('kirimUlang')} onClick={() => minta('kirimUlang')}>
            Kirim ulang ke yang belum membaca
          </Button>
        ) : null}
      >
        <Box role="status" sx={{ mb: berhasil ? '12px' : 0, fontWeight: 600 }}>{berhasil}</Box>

        {!data && rincian.isPending && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: '32px' }}><CircularProgress aria-label="Memuat rincian" /></Box>
        )}
        {!data && rincian.isError && (
          <Box sx={{ py: '8px' }}>
            <GalatIsian pesan={galat.pesan} />
            <Button size="small" variant="text" onClick={() => rincian.refetch()} sx={{ ...AREA_SENTUH, mt: '8px' }}>Coba lagi</Button>
          </Box>
        )}

        {data && (
          <>
            <Box sx={(t) => ({ ...kotakInfo(t), mt: 0 })}>
              <Box component="small" sx={(t) => ({ display: 'block', mb: '6px', fontSize: '14px', color: t.admin.warna.tinta500 })}>Isi pengumuman</Box>
              <Box component="span" sx={(t) => ({ display: 'block', fontSize: '15px', color: t.admin.warna.tinta700, whiteSpace: 'pre-wrap' })}>
                {data.isi}
              </Box>
            </Box>

            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '10px 16px', m: '8px 0 0', [PONSEL]: { gridTemplateColumns: '104px 1fr', gap: '8px 12px' } }}>
              <Box component="dt" sx={(t) => ({ color: t.admin.warna.tinta500 })}>Tujuan</Box>
              <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{tujuanRinci(data, namaTingkat)}</Box>
              {berbaca && (
                <>
                  <Box component="dt" sx={(t) => ({ color: t.admin.warna.tinta500 })}>Dibaca</Box>
                  <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
                    {`${formatAngka(data.dibaca)} dari ${formatAngka(data.penerima)} (${persen}%)`}
                    <Box
                      role="img"
                      aria-label={`${persen} persen sudah membaca`}
                      sx={(t) => ({ height: 8, borderRadius: '4px', background: t.admin.merek[100], overflow: 'hidden', m: '8px 0 6px' })}
                    >
                      <Box sx={(t) => ({ height: '100%', width: `${persen}%`, borderRadius: '4px', background: t.admin.merek[500] })} />
                    </Box>
                  </Box>
                </>
              )}
            </Box>

            {ulang.tampil && ulang.mulai !== null && (
              <Box sx={(t) => ({ mt: '12px', fontSize: '14px', color: t.admin.warna.tinta500 })}>
                Bisa dikirim ulang mulai {formatWaktu(data.bolehKirimUlangPada, zona)}.
              </Box>
            )}
          </>
        )}
      </DialogDasbor>

      <DialogDasbor
        open={open && konfirmasi !== null}
        onClose={() => setKonfirmasi(null)}
        judul={teksKonfirmasi.judul}
        // Fokus awal pada tombol aman, yang dibacakan bersama keterangan akibatnya.
        batal={(
          <Button autoFocus aria-describedby={ID_KETERANGAN} variant="text" onClick={() => setKonfirmasi(null)}>
            Kembali
          </Button>
        )}
        utama={(
          <Button
            variant="contained"
            onClick={() => jalankan(tindakanKonfirmasi)}
            sx={teksKonfirmasi.merusak
              ? (t) => ({ '&&&&': { background: t.admin.status.alpa, '&:hover': { background: t.admin.status.alpa, filter: 'brightness(.92)' } } })
              : undefined}
          >
            {teksKonfirmasi.tombol}
          </Button>
        )}
      >
        <Box id={ID_KETERANGAN} sx={{ overflowWrap: 'anywhere' }}>{teksKonfirmasi.keterangan(sasaran)}</Box>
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
