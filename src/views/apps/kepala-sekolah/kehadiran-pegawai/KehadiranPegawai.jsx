// Kepala sekolah: "Kehadiran Pegawai". Satu panggilan rekap per tanggal (tanpa panggilan per pegawai); riwayat hanya
// dibuka eksplisit untuk SATU pegawai. Saringan dan pencarian bekerja di sisi klien atas data yang sudah dimuat.
// Data kehadiran tidak masuk URL, penyimpanan peramban, atau log, dan cache-nya dibuang saat layar ditinggalkan.
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, MenuItem, Typography } from '@mui/material';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import RingkasanPegawai from 'src/apps/kepala-sekolah/RingkasanPegawai';
import { geserTanggal } from 'src/apps/admin-sekolah/sesi/aturan';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kh.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/kg-tabel.css';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import { ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { adalahYMD } from 'src/apps/agenda-akademik/aturanAgenda';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import { opsiRekap } from 'src/apps/presensi-pegawai/kueriPresensi';
import { pilihLabelJabatanKepalaKecil } from 'src/utils/sekolahSesi';
import {
  PESAN_FITUR_MATI, STATUS_PRESENSI, daftarKategori, formatTanggal, hariIniDiZona, jamDiZona, labelStatus, saringRekap,
} from 'src/apps/presensi-pegawai/aturanPresensi';
import KartuPresensi from 'src/apps/presensi-pegawai/KartuPresensi';
import CatatanPemantauan from 'src/apps/presensi-pegawai/CatatanPemantauan';
import { PanelGalat, PanelMemuat } from 'src/apps/presensi-pegawai/PanelKeadaan';
import BarisRekap, { KepalaKolomRekap } from 'src/apps/presensi-pegawai/kepala/BarisRekap';
import DialogKoreksi from 'src/apps/presensi-pegawai/kepala/DialogKoreksi';
import DialogRiwayatPegawai from 'src/apps/presensi-pegawai/kepala/DialogRiwayatPegawai';

