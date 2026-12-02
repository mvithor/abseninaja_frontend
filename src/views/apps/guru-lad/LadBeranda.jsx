import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconFileImport, IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AddButton from 'src/components/button-group/AddButton';
import SearchButton from 'src/components/button-group/SearchButton';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import BuatKelasDialog from 'src/apps/guru-lad/beranda/BuatKelasDialog';
import HapusKelasDialog from 'src/apps/guru-lad/beranda/HapusKelasDialog';
import KelasTable from 'src/apps/guru-lad/beranda/KelasTable';
import KelasLatihan from 'src/apps/guru-lad/beranda/KelasLatihan';
import BannerTertinggal from 'src/apps/guru-lad/beranda/BannerTertinggal';
import KartuHalaman from 'src/apps/guru-lad/komponen/KartuHalaman';
import TemaLad from 'src/apps/guru-lad/gaya/TemaLad';
import ImporBlankoDialog from 'src/apps/guru-lad/impor/ImporBlankoDialog';
import { ringkasHasilSimpan } from 'src/apps/guru-lad/impor/impor';
import { pesanKelasDihapus, pesanKelasTidakDitemukan, selisihHapus } from 'src/apps/guru-lad/beranda/hapusKelas';
import { warnaRingkasan } from 'src/apps/guru-lad/ringkasan/gayaRingkasan';
import { kelasTertinggal, pisahKelas } from 'src/apps/guru-lad/ringkasan/ringkasan';
import {
  bacaRingkasanSemuaKelas, daftarKelas, kunciLad, pesanGalat,
} from 'src/apps/guru-lad/api';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { akunSekolah, bolehBuatKelas, bolehKelolaMurid } from 'src/apps/guru-lad/izin';
import PanelSinkron, { TombolSinkron } from 'src/apps/guru-lad/sinkron/PanelSinkron';
import useSinkronAbsenin from 'src/apps/guru-lad/sinkron/useSinkronAbsenin';
import { pesanKosongKelas } from 'src/apps/guru-lad/sinkron/sinkron';

const PESAN_TIDAK_COCOK = 'Tidak ada kelas yang cocok dengan pencarian.';

const SX_TOMBOL = { width: { xs: '100%', sm: 'auto' }, maxWidth: 'none', ml: 0 };

// Teks yang dicari: nama kelas, mapel, semester, tahun ajaran, dan jenis ("kelas nyata" / "kasus a").
const teksCari = (k) => [
  k.nama_kelas,
  k.mapel,
  k.semester,
  k.tahun_ajaran,
  k.jenis === 'NYATA' ? 'kelas nyata' : `kasus ${k.kasus_kode ?? ''}`,
].join(' ').toLowerCase();

