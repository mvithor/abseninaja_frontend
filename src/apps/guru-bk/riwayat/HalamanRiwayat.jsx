import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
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
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { FONT_ISI, FONT_JUDUL, JARAK, RADIUS, muatFontBk, useToken } from '../tampilan/tokenBk';
import DaftarMurid from './DaftarMurid';
import PanelRiwayat from './PanelRiwayat';

const URL_RIWAYAT = '/dashboard/guru-bk/riwayat-siswa';
const URL_JURNAL = '/dashboard/guru-bk/jurnal';
const URL_JADWAL = '/dashboard/guru-bk/jadwal';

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

  const params = {
    lingkup: lingkupEfektif,
    kelas_id: kelasId || undefined,
    kategori: kategoriMurid || undefined,
    ada_riwayat: adaRiwayat ? '1' : undefined,
    tindak_lanjut: tindakLanjut ? '1' : undefined,
    q: search || undefined,
    page: 1,
    limit: 200,
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['bk-riwayat', params],
    queryFn: () => fetchDaftar(params),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const rows = data?.list || [];
  const safeId = useMemo(() => (siswaId && isUUID(siswaId) ? siswaId : null), [siswaId]);
  const terpilih = safeId || rows[0]?.siswa?.id || null;

  const {
    data: riwayat,
    isLoading: riwayatLoading,
    isError: riwayatError,
    error: riwayatErr,
  } = useQuery({
    queryKey: ['bk-riwayat-detail', terpilih],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/riwayat/${terpilih}`)).data?.data,
    enabled: Boolean(terpilih),
  });

  const siswa = riwayat?.siswa;
  const penanganan = useMemo(
    () =>
      (riwayat?.penanganan || []).filter((e) => !kategoriRiwayat || e.kategori?.kode === kategoriRiwayat),
    [riwayat, kategoriRiwayat],
  );

  const pilihMurid = (id) => {
    setKategoriRiwayat('');
    navigate(`${URL_RIWAYAT}/${id}${window.location.search}`);
  };

  const tampilkanPesan = (msg) => {
    setPesan(msg);
    setTimeout(() => setPesan(''), 4000);
  };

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
            (isError && (error?.response?.data?.msg || error?.message)) ||
            (riwayatError && (riwayatErr?.response?.data?.msg || riwayatErr?.message))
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
              isLoading={isLoading}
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
            isLoading={riwayatLoading}
            kosong={!isLoading && rows.length === 0}
            hariIni={hariIni}
            onCatat={() => navigate(`${URL_JURNAL}/tambah?siswa=${terpilih}`)}
            onJadwalkan={() => navigate(`${URL_JADWAL}?buat=1&siswa=${terpilih}`)}
            onProfil={() => navigate(`/dashboard/guru-bk/murid/${terpilih}`)}
            onUnduh={() => setUnduh(siswa)}
            onDetail={setDetail}
            onUbah={(e) => navigate(`${URL_JURNAL}/edit/${e.id}`)}
            onHapus={setHapus}
          />
        </Box>
      </Box>

      <PenangananDetailDialog
        entri={detail}
        timezone={timezone}
        onClose={() => setDetail(null)}
        onUbah={(e) => {
          setDetail(null);
          navigate(`${URL_JURNAL}/edit/${e.id}`);
        }}
      />
      <HapusPenangananDialog
        entri={hapus}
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
      <ExportProfilBkDialog key={unduh?.id} siswa={unduh} onClose={() => setUnduh(null)} />
    </PageContainer>
  );
};

HalamanRiwayat.propTypes = { siswaId: PropTypes.string };

export default HalamanRiwayat;
