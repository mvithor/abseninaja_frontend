import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import TungguPotretFormEdit from 'src/components/berkas/TungguPotretFormEdit';
import usePotretFormEdit from 'src/components/berkas/usePotretFormEdit';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import { putuskanHapusSederhana } from 'src/components/hapus/keadaanHapusSederhana';
import useObjectUrl from 'src/hooks/useObjectUrl';
import { bisaPratinjauGambarLokal } from 'src/apps/admin-sekolah/prestasi-siswa/prestasiHelper';
import FormIdentitasSekolah from 'src/apps/admin-sekolah/identitas-sekolah/Edit/FormIdentitasSekolah';
import KartuPotretSemester from 'src/apps/admin-sekolah/identitas-sekolah/Edit/KartuPotretSemester';
import PanelLogoSekolah from 'src/apps/admin-sekolah/identitas-sekolah/Edit/PanelLogoSekolah';
import PratinjauKop from 'src/apps/admin-sekolah/identitas-sekolah/Edit/PratinjauKop';
import {
  LABEL_BIDANG,
  adalahIdentitas,
  ambilIdentitas,
  bacaGalatSimpan,
  bidangBerubah,
  gabungSesudahMuatUlang,
  isianDariIdentitas,
  kunciKueriIdentitas,
  pesanServer,
  simpanIdentitas,
  susunBadanSimpan,
  validasiIsian,
} from 'src/apps/admin-sekolah/identitas-sekolah/identitasSekolah';
import {
  bacaGalatLogo,
  hapusLogo,
  periksaBerkasLogo,
  ringkasanLogoSesudahMuatUlang,
  unggahLogo,
} from 'src/apps/admin-sekolah/identitas-sekolah/logoSekolah';
import { drafKop } from 'src/apps/admin-sekolah/identitas-sekolah/kopSekolah';
import { pilihWilayah } from 'src/apps/admin-sekolah/identitas-sekolah/wilayahSekolah';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_MUTASI_TANPA_JEDA,
  PESAN_LAYANAN_BELUM_TERSEDIA,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';

const TANPA_GALAT = Object.freeze({ bidang: Object.freeze({}), barisKop: Object.freeze([]), simpan: '' });
const PESAN_LOGO_KOSONG = Object.freeze({ galat: '', sukses: '' });

const muatIdentitas = () => ambilIdentitas(axiosInstance);

const fokusBidang = (bidang, barisKop = []) => {
  const baris = barisKop.findIndex(Boolean);
  let id = `identitas-${bidang}`;
  if (bidang === 'wilayah') id = 'identitas-wilayah-provinsi';
  if (bidang === 'kop_baris' && baris >= 0) id = `identitas-kop-${baris}`;
  // Ditunda sampai isian aktif kembali sesudah render.
  setTimeout(() => document.getElementById(id)?.focus(), 0);
};

/**
 * Isi halaman. Isian awal berasal dari potret data segar (`awal`); logo dan pratinjau tersimpan mengikuti cache
 * terbaru. Simpan identitas, unggah logo, dan hapus logo berbagi satu kunci kirim agar jawabannya tidak saling
 * mendahului.
 */
