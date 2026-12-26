import { useCallback, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Autocomplete, Box, Button, ButtonBase, MenuItem, TextField } from '@mui/material';
import { IconAlertCircle, IconAlertTriangle, IconX } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import SiswaBinaanAutocomplete from 'src/components/jurnal-bk/SiswaBinaanAutocomplete';
import { useSiswaTujuan } from 'src/components/jurnal-bk/useMuridTujuan';
import { useTolakanMurid } from 'src/components/jurnal-bk/muridDitolak';
import { useMuridKeluar } from 'src/components/jurnal-bk/useMuridKeluar';
import { useKueriPrivat } from 'src/components/jurnal-bk/useKueriPrivat';
import { aksesDitolak } from 'src/components/jurnal-bk/aksesBk';
import PersetujuanKeluar from 'src/components/jurnal-bk/PersetujuanKeluar';
import { JENIS_LAYANAN } from 'src/components/jurnal-bk/jurnalConfig';
import { LOKASI_SARAN } from 'src/components/jadwal-bk/jadwalConfig';
import { BK_API, LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalYMD, isKonflik, parseTanggalYMD, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { galatSesiBerganti, jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { hariIniDi } from 'src/components/jurnal-bk/jurnalConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { periksaTanggalJadwal, tanggalAsliJadwal, tanggalAwalJadwal, tanggalBolehDipilih } from './tanggalJadwal';
import { ambilJadwal } from './ambilJadwal';
import { jamTitik, keMenit, namaRingkas, ringkasanJadwal } from './kalenderBkUtil';
import DialogBk from '../tampilan/DialogBk';
import {
  FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, campurWarna, useToken,
} from '../tampilan/tokenBk';
import { AvatarInisialBk, TombolKecil } from '../tampilan/potonganBk';
import { labelTanggal } from '../tampilan/hariBk';

// Lokasi yang berupa ruang di sekolah; hanya ini yang bisa dipakai bersamaan oleh dua guru BK.
const RUANG = ['Ruang BK 1', 'Ruang BK 2', 'Ruang Konseling Kelompok'];

const tambahMenit = (jam, menit) => {
  const [h, m] = jam.split(':').map(Number);
  const total = Math.min(h * 60 + m + menit, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

const himpunanId = (daftar) => new Set((daftar || []).map((s) => s.id));

/** Daftar murid dibandingkan sebagai himpunan id; urutan tidak dihitung. */
const muridSama = (a, b) => {
  const x = himpunanId(a);
  const y = himpunanId(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
};

const sebutMurid = (daftar) => daftar.map((s) => s.nama).join(', ');

/** Server hanya mengubah isi jadwal milik sendiri yang masih "Terjadwal"; kosong bila `rincian` masih memenuhinya. */
const sebabTerkunci = (rincian) => {
  if (!rincian.bisa_ubah) return 'Jadwal ini tidak lagi dapat diubah dari akun ini.';
  if (rincian.status?.kode !== 'terjadwal') {
    return `Status jadwal ini sudah berubah menjadi ${rincian.status?.label || 'bukan Terjadwal'}, jadi tidak bisa diubah lagi.`;
  }
  return '';
};

/** Satu isian formulir (rancangan .fld). */
const Isian = ({ label, untuk, children }) => (
  <Box sx={{ mb: '20px', minWidth: 0, borderRadius: '0px' }}>
    <Box component="label" htmlFor={untuk} sx={{ display: 'block', mb: '8px', font: `600 13px/1.4 ${FONT_ISI}`, [PONSEL_BK]: { fontSize: '12.5px' } }}>
      {label}
    </Box>
    {children}
  </Box>
);

Isian.propTypes = { label: PropTypes.string.isRequired, untuk: PropTypes.string.isRequired, children: PropTypes.node };

/** Kotak pemberitahuan bentrok (rancangan .jd-cb): `merah` menahan simpan, selain itu peringatan. */
const KotakBentrok = ({ merah = false, kotakRef, children }) => {
  const t = useToken();
  const warna = merah ? t.darurat : t.telat;
  return (
    <Box
      ref={kotakRef}
      role={merah ? 'alert' : 'status'}
      sx={{
        display: 'flex',
        gap: '12px',
        m: '0 0 20px',
        p: '12px 16px',
        borderRadius: `${RADIUS}px`,
        border: `1px solid ${campurWarna(warna, t.garis, 30)}`,
        bgcolor: merah ? campurWarna(t.darurat, t.kertas, 6) : t.penanda,
        fontSize: 14,
        lineHeight: 1.7,
        color: t.t7,
        '& > svg': { flex: '0 0 16px', mt: '3px', color: warna },
        '& b': { color: t.t9 },
      }}
    >
      <IconAlertTriangle size={16} />
      <span>{children}</span>
    </Box>
  );
};

KotakBentrok.propTypes = { merah: PropTypes.bool, kotakRef: PropTypes.object, children: PropTypes.node };

// Buat jadwal baru (jadwal = null) atau ubah/jadwal ulang sesi yang masih "Terjadwal".
// `awal` mengisi nilai awal untuk sesi baru: { tanggal: Date, jam_mulai, jam_selesai, siswa }. `awal.siswa` boleh datang
// belakangan atau dicabut (murid tujuan yang menunggu pemeriksaan akses). `tahanMurid`: akses murid tujuan belum terbukti
// lagi; identitas murid disembunyikan dan simpan ditahan, isian lain tetap. `bisaLihatSemua`: koordinator, sehingga
// pemakaian ruang oleh guru BK lain ikut bisa diperiksa. `tahan` (mode Ubah): akses ke jadwalnya belum terbukti; node itu
// menggantikan seluruh isi formulir dan simpan ditahan, sedangkan isian tetap tersimpan. `jadwal` hanya salinan awal untuk
// draf; `terkini` (rincian terbaru yang terbukti) menentukan apakah masih boleh disimpan, dan `onLihatRincian` jalan kembalinya.
const JadwalFormDialog = ({
  jadwal, awal, peringatan, tahan = null, tahanMurid = false, bisaLihatSemua = false, terkini, onLihatRincian, onClose, onSuccess,
}) => {
  const t = useToken();
  const queryClient = useQueryClient();
  const isBaru = !jadwal;
  const terkunci = !isBaru && terkini ? sebabTerkunci(terkini) : '';
  // Hari ini menurut zona sekolah, bukan jam peramban: nilai awal dan batas bawah pemilih memakainya.
  const zonaSekolah = useSchoolTimezone();
  const hariIniYMD = hariIniDi(zonaSekolah);
  // Tanggal lampau hanya sah bila sama dengan tanggal ASLI jadwal yang diubah (backend: `cekLewat` hanya bila tanggal berubah);
  // jadwal baru dan pemindahan tanggal memakai hari sekolah. Hari sekolah dihitung ulang saat kirim.
  const [tanggalAsli] = useState(() => tanggalAsliJadwal(jadwal));
  const [tanggalAwal] = useState(() => tanggalAwalJadwal({ jadwal, awal, hariIniYMD }));
  const batasBawah = useMemo(() => (tanggalAsli && tanggalAsli < hariIniYMD ? null : parseTanggalYMD(hariIniYMD)), [tanggalAsli, hariIniYMD]);
  const tanggalDilarang = useCallback(
    (d) => { const ymd = formatTanggalYMD(d); return ymd !== null && !tanggalBolehDipilih(ymd, { tanggalAsli, hariIniYMD }); },
    [tanggalAsli, hariIniYMD],
  );
  const [form, setForm] = useState(() => ({
    tanggal: tanggalAwal,
    jam_mulai: jadwal?.jam_mulai || awal?.jam_mulai || '09:00',
    jam_selesai: jadwal?.jam_selesai || awal?.jam_selesai || '09:45',
    siswa: jadwal?.siswa || awal?.siswa || [],
    jenis_layanan: jadwal?.jenis_layanan?.kode || 'konseling_individu',
    topik: jadwal?.topik || '',
    lokasi: jadwal?.lokasi || 'Ruang BK 1',
    catatan: jadwal?.catatan || '',
  }));
  useSiswaTujuan(awal?.siswa, setForm);
  // Murid yang sudah ditolak server tidak tampil sebagai pilihan dan tidak ikut terkirim.
  const { ids: muridDitolak } = useTolakanMurid(queryClient);
  const siswa = form.siswa.filter((s) => !muridDitolak.has(s.id));
  // Daftar murid di server yang menjadi dasar isian: saat dialog dibuka, lalu yang terakhir dimuat atau disetujui.
  const [dasar, setDasar] = useState(() => jadwal?.siswa);
  // Daftar di server yang ternyata sudah berbeda dari `dasar`; simpan ditahan sampai dipilih sikapnya.
  const [berubah, setBerubah] = useState(null);
  // Mode Ubah: murid lama yang ditolak perlu persetujuan dan tetap tersimpan (tersembunyi) di isian, supaya kembali bila
  // aksesnya terbukti lagi.
  const keluar = useMuridKeluar(dasar, muridDitolak);
  const dikeluarkan = form.siswa.filter((s) => muridDitolak.has(s.id) && !keluar.idLama.has(s.id)).length;
  const [galat, setGalat] = useState({});
  const [galatKirim, setGalatKirim] = useState('');
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const ubahMurid = (v) => set('siswa', [...v, ...form.siswa.filter((s) => muridDitolak.has(s.id) && keluar.idLama.has(s.id))]);
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamMulai = useMemo(() => hmKeTanggal(form.jam_mulai), [form.jam_mulai]);
  const jamSelesai = useMemo(() => hmKeTanggal(form.jam_selesai), [form.jam_selesai]);

  // Jadwal pada tanggal yang dipilih, untuk memperingatkan bentrok sebelum dikirim. Satu permintaan per tanggal.
  const tanggalCek = formatTanggalYMD(form.tanggal);
  const paramsCek = { lingkup: bisaLihatSemua ? LINGKUP.SEMUA : LINGKUP.SAYA, tanggal_mulai: tanggalCek, tanggal_selesai: tanggalCek };
  // Peringatan bentrok menyebut nama murid, jadi salinan lama tidak dipakai.
  const { data: sesiTanggal } = useKueriPrivat({
    kunci: ['bk-jadwal', paramsCek],
    saringan: paramsCek,
    queryFn: () => ambilJadwal(paramsCek),
    enabled: Boolean(tanggalCek),
    staleTime: 0,
  });
  const mulaiMenit = keMenit(form.jam_mulai);
  const selesaiMenit = keMenit(form.jam_selesai);
  const beririsan = (Array.isArray(sesiTanggal) ? sesiTanggal : []).filter(
    (s) => s.id !== jadwal?.id && s.tanggal === tanggalCek && mulaiMenit != null && selesaiMenit > mulaiMenit
      && keMenit(s.jam_mulai) < selesaiMenit && keMenit(s.jam_selesai) > mulaiMenit,
  );
  // Server menolak bentrok dengan sesi Terjadwal milik sendiri. Ruang antar anggota tidak diperiksa server, jadi
  // hanya diperingatkan bila terlihat terpakai dan tidak pernah dinyatakan kosong.
  const bentrokSendiri = beririsan.filter((s) => s.bisa_ubah !== false && s.status?.kode === 'terjadwal');
  const lokasi = form.lokasi?.trim() || '';
  const ruangDipakai = RUANG.includes(lokasi)
    ? beririsan.filter((s) => s.bisa_ubah === false && s.status?.kode !== 'dibatalkan' && s.lokasi === lokasi)
    : [];
  const kotakBentrokRef = useRef(null);
  const rentang = (s) => `${jamTitik(s.jam_mulai)} – ${jamTitik(s.jam_selesai)}`;

  // Menahan kiriman kedua selama yang pertama masih menunggu; tombol nonaktif baru berlaku sesudah render.
  const sedangKirim = useRef(false);

  const mutation = useMutation(jagaMutasiSesi({
    mutationFn: async (payload) => {
      if (isBaru) return (await axiosInstance.post(`${BK_API}/jadwal`, payload)).data;
      // Server mengganti seluruh daftar murid tanpa memeriksa versinya, jadi daftarnya diambil ulang sekali sebelum
      // PATCH supaya perubahan dari perangkat atau tab lain tidak tertimpa diam-diam. Status dan hak ubah pada jawaban
      // itu juga diperiksa, jadi jadwal yang sudah tidak bisa diubah tidak dikirim.
      const sah = rekamSesi();
      const rincian = (await axiosInstance.get(`${BK_API}/jadwal/${jadwal.id}`)).data?.data;
      const terbaru = rincian?.siswa;
      if (!Array.isArray(terbaru)) throw new Error('Daftar murid jadwal belum bisa diperiksa');
      const sebab = sebabTerkunci(rincian);
      if (sebab) throw Object.assign(new Error(sebab), { sebab });
      if (!muridSama(terbaru, dasar)) throw Object.assign(new Error('Daftar murid sudah diubah'), { daftarTerbaru: terbaru });
      if (!sah()) throw galatSesiBerganti();
      return (await axiosInstance.patch(`${BK_API}/jadwal/${jadwal.id}`, payload)).data;
    },
    onSuccess: (_res, payload) => {
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
      queryClient.invalidateQueries({ queryKey: ['bk-jadwal-detail'] });
      onSuccess({
        judul: isBaru ? 'Jadwal dibuat' : 'Jadwal diubah',
        teks: ringkasanJadwal({ ...payload, siswa }),
        tanggal: payload.tanggal,
      });
    },
    onError: (err) => {
      if (err.daftarTerbaru) {
        setBerubah(err.daftarTerbaru);
        queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
        return;
      }
      // 409 bentrok / bukan lagi "Terjadwal": kalender di belakang dialog perlu disegarkan.
      if (err.sebab || isKonflik(err) || aksesDitolak(err)) {
        queryClient.invalidateQueries({ queryKey: ['bk-jadwal'] });
        queryClient.invalidateQueries({ queryKey: ['bk-jadwal-detail'] });
      }
      setGalatKirim(err.sebab || pesanGalat(err, 'Jadwal gagal disimpan'));
    },
    onSettled: (_data, err) => {
      if (err) sedangKirim.current = false;
    },
  }));

  // Dua sikap atas daftar yang sudah diubah di tempat lain: ambil daftar server, atau sadar mempertahankan isian.
  const muatDaftarTerbaru = () => {
    set('siswa', berubah);
    setDasar(berubah);
    setBerubah(null);
  };
  const tetapPakaiDaftarSaya = () => {
    setDasar(berubah);
    setBerubah(null);
  };
  const idTerbaru = himpunanId(berubah);
  const idDipilih = himpunanId(siswa);
  const idDasar = himpunanId(dasar);
  const terbaruTerlihat = (berubah || []).filter((s) => !muridDitolak.has(s.id));
  const terbaruTersembunyi = (berubah || []).length - terbaruTerlihat.length;
  const akanKeluar = terbaruTerlihat.filter((s) => !idDipilih.has(s.id));
  const akanKembali = berubah ? siswa.filter((s) => idDasar.has(s.id) && !idTerbaru.has(s.id)) : [];

  const handleSimpan = () => {
    if (tahan || terkunci || tahanMurid || keluar.perluSetuju || berubah) return undefined;
    const salah = {};
    if (!siswa.length) salah.murid = 'Pilih minimal satu murid';
    if (form.topik.trim().length < 3) salah.topik = 'Topik minimal 3 karakter';
    if (!form.jam_mulai) salah.mulai = 'Jam mulai wajib diisi.';
    if (!form.jam_selesai || form.jam_selesai <= form.jam_mulai) salah.selesai = 'Jam selesai harus setelah jam mulai';
    // Dievaluasi terhadap hari sekolah saat kirim; YMD yang divalidasi dipakai apa adanya pada payload.
    const { ymd: tanggalYMD, galat: galatTanggal } = periksaTanggalJadwal(form.tanggal, { tanggalAsli, hariIniYMD: hariIniDi(zonaSekolah) });
    if (galatTanggal) salah.tanggal = galatTanggal;
    setGalat(salah);
    setGalatKirim('');
    if (Object.keys(salah).length) return undefined;
    if (bentrokSendiri.length) return kotakBentrokRef.current?.scrollIntoView({ block: 'nearest' });
    if (sedangKirim.current) return undefined;
    sedangKirim.current = true;
    return mutation.mutate({
      tanggal: tanggalYMD,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai,
      siswa_ids: siswa.map((s) => s.id),
      jenis_layanan: form.jenis_layanan,
      topik: form.topik.trim(),
      lokasi: lokasi || null,
      catatan: form.catatan.trim() || null,
    });
  };

  const gayaGalat = {
    mt: '6px',
    p: 0,
    border: 0,
    bgcolor: 'transparent',
    color: t.t9,
    fontSize: 14,
    lineHeight: 1.5,
    '& .MuiAlert-icon': { mr: '6px', p: 0, color: t.darurat, alignItems: 'center' },
    '& .MuiAlert-message': { p: 0 },
  };
  const ikonGalat = <IconAlertCircle size={14} />;

  return (
    <DialogBk
      open
      onClose={onClose}
      sibuk={mutation.isPending}
      judul={isBaru ? 'Buat Jadwal Konseling' : 'Ubah jadwal konseling'}
      keterangan={isBaru ? 'Isi data sesi untuk murid yang akan ditemui.' : tahan ? undefined : labelTanggal(jadwal.tanggal)}
      lebar={560}
      tanpaBatal
      utama={(
        <>
          <Button
            variant="text"
            onClick={onClose}
            disabled={mutation.isPending}
            sx={{ '&&&.MuiButton-root': { border: `1px solid ${t.garis}`, background: t.kertas, '&:hover': { background: t.kabut } } }}
          >
            Batal
          </Button>
          <Button variant="contained" onClick={handleSimpan} disabled={mutation.isPending || Boolean(tahan) || Boolean(terkunci) || tahanMurid || keluar.perluSetuju || Boolean(berubah)}>
            {mutation.isPending ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </>
      )}
    >
      <Box sx={{ pt: '4px', fontFamily: FONT_ISI, borderRadius: '0px', '& .MuiInputBase-root': { minHeight: 40, [KASAR_BK]: { minHeight: 44 } } }}>
        {tahan || (
          <>
          {peringatan}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: '1fr 1fr', '& > :first-of-type': { gridColumn: '1 / -1' } } }}>
            <Isian label="Tanggal" untuk="jd-f-tanggal">
              <PemilihTanggal
                value={form.tanggal}
                onChange={(d) => set('tanggal', d)}
                minDate={batasBawah ?? undefined}
                shouldDisableDate={tanggalDilarang}
                slotProps={{ textField: { id: 'jd-f-tanggal', size: 'small', fullWidth: true } }}
              />
              {galat.tanggal && <Alert severity="error" icon={ikonGalat} sx={gayaGalat}>{galat.tanggal}</Alert>}
            </Isian>
            <Isian label="Mulai" untuk="jd-f-mulai">
              <PemilihJam
                value={jamMulai}
                onChange={(jam) => {
                  const mulai = jamKeHM(jam) ?? '';
                  // Pertahankan durasi 45 menit bila jam selesai belum disesuaikan.
                  setForm((p) => ({ ...p, jam_mulai: mulai, jam_selesai: mulai && p.jam_selesai <= mulai ? tambahMenit(mulai, 45) : p.jam_selesai }));
                }}
                slotProps={{ textField: { id: 'jd-f-mulai', size: 'small', fullWidth: true } }}
              />
              {galat.mulai && <Alert severity="error" icon={ikonGalat} sx={gayaGalat}>{galat.mulai}</Alert>}
            </Isian>
            <Isian label="Selesai" untuk="jd-f-selesai">
              <PemilihJam
                value={jamSelesai}
                onChange={(jam) => set('jam_selesai', jamKeHM(jam) ?? '')}
                slotProps={{ textField: { id: 'jd-f-selesai', size: 'small', fullWidth: true } }}
              />
              {galat.selesai && <Alert severity="error" icon={ikonGalat} sx={gayaGalat}>{galat.selesai}</Alert>}
            </Isian>
          </Box>

          {bentrokSendiri.length > 0 && (
            <KotakBentrok merah kotakRef={kotakBentrokRef}>
              <b>Bentrok dengan jadwal sendiri.</b> {bentrokSendiri.map((s) => `${namaRingkas(s)} ${rentang(s)}`).join('; ')}. Ubah jam sebelum menyimpan.
            </KotakBentrok>
          )}
          {ruangDipakai.length > 0 && (
            <KotakBentrok>
              <b>{lokasi} dipakai.</b> {ruangDipakai.map((s) => `${namaRingkas(s)} (${s.bk?.nama}) ${rentang(s)}`).join('; ')}. Jadwal tetap bisa disimpan.
            </KotakBentrok>
          )}

          <Isian label="Murid" untuk="jd-f-murid">
            {tahanMurid ? (
              <Alert severity="info">Murid disembunyikan sampai akses berhasil diperiksa.</Alert>
            ) : (
              <>
                {/* Pilihan tampil sebagai daftar di bawah isian, bukan chip di dalamnya. */}
                <Box sx={{ borderRadius: '0px', '& .MuiAutocomplete-tag': { display: 'none' }, '& .MuiAutocomplete-root .MuiOutlinedInput-root': { py: 0 } }}>
                  <SiswaBinaanAutocomplete value={siswa} onChange={ubahMurid} />
                </Box>
                {siswa.length > 0 && (
                  <Box component="ul" aria-label="Murid dipilih" sx={{ listStyle: 'none', m: '12px 0 0', p: 0, display: 'flex', flexDirection: 'column', gap: '8px', borderRadius: '0px' }}>
                    {siswa.map((s) => (
                      <Box component="li" key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '8px 8px 8px 12px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
                        <AvatarInisialBk inisial={inisial(s.nama)} />
                        <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, borderRadius: '0px' }}>
                          <Box component="b" sx={{ font: `600 14px/1.4 ${FONT_ISI}` }}>{s.nama}</Box>
                          <Box component="small" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>{s.kelas?.nama || '-'}</Box>
                        </Box>
                        <ButtonBase
                          aria-label={`Hapus ${s.nama} dari daftar`}
                          onClick={() => ubahMurid(siswa.filter((x) => x.id !== s.id))}
                          sx={{ flex: '0 0 36px', width: 36, height: 36, ml: 'auto', borderRadius: '8px', color: t.t7, '&:hover': { bgcolor: t.kertas }, [KASAR_BK]: { flexBasis: 44, width: 44, height: 44 } }}
                        >
                          <IconX size={16} />
                        </ButtonBase>
                      </Box>
                    ))}
                  </Box>
                )}
              </>
            )}
            {!tahanMurid && dikeluarkan > 0 && (
              <Alert severity="warning" sx={{ mt: 1 }}>{dikeluarkan} murid dikeluarkan dari isian karena tidak lagi dapat dibuka.</Alert>
            )}
            {galat.murid && <Alert severity="error" icon={ikonGalat} sx={gayaGalat}>{galat.murid}</Alert>}
          </Isian>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: '1fr' } }}>
            <Isian label="Jenis layanan" untuk="jd-f-jenis">
              <CustomSelect id="jd-f-jenis" value={form.jenis_layanan} onChange={(e) => set('jenis_layanan', e.target.value)} fullWidth size="small">
                {JENIS_LAYANAN.map((j) => <MenuItem key={j.kode} value={j.kode}>{j.label}</MenuItem>)}
              </CustomSelect>
            </Isian>
            <Isian label="Lokasi" untuk="jd-f-lokasi">
              <Autocomplete
                id="jd-f-lokasi"
                freeSolo
                options={LOKASI_SARAN}
                value={form.lokasi}
                onInputChange={(_e, v) => set('lokasi', v)}
                renderInput={(params) => <TextField {...params} size="small" />}
              />
            </Isian>
          </Box>

          <Isian label="Topik" untuk="jd-f-topik">
            <CustomOutlinedInput
              id="jd-f-topik"
              value={form.topik}
              onChange={(e) => set('topik', e.target.value)}
              placeholder="Mis. evaluasi kesepakatan kehadiran"
              size="small"
              fullWidth
              inputProps={{ maxLength: 120 }}
            />
            {galat.topik && <Alert severity="error" icon={ikonGalat} sx={gayaGalat}>{galat.topik}</Alert>}
          </Isian>
          <Isian label="Catatan persiapan (opsional)" untuk="jd-f-catatan">
            <CustomOutlinedInput id="jd-f-catatan" value={form.catatan} onChange={(e) => set('catatan', e.target.value)} multiline minRows={2} fullWidth />
          </Isian>

          {galatKirim && !terkunci && <Alert severity="error" sx={{ mb: '12px' }}>{galatKirim}</Alert>}
          {terkunci && (
            <Alert severity="warning" sx={{ mb: '12px' }}>
              <Box sx={{ borderRadius: '0px' }}><b>{terkunci}</b> Belum ada yang disimpan dari formulir ini.</Box>
              {onLihatRincian && (
                <Box sx={{ mt: '12px', borderRadius: '0px' }}>
                  <TombolKecil onClick={onLihatRincian} disabled={mutation.isPending}>Buang isian dan lihat rincian</TombolKecil>
                </Box>
              )}
            </Alert>
          )}
          {berubah && (
            <Alert severity="warning" sx={{ mb: '12px' }}>
              <Box sx={{ borderRadius: '0px' }}>
                <b>Daftar murid jadwal ini sudah diubah di tempat lain.</b> Belum ada yang disimpan dan isian di formulir tetap ada.
              </Box>
              <Box sx={{ mt: '6px', borderRadius: '0px' }}>
                Daftar terbaru: {sebutMurid(terbaruTerlihat) || 'tidak ada nama yang bisa ditampilkan'}.
                {terbaruTersembunyi > 0 && ` ${terbaruTersembunyi} murid lain tidak lagi dapat dibuka.`}
              </Box>
              {akanKeluar.length > 0 && (
                <Box sx={{ mt: '6px', borderRadius: '0px' }}>Menyimpan daftar di formulir akan mengeluarkan: {sebutMurid(akanKeluar)}.</Box>
              )}
              {akanKembali.length > 0 && (
                <Box sx={{ mt: '6px', borderRadius: '0px' }}>Menyimpan daftar di formulir akan mengembalikan: {sebutMurid(akanKembali)}.</Box>
              )}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mt: '12px', borderRadius: '0px' }}>
                <TombolKecil onClick={muatDaftarTerbaru}>Muat daftar terbaru</TombolKecil>
                <TombolKecil onClick={tetapPakaiDaftarSaya}>Tetap pakai daftar saya</TombolKecil>
              </Box>
            </Alert>
          )}
          {!tahanMurid && keluar.jumlah > 0 && (
            <PersetujuanKeluar jumlah={keluar.jumlah} objek="jadwal" disetujui={keluar.disetujui} onSetuju={keluar.setSetuju} />
          )}
          </>
        )}
      </Box>
    </DialogBk>
  );
};

JadwalFormDialog.propTypes = {
  jadwal: PropTypes.object,
  awal: PropTypes.object,
  peringatan: PropTypes.node,
  tahan: PropTypes.node,
  tahanMurid: PropTypes.bool,
  bisaLihatSemua: PropTypes.bool,
  terkini: PropTypes.object,
  onLihatRincian: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default JadwalFormDialog;
