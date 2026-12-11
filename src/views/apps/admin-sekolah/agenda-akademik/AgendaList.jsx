// Susunannya meniru HariList; pindah bulan meniru navigasi tanggal JurnalHarianPage.
// Dua tampilan atas data yang sama: Bulan (kalender, tambah dan ubah lewat dialog) dan Tabel (halaman form).
import { useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Typography } from '@mui/material';
import { IconPlus } from '@tabler/icons-react';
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
import DialogAgenda from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgenda';
import DialogDetailKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogDetailKalender';
import IkonStatus from 'src/apps/admin-sekolah/agenda-akademik/Kalender/IkonStatus';
import KalenderAgenda from 'src/apps/admin-sekolah/agenda-akademik/Kalender/KalenderAgenda';
import LegendaKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/LegendaKalender';
import ToolbarKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/ToolbarKalender';
import {
  petaSel, rentangKisi, saringBatang, susunBatang,
} from 'src/apps/admin-sekolah/agenda-akademik/Kalender/susunKalender';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import { bacaTampilan, simpanTampilan, terimaTampilan } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/tampilan';

export const DaftarAgenda = ({ userId }) => {
  const navigate = useNavigate();
  // Halaman tambah dan edit menitipkan hasilnya lewat state rute.
  const titipan = useLocation().state;
  const hariIni = hariIniDiZona(useSchoolTimezone());
  const bulanIni = hariIni.slice(0, 7);
  const [tampilan, setTampilan] = useState(() => bacaTampilan());
  const [bulan, setBulan] = useState(titipan?.bulan ?? bulanIni);
  const [cari, setCari] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [hasil, setHasil] = useState(titipan?.hasil ?? null);
  const [galat, setGalat] = useState(titipan?.galat ?? '');
  const [akanDihapus, setAkanDihapus] = useState(null);
  const [menungguAlasan, setMenungguAlasan] = useState(null);
  // Dialog kalender: { jenis: 'agenda', agenda, awal } untuk Tambah atau Ubah, { jenis: 'detail', batang } hanya baca.
  const [dialog, setDialog] = useState(null);
  // Elemen pemicu dialog (tombol atau batang); fokus dikembalikan ke sana sesudah simpan berhasil.
  const pemicu = useRef(null);
  const namaBulan = labelBulan(bulan);
  const tampilanBulan = tampilan === 'bulan';

  // Tampilan Bulan meminta seluruh kisi (paling banyak 42 hari), tampilan Tabel hanya bulannya. Dua panggilan
  // per rentang, tidak per sel atau per agenda. Kunci berawalan sama agar penyegaran sesudah simpan mengenai keduanya.
  const rentang = tampilanBulan ? rentangKisi(bulan) : rentangBulan(bulan);
  const sisaKunci = tampilanBulan ? [bulan, 'kisi'] : [bulan];
  const daftar = useQuery({
    queryKey: kunciAgendaAdmin(userId, ...sisaKunci),
    queryFn: () => ambilAgenda(axiosInstance, rentang),
    retry: ulangiMuat,
  });
  const kalender = useQuery({
    queryKey: kunciKalenderAdmin(userId, ...sisaKunci),
    queryFn: () => ambilKalender(axiosInstance, rentang),
    retry: ulangiMuat,
  });

  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciAgenda(userId),
    daftarKunciKueri: [kunciAgendaAdmin(userId), kunciKalenderAdmin(userId)],
    mutationFn: (permintaan) => kirimAgenda(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => {
      setAkanDihapus(null);
      setMenungguAlasan(null);
      setDialog(null);
      setHasil(susunHasil(jawaban, permintaan.aksi));
      // Dialog agenda dan dialog alasan lampau tertutup bersamaan; tanpa ini fokus jatuh ke body.
      const kembali = pemicu.current;
      pemicu.current = null;
      if (kembali) setTimeout(() => pulihkanFokus(kembali), 0);
      // Agenda baru atau yang dipindah ke luar kisi dicari di bulan mulainya, seperti halaman form.
      if (tampilanBulan && permintaan.aksi !== 'hapus') {
        const { dari, sampai } = rentangKisi(bulan);
        const { tanggal_mulai: mulai, tanggal_selesai: selesai } = permintaan.badan;
        if (mulai > sampai || selesai < dari) setBulan(mulai.slice(0, 7));
      }
    },
    onGagal: (info, permintaan) => {
      setAkanDihapus(null);
      if (info.mintaKonfirmasiLampau && !permintaan.alasan) {
        setMenungguAlasan(permintaan);
        return;
      }
      setMenungguAlasan(null);
      // Hasil belum pasti ditampilkan panel kunci; daftar yang usang dimuat ulang. Keduanya menutup dialog.
      if (info.hasilTidakPasti || info.usang) setDialog(null);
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

  const gantiTampilan = (pilihan) => {
    const nilai = terimaTampilan(pilihan);
    if (!nilai) return;
    setTampilan(nilai);
    simpanTampilan(nilai);
    setPage(0);
  };

  const catatPemicu = () => {
    const el = pemicuYangDicatat(typeof document === 'undefined' ? null : document.activeElement);
    if (el) pemicu.current = el;
  };
  const bukaDialogAgenda = (agenda, awal) => {
    if (kunci.terkunci || mengirim) return;
    catatPemicu();
    setHasil(null);
    setGalat('');
    setDialog({ jenis: 'agenda', agenda, awal });
  };
  const bukaTambah = (awal) => bukaDialogAgenda(null, awal);
  const bukaBatang = (batang) => {
    if (kunci.terkunci || mengirim) return;
    catatPemicu();
    if (batang.terkunci) setDialog({ jenis: 'detail', batang });
    else bukaDialogAgenda(batang.agenda, null);
  };
  const bukaTetapMasuk = (tanggal) => {
    setDialog(null);
    bukaDialogAgenda(null, { jenis: 'TETAP_MASUK', tanggal_mulai: tanggal, tanggal_selesai: tanggal });
  };
  // Tombol Tambah Agenda: dialog di tampilan Bulan (tanggal awal hari ini atau awal bulan), halaman form di Tabel.
  const tambahDariTombol = () => {
    if (!tampilanBulan) {
      navigate(`${URL_AGENDA}/tambah`);
      return;
    }
    const awal = hariIni.startsWith(bulan) ? hariIni : `${bulan}-01`;
    bukaTambah({ tanggal_mulai: awal, tanggal_selesai: awal });
  };

  // Bila kalender ikut gagal, banner galatnya tersembunyi di balik layar galat agenda; muat ulang keduanya.
  const muatUlangDaftar = () => {
    daftar.refetch();
    if (kalender.isError) kalender.refetch();
  };

  const simpanDariDialog = (permintaan) => {
    setGalat('');
    if (menyentuhLampau(hariIni, dialog?.agenda, permintaan.badan)) setMenungguAlasan(permintaan);
    else kirim(permintaan);
  };

  const kata = cari.trim().toLowerCase();
  const tersaring = urutkanTanggal(daftar.data ?? []).filter((a) => String(a.judul).toLowerCase().includes(kata));
  const peringatanPola = teksPeringatanPola(kalender.data?.peringatan);
  const liburNasional = liburNasionalDariKalender(kalender.data?.hari);

  const semuaBatang = useMemo(
    () => susunBatang({ agenda: daftar.data, hari: kalender.data?.hari }),
    [daftar.data, kalender.data],
  );
  const batang = useMemo(() => saringBatang(semuaBatang, cari), [semuaBatang, cari]);
  const sel = useMemo(() => petaSel(kalender.data?.hari), [kalender.data]);
  const memuatKalender = (!daftar.data && !daftar.isError) || (!kalender.data && !kalender.isError);

  return (
    <PageContainer title="Agenda Akademik" description="Agenda Akademik">
      <ParentCard title="Agenda Akademik">
        {/* Galat simpan dari dialog ditampilkan di dalam dialog, bukan di balik lapisan gelapnya. */}
        <Alerts error={dialog ? '' : galat} />
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="daftar agenda"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={mengirim}
          sx={{ mb: 2 }}
        />
        {/* Menetap sampai ditutup: ringkasan dampak perlu sempat dibaca. */}
        {hasil ? (
          <Alert
            variant="standard"
            severity={hasil.dampak?.adaCatatan ? 'warning' : 'success'}
            onClose={() => setHasil(null)}
            sx={{ mb: 2 }}
          >
            {hasil.dampak ? `${hasil.pesan} ${hasil.dampak.teks}` : hasil.pesan}
          </Alert>
        ) : null}
        {peringatanPola ? (
          <Alert
            variant="standard"
            severity="warning"
            icon={<IkonStatus nama="IconAlertTriangle" warna="warning" ukuran={20} />}
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" component={Link} to={URL_HARI}>Buka Menu Hari</Button>}
          >
            {peringatanPola}
          </Alert>
        ) : null}
        {kalender.isError && !daftar.isError ? (
          <Alert
            variant="standard"
            severity="warning"
            icon={<IkonStatus nama="IconAlertTriangle" warna="warning" ukuran={20} />}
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
          <AddButton
            icon={<IconPlus size={20} color="white" />}
            onClick={tambahDariTombol}
            disabled={kunci.terkunci || mengirim}
          >
            Tambah Agenda
          </AddButton>
        </Box>

        <ToolbarKalender
          label={namaBulan}
          tampilan={tampilan}
          onTampilan={gantiTampilan}
          onSebelumnya={() => pindahBulan(geserBulan(bulan, -1))}
          onBerikutnya={() => pindahBulan(geserBulan(bulan, 1))}
          onHariIni={() => pindahBulan(bulanIni)}
        />

        {tampilanBulan ? (
          <>
            <KalenderAgenda
              bulan={bulan}
              batang={batang}
              sel={sel}
              hariIni={hariIni}
              memuat={memuatKalender && !daftar.isError}
              galat={daftar.isError ? daftar.error.message : ''}
              terkunci={kunci.terkunci}
              teksPola={peringatanPola ?? undefined}
              onCobaLagi={muatUlangDaftar}
              onTambah={bukaTambah}
              onPilihBatang={bukaBatang}
            />
            <LegendaKalender />
            {daftar.data && daftar.data.length === 0 && !kata ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {`Belum ada agenda pada ${namaBulan}.`}
              </Typography>
            ) : null}
            {kata && daftar.data && batang.length === 0 ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                Tidak ada agenda yang cocok.
              </Typography>
            ) : null}
          </>
        ) : (
          <>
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
              onCobaLagi={muatUlangDaftar}
              pesanKosong={kata ? 'Tidak ada agenda yang cocok' : `Belum ada agenda pada ${namaBulan}`}
              nonaktif={kunci.terkunci || mengirim}
            />
          </>
        )}
      </ParentCard>

      {dialog?.jenis === 'agenda' ? (
        <DialogAgenda
          agenda={dialog.agenda}
          awal={dialog.awal}
          mengirim={mengirim}
          terkunci={kunci.terkunci}
          galat={galat}
          onSimpan={simpanDariDialog}
          onHapus={(agenda) => { setDialog(null); mintaHapus(agenda); }}
          // Galat simpan milik dialog; dikosongkan agar tidak muncul di halaman sesudah Batal atau Escape.
          onTutup={() => { setDialog(null); setGalat(''); pemicu.current = null; }}
        />
      ) : null}

      {dialog?.jenis === 'detail' ? (
        <DialogDetailKalender
          batang={dialog.batang}
          nonaktif={kunci.terkunci || mengirim}
          onTetapMasuk={bukaTetapMasuk}
          onTutup={() => { setDialog(null); pemicu.current = null; }}
        />
      ) : null}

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
          hapus={menungguAlasan.aksi === 'hapus'}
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