export const IsiIdentitas = ({ userId, awal }) => {
  const queryClient = useQueryClient();
  const queryKey = kunciKueriIdentitas(userId);
  const mutationKey = kunciSimpanEdit('identitas-sekolah', userId);
  const { data: terbaru } = useQuery({ queryKey, queryFn: muatIdentitas, enabled: false });
  const identitas = adalahIdentitas(terbaru) ? terbaru : awal;

  const [dasar, setDasar] = useState(() => isianDariIdentitas(awal));
  const [isian, setIsian] = useState(() => isianDariIdentitas(awal));
  const [galat, setGalat] = useState(TANPA_GALAT);
  const [pesanSukses, setPesanSukses] = useState('');
  const [berkas, setBerkas] = useState(null);
  const [pesanLogo, setPesanLogo] = useState(PESAN_LOGO_KOSONG);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [dialogHapus, setDialogHapus] = useState(false);

  const terpasangRef = useRef(true);
  const kunciKirimRef = useRef(false);
  const panelRef = useRef(null);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);

  const kunci = useKunciHasilTidakPasti(`identitas-sekolah:${userId}`, { daftarKunciKueri: [queryKey] });
  useEffect(() => {
    if (kunci.terkunci) panelRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [kunci.terkunci]);

  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  /** Menyimpan jawaban sukses ke cache; muat ulang yang sedang berjalan dibatalkan agar tidak menimpanya. */
  const terimaSukses = async (data, konteks) => {
    kunci.catatHasil({ hasilTidakPasti: false, sesi: konteks.sesiKunci });
    await queryClient.cancelQueries({ queryKey, exact: true });
    if (!sesiSama(konteks)) return false;
    queryClient.setQueryData(queryKey, data);
    return terpasangRef.current;
  };

  const lepasKirim = () => { kunciKirimRef.current = false; };

  const simpan = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    meta: { nama: 'simpan' },
    mutationKey,
    mutationFn: ({ badan }) => simpanIdentitas(axiosInstance, badan),
    onSuccess: async (respons, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      const { data } = respons.data;
      if (!await terimaSukses(data, konteks)) return;
      const baru = isianDariIdentitas(data);
      setDasar(baru);
      setIsian(baru);
      setGalat(TANPA_GALAT);
      setPesanSukses(pesanServer(respons?.data) ?? 'Identitas sekolah berhasil disimpan.');
    },
    onError: (err, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = bacaGalatSimpan(err);
      kunci.catatHasil({
        hasilTidakPasti: info.hasilTidakPasti, pesan: info.pesan, konteks: { aksi: 'simpan' }, sesi: konteks.sesiKunci,
      });
      if (!terpasangRef.current || info.hasilTidakPasti) return;
      setGalat({ bidang: info.bidang, barisKop: [], simpan: info.pesan });
      const [bidang] = Object.keys(info.bidang);
      if (bidang) fokusBidang(bidang);
    },
    onSettled: lepasKirim,
  });

  const opsiMutasiLogo = (nama, kirim, sesudah) => ({
    ...OPSI_MUTASI_TANPA_JEDA,
    meta: { nama },
    mutationKey,
    mutationFn: kirim,
    onSuccess: async (hasil, _isi, konteks) => {
      if (!sesiSama(konteks) || !await terimaSukses(hasil.identitas, konteks)) return;
      sesudah();
      setStatusUnggah(null);
      setPesanLogo({ galat: '', sukses: hasil.pesan });
    },
    onError: (err, isi, konteks) => {
      // Unggahan dibatalkan pembantu karena sesi sedang berakhir: tidak ada yang perlu dikunci atau dilaporkan.
      if (!sesiSama(konteks) || err?.infoUnggah?.dibatalkan) return;
      const info = bacaGalatLogo(err);
      kunci.catatHasil({
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        konteks: { aksi: 'logo', versi: isi.versi },
        sesi: konteks.sesiKunci,
      });
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setDialogHapus(false);
      setPesanLogo({ galat: info.hasilTidakPasti ? '' : info.pesan, sukses: '' });
    },
    onSettled: lepasKirim,
  });

  const unggah = useMutation(opsiMutasiLogo(
    'unggah',
    ({ berkas: dikirim }) => unggahLogo(dikirim, {
      onStatus: (status) => { if (terpasangRef.current) setStatusUnggah(status); },
    }),
    () => setBerkas(null),
  ));
  const hapus = useMutation(opsiMutasiLogo(
    'hapus',
    () => hapusLogo(axiosInstance),
    () => setDialogHapus(false),
  ));

  const adaSimpanan = useIsMutating({ mutationKey }) > 0;
  const sibuk = adaSimpanan || simpan.isPending || unggah.isPending || hapus.isPending;
  const logoTerkunci = sibuk || kunci.terkunci;
  const formTerkunci = logoTerkunci || Boolean(pesanSukses);

  const bolehKirim = () => !kunciKirimRef.current && !sibuk && !kunci.terkunci;
  const kunciKirim = () => {
    kunciKirimRef.current = true;
    kunci.tutupCatatan();
  };

  const bersihkanGalatBidang = (bidang) => setGalat((lama) => {
    const sisa = { ...lama.bidang };
    delete sisa[bidang];
    return { ...lama, bidang: sisa, barisKop: bidang === 'kop_baris' ? [] : lama.barisKop };
  });

  const ubah = (bidang, nilai) => {
    if (formTerkunci) return;
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    bersihkanGalatBidang(bidang);
  };

  const ubahWilayah = (tingkat, pilihan) => {
    if (formTerkunci) return;
    setIsian((lama) => ({ ...lama, wilayah: pilihWilayah(lama.wilayah, tingkat, pilihan) }));
    bersihkanGalatBidang('wilayah');
  };

  const kirimSimpan = (e) => {
    e.preventDefault();
    if (pesanSukses || !bolehKirim()) return;
    const badan = susunBadanSimpan(dasar, isian);
    if (Object.keys(badan).length === 0) return;
    const hasil = validasiIsian(dasar, isian);
    if (!hasil.sah) {
      setGalat({ bidang: hasil.galat, barisKop: hasil.galatBarisKop, simpan: '' });
      fokusBidang(Object.keys(hasil.galat)[0], hasil.galatBarisKop);
      return;
    }
    kunciKirim();
    setGalat(TANPA_GALAT);
    simpan.mutate({ badan });
  };

  const pilihBerkas = (dipilih) => {
    if (logoTerkunci) return;
    const pesan = periksaBerkasLogo(dipilih);
    setBerkas(pesan ? null : dipilih);
    setPesanLogo({ galat: pesan, sukses: '' });
  };

  const kirimLogo = (e) => {
    e.preventDefault();
    if (!berkas || !bolehKirim()) return;
    kunciKirim();
    setPesanLogo(PESAN_LOGO_KOSONG);
    unggah.mutate({ berkas, versi: identitas.kop.versi });
  };

  const kirimHapus = () => {
    const keputusan = putuskanHapusSederhana({
      idSasaran: 'logo', memproses: sibuk, terkunci: kunciKirimRef.current || kunci.terkunci,
    });
    if (!keputusan.kirim) return;
    kunciKirim();
    setPesanLogo(PESAN_LOGO_KOSONG);
    hapus.mutate({ versi: identitas.kop.versi });
  };

  const muatUlang = async () => {
    const hasil = await kunci.muatUlang();
    if (!hasil.berhasil || !terpasangRef.current) return;
    const segar = queryClient.getQueryData(queryKey);
    if (!adalahIdentitas(segar)) return;
    const dasarBaru = isianDariIdentitas(segar);
    setIsian((lama) => gabungSesudahMuatUlang(dasar, lama, dasarBaru));
    setDasar(dasarBaru);
    setGalat(TANPA_GALAT);
  };

  const berubah = bidangBerubah(dasar, isian);
  const berkasUrl = useObjectUrl(berkas && bisaPratinjauGambarLokal(berkas) ? berkas : null);
  const logoUrl = identitas.logo?.url ?? null;
  const draf = drafKop(identitas, dasar, isian);
  const catatanDraf = [
    draf ? 'Isian belum disimpan; susunan akhir ditentukan server sesudah disimpan.' : '',
    berkas ? 'Logo belum diunggah.' : '',
    berkas && !berkasUrl ? 'Logo baru tidak dapat dipratinjau.' : '',
  ].filter(Boolean).join(' ');

  return (
    <>
      {/* Jarak gulir agar panel tidak tertutup bilah atas yang menempel. */}
      <Box ref={panelRef} sx={{ scrollMarginTop: '96px' }}>
        <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="data identitas" onMuatUlang={muatUlang} dinonaktifkan={sibuk} sx={{ mb: 2 }} />
      </Box>
      <CatatanSesudahMuatUlang catatan={kunci.catatan} onTutup={kunci.tutupCatatan} sx={{ mb: 2 }}>
        <Typography variant="body2">
          {kunci.catatan?.konteks?.aksi === 'logo'
            ? ringkasanLogoSesudahMuatUlang(kunci.catatan.konteks, identitas)
            : berubah.length > 0
              ? `Isian berikut belum sama dengan data server: ${berubah.map((bidang) => LABEL_BIDANG[bidang]).join(', ')}. Tekan Simpan bila masih diperlukan.`
              : 'Tidak ada isian yang berbeda dari data server. Periksa nilainya sebelum mengubah lagi.'}
        </Typography>
      </CatatanSesudahMuatUlang>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <FormIdentitasSekolah
            identitas={identitas}
            isian={isian}
            galat={galat.bidang}
            galatBarisKop={galat.barisKop}
            galatSimpan={galat.simpan}
            pesanSukses={pesanSukses}
            terkunci={formTerkunci}
            mengirim={simpan.isPending}
            adaPerubahan={berubah.length > 0}
            onUbah={ubah}
            onPilihWilayah={ubahWilayah}
            onSimpan={kirimSimpan}
            onUbahLagi={() => setPesanSukses('')}
            onTutupGalat={() => setGalat((lama) => ({ ...lama, simpan: '' }))}
          />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Logo Sekolah</Typography>
          <PanelLogoSekolah
            logoUrl={logoUrl}
            berkas={berkas}
            berkasUrl={berkasUrl}
            terkunci={logoTerkunci}
            mengunggah={unggah.isPending}
            menghapus={hapus.isPending}
            dialogHapus={dialogHapus}
            galat={pesanLogo.galat}
            pesanSukses={pesanLogo.sukses}
            statusUnggah={statusUnggah}
            onPilih={pilihBerkas}
            onBatalPilih={() => { setBerkas(null); setPesanLogo(PESAN_LOGO_KOSONG); }}
            onUnggah={kirimLogo}
            onMintaHapus={() => { if (!logoTerkunci) setDialogHapus(true); }}
            onBatalHapus={() => setDialogHapus(false)}
            onHapus={kirimHapus}
            onTutupGalat={() => setPesanLogo((lama) => ({ ...lama, galat: '' }))}
            onTutupSukses={() => setPesanLogo((lama) => ({ ...lama, sukses: '' }))}
          />

          <Typography variant="h6" sx={{ mt: 4, mb: 1.5 }}>Pratinjau Kop Surat</Typography>
          <PratinjauKop baris={identitas.kop.pratinjau} logoUrl={logoUrl} />
          {draf || berkas ? (
            <Box sx={{ mt: 2 }}>
              <PratinjauKop
                belumTersimpan
                baris={draf ?? identitas.kop.pratinjau}
                logoUrl={berkas ? berkasUrl : logoUrl}
                catatan={catatanDraf}
              />
            </Box>
          ) : null}
        </Grid>
      </Grid>
    </>
  );
};

