import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button } from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { bacaSambungan, sambungKelas, kunciLad } from '../api';
import { tanggalPanjang } from '../kehadiran/kehadiran';
import DialogSambungan from './DialogSambungan';
import {
  catatanSambung, kelasTerputus, kunciSambungan, opsiSambungan, penandaSah, persetujuanBertahan, prosesSambung, teksBerhasil,
  teksGalatBaca,
} from './sambungan';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

const SUDAH_TERSAMBUNG = 'Menurut server, kelas ini sudah tersambung. Data kelas dimuat ulang.';

/**
 * Keterangan kelas yang terputus dari Abseninaja dan persetujuan menyambungnya lagi (28.5). Dipasang per kelas
 * (`key={kelasId}`) pada setiap kelas dari Abseninaja, supaya pesan hasilnya bertahan sesudah data kelas dimuat ulang.
 */
export default function SambunganKelas({
  kelasId, kelas, siswa, onBerubah,
}) {
  const qc = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const terputus = kelasTerputus(kelas);
  const kueri = useQuery({ ...opsiSambungan({ userId, kelasId, baca: bacaSambungan }), enabled: terputus });
  const [dibuka, setDibuka] = useState(false);
  // Persetujuan disimpan sebagai penanda yang dicentang: perbedaan yang berganti otomatis belum disetujui.
  const [setujuUntuk, setSetujuUntuk] = useState(null);
  const [proses, setProses] = useState(null);
  const [catatan, setCatatan] = useState(null);
  const [hasil, setHasil] = useState(null);
  // Persetujuan yang hasilnya belum pasti: belum ada keterangan apakah server sudah menjalankannya.
  const [belumPasti, setBelumPasti] = useState(false);
  const berjalan = useRef(null);

  // Meninggalkan kelas menghentikan jeda dan pengiriman ulang.
  useEffect(() => () => berjalan.current?.abort(), []);

  const data = terputus ? kueri.data : undefined;
  const penanda = data?.bisa_disambung ? penandaSah(data) : null;
  const setuju = penanda !== null && setujuUntuk === penanda;
  const sudahTersambung = data?.tersambung === true;

  const nyatakanTersambung = () => {
    setDibuka(false);
    setSetujuUntuk(null);
    setCatatan(null);
    setBelumPasti(false);
    setHasil({ severity: 'info', teks: SUDAH_TERSAMBUNG });
  };

  useEffect(() => {
    if (!sudahTersambung) return;
    nyatakanTersambung();
    onBerubah();
    // Sekali per jawaban GET; `onBerubah` fungsi baru tiap render induk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sudahTersambung, kueri.dataUpdatedAt]);

  // Data kelas yang dimuat ulang dapat tiba lebih dulu daripada GET sambungan, yang lalu dimatikan. Tanpa ini layar
  // persetujuan hilang tanpa memberi tahu nasib persetujuan yang belum pasti.
  useEffect(() => {
    if (belumPasti && !terputus) nyatakanTersambung();
  }, [belumPasti, terputus]);

  const kunci = () => ({ queryKey: kunciSambungan(userId, kelasId), exact: true });

  const setujui = async () => {
    if (berjalan.current || !setuju || kueri.isFetching) return;
    const pembatal = new AbortController();
    berjalan.current = pembatal;
    const awal = sesi();
    setProses({ tunggu: null });
    setCatatan(null);
    setHasil(null);
    setBelumPasti(false);
    const akhir = await prosesSambung({
      penanda,
      kirim: (badan) => { setProses({ tunggu: null }); return sambungKelas(kelasId, badan); },
      signal: pembatal.signal,
      masihSah: () => sesi() === awal,
      onTunggu: (tunggu) => setProses({ tunggu }),
    });
    berjalan.current = null;
    setProses(null);
    if (akhir.jenis === 'diabaikan') return;
    if (akhir.jenis === 'berhasil') {
      setDibuka(false);
      setSetujuUntuk(null);
      setHasil({ severity: 'success', teks: teksBerhasil(akhir.jawaban) });
      qc.removeQueries(kunci());
      onBerubah();
      return;
    }
    setCatatan(catatanSambung(akhir));
    if (persetujuanBertahan(akhir.jenis)) return;
    setSetujuUntuk(null);
    // Perbedaan lama dibuang dan dibaca lagi; sebelum terbaca, persetujuan tidak ditawarkan.
    qc.resetQueries(kunci());
    if (akhir.jenis === 'tidakPasti') setBelumPasti(true);
    if (akhir.jenis === 'tidakPasti' || akhir.jenis === 'hilang') onBerubah();
    if (akhir.jenis === 'ditolak') qc.invalidateQueries({ queryKey: kunciLad.akses });
  };

  const buka = () => {
    setSetujuUntuk(null);
    setCatatan(null);
    setDibuka(true);
    kueri.refetch();
  };
  const tutup = () => {
    if (berjalan.current) return;
    setDibuka(false);
    setSetujuUntuk(null);
    setCatatan(null);
  };

  const galatBaca = terputus && kueri.error && !kueri.isFetching ? teksGalatBaca(kueri.error) : null;
  const sejak = terputus ? tanggalPanjang(String(kelas.sambungan.lepas_pada).slice(0, 10)) : '';
  let keadaan = ' Memeriksa apakah kelas dapat disambung kembali.';
  if (galatBaca) keadaan = ` Perbedaan dengan Abseninaja belum dapat dibaca. ${galatBaca}`;
  else if (data?.bisa_disambung) keadaan = ' Kelas dapat disambung kembali sesudah perbedaannya disetujui.';
  else if (data && !sudahTersambung) keadaan = ' Belum dapat disambung kembali: penugasan mengajar kelas ini belum kembali di Abseninaja.';
  let aksi;
  if (galatBaca) {
    aksi = <Button color="inherit" onClick={() => kueri.refetch()} sx={{ whiteSpace: 'nowrap' }}>Coba lagi</Button>;
  }

  if (!terputus && !hasil) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {hasil && (
        <AlertOtomatis severity={hasil.severity} durasi={0} tombolTutup onTutup={() => setHasil(null)}>{hasil.teks}</AlertOtomatis>
      )}
      {terputus && (
        <>
          <Alert severity="warning" action={aksi}>
            {`Kelas ini terputus dari Abseninaja sejak ${sejak}, jadi isinya tidak lagi diperbarui dari sana.${keadaan}`}
          </Alert>
          {data?.bisa_disambung && !galatBaca && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="contained" onClick={buka} sx={{ minHeight: 40, textTransform: 'none', width: { xs: '100%', sm: 'auto' } }}>
                Periksa perbedaan dan sambungkan
              </Button>
            </Box>
          )}
          <DialogSambungan
            buka={dibuka}
            kelas={kelas}
            siswa={siswa}
            pratinjau={data ?? null}
            memuat={Boolean(kueri.isFetching)}
            galatBaca={galatBaca}
            setuju={setuju}
            proses={proses}
            catatan={catatan}
            onCentang={(nilai) => setSetujuUntuk(nilai ? penanda : null)}
            onSetuju={setujui}
            onBatalkan={() => berjalan.current?.abort()}
            onTutup={tutup}
            onCobaLagi={() => kueri.refetch()}
            onTutupCatatan={() => setCatatan(null)}
          />
        </>
      )}
    </Box>
  );
}

SambunganKelas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  siswa: PropTypes.array.isRequired,
  onBerubah: PropTypes.func.isRequired,
};
