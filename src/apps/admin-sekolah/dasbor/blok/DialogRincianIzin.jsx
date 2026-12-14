// Rincian satu pengajuan izin (jenis, tanggal, pengaju, alasan, lampiran). Diambil hanya saat dialog dibuka.
// Baris yang datanya tidak dikirim server disembunyikan.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, CircularProgress } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import TombolBerkas from 'src/components/berkas/TombolBerkas';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { uraikanResponsLampiranUrl } from 'src/apps/admin-sekolah/perizinan-siswa/Edit/lampiranPerizinan';
import { JENIS_IZIN, jalurIzin } from '../sumber/izin.js';
import { catatanSetuju, teksTanggalIzin, teksWaktuAjuan } from '../sumber/rincianIzin.js';
import { tanggalDiZona } from '../aturan/waktu.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import { kotakInfo } from '../umum/rancangan.js';
import { PONSEL } from '../umum/layar.js';

// Ikon berkas rancangan sebagai masker: tombol berkas bersama membawa ikonnya sendiri.
const IKON_BERKAS = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' "
  + "stroke='black' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 "
  + "0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z'/%3E%3C/svg%3E\")";

const tautanBerkas = (t) => ({
  minHeight: 44, minWidth: 0, p: 0, fontSize: '14px', fontWeight: 600, color: t.admin.merek[600], background: 'transparent',
  textAlign: 'left', overflowWrap: 'anywhere',
  '&:hover': { background: 'transparent', color: t.admin.merek[700], textDecoration: 'underline' },
  '& .MuiButton-startIcon': { m: '0 6px 0 0' },
  '& .MuiButton-startIcon > svg': { display: 'none' },
  '& .MuiButton-startIcon:has(> svg)::before': {
    content: '""', width: 16, height: 16, backgroundColor: 'currentColor', mask: `${IKON_BERKAS} center / contain no-repeat`,
  },
});

const Baris = ({ label, children }) => (
  <>
    <Box component="dt" sx={(t) => ({ color: t.admin.warna.tinta500 })}>{label}</Box>
    <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
  </>
);
Baris.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

