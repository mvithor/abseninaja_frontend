// Tab Perangkat Ajar (40.4): satu permintaan, semester aktif (bawaan server). Hanya hitungan dan nama guru, tanpa isi
// dokumen. Dokumen guru baru muncul sesudah Waka atau guru membuka layar perangkat ajar.
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { CAKUPAN_KINERJA, opsiPerangkatAjar } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { susunPerangkatAjar } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import KartuTab from './KartuTab';

import KakiDaftar from './KakiDaftar';
import { useBarisTampil } from './useBarisTampil';
const AngkaRingkas = ({ daftar }) => (
  <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
    {daftar.map((a) => (
      <Box key={a.kunci} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.25 }}>
        <Typography component="dt" variant="caption" color="text.secondary">{a.label}</Typography>
        <Typography component="dd" variant="h6" fontWeight={600} sx={{ m: 0 }}>{a.teks}</Typography>
      </Box>
    ))}
  </Box>
);
AngkaRingkas.propTypes = { daftar: PropTypes.array.isRequired };

const IsiPerangkatAjar = ({ isi }) => {
  const kaki = useBarisTampil(isi.guru);
  if (isi.keadaan === 'belum_diatur') return <Alert severity="info">{isi.pesan}</Alert>;
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {isi.keadaan === 'kosong' && <Alert severity="info">{isi.pesan}</Alert>}
      {isi.keadaan === 'ada' && (
        <>
          <Typography variant="body2">
            {`${isi.teksTotalGuru} guru memiliki dokumen. Kelengkapan ${isi.teksKelengkapan} (sudah diunggah, apa pun statusnya).`}
            {isi.tenggatTerdekat ? ` Tenggat terdekat: ${isi.tenggatTerdekat}.` : ''}
          </Typography>
          <AngkaRingkas daftar={isi.ringkasan} />

          {isi.perJenis.length > 0 && (
            <TableContainer sx={{ maxWidth: '100%' }} tabIndex={0} role="region" aria-label="Perangkat ajar per jenis dokumen, dapat digulir">
              <Table size="small">
                <Box component="caption" sx={{ textAlign: 'left', color: 'text.secondary', typography: 'body2', pb: 1 }}>
                  Perangkat ajar per jenis dokumen
                </Box>
                <TableHead>
                  <TableRow>
                    <TableCell scope="col" sx={{ fontWeight: 600 }}>Jenis</TableCell>
                    {isi.perJenis[0].nilai.map((n) => (
                      <TableCell key={n.kunci} scope="col" align="right" sx={{ fontWeight: 600 }}>{n.label}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isi.perJenis.map((b) => (
                    <TableRow key={b.kunci}>
                      <TableCell component="th" scope="row" sx={{ overflowWrap: 'anywhere', fontWeight: 400 }}>{b.label}</TableCell>
                      {b.nilai.map((n) => <TableCell key={n.kunci} align="right">{n.teks}</TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {isi.guru.length === 0 && <Typography variant="body2">Tidak ada guru dengan dokumen yang belum diunggah.</Typography>}
          {isi.guru.length > 0 && (
            <>
              <Box component="ul" sx={{ display: { xs: 'grid', sm: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
                {kaki.tampil.map((g) => (
                  <Box component="li" key={g.kunci} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{g.nama}</Typography>
                    <Typography variant="body2">{`Belum diunggah: ${g.teksBelumUnggah}`}</Typography>
                    <Typography variant="body2">{`Kelengkapan: ${g.teksKelengkapan}`}</Typography>
                  </Box>
                ))}
              </Box>
              <TableContainer sx={{ display: { xs: 'none', sm: 'block' }, maxWidth: '100%' }}>
                <Table size="small">
                  <Box component="caption" sx={{ textAlign: 'left', color: 'text.secondary', typography: 'body2', pb: 1 }}>
                    Guru dengan dokumen belum diunggah (paling banyak sepuluh guru, urut dari yang paling banyak belum diunggah)
                  </Box>
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col" sx={{ fontWeight: 600 }}>Guru</TableCell>
                      <TableCell scope="col" align="right" sx={{ fontWeight: 600 }}>Belum diunggah</TableCell>
                      <TableCell scope="col" align="right" sx={{ fontWeight: 600 }}>Kelengkapan</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {kaki.tampil.map((g) => (
                      <TableRow key={g.kunci}>
                        <TableCell component="th" scope="row" className="kg-nm" data-ini={inisialNama(g.nama)} sx={{ overflowWrap: 'anywhere', fontWeight: 400 }}>{g.nama}</TableCell>
                        <TableCell align="right">{g.teksBelumUnggah}</TableCell>
                        <TableCell align="right">{g.teksKelengkapan}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
          <KakiDaftar {...kaki} />
            </>
          )}
        </>
      )}
      <Typography variant="caption" color="text.secondary">{isi.catatan}</Typography>
    </Box>
  );
};
IsiPerangkatAjar.propTypes = { isi: PropTypes.object.isRequired };

const TabPerangkatAjar = ({ userId, zona, jabatanKecil }) => {
  const kueri = useQuery(opsiPerangkatAjar({ klien: axiosInstance, userId }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  return (
    <KartuTab
      judul="Perangkat ajar semester aktif"
      kueri={kueri}
      cakupan={CAKUPAN_KINERJA.perangkatAjar}
      jabatanKecil={jabatanKecil}
      tinggiMuat={200}
      anak={(data, meta) => <IsiPerangkatAjar isi={susunPerangkatAjar({ data, meta }, zona)} />}
    />
  );
};

TabPerangkatAjar.propTypes = { userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), zona: PropTypes.string, jabatanKecil: PropTypes.string };

export default TabPerangkatAjar;
