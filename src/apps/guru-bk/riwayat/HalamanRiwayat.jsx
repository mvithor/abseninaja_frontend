import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { validate as isUUID } from 'uuid';
import { IconLock } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import PenangananDetailDialog from 'src/components/jurnal-bk/PenangananDetailDialog';
import HapusPenangananDialog from 'src/components/jurnal-bk/HapusPenangananDialog';
import ExportProfilBkDialog from 'src/components/pemetaan-siswa/ExportProfilBkDialog';
import { useKonteksBk } from 'src/components/pemetaan-siswa/useKonteksBk';
import { useRingkasanPemetaan } from 'src/components/pemetaan-siswa/useRingkasanPemetaan';
import { BK_API, LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { hariIniDi } from 'src/components/jurnal-bk/jurnalConfig';
import {
  aksesDitolak,
  belumTerbukti,
  buangCacheMurid,
  cobaUlangBk,
  tanpaIsiRahasia,
} from 'src/components/jurnal-bk/aksesBk';
import { mintaBuktiAkses } from 'src/components/jurnal-bk/muridDitolak';
import { useKueriPrivat } from 'src/components/jurnal-bk/useKueriPrivat';
import { useKunciBuka } from 'src/components/jurnal-bk/useKunciBuka';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { FONT_ISI, FONT_JUDUL, JARAK, RADIUS, muatFontBk, useToken } from '../tampilan/tokenBk';
import DaftarMurid from './DaftarMurid';
import PanelRiwayat from './PanelRiwayat';

const URL_RIWAYAT = '/dashboard/guru-bk/riwayat-siswa';
const URL_JURNAL = '/dashboard/guru-bk/jurnal';
const URL_JADWAL = '/dashboard/guru-bk/jadwal';
const PER_HALAMAN = 200;

const fetchRiwayat = async (id) => {
  const data = (await axiosInstance.get(`${BK_API}/riwayat/${id}`)).data?.data;
  return data && { ...data, penanganan: (data.penanganan || []).map(tanpaIsiRahasia) };
};

const fetchDaftar = async (params) => {
  const res = await axiosInstance.get(`${BK_API}/riwayat`, { params });
  return { list: res.data?.data || [], total: res.data?.meta?.total ?? 0 };
};

/**
 * Halaman Riwayat Murid dengan tata letak dua panel (prototipe): daftar murid di kiri, riwayat
 * murid terpilih di kanan. Dipakai oleh rute daftar dan rute `:siswaId`; memilih murid mengubah
 * alamat supaya tautannya bisa dibagikan.
 */
const HalamanRiwayat = ({ siswaId }) => {
  const t = useToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const muridDibawa = useLocation().state?.muridTerpilih?.id;
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const lingkup = searchParams.get('lingkup') || LINGKUP.SAYA;
  const kelasId = searchParams.get('kelas') || '';
  const kategoriMurid = searchParams.get('kategori') || '';
  const adaRiwayat = searchParams.get('ada_riwayat') !== '0';
  const tindakLanjut = searchParams.get('tindak_lanjut') === '1';

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filterTerbuka, setFilterTerbuka] = useState(false);
  const [kategoriRiwayat, setKategoriRiwayat] = useState('');
  const [detail, setDetail] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [unduh, setUnduh] = useState(null);
  const [pesan, setPesan] = useState('');
  // Murid yang aksesnya sudah ditolak server: rinciannya tidak diminta lagi sampai dipilih ulang.
  const [ditolakId, setDitolakId] = useState(null);

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;
  const { data: ringkasanPemetaan } = useRingkasanPemetaan({ lingkup: lingkupEfektif });

  const setParam = useCallback(
    (perubahan) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(perubahan).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const saringan = {
    lingkup: lingkupEfektif,
    kelas_id: kelasId || undefined,
    kategori: kategoriMurid || undefined,
    ada_riwayat: adaRiwayat ? '1' : undefined,
    tindak_lanjut: tindakLanjut ? '1' : undefined,
    q: search || undefined,
  };
  // Nomor halaman terikat pada saringannya; saringan lain kembali ke halaman 1.
  const sidik = JSON.stringify(saringan);
  const [posisi, setPosisi] = useState({ sidik: '', n: 1 });
  const halaman = posisi.sidik === sidik ? posisi.n : 1;
  const params = { ...saringan, page: halaman, limit: PER_HALAMAN };

  // Daftar berisi nama murid: hanya jawaban sukses pada pembukaan dan saringan ini (useKueriPrivat).
  const { data, memuat, gagal: daftarGagal, error, isPlaceholderData, refetch } = useKueriPrivat({
    kunci: ['bk-riwayat', params],
    saringan,
    queryFn: () => fetchDaftar(params),
    refetchOnWindowFocus: false,
  });

  const daftarDitolak = aksesDitolak(error);
  const rows = daftarDitolak ? [] : (data?.list || []).filter((r) => r.siswa?.id !== ditolakId);
  const safeId = useMemo(() => (siswaId && isUUID(siswaId) ? siswaId : null), [siswaId]);
  const idDibawa = muridDibawa && isUUID(muridDibawa) ? muridDibawa : null;
  const terpilih = safeId || ditolakId || idDibawa || rows[0]?.siswa?.id || null;
  const sudahDitolak = Boolean(terpilih) && ditolakId === terpilih;

  const buka = useKunciBuka(terpilih);
  const kueriRiwayat = useQuery({
    queryKey: ['bk-riwayat-detail', terpilih, buka],
    queryFn: () => mintaBuktiAkses(queryClient, () => fetchRiwayat(terpilih), (isi) => (isi ? [terpilih] : [])),
    enabled: Boolean(terpilih) && !sudahDitolak,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const ditolakBaru = aksesDitolak(kueriRiwayat.error);
  const ditolak = sudahDitolak || ditolakBaru;
  // Kuncinya baru tiap murid dibuka, jadi data hanya ada sesudah server menjawab sukses pada pembukaan ini, dan
  // disembunyikan bila pemeriksaan ulangnya gagal.
  const riwayatGagal = !ditolak && belumTerbukti(kueriRiwayat);
  const riwayat = ditolak || riwayatGagal ? undefined : kueriRiwayat.data;

  useEffect(() => {
    if (!ditolakBaru) return;
    setDitolakId(terpilih);
    setDetail(null);
    setHapus(null);
    setUnduh(null);
    buangCacheMurid(queryClient, terpilih);
  }, [ditolakBaru, terpilih, queryClient]);

  const siswa = riwayat?.siswa;
  const penanganan = useMemo(
    () =>
      (riwayat?.penanganan || []).filter((e) => !kategoriRiwayat || e.kategori?.kode === kategoriRiwayat),
    [riwayat, kategoriRiwayat],
  );

  const pilihMurid = (id) => {
    setKategoriRiwayat('');
    setDitolakId(null);
    setDetail(null);
    setHapus(null);
    setUnduh(null);
    navigate(`${URL_RIWAYAT}/${id}${window.location.search}`);
  };

  const tampilkanPesan = (msg) => {
    setPesan(msg);
    setTimeout(() => setPesan(''), 4000);
  };

  // Hanya id murid yang dibawa lewat state router (bukan URL); layar tujuan memeriksanya lagi ke server.
  const bukaDenganMurid = (jalur) => navigate(jalur, { state: { muridTerpilih: { id: terpilih } } });

  return (
    <PageContainer title="Riwayat Murid" description="Riwayat penanganan murid binaan BK">
      <Box
        sx={{
          pb: 5,
          display: 'flex',
          flexDirection: 'column',
          gap: `${JARAK}px`,
          fontFamily: FONT_ISI,
          color: t.t9,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box component="h1" sx={{ m: 0, font: `600 26px/1.25 ${FONT_JUDUL}`, color: t.t9 }}>
            Riwayat Murid
          </Box>
          <Box sx={{ mt: '2px', fontSize: 15, color: t.t5 }}>
            Riwayat penanganan tiap murid, dihimpun dari catatan Jurnal Harian
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              mt: '4px',
              fontSize: 14,
              color: t.t5,
              '& svg': { color: t.m600, flex: '0 0 14px' },
            }}
          >
            <IconLock size={14} />
            Data rahasia: hanya guru BK yang dapat melihat halaman ini
          </Box>
        </Box>

        <Alerts
          error={
            (daftarGagal && (error?.response?.data?.msg || error?.message)) ||
            (!ditolak && kueriRiwayat.error && (kueriRiwayat.error.response?.data?.msg || kueriRiwayat.error.message))
          }
          success={pesan}
        />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '360px minmax(0, 1fr)' },
            border: `1px solid ${t.garis}`,
            borderRadius: `${RADIUS}px`,
            bgcolor: t.kertas,
            overflow: 'hidden',
          }}
        >
          <Box sx={{ borderRight: { lg: `1px solid ${t.garis}` }, borderBottom: { xs: `1px solid ${t.garis}`, lg: 0 }, minWidth: 0 }}>
            <DaftarMurid
              rows={rows}
              isLoading={memuat}
              gagal={daftarGagal && !daftarDitolak}
              onCobaLagi={() => refetch()}
              halaman={halaman}
              perHalaman={PER_HALAMAN}
              total={daftarDitolak ? 0 : (data?.total ?? 0)}
              sedangMuat={Boolean(isPlaceholderData)}
              onHalaman={(n) => setPosisi({ sidik, n })}
              terpilih={terpilih}
              onPilih={pilihMurid}
              isKoordinator={isKoordinator}
              lingkup={lingkupEfektif}
              onLingkup={(v) => setParam({ lingkup: v === LINGKUP.SAYA ? '' : v, kelas: '' })}
              cari={searchInput}
              onCari={setSearchInput}
              filterTerbuka={filterTerbuka}
              onToggleFilter={() => setFilterTerbuka((v) => !v)}
              kelasId={kelasId}
              daftarKelas={(ringkasanPemetaan?.per_kelas || []).map((p) => p.kelas)}
              kategori={kategoriMurid}
              adaRiwayat={adaRiwayat}
              tindakLanjut={tindakLanjut}
              onFilter={(p) =>
                setParam({
                  ...('kelas' in p ? { kelas: p.kelas } : {}),
                  ...('kategori' in p ? { kategori: p.kategori } : {}),
                  ...('ada_riwayat' in p ? { ada_riwayat: p.ada_riwayat ? '' : '0' } : {}),
                  ...('tindak_lanjut' in p ? { tindak_lanjut: p.tindak_lanjut ? '1' : '' } : {}),
                })
              }
            />
          </Box>

          <PanelRiwayat
            siswa={siswa}
            ringkasan={riwayat?.ringkasan}
            penanganan={penanganan}
            kategori={kategoriRiwayat}
            onKategori={setKategoriRiwayat}
            isLoading={!riwayat}
            kosong={!memuat && !terpilih}
            ditolak={ditolak}
            gagal={riwayatGagal}
            onCobaLagi={() => kueriRiwayat.refetch()}
            hariIni={hariIni}
            onCatat={() => bukaDenganMurid(`${URL_JURNAL}/tambah`)}
            onJadwalkan={() => bukaDenganMurid(URL_JADWAL)}
            onProfil={() => navigate(`/dashboard/guru-bk/murid/${terpilih}`)}
            onUnduh={() => setUnduh(siswa)}
            onDetail={setDetail}
            onUbah={(e) => navigate(`${URL_JURNAL}/edit/${e.id}`)}
            onHapus={setHapus}
          />
        </Box>
      </Box>

      <PenangananDetailDialog
        entri={ditolak ? null : detail}
        timezone={timezone}
        onClose={() => setDetail(null)}
        onUbah={(e) => {
          setDetail(null);
          navigate(`${URL_JURNAL}/edit/${e.id}`);
        }}
      />
      <HapusPenangananDialog
        entri={riwayat ? hapus : null}
        onClose={() => setHapus(null)}
        onSuccess={(msg) => {
          setHapus(null);
          tampilkanPesan(msg);
        }}
        onError={(msg) => {
          setHapus(null);
          tampilkanPesan(msg);
        }}
      />
      <ExportProfilBkDialog key={unduh?.id} siswa={riwayat ? unduh : null} onClose={() => setUnduh(null)} />
    </PageContainer>
  );
};

HalamanRiwayat.propTypes = { siswaId: PropTypes.string };

export default HalamanRiwayat;