const Lampiran = ({ jenis, id, rincian }) => {
  const kosong = <span>Tanpa lampiran</span>;
  // Detail izin murid tidak menyebut lampiran lama yang hanya punya public ID, jadi rute lampiran-url ditanya saat
  // dialog dibuka, kecuali server sudah menyatakan tidak ada (`ada_lampiran: false`).
  const perluTautan = jenis === 'murid' && !rincian.berkas && rincian.ada_lampiran !== false;
  const { data, isError } = useQuery({
    queryKey: ['dasbor', 'lampiran-izin', id],
    queryFn: async () => {
      try {
        return uraikanResponsLampiranUrl((await axiosInstance.get(`${jalurIzin('murid', id)}/lampiran-url`)).data);
      } catch (galat) {
        // "Lampiran tidak tersedia" berarti memang tidak ada.
        if (galat?.response?.status === 404) return null;
        throw galat;
      }
    },
    enabled: perluTautan,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  if (perluTautan && isError) return <span role="alert">Lampiran gagal dimuat.</span>;
  if (perluTautan && data === undefined) return <CircularProgress size={18} aria-label="Memuat lampiran" />;
  let berkas = rincian.berkas;
  let urlLama = rincian.lampiran;
  if (perluTautan) {
    berkas = data?.jenis === 'berkas' ? data.berkas : null;
    urlLama = data?.jenis === 'warisan' ? data.url : null;
  }
  return (
    <TombolBerkas
      berkas={berkas}
      urlLama={urlLama}
      label={berkas?.nama || undefined}
      judulDialog="Lampiran izin"
      variant="text"
      teksKosong={kosong}
      sx={tautanBerkas}
    />
  );
};
Lampiran.propTypes = { jenis: PropTypes.string.isRequired, id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, rincian: PropTypes.object.isRequired };

/** `nonaktif`: keputusan lain sedang dikirim, hasil sebelumnya belum pasti, atau server meminta menunggu. */
const DialogRincianIzin = ({ butir, nonaktif = false, onSetujui, onTolak, onTutup }) => {
  const { jenis, id } = butir;
  const zona = useSchoolTimezone();
  // Dialog berumur pendek: tanpa jam berdetak sendiri.
  const hariIni = tanggalDiZona(zona);
  const { data, isLoading, isError } = useQuery({
    queryKey: [JENIS_IZIN[jenis].kunci, id, 'rincian'],
    queryFn: async () => (await axiosInstance.get(jalurIzin(jenis, id))).data.data,
  });
  const rincian = { ...butir.asli, ...data };
  const diputuskan = Boolean(rincian.status && rincian.status !== 'Menunggu');
  let pengaju = butir.nama;
  if (jenis === 'murid') pengaju = rincian.nama_wali_utama ? `${rincian.nama_wali_utama}, wali murid` : '';
  const baris = [
    ['Status', diputuskan ? `Sudah diputuskan: ${rincian.status}` : ''],
    ['Jenis', [butir.jenisIzin, rincian.kategori_izin].filter(Boolean).join(', ')],
    ['Tanggal', teksTanggalIzin(rincian) || butir.tanggalIzin],
    ['Diajukan oleh', pengaju],
    ['Diajukan', teksWaktuAjuan(rincian, zona)],
    ['Alasan', rincian.alasan || (isLoading ? 'Memuat...' : '')],
  ].filter(([, isi]) => isi);
  const catatan = catatanSetuju({ jenis, nama: butir.nama, jenisIzin: butir.jenisIzin, rincian, hariIni });
  const tertahan = nonaktif || diputuskan;

  return (
    <DialogDasbor
      open
      onClose={onTutup}
      judul={JENIS_IZIN[jenis].judul}
      keterangan={[butir.nama, jenis === 'murid' ? butir.kelas : 'Pegawai'].filter(Boolean).join(' · ')}
      batal={<Button variant="text" disabled={tertahan} onClick={() => onTolak(butir)}>Tolak</Button>}
      utama={<Button variant="contained" disabled={tertahan} onClick={() => onSetujui(butir)}>Setujui izin</Button>}
    >
      {isError && <Box role="alert" sx={{ mb: '8px' }}>Sebagian rincian gagal dimuat.</Box>}
      <Box
        component="dl"
        sx={(t) => ({
          display: 'grid', gridTemplateColumns: '130px 1fr', gap: '10px 16px', m: '8px 0 0',
          '& .garis': { gridColumn: '1 / -1', borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0 },
          [PONSEL]: { gridTemplateColumns: '104px 1fr', gap: '8px 12px' },
        })}
      >
        {baris.map(([label, isi]) => <Baris key={label} label={label}>{isi}</Baris>)}
        <Box className="garis" />
        <Baris label="Lampiran">
          {isLoading ? <CircularProgress size={18} aria-label="Memuat" /> : <Lampiran jenis={jenis} id={id} rincian={rincian} />}
        </Baris>
      </Box>
      {catatan && (
        <Box sx={(t) => ({ ...kotakInfo(t), mt: '12px' })}>
          <Box component="small" sx={(t) => ({ display: 'block', mb: '6px', fontSize: '14px', color: t.admin.warna.tinta500 })}>Catatan</Box>
          <Box component="span" sx={(t) => ({ display: 'block', fontSize: '15px', color: t.admin.warna.tinta700 })}>{catatan}</Box>
        </Box>
      )}
    </DialogDasbor>
  );
};

DialogRincianIzin.propTypes = {
  butir: PropTypes.object.isRequired,
  nonaktif: PropTypes.bool,
  onSetujui: PropTypes.func.isRequired,
  onTolak: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogRincianIzin;
