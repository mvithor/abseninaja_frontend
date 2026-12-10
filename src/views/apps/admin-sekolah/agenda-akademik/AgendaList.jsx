// Susunannya meniru HariList; pindah bulan meniru navigasi tanggal JurnalHarianPage.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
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
  ambilAgenda, ambilKalender, kirimAgenda, kunciAgendaAdmin, kunciKalenderAdmin, ulangiMuat,
} from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  formatTanggal, geserBulan, hariIniDiZona, labelBulan, liburNasionalDariKalender, menyentuhLampau, rentangBulan,
  susunHasil, teksPeringatanPola, urutkanTanggal,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { URL_AGENDA, URL_HARI, namaKunciAgenda } from 'src/apps/agenda-akademik/rute';
import AgendaTable from 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';

export const DaftarAgenda = ({ userId }) => {
  const navigate = useNavigate();
  // Halaman tambah dan edit menitipkan hasilnya lewat state rute.
  const titipan = useLocation().state;
  const hariIni = hariIniDiZona(useSchoolTimezone());
  const bulanIni = hariIni.slice(0, 7);
  const [bulan, setBulan] = useState(titipan?.bulan ?? bulanIni);
  const [cari, setCari] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [hasil, setHasil] = useState(titipan?.hasil ?? null);
  const [galat, setGalat] = useState(titipan?.galat ?? '');
  const [akanDihapus, setAkanDihapus] = useState(null);
  const [menungguAlasan, setMenungguAlasan] = useState(null);
  const namaBulan = labelBulan(bulan);

  const daftar = useQuery({
    queryKey: kunciAgendaAdmin(userId, bulan),
    queryFn: () => ambilAgenda(axiosInstance, rentangBulan(bulan)),
    retry: ulangiMuat,
  });
  const kalender = useQuery({
    queryKey: kunciKalenderAdmin(userId, bulan),
    queryFn: () => ambilKalender(axiosInstance, rentangBulan(bulan)),
    retry: ulangiMuat,
  });

  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciAgenda(userId),
    daftarKunciKueri: [kunciAgendaAdmin(userId), kunciKalenderAdmin(userId)],
    mutationFn: (permintaan) => kirimAgenda(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => {
      setAkanDihapus(null);
      setMenungguAlasan(null);
      setHasil(susunHasil(jawaban, permintaan.aksi));
    },
    onGagal: (info, permintaan) => {
      setAkanDihapus(null);
      if (info.mintaKonfirmasiLampau && !permintaan.alasan) {
        setMenungguAlasan(permintaan);
        return;
      }
      setMenungguAlasan(null);
      // Hasil belum pasti ditampilkan panel kunci.
      if (!info.hasilTidakPasti) setGalat(info.pesan);
    },
  });

  const mintaHapus = (agenda) => {
    setHasil(null);
    setGalat('');
    if (menyentuhLampau(hariIni, agenda)) setMenungguAlasan({ aksi: 'hapus', id: agenda.id });
    else setAkanDihapus(agenda);
  };

  const pindahBulan = (tujuan) => {
    setBulan(tujuan);
    setPage(0);
  };

  const kata = cari.trim().toLowerCase();
  const tersaring = urutkanTanggal(daftar.data ?? []).filter((a) => String(a.judul).toLowerCase().includes(kata));
  const peringatanPola = teksPeringatanPola(kalender.data?.peringatan);
  const liburNasional = liburNasionalDariKalender(kalender.data?.hari);

  return (
    <PageContainer title="Agenda Akademik" description="Agenda Akademik">
      <ParentCard title="Agenda Akademik">
        <Alerts error={galat} />
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="daftar agenda"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={mengirim}
          sx={{ mb: 2 }}
        />
        {/* Menetap sampai ditutup: ringkasan dampak perlu sempat dibaca. */}
        {hasil ? (
          <Alert severity={hasil.dampak?.adaCatatan ? 'warning' : 'success'} onClose={() => setHasil(null)} sx={{ mb: 2 }}>
            {hasil.dampak ? `${hasil.pesan} ${hasil.dampak.teks}` : hasil.pesan}
          </Alert>
        ) : null}
        {peringatanPola ? (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" component={Link} to={URL_HARI}>Buka Menu Hari</Button>}
          >
            {peringatanPola}
          </Alert>
        ) : null}
        {kalender.isError && !daftar.isError ? (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => kalender.refetch()}>Coba lagi</Button>}
          >
            Libur nasional dan pemeriksaan pola mingguan belum dapat dimuat.
          </Alert>
        ) : null}

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
          <SearchButton
            value={cari}
            onChange={(e) => { setCari(e.target.value); setPage(0); }}
            placeholder="Cari Agenda"
          />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Bulan sebelumnya">
              <IconButton aria-label="Bulan sebelumnya" onClick={() => pindahBulan(geserBulan(bulan, -1))}>
                <IconChevronLeft size={18} />
              </IconButton>
            </Tooltip>
            <Typography variant="subtitle1" fontWeight={600} aria-live="polite" sx={{ minWidth: 140, textAlign: 'center' }}>
              {namaBulan}
            </Typography>
            <Tooltip title="Bulan berikutnya">
              <IconButton aria-label="Bulan berikutnya" onClick={() => pindahBulan(geserBulan(bulan, 1))}>
                <IconChevronRight size={18} />
              </IconButton>
            </Tooltip>
            {bulan === bulanIni ? null : <Button size="small" onClick={() => pindahBulan(bulanIni)}>Bulan ini</Button>}
          </Box>
          <AddButton
            icon={<IconPlus size={20} color="white" />}
            onClick={() => navigate(`${URL_AGENDA}/tambah`)}
            disabled={kunci.terkunci}
          >
            Tambah Agenda
          </AddButton>
        </Box>

        {liburNasional.length > 0 ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            {`Libur nasional ${namaBulan}: `
              + `${liburNasional.map((l) => `${formatTanggal(l.tanggal)} (${l.judul ?? 'Libur nasional'})`).join('; ')}. `
              + 'Bila sekolah tetap masuk, tambah agenda berjenis "Tetap masuk pada hari libur".'}
          </Alert>
        ) : null}

        <AgendaTable
          agenda={tersaring}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={(_e, baru) => setPage(baru)}
          handleChangeRowsPerPage={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          handleEdit={(id) => navigate(`${URL_AGENDA}/edit/${id}`)}
          handleDelete={mintaHapus}
          isLoading={!daftar.data && !daftar.isError}
          errorMessage={daftar.isError ? daftar.error.message : ''}
          onCobaLagi={() => daftar.refetch()}
          pesanKosong={kata ? 'Tidak ada agenda yang cocok' : `Belum ada agenda pada ${namaBulan}`}
          nonaktif={kunci.terkunci || mengirim}
        />
      </ParentCard>

      {akanDihapus ? (
        <DialogKonfirmasi
          buka
          judul="Hapus agenda ini?"
          isi={`${akanDihapus.judul}. Sesudah dihapus, tanggalnya kembali mengikuti pola mingguan dan libur nasional.`}
          tombol="Hapus"
          sibuk={mengirim}
          onKonfirmasi={() => kirim({ aksi: 'hapus', id: akanDihapus.id })}
          onTutup={() => setAkanDihapus(null)}
        />
      ) : null}

      {menungguAlasan ? (
        <DialogAlasanLampau
          hapus
          sibuk={mengirim}
          onKonfirmasi={(alasan) => kirim({ ...menungguAlasan, alasan })}
          onTutup={() => setMenungguAlasan(null)}
        />
      ) : null}
    </PageContainer>
  );
};

DaftarAgenda.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const AgendaList = () => {
  const userId = useSelector((state) => state.user.userId);
  // Akun berganti tanpa muat ulang halaman: seluruh keadaan halaman dibuang.
  return <DaftarAgenda key={userId} userId={userId} />;
};

export default AgendaList;