IsiIdentitas.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  awal: PropTypes.object.isRequired,
};

const HalamanIdentitas = ({ userId }) => {
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id: userId ?? 'sesi',
    queryKey: kunciKueriIdentitas(userId),
    queryFn: muatIdentitas,
    mutationKey: kunciSimpanEdit('identitas-sekolah', userId),
  });

  let isi;
  if (!potret) {
    isi = <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />;
  } else if (potret.data.belumTersedia) {
    isi = <Alert severity="info">{PESAN_LAYANAN_BELUM_TERSEDIA}</Alert>;
  } else {
    isi = <IsiIdentitas key={`${potret.id}-${potret.versi}`} userId={userId} awal={potret.data} />;
  }

  return (
    <PageContainer title="Identitas Sekolah" description="Identitas sekolah dan kop surat">
      <ParentCard title="Identitas Sekolah">{isi}</ParentCard>
      <Box sx={{ mt: 3 }}>
        <KartuPotretSemester userId={userId} />
      </Box>
    </PageContainer>
  );
};

HalamanIdentitas.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const IdentitasSekolah = () => {
  const userId = useSelector((state) => state.user.userId);
  // Akun berganti tanpa muat ulang halaman: seluruh keadaan halaman dibuang.
  return <HalamanIdentitas key={userId} userId={userId} />;
};

export default IdentitasSekolah;
