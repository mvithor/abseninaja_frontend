// Susunannya meniru HariList.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, IconButton, Tooltip, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight, IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import Alerts from 'src/components/alerts/Alerts';
import AddButton from 'src/components/button-group/AddButton';
import SearchButton from 'src/components/button-group/SearchButton';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import {
  ambilLiburNasional, hapusLiburNasional, kunciLiburNasional, ulangiMuat,
} from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { formatTanggal, hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { peringatanTanggal } from 'src/apps/agenda-akademik/aturanLiburNasional';
import { URL_LIBUR_NASIONAL, namaKunciLibur } from 'src/apps/agenda-akademik/rute';
import LiburTable from 'src/apps/super-admin/libur-nasional/LiburTable';

export const DaftarLibur = ({ userId }) => {
  const navigate = useNavigate();
  const titipan = useLocation().state;
  const hariIni = hariIniDiZona(useSchoolTimezone());
  const [tahun, setTahun] = useState(titipan?.tahun ?? Number(hariIni.slice(0, 4)));
  const [cari, setCari] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [sukses, setSukses] = useState(titipan?.pesan ?? '');
  const [galat, setGalat] = useState(titipan?.galat ?? '');
  const [akanDihapus, setAkanDihapus] = useState(null);

  const daftar = useQuery({
    queryKey: kunciLiburNasional(userId, tahun),
    queryFn: () => ambilLiburNasional(axiosInstance, tahun),
    retry: ulangiMuat,
  });
  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciLibur(userId),
    daftarKunciKueri: [kunciLiburNasional(userId)],
    mutationFn: (id) => hapusLiburNasional(axiosInstance, id),
    onBerhasil: (jawaban) => {
      setAkanDihapus(null);
      setSukses(jawaban.pesan ?? 'Libur nasional dihapus.');
    },
    onGagal: (info) => {
      setAkanDihapus(null);
      if (!info.hasilTidakPasti) setGalat(info.pesan);
    },
  });

  const pindahTahun = (tujuan) => { setTahun(tujuan); setPage(0); };
  const kata = cari.trim().toLowerCase();
  const tersaring = [...(daftar.data ?? [])]
    .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)))
    .filter((l) => String(l.nama).toLowerCase().includes(kata));
  const peringatanHapus = akanDihapus ? peringatanTanggal([akanDihapus.tanggal], hariIni) : null;

  return (
    <PageContainer title="Libur Nasional" description="Libur Nasional">
      <ParentCard title="Libur Nasional">
        <Alerts error={galat} success={sukses} />
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="daftar libur nasional"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={mengirim}
          sx={{ mb: 2 }}
        />
        <Alert severity="info" sx={{ mb: 2 }}>
          Libur di sini langsung berlaku di semua sekolah yang tercakup. Sekolah yang tetap masuk mengisinya di
          Agenda Akademik.
        </Alert>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
          <SearchButton value={cari} onChange={(e) => { setCari(e.target.value); setPage(0); }} placeholder="Cari Libur" />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Tahun sebelumnya">
              <IconButton aria-label="Tahun sebelumnya" onClick={() => pindahTahun(tahun - 1)}>
                <IconChevronLeft size={18} />
              </IconButton>
            </Tooltip>
            <Typography variant="subtitle1" fontWeight={600} aria-live="polite">{tahun}</Typography>
            <Tooltip title="Tahun berikutnya">
              <IconButton aria-label="Tahun berikutnya" onClick={() => pindahTahun(tahun + 1)}>
                <IconChevronRight size={18} />
              </IconButton>
            </Tooltip>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 'auto' }}>
            <AddButton
              icon={<IconPlus size={20} color="white" />}
              onClick={() => navigate(`${URL_LIBUR_NASIONAL}/tempel`)}
              disabled={kunci.terkunci}
            >
              Tempel Massal
            </AddButton>
            <AddButton
              icon={<IconPlus size={20} color="white" />}
              onClick={() => navigate(`${URL_LIBUR_NASIONAL}/tambah`)}
              disabled={kunci.terkunci}
            >
              Tambah Libur
            </AddButton>
          </Box>
        </Box>

        <LiburTable
          libur={tersaring}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={(_e, baru) => setPage(baru)}
          handleChangeRowsPerPage={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          handleEdit={(libur) => navigate(`${URL_LIBUR_NASIONAL}/edit/${libur.id}?tahun=${String(libur.tanggal).slice(0, 4)}`)}
          handleDelete={(libur) => { setSukses(''); setGalat(''); setAkanDihapus(libur); }}
          isLoading={!daftar.data && !daftar.isError}
          errorMessage={daftar.isError ? daftar.error.message : ''}
          onCobaLagi={() => daftar.refetch()}
          pesanKosong={kata ? 'Tidak ada libur yang cocok' : `Belum ada libur nasional untuk ${tahun}`}
          nonaktif={kunci.terkunci || mengirim}
        />
      </ParentCard>

      {akanDihapus ? (
        <DialogKonfirmasi
          buka
          judul="Hapus libur ini?"
          isi={`${akanDihapus.nama}, ${formatTanggal(akanDihapus.tanggal)}. ${peringatanHapus ?? 'Penghapusan berlaku di semua sekolah yang tercakup.'}`}
          tombol="Hapus"
          sibuk={mengirim}
          onKonfirmasi={() => kirim(akanDihapus.id)}
          onTutup={() => setAkanDihapus(null)}
        />
      ) : null}
    </PageContainer>
  );
};

DaftarLibur.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const LiburNasionalList = () => {
  const userId = useSelector((state) => state.user.userId);
  return <DaftarLibur key={userId} userId={userId} />;
};

export default LiburNasionalList;
