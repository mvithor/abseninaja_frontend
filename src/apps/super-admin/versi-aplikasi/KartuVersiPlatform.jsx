import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import { pesanGalatMuatUlang } from 'src/components/berkas/muatUlangDaftar';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_MUTASI_TANPA_JEDA,
  muatUlangLaluBukaKunci,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import DialogNaikkanMinimum from './DialogNaikkanMinimum';
import FormVersiPlatform from './FormVersiPlatform';
import PeringatanPerubahanServer from './PeringatanPerubahanServer';
import RingkasanTersimpan from './RingkasanTersimpan';
import { SX_PANEL_HASIL_TIDAK_PASTI } from './gayaPeringatan';
import {
  LABEL_BIDANG,
  LABEL_PLATFORM,
  adaPerubahanIsian,
  adalahNaikMinimum,
  bidangBerubah,
  gabungIsian,
  isianDariTersimpan,
  samaTersimpan,
  susunBadan,
  tinjauPerubahan,
  validasiIsian,
} from './aturanVersiAplikasi';
import {
  ambilVersiAplikasi,
  bacaGalatSimpan,
  kirimVersiPlatform,
  kunciKueriVersi,
  muatUlangVersi,
  ulangiMuatVersi,
} from './permintaanVersiAplikasi';

const TANPA_GALAT = Object.freeze({ bidang: Object.freeze({}), simpan: '' });
const muatVersi = () => ambilVersiAplikasi(axiosInstance);

const fokusBidang = (platform, bidang) => {
  // Ditunda sampai isian aktif kembali sesudah render.
  setTimeout(() => document.getElementById(`versi-${platform}-${bidang}`)?.focus(), 0);
};

/**
 * Satu platform: nilai tersimpan, formulir, konfirmasi, dan hasil simpannya sendiri. Isian awal berasal dari potret
 * data segar (`awal`); nilai tersimpan mengikuti cache terbaru.
 */
