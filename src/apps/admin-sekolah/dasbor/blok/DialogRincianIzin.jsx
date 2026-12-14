// Rincian satu pengajuan izin (jenis, tanggal, pengaju, alasan, lampiran). Diambil hanya saat dialog dibuka.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import TombolBerkas from 'src/components/berkas/TombolBerkas';
import { uraikanResponsLampiranUrl } from 'src/apps/admin-sekolah/perizinan-siswa/Edit/lampiranPerizinan';
import { JENIS_IZIN, jalurIzin } from '../sumber/izin.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import AvatarOrang from '../../../../layouts/admin-sekolah/AvatarOrang.jsx';

const Baris = ({ label, children }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, py: 1, borderBottom: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
    <Typography variant="body2" color="text.secondary" component="dt" sx={{ width: 120 }}>{label}</Typography>
    <Typography variant="body2" component="dd" sx={{ m: 0, flex: 1, minWidth: 160, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>
);
Baris.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

const Lampiran = ({ jenis, id, rincian }) => {
  const kosong = <Typography variant="body2" component="span">Tidak ada lampiran</Typography>;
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
  if (!perluTautan) return <TombolBerkas berkas={rincian.berkas} urlLama={rincian.lampiran} judulDialog="Lampiran izin" teksKosong={kosong} />;
  if (isError) return <Typography variant="body2" component="span" role="alert">Lampiran gagal dimuat.</Typography>;
  if (data === undefined) return <CircularProgress size={18} aria-label="Memuat lampiran" />;
  return (
    <TombolBerkas
      berkas={data?.jenis === 'berkas' ? data.berkas : null}
      urlLama={data?.jenis === 'warisan' ? data.url : null}
      judulDialog="Lampiran izin"
      teksKosong={kosong}
    />
  );
};
Lampiran.propTypes = { jenis: PropTypes.string.isRequired, id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, rincian: PropTypes.object.isRequired };

const DialogRincianIzin = ({ butir, onTutup }) => {
  const { jenis, id } = butir;
  const { data, isLoading, isError } = useQuery({
    queryKey: [JENIS_IZIN[jenis].kunci, id, 'rincian'],
    queryFn: async () => (await axiosInstance.get(jalurIzin(jenis, id))).data.data,
  });
  const rincian = { ...butir.asli, ...data };
  const pengaju = jenis === 'murid'
    ? [rincian.nama_wali_utama && `${rincian.nama_wali_utama} (wali)`, `untuk ${butir.nama}`, butir.kelas].filter(Boolean).join(', ')
    : butir.nama;

  return (
    <DialogDasbor open onClose={onTutup} judul="Rincian izin" batal={<Button variant="text" onClick={onTutup}>Tutup</Button>}>
      {isError && <Typography variant="body2" role="alert" sx={{ mb: 1 }}>Sebagian rincian gagal dimuat.</Typography>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <AvatarOrang nama={butir.nama} fotoUrl={rincian.foto_url} ukuran={56} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{butir.nama}</Typography>
          <Typography variant="body2" color="text.secondary">{jenis === 'murid' ? butir.kelas : 'Pegawai'}</Typography>
        </Box>
      </Box>
      <Box component="dl" sx={{ m: 0 }}>
        {rincian.status && rincian.status !== 'Menunggu' && <Baris label="Status">{`Sudah diputuskan: ${rincian.status}`}</Baris>}
        <Baris label="Jenis">{[butir.jenisIzin, rincian.kategori_izin].filter(Boolean).join(', ')}</Baris>
        <Baris label="Tanggal">{butir.tanggalIzin || '-'}</Baris>
        <Baris label="Pengaju">{pengaju}</Baris>
        <Baris label="Alasan">{rincian.alasan || (isLoading ? 'Memuat...' : '-')}</Baris>
        <Baris label="Lampiran">
          {isLoading ? <CircularProgress size={18} aria-label="Memuat" /> : <Lampiran jenis={jenis} id={id} rincian={rincian} />}
        </Baris>
      </Box>
    </DialogDasbor>
  );
};

DialogRincianIzin.propTypes = { butir: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };

export default DialogRincianIzin;