export default function LadBeranda() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const akses = useAksesLad();
  const w = warnaRingkasan(useTheme());
  const [dialog, setDialog] = useState(false);
  const [dialogImpor, setDialogImpor] = useState(false);
  // Pemberitahuan sukses di atas daftar: hasil impor blanko atau kelas yang baru dihapus.
  const [info, setInfo] = useState('');
  // Pesan hapus kelas yang memuat selisih angka dari server tidak boleh hilang sendiri sebelum terbaca.
  const [infoMenetap, setInfoMenetap] = useState(false);
  const [infoPeringatan, setInfoPeringatan] = useState('');
  // Kelas yang sedang akan dihapus (membuka dialog hapus); null = dialog tertutup.
  const [hapus, setHapus] = useState(null);
  // Keluar lalu akun lain masuk tanpa muat ulang halaman: kelas akun lama tidak boleh tertinggal di dialog akun berikutnya.
  const nomorSesi = useSyncExternalStore(penyimpanKunciHasilTidakPasti.langgan, penyimpanKunciHasilTidakPasti.sesi);
  useEffect(() => { setHapus(null); }, [nomorSesi]);
  const [cari, setCari] = useState('');
  const sinkron = useSinkronAbsenin(akses);
  // Disembunyikan hanya bila server menyebut false (28.7.1).
  const bolehBuat = bolehBuatKelas(akses.izin);
  const kelolaMurid = bolehKelolaMurid(akses.izin);

  // Satu permintaan untuk semua kelas beserta kartu angkanya (NFR-03), dan satu kejadian BUKA_BERANDA di server.
  const ringkasan = useQuery({
    queryKey: kunciLad.ringkasanSemua,
    queryFn: bacaRingkasanSemuaKelas,
    enabled: akses.boleh,
    retry: false,
  });
  // Cadangan bila ringkasan gagal dimuat (mis. server belum diperbarui): daftar kelas biasa tanpa kartu angka,
  // supaya guru tetap bisa membuka kelasnya. Kartu angkanya tampil sebagai "belum dapat dimuat", bukan 0.
  const cadangan = useQuery({
    queryKey: kunciLad.daftarKelas,
    queryFn: daftarKelas,
    enabled: akses.boleh && ringkasan.isError,
    retry: false,
  });

  // Ringkasan yang gagal dimuat ulang masih memegang daftar lamanya; cadangan yang berhasil sesudahnya lebih baru.
  const pakaiCadangan = ringkasan.isError && cadangan.dataUpdatedAt > ringkasan.dataUpdatedAt;
  const kelas = useMemo(
    () => (pakaiCadangan ? cadangan.data?.kelas : ringkasan.data?.kelas ?? cadangan.data?.kelas) ?? [],
    [pakaiCadangan, ringkasan.data, cadangan.data],
  );
  // Pada akun yang disinkron, daftar yang sudah tampil tidak diganti pemintal atau galat oleh muat ulang: kegagalannya
  // hanya diberi peringatan di atas daftar lama.
  const pertahankan = sinkron.aktif && kelas.length > 0;
  const memuat = !pertahankan && (ringkasan.isLoading || (ringkasan.isError && cadangan.isLoading));
  const gagalDaftar = ringkasan.isError && cadangan.isError;
  const galat = gagalDaftar && !pertahankan ? cadangan.error : null;
  const tanpaRingkasan = ringkasan.isError && !cadangan.isError;

  const kelasTampil = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return kata ? kelas.filter((k) => teksCari(k).includes(kata)) : kelas;
  }, [kelas, cari]);
  const { nyata, kasus } = useMemo(() => pisahKelas(kelasTampil), [kelasTampil]);
  const semuaNyata = useMemo(() => pisahKelas(kelas).nyata, [kelas]);
  // Waktu dihitung ulang tiap data baru termuat, bukan tiap render, supaya "14 hari lalu" tidak berkedip.
  const tertinggal = useMemo(() => kelasTertinggal(semuaNyata, new Date()), [semuaNyata]);

  if (akses.memuat) {
    return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={28} /></Box>;
  }
  if (!akses.boleh) {
    return (
      <PageContainer title="Analitik Pembelajaran" description="Dashboard analitik pembelajaran guru">
        <Alert severity="info">
          {akses.pesan ?? 'Fitur Analitik Pembelajaran belum tersedia untuk akun ini.'}
          {' '}Hubungi admin sekolah atau pengembang bila Bapak/Ibu seharusnya mendapat akses.
        </Alert>
      </PageContainer>
    );
  }

  const bukaKelas = (id) => navigate(`/dashboard/guru-lad/kelas/${id}`);

  // Cache milik kelas yang hilang dibuang (bukan hanya ditandai basi), supaya membuka alamat lamanya tidak
  // menampilkan ringkasan dari cache. Daftar dan ringkasan semua kelas dimuat ulang.
  const bersihkanCacheKelas = (id) => {
    qc.removeQueries({ queryKey: ['lad', 'kelas', id] });
    qc.invalidateQueries({ queryKey: kunciLad.daftarKelas });
  };
  // `rincian`: angka `dihapus` dari jawaban 200 dan pratinjau yang dilihat guru; bila berbeda, pesan memuat angka dari 200.
  const selesaiHapus = (k, rincian) => {
    setHapus(null);
    bersihkanCacheKelas(k.id);
    setInfoPeringatan('');
    setInfo(pesanKelasDihapus(k, rincian?.dihapus, rincian?.pratinjau));
    setInfoMenetap(selisihHapus(rincian?.dihapus, rincian?.pratinjau));
  };
  // 404: server tidak menemukan kelas itu. Bukan "berhasil dihapus" (bisa juga server belum diperbarui), jadi
  // pesannya netral dan daftar dimuat ulang supaya yang tampil sesuai server.
  const kelasTidakAda = (k) => {
    setHapus(null);
    bersihkanCacheKelas(k.id);
    setInfo('');
    setInfoPeringatan(pesanKelasTidakDitemukan(k));
  };

  return (
    <TemaLad>
    <PageContainer title="Kelas Saya | Analitik Pembelajaran" description="Daftar kelas dan mata pelajaran yang diampu">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start', gap: { xs: 2, md: 2.5 } }}>
        <KartuHalaman judul="Kelas Saya" tingkat="h1">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ width: { xs: '100%', sm: 250 }, maxWidth: '100%', '& input': { fontSize: 14 } }}>
              <SearchButton
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari kelas atau mapel"
                inputProps={{ 'aria-label': 'Cari kelas atau mata pelajaran' }}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, width: { xs: '100%', sm: 'auto' } }}>
              <TombolSinkron sinkron={sinkron} sx={{ width: { xs: '100%', sm: 'auto' } }} />
              {bolehBuat && (
                <>
                  <AddButton icon={<IconFileImport size={18} />} onClick={() => setDialogImpor(true)} sx={SX_TOMBOL}>
                    Impor dari Blanko
                  </AddButton>
                  <AddButton icon={<IconPlus size={20} />} onClick={() => setDialog(true)} sx={SX_TOMBOL}>
                    Tambah Kelas
                  </AddButton>
                </>
              )}
            </Box>
          </Box>

          <PanelSinkron sinkron={sinkron} onBukaKelas={bukaKelas} />

          {info && <AlertOtomatis severity="success" tombolTutup durasi={infoMenetap ? 0 : undefined} onTutup={() => setInfo('')}>{info}</AlertOtomatis>}
          {infoPeringatan && <Alert severity="warning" onClose={() => setInfoPeringatan('')}>{infoPeringatan}</Alert>}
          {galat && <Alert severity="error">{pesanGalat(galat)}</Alert>}
          {gagalDaftar && pertahankan && (
            <Alert
              severity="warning"
              action={(
                <Button
                  color="inherit"
                  onClick={() => ringkasan.refetch()}
                  disabled={ringkasan.isFetching || cadangan.isFetching}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  Coba lagi
                </Button>
              )}
            >
              {`Daftar kelas belum dapat dimuat ulang (${pesanGalat(cadangan.error, 'terjadi kesalahan').replace(/\.$/, '')}). Yang tampil adalah daftar sebelumnya.`}
            </Alert>
          )}
          {tanpaRingkasan && (
            <Alert
              severity="warning"
              action={<Button color="inherit" onClick={() => ringkasan.refetch()} disabled={ringkasan.isFetching}>Coba lagi</Button>}
            >
              {`Ringkasan kelas belum dapat dimuat (${pesanGalat(ringkasan.error, 'terjadi kesalahan')}). Daftar kelas tetap tampil tanpa angka.`}
            </Alert>
          )}

          {!galat && <BannerTertinggal daftar={tertinggal} onBuka={(id) => navigate(`/dashboard/guru-lad/kelas/${id}`, { state: { tab: 'nilai' } })} />}

          {!galat && (
            <>
              <KelasTable
                kelas={nyata}
                onBuka={bukaKelas}
                onHapus={setHapus}
                memuat={memuat}
                kelolaMurid={kelolaMurid}
                pesanKosong={cari.trim() ? PESAN_TIDAK_COCOK : pesanKosongKelas({
                  bolehBuat, sinkron: sinkron.aktif, alasan: sinkron.hasil?.alasan, memuat: sinkron.memuat,
                })}
              />
              {!memuat && nyata.length > 1 && !tanpaRingkasan && (
                <Typography sx={{ fontSize: 14, lineHeight: 1.5, color: w.sekunder, maxWidth: '80ch' }}>
                  Diurutkan dari persentase murid perlu perhatian yang tertinggi. Kelas yang angkanya belum bisa dibaca ada di bawah.
                </Typography>
              )}
            </>
          )}
        </KartuHalaman>

        {!galat && <KelasLatihan kelas={kasus} onBuka={bukaKelas} />}

        {!galat && !memuat && !tanpaRingkasan && nyata.length > 0 && (
          <Typography sx={{ fontSize: 13, color: w.sekunder, lineHeight: '20px', px: 0.5 }}>
            Angka tiap kelas dihitung server dalam satu permintaan dengan aturan yang sama seperti di halaman kelas. Persentase memakai
            jumlah murid kelas itu sebagai pembagi; kelas yang belum punya murid atau struktur tidak diberi angka 0.
          </Typography>
        )}
      </Box>

      {/* Dialog yang sedang terbuka tidak dilepas saat izin berubah, supaya pesan penolakannya terbaca. */}
      {(bolehBuat || dialog) && (
        <BuatKelasDialog
          buka={dialog}
          kelasAda={kelas}
          onTutup={() => setDialog(false)}
          onSukses={(hasil) => {
            setDialog(false);
            qc.invalidateQueries({ queryKey: kunciLad.daftarKelas });
            if (hasil?.kelas?.id) navigate(`/dashboard/guru-lad/kelas/${hasil.kelas.id}`);
          }}
        />
      )}

      <HapusKelasDialog
        kelas={hapus}
        akunSekolah={akunSekolah(akses.izin)}
        onTutup={() => setHapus(null)}
        onSelesai={selesaiHapus}
        onTidakAda={kelasTidakAda}
        onMuatUlang={() => qc.invalidateQueries({ queryKey: kunciLad.daftarKelas })}
      />

      {(bolehBuat || dialogImpor) && (
        <ImporBlankoDialog
          buka={dialogImpor}
          onTutup={() => setDialogImpor(false)}
          onSukses={(hasil) => {
            setDialogImpor(false);
            qc.invalidateQueries({ queryKey: kunciLad.daftarKelas });
            if (hasil?.kelas?.length === 1) navigate(`/dashboard/guru-lad/kelas/${hasil.kelas[0].id}`);
            else { setInfo(ringkasHasilSimpan(hasil)); setInfoMenetap(false); }
          }}
        />
      )}
    </PageContainer>
    </TemaLad>
  );
}
