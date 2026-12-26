import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, ButtonBase, useMediaQuery } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { validate as isUUID } from 'uuid';
import { IconArrowLeft } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import { DURASI_ALERT } from 'src/hooks/useAutoHide';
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
import HalamanBk from '../tampilan/HalamanBk';
import KepalaHalamanBk from '../tampilan/KepalaHalamanBk';
import {
  FONT_ISI, KASAR_BK, LACI_BK, MEDIA_BK, PONSEL_BK, RADIUS, TUMPUK_BK, useToken,
} from '../tampilan/tokenBk';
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
  const [galatHapus, setGalatHapus] = useState('');
  // Murid yang aksesnya sudah ditolak server: rinciannya tidak diminta lagi sampai dipilih ulang.
  const [ditolakId, setDitolakId] = useState(null);

  // Di layar bertumpuk tidak ada panel di samping daftar, jadi tidak ada murid yang dibuka otomatis.
  const bertumpuk = useMediaQuery(MEDIA_BK.tumpuk, { noSsr: true });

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
  const dipilih = safeId || ditolakId || idDibawa;
  const terpilih = dipilih || (bertumpuk ? null : rows[0]?.siswa?.id) || null;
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
    setGalatHapus('');
    setPesan(msg);
    setTimeout(() => setPesan(''), DURASI_ALERT.success);
  };
  const tampilkanGalatHapus = (msg) => {
    setPesan('');
    setGalatHapus(msg);
    setTimeout(() => setGalatHapus(''), DURASI_ALERT.error);
  };

  const kembaliKeDaftar = () => {
    setKategoriRiwayat('');
    setDitolakId(null);
    setDetail(null);
    setHapus(null);
    setUnduh(null);
    navigate(`${URL_RIWAYAT}${window.location.search}`);
  };

  const aturUlang = () => {
    setSearchInput('');
    setSearch('');
    setParam({ lingkup: '', kelas: '', kategori: '', ada_riwayat: '', tindak_lanjut: '' });
  };

  const galatDaftar = daftarGagal && (error?.response?.data?.msg || error?.message);
  const galatRincian =
    !ditolak && kueriRiwayat.error && (kueriRiwayat.error.response?.data?.msg || kueriRiwayat.error.message);
  const galat = galatDaftar || galatRincian;

  // Hanya id murid yang dibawa lewat state router (bukan URL); layar tujuan memeriksanya lagi ke server.
  const bukaDenganMurid = (jalur) => navigate(jalur, { state: { muridTerpilih: { id: terpilih } } });

  return (
    <HalamanBk judulPeramban="Riwayat Murid" keterangan="Riwayat penanganan murid binaan BK">
      {/* Di layar bertumpuk, rincian murid menggantikan kepala halaman dan daftarnya. */}
      <Box sx={{ borderRadius: '0px', [TUMPUK_BK]: { display: dipilih ? 'none' : 'block' } }}>
        <KepalaHalamanBk
          judul="Riwayat Murid"
          sub="Riwayat penanganan tiap murid, dihimpun dari catatan Jurnal Harian"
          rahasia
        />
      </Box>

      {(galat || galatHapus || pesan) && <Alerts error={galatHapus || galat} success={pesan} />}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '380px minmax(0, 1fr)',
          gridTemplateRows: 'minmax(0, 1fr)',
          height: 'max(680px, calc(100vh - 200px))',
          border: `1px solid ${t.garis}`,
          borderRadius: `${RADIUS}px`,
          bgcolor: t.kertas,
          overflow: 'hidden',
          [LACI_BK]: { gridTemplateColumns: '320px minmax(0, 1fr)' },
          [TUMPUK_BK]: { display: 'block', height: 'auto', border: 0, bgcolor: 'transparent', overflow: 'visible' },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            borderRight: `1px solid ${t.garis}`,
            borderRadius: '0px',
            [TUMPUK_BK]: { borderRight: 0, display: dipilih ? 'none' : 'flex' },
          }}
        >
            <DaftarMurid
              rows={rows}
              onAturUlang={aturUlang}
              onCatat={() => navigate(`${URL_JURNAL}/tambah`)}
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

        <Box
          component="section"
          aria-label="Riwayat murid terpilih"
          sx={{
            p: '28px',
            minWidth: 0,
            minHeight: 0,
            overflow: 'auto',
            borderRadius: '0px',
            [TUMPUK_BK]: { p: 0, overflow: 'visible', display: dipilih ? 'block' : 'none' },
          }}
        >
          {dipilih && (
            <ButtonBase
              onClick={kembaliKeDaftar}
              sx={{
                display: 'none',
                alignItems: 'center',
                gap: '8px',
                minHeight: 40,
                mb: '16px',
                p: '0 12px 0 8px',
                borderRadius: `${RADIUS}px`,
                color: t.t7,
                font: `600 14px/1 ${FONT_ISI}`,
                '&:hover': { bgcolor: t.kabut },
                [TUMPUK_BK]: { display: 'inline-flex' },
                [PONSEL_BK]: { mb: '12px', fontSize: '15px' },
                [KASAR_BK]: { minHeight: 44 },
              }}
            >
              <IconArrowLeft size={18} />
              Kembali ke daftar
            </ButtonBase>
          )}
          <PanelRiwayat
            siswa={siswa}
            ringkasan={riwayat?.ringkasan}
            penanganan={penanganan}
            terakhir={riwayat?.penanganan?.[0]?.tanggal}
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
            onProfil={() => navigate(`/dashboard/guru-bk/murid/${terpilih}`, { state: { dari: 'riwayat' } })}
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
          tampilkanGalatHapus(msg);
        }}
      />
      <ExportProfilBkDialog key={unduh?.id} siswa={riwayat ? unduh : null} onClose={() => setUnduh(null)} />
    </HalamanBk>
  );
};

HalamanRiwayat.propTypes = { siswaId: PropTypes.string };

export default HalamanRiwayat;