const KehadiranPegawai = () => {
  const userId = useSelector((state) => state.user.userId);
  const jabatanKecil = useSelector(pilihLabelJabatanKepalaKecil);
  const zonaToken = useSchoolTimezone();
  const queryClient = useQueryClient();
  const keluar = useLogout();
  const hariIni = hariIniDiZona(zonaToken);
  const [tanggal, setTanggal] = useState(hariIni);
  // Isian pemilih terpisah dari tanggal yang dimuat: ketikan yang belum lengkap tidak memicu panggilan dan tidak tergusur.
  const [isianTanggal, setIsianTanggal] = useState(hariIni);
  const [kategori, setKategori] = useState('');
  const [status, setStatus] = useState('');
  const [cari, setCari] = useState('');
  const [riwayat, setRiwayat] = useState(null); // baris pegawai
  const [koreksi, setKoreksi] = useState(null); // { baris, awal, kunci }
  const [pengumuman, setPengumuman] = useState('');
  const pemicu = useRef(null);
  const nomorKoreksi = useRef(0);

  const kueri = useQuery({ ...opsiRekap(axiosInstance, userId, tanggal), enabled: adalahYMD(tanggal) });
  const zona = kueri.data?.zona || zonaToken;

  // Kehadiran pegawai tidak boleh bertahan di cache sesudah layar ditinggalkan.
  useEffect(() => () => {
    queryClient.removeQueries({ queryKey: ['kehadiran-pegawai', userId] });
  }, [queryClient, userId]);

  const catatPemicu = (elemen) => { pemicu.current = pemicu.current ?? pemicuYangDicatat(elemen); };
  const kembaliKePemicu = () => {
    const kembali = pemicu.current;
    pemicu.current = null;
    if (kembali) setTimeout(() => pulihkanFokus(kembali), 0);
  };

  const bukaKoreksi = (baris, awal, elemen) => {
    catatPemicu(elemen);
    nomorKoreksi.current += 1;
    setKoreksi({ baris, awal, kunci: nomorKoreksi.current });
  };

  const daftar = kueri.data?.daftar ?? [];
  const tersaring = saringRekap(daftar, { kategori, status, cari });
  const semuaLibur = daftar.length > 0 && daftar.every((b) => b.status === 'LIBUR');
  /** Tombol panah: tidak melewati hari ini. Isian pemilih ikut disamakan. */
  const pindah = (arah) => {
    const baru = geserTanggal(tanggal, arah);
    if (baru > hariIni) return;
    setTanggal(baru);
    setIsianTanggal(baru);
  };

  let isi;
  if (kueri.isPending && adalahYMD(tanggal)) {
    isi = <PanelMemuat teks="Memuat rekap kehadiran..." />;
  } else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={keluar}
      />
    );
  } else if (kueri.data) {
    isi = (
      <>
        <RingkasanPegawai ringkasan={kueri.data.ringkasan} tanggal={tanggal} libur={semuaLibur} status={status} onStatus={setStatus} />

        <section className="kt" style={{ marginTop: 16 }} aria-label="Daftar kehadiran pegawai">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' }, columnGap: 2, mb: 1 }}>
          <Box>
            <CustomFormLabel htmlFor="cari-pegawai" sx={{ mt: 1 }}>Cari nama</CustomFormLabel>
            <CustomTextField id="cari-pegawai" fullWidth value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Ketik nama pegawai" autoComplete="off" />
          </Box>
          <Box>
            <CustomFormLabel htmlFor="saring-kategori" sx={{ mt: 1 }}>Kategori</CustomFormLabel>
            <CustomTextField id="saring-kategori" select slotProps={{ select: { displayEmpty: true } }} fullWidth value={kategori} onChange={(e) => setKategori(e.target.value)}>
              <MenuItem value="">Semua kategori</MenuItem>
              {daftarKategori(daftar).map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
            </CustomTextField>
          </Box>
          <Box>
            <CustomFormLabel htmlFor="saring-status" sx={{ mt: 1 }}>Status</CustomFormLabel>
            <CustomTextField id="saring-status" select slotProps={{ select: { displayEmpty: true } }} fullWidth value={status} onChange={(e) => setStatus(e.target.value)}>
              <MenuItem value="">Semua status</MenuItem>
              <MenuItem value="MASUK">Hadir, termasuk terlambat</MenuItem>
              {STATUS_PRESENSI.map((s) => <MenuItem key={s} value={s}>{labelStatus(s)}</MenuItem>)}
            </CustomTextField>
          </Box>
        </Box>

        <Typography variant="body2" color="text.secondary" role="status" aria-live="polite" sx={{ mb: 1 }}>
          {tersaring.length} dari {daftar.length} pegawai ditampilkan.
        </Typography>
        {tersaring.length === 0 ? (
          <KartuPresensi component="div">
            <Typography variant="body2" color="text.secondary">
              {daftar.length === 0 ? 'Belum ada pegawai aktif untuk tanggal ini.' : 'Tidak ada pegawai yang cocok dengan saringan.'}
            </Typography>
          </KartuPresensi>
        ) : (
          <>
            <KepalaKolomRekap />
            <Box component="ul" aria-label="Kehadiran pegawai" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
              {tersaring.map((baris) => (
                <BarisRekap
                  key={baris.pegawai_id}
                  baris={baris}
                  zona={zona}
                  onRiwayat={(b, elemen) => { catatPemicu(elemen); setRiwayat(b); }}
                  onKoreksi={(b, elemen) => bukaKoreksi(b, {
                    tanggal, masuk: jamDiZona(b.masuk_at, zona) ?? '', pulang: jamDiZona(b.pulang_at, zona) ?? '',
                  }, elemen)}
                />
              ))}
            </Box>
          </>
        )}
        </section>
      </>
    );
  }

  return (
    <HalamanKepsek judul="Kehadiran Pegawai" keterangan={`Rekap kehadiran pegawai untuk ${jabatanKecil}`} kelas="kg-hal">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Kehadiran Pegawai</h1>
            <CatatanPemantauan sx={{ mt: 1 }} />
          </div>
          <div className="kx-acts">
            <div className="pg-nav">
              <button type="button" className="ib" aria-label="Hari sebelumnya" onClick={() => pindah(-1)}><Ikon nama="chev" s={18} className="pg-kiri" /></button>
              <IsianTanggalString
                id="tanggal-rekap"
                nilai={isianTanggal}
                onChange={(nilai) => {
                  setIsianTanggal(nilai);
                  if (adalahYMD(nilai) && nilai <= hariIni) setTanggal(nilai);
                }}
                maxDate={ymdKeTanggal(hariIni)}
              />
              <button type="button" className="ib" aria-label="Hari berikutnya" disabled={tanggal >= hariIni} onClick={() => pindah(1)}><Ikon nama="right" s={18} /></button>
            </div>
            <p className="kx-sb" style={{ margin: 0 }}>{adalahYMD(tanggal) ? formatTanggal(tanggal) : ''}</p>
          </div>
        </div>

        <Box aria-busy={kueri.isFetching}>{isi}</Box>
        <Box role="status" aria-live="polite">
          {pengumuman && <Alert severity="success" onClose={() => setPengumuman('')}>{pengumuman}</Alert>}
        </Box>
      </div>

      {riwayat && (
        <DialogRiwayatPegawai
          buka
          userId={userId}
          pegawai={riwayat}
          zona={zona}
          onTutup={() => { setRiwayat(null); kembaliKePemicu(); }}
          onKoreksi={(awal, elemen) => bukaKoreksi(riwayat, awal, elemen)}
          onMasukUlang={keluar}
        />
      )}
      {koreksi && (
        <DialogKoreksi
          key={koreksi.kunci}
          buka
          nama={koreksi.baris.nama}
          pegawaiId={koreksi.baris.pegawai_id}
          zona={zona}
          awal={koreksi.awal}
          onTutup={() => { setKoreksi(null); if (!riwayat) kembaliKePemicu(); }}
          onBerhasil={() => {
            setPengumuman(`Koreksi untuk ${koreksi.baris.nama} tersimpan dan pegawai diberi tahu.`);
            setKoreksi(null);
            // Bila dibuka dari dialog riwayat, fokus kembali ke dialog itu (dikelola MUI), bukan ke baris di belakangnya.
            if (!riwayat) kembaliKePemicu();
          }}
        />
      )}
    </HalamanKepsek>
  );
};

export default KehadiranPegawai;