const KartuVersiPlatform = ({ platform, userId, awal }) => {
  const label = LABEL_PLATFORM[platform];
  const queryClient = useQueryClient();
  const queryKey = kunciKueriVersi(userId);
  const mutationKey = [...kunciSimpanEdit('versi-aplikasi', userId), platform];
  // Opsi pengamat yang dirender terakhir berlaku pada kueri bersama, jadi `retry` disetel juga di sini.
  const { data: terbaru } = useQuery({ queryKey, queryFn: muatVersi, enabled: false, retry: ulangiMuatVersi });
  const diServer = terbaru?.[platform] ?? awal;

  // `dasar` adalah nilai tersimpan yang menjadi pijakan isian; keduanya selalu berganti bersama.
  const [formulir, setFormulir] = useState(() => ({ dasar: awal, isian: isianDariTersimpan(awal) }));
  const [galat, setGalat] = useState(TANPA_GALAT);
  const [pesanSukses, setPesanSukses] = useState('');
  const [dataBerubah, setDataBerubah] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(null);
  // Terisi sesudah server menyatakan nilai halaman usang (409); simpan ditahan sampai data terbaru diterima.
  const [usang, setUsang] = useState(null);
  const { dasar, isian } = formulir;

  // Nilai server berganti: konfirmasi, tahanan 409, dan galat bidang yang dibuat atas nilai sebelumnya tidak berlaku.
  const [terlihat, setTerlihat] = useState(awal);
  if (!samaTersimpan(terlihat, diServer)) {
    setTerlihat(diServer);
    setGalat((lama) => ({ ...lama, bidang: {} }));
    setKonfirmasi(null);
    setUsang(null);
    setDataBerubah(false);
  }

  // Pijakan (beserta penandanya) hanya berpindah sendiri bila tidak ada yang perlu ditinjau: tidak ada isian yang
  // diubah, atau isian sudah sama dengan data server. Selain itu simpan ditahan sampai pengguna memilih.
  const berganti = !samaTersimpan(dasar, diServer);
  const ikuti = berganti && (!adaPerubahanIsian(dasar, isian) || !adaPerubahanIsian(diServer, isian));
  if (ikuti) {
    setFormulir({ dasar: diServer, isian: isianDariTersimpan(diServer) });
    setDataBerubah(true);
  }
  const ditinjau = berganti && !ikuti;

  const terpasangRef = useRef(true);
  const kunciKirimRef = useRef(false);
  const panelRef = useRef(null);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);

  const namaKunci = `versi-aplikasi:${userId}:${platform}`;
  const kunci = useKunciHasilTidakPasti(namaKunci);
  const muatUlangPanel = () => muatUlangLaluBukaKunci({
    kunci: namaKunci, queryClient, daftarKunciKueri: [queryKey], muatUlang: muatUlangVersi,
  });
  useEffect(() => {
    if (kunci.terkunci) panelRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [kunci.terkunci]);

  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const muatUlangUsang = async () => {
    setUsang({ memuat: true, galat: '' });
    try {
      await muatUlangVersi(queryClient, [queryKey]);
    } catch (err) {
      // Bila data terbaru sudah diterima lewat jalur lain, tahanan sudah lepas dan kegagalan ini tidak berlaku.
      if (terpasangRef.current) setUsang((lama) => lama && { memuat: false, galat: pesanGalatMuatUlang(err) });
      return;
    }
    if (terpasangRef.current) setUsang(null);
  };

  const simpan = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey,
    mutationFn: (permintaan) => kirimVersiPlatform(axiosInstance, permintaan),
    onSuccess: async (hasil, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      kunci.catatHasil({ hasilTidakPasti: false, sesi: konteks.sesiKunci });
      // Muat ulang yang sedang berjalan dibatalkan agar tidak menimpa jawaban simpan.
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (!sesiSama(konteks)) return;
      queryClient.setQueryData(queryKey, (lama) => (lama ? { ...lama, [platform]: hasil.data } : lama));
      queryClient.invalidateQueries({ queryKey, exact: true });
      if (!terpasangRef.current) return;
      const { data } = hasil;
      setFormulir({ dasar: data, isian: isianDariTersimpan(data) });
      setGalat(TANPA_GALAT);
      setDataBerubah(false);
      setPesanSukses(
        `${label}: ${hasil.pesan} Versi ${data.versi_terbaru}, kode build terbaru ${data.kode_build_terbaru}, `
        + `minimum ${data.kode_build_minimum}.`,
      );
    },
    onError: (err, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = bacaGalatSimpan(err);
      kunci.catatHasil({
        hasilTidakPasti: info.hasilTidakPasti, pesan: `${label}: ${info.pesan}`, sesi: konteks.sesiKunci,
      });
      // Muat ulang sesudah 409 dipantau hasilnya; untuk yang lain cukup menandai data usang.
      const dipantau = info.usang && terpasangRef.current;
      if (info.muatUlang && !dipantau) queryClient.invalidateQueries({ queryKey, exact: true });
      if (!terpasangRef.current || info.hasilTidakPasti) return;
      setGalat({ bidang: info.bidang, simpan: info.pesan });
      const [bidang] = Object.keys(info.bidang);
      if (bidang) fokusBidang(platform, bidang);
      if (dipantau) muatUlangUsang();
    },
    onSettled: () => { kunciKirimRef.current = false; },
  });

  const sedangMenyimpan = useIsMutating({ mutationKey }) > 0 || simpan.isPending;
  const terkunci = sedangMenyimpan || kunci.terkunci;
  const adaPerubahan = adaPerubahanIsian(dasar, isian);
  const bolehKirim = () => !kunciKirimRef.current && !terkunci && !usang && !ditinjau;

  const kirim = (permintaan) => {
    kunciKirimRef.current = true;
    kunci.tutupCatatan();
    setGalat(TANPA_GALAT);
    setPesanSukses('');
    setDataBerubah(false);
    simpan.mutate(permintaan);
  };

  /** Pilihan pada peringatan: pijakan pindah ke nilai server yang sedang tampil. Tidak mengirim apa pun. */
  const pindahPijakan = (isianBaru) => {
    if (terkunci) return;
    setFormulir({ dasar: diServer, isian: isianBaru });
    setGalat(TANPA_GALAT);
    setPesanSukses('');
    setDataBerubah(false);
  };

  const ubah = (bidang, nilai) => {
    if (terkunci || ditinjau) return;
    setFormulir((lama) => ({ ...lama, isian: { ...lama.isian, [bidang]: nilai } }));
    setPesanSukses('');
    setGalat((lama) => {
      const sisa = { ...lama.bidang };
      delete sisa[bidang];
      return { ...lama, bidang: sisa };
    });
  };

  const tekanSimpan = (e) => {
    e.preventDefault();
    if (konfirmasi || !adaPerubahan || !bolehKirim()) return;
    const salah = validasiIsian(platform, dasar, isian);
    const [bidangSalah] = Object.keys(salah);
    if (bidangSalah) {
      setGalat({ bidang: salah, simpan: '' });
      setPesanSukses('');
      fokusBidang(platform, bidangSalah);
      return;
    }
    const permintaan = { platform, badan: susunBadan(isian), dasar };
    // Kenaikan minimum hanya terkirim lewat tombol konfirmasi pada dialog.
    if (adalahNaikMinimum(dasar, permintaan.badan)) {
      setKonfirmasi(permintaan);
      return;
    }
    kirim(permintaan);
  };

  const konfirmasiNaik = () => {
    if (!konfirmasi || !bolehKirim()) return;
    setKonfirmasi(null);
    kirim(konfirmasi);
  };

  const berubah = bidangBerubah(diServer, isian);

  return (
    <Box component="section" aria-label={`Versi aplikasi ${label}`}>
      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>{label}</Typography>
      {/* Jarak gulir agar panel tidak tertutup bilah atas yang menempel. */}
      <Box ref={panelRef} sx={{ scrollMarginTop: '96px' }}>
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar={`data versi ${label}`}
          onMuatUlang={muatUlangPanel}
          dinonaktifkan={sedangMenyimpan}
          sx={{ mb: 2, ...SX_PANEL_HASIL_TIDAK_PASTI }}
        />
      </Box>
      <CatatanSesudahMuatUlang catatan={kunci.catatan} onTutup={kunci.tutupCatatan} sx={{ mb: 2 }}>
        <Typography variant="body2">
          {berubah.length > 0
            ? `Isian berikut belum sama dengan data server: ${berubah.map((bidang) => LABEL_BIDANG[bidang]).join(', ')}. `
              + (ditinjau ? 'Periksa peringatan perubahan server di bawah.' : 'Tekan Simpan bila masih diperlukan.')
            : 'Isian sama dengan data server. Periksa nilai tersimpan sebelum mengubah lagi.'}
        </Typography>
      </CatatanSesudahMuatUlang>

      <RingkasanTersimpan tersimpan={diServer} userId={userId} />

      {ditinjau ? (
        <PeringatanPerubahanServer
          platform={platform}
          tinjauan={tinjauPerubahan(dasar, isian, diServer)}
          dinonaktifkan={terkunci}
          onPakaiServer={() => pindahPijakan(isianDariTersimpan(diServer))}
          onPertahankan={() => pindahPijakan(gabungIsian(dasar, isian, diServer))}
        />
      ) : null}

      <FormVersiPlatform
        platform={platform}
        tersimpan={dasar}
        isian={isian}
        galat={galat.bidang}
        galatSimpan={galat.simpan}
        pesanSukses={pesanSukses}
        dataBerubah={dataBerubah}
        usang={usang}
        ditinjau={ditinjau}
        terkunci={terkunci}
        mengirim={simpan.isPending}
        adaPerubahan={adaPerubahan}
        onUbah={ubah}
        onSimpan={tekanSimpan}
        onMuatUlang={muatUlangUsang}
        onTutupGalat={() => setGalat((lama) => ({ ...lama, simpan: '' }))}
        onTutupSukses={() => setPesanSukses('')}
        onTutupBerubah={() => setDataBerubah(false)}
      />

      {konfirmasi ? (
        <DialogNaikkanMinimum
          platform={platform}
          minimumLama={konfirmasi.dasar.kode_build_minimum}
          minimumBaru={konfirmasi.badan.kode_build_minimum}
          versiTersimpan={konfirmasi.dasar.versi_terbaru}
          kodeBuildTersimpan={konfirmasi.dasar.kode_build_terbaru}
          onBatal={() => setKonfirmasi(null)}
          onKonfirmasi={konfirmasiNaik}
        />
      ) : null}
    </Box>
  );
};

KartuVersiPlatform.propTypes = {
  platform: PropTypes.oneOf(['android', 'ios']).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  awal: PropTypes.object.isRequired,
};

export default KartuVersiPlatform;
