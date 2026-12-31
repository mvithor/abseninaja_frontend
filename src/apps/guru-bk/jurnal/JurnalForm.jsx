import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useTolakanMurid } from 'src/components/jurnal-bk/muridDitolak';
import { useMuridKeluar } from 'src/components/jurnal-bk/useMuridKeluar';
import PersetujuanKeluar from 'src/components/jurnal-bk/PersetujuanKeluar';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import SiswaBinaanAutocomplete from 'src/components/jurnal-bk/SiswaBinaanAutocomplete';
import { useSiswaTujuan } from 'src/components/jurnal-bk/useMuridTujuan';
import {
  hariIniDi,
  JENIS_LAYANAN,
  KATEGORI_MASALAH,
  LAYANAN_KELOMPOK,
  STATUS_PENANGANAN,
  STATUS_PENANGANAN_OPTIONS,
} from 'src/components/jurnal-bk/jurnalConfig';
import { formatTanggalYMD, parseTanggalYMD } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { PESAN_TANGGAL_TIDAK_SAH, periksaTanggalJurnal, tanggalAwalJurnal } from './tanggalJurnal';
import DaftarMuridBerubah from './DaftarMuridBerubah';
import {
  Bagian,
  DaftarTerpilih,
  Isian,
  KakiFormulir,
  Opsional,
  Pilih,
  PilihStatus,
  SakelarRahasia,
} from './bagianFormulir';
import { ChipMurid, IsianLaci, RahasiaLaci } from './bagianFormulirLaci';
import { gayaIsian, gayaIsianLaci, gayaLabel, gayaLabelLaci } from './gayaFormulir';
import { TombolGaris, TombolUtama } from '../tampilan/potonganBk';
import { GAYA_DROPDOWN_LACI, GAYA_TOMBOL_LACI } from '../pengaduan/Detail/gayaLaci';
import { PONSEL_BK, useToken } from '../tampilan/tokenBk';

const MIN_JUDUL = 5;
const MAKS_JUDUL = 150;
const MAKS_JUDUL_LACI = 120;
// Tampilan isian bawaan sumber selagi akses sumber tidak terbukti.
const TERSEMBUNYI = { tanggal: null, jam_mulai: '', jam_selesai: '', jenis_layanan: 'konseling_individu', kategori: '', judul: '' };

// `hariIniYMD`: hari ini di zona sekolah. Catatan baru dimulai dari hari sekolah, bukan jam peramban; tanggal eksplisit
// dari sumber lain (`awal.tanggal`, mis. jadwal konseling) menimpanya.
const dariEntri = (entri, siswaAwal, awal = {}, hariIniYMD) => ({
  tanggal: tanggalAwalJurnal(entri, hariIniYMD),
  jam_mulai: entri?.jam_mulai || '',
  jam_selesai: entri?.jam_selesai || '',
  siswa: entri?.siswa || siswaAwal || [],
  jenis_layanan: entri?.jenis_layanan?.kode || 'konseling_individu',
  kategori: entri?.kategori?.kode || '',
  judul: entri?.judul || '',
  uraian: entri?.uraian || '',
  tindakan: entri?.tindakan || '',
  hasil: entri?.hasil || '',
  status: entri?.status?.kode || STATUS_PENANGANAN.SELESAI,
  rencana: entri?.tindak_lanjut?.rencana || '',
  tanggal_tl: entri?.tindak_lanjut?.tanggal ? parseTanggalYMD(entri.tindak_lanjut.tanggal) : null,
  rahasia: Boolean(entri?.rahasia),
  // Nilai awal dari sumber lain (jadwal konseling / pengaduan) untuk catatan baru.
  ...Object.fromEntries(Object.entries(awal).filter(([, v]) => v !== undefined && v !== null)),
});

// Form catatan penanganan, dipakai halaman Tambah dan Ubah. Validasi dasar di FE; validasi akhir
// (siswa di lingkup BK, hak ubah) di server.
// `tahan`: akses murid atau sumber isian belum terbukti; identitas murid, judul dari sumber (disunting atau tidak), dan
// isian bawaan sumber yang belum diganti guru disembunyikan serta nonaktif (nilainya tetap tersimpan); simpan ditahan.
// `galatKirim`: penolakan server atas kiriman terakhir, ditampilkan di dekat tombol Simpan.
// `kunciSimpan`: sumber catatan tidak bisa dicatat lagi; simpan ditahan, isian tetap terbaca.
// `bentrokMurid`: daftar murid terbaru di server bila berbeda dari saat formulir dibuka; simpan ditahan sampai pengguna
// memilih daftar mana yang dipakai, lalu `onBentrokSelesai(daftar)` menerima daftar server yang sudah diketahui itu.
// `varian="laci"`: susunan formulir di dalam laci pengaduan (satu kolom, uraian wajib); isian dan kirimannya sama.
const JurnalForm = ({
  entri, siswaAwal, nilaiAwal, keteranganUraian, tahan = false, galatKirim, kunciSimpan = false, bentrokMurid = null,
  onBentrokSelesai, onSubmit, onCancel, isSubmitting, varian,
}) => {
  const t = useToken();
  const laci = varian === 'laci';
  const Bidang = laci ? IsianLaci : Isian;
  const label = laci ? gayaLabelLaci : gayaLabel;
  const maksJudul = laci ? MAKS_JUDUL_LACI : MAKS_JUDUL;
  // "Hari ini" menurut zona waktu sekolah (server menolak tanggal masa depan dengan acuan yang sama).
  const zonaSekolah = useSchoolTimezone();
  const hariIniYMD = hariIniDi(zonaSekolah);
  const [form, setForm] = useState(() => dariEntri(entri, siswaAwal, nilaiAwal, hariIniYMD));
  useSiswaTujuan(siswaAwal, setForm);
  // Dipotret saat dipasang: induk berhenti memberikan `nilaiAwal` begitu sumbernya ditolak.
  const [bawaan] = useState(() => nilaiAwal || {});
  // Judul dari sumber disembunyikan apa pun suntingannya: potongan teks sumber tidak dapat dikenali dengan andal.
  const tersembunyi = (k) => tahan && k in TERSEMBUNYI && bawaan[k] != null
    && (k === 'judul' ? bawaan.judul !== '' : form[k] === bawaan[k]);
  const tampil = tahan
    ? { ...form, ...Object.fromEntries(Object.entries(TERSEMBUNYI).filter(([k]) => tersembunyi(k))) }
    : form;
  // Murid yang sudah ditolak server tidak tampil sebagai pilihan dan tidak ikut terkirim.
  const { ids: muridDitolak } = useTolakanMurid(useQueryClient());
  const siswa = form.siswa.filter((s) => !muridDitolak.has(s.id));
  // Mode Ubah: murid lama yang ditolak perlu persetujuan dan tetap tersimpan (tersembunyi) di isian, supaya kembali bila
  // aksesnya terbukti lagi.
  const [muridLama, setMuridLama] = useState(null);
  const keluar = useMuridKeluar(muridLama ?? entri?.siswa, muridDitolak);
  const pilihDaftar = (muat) => {
    if (muat) setForm((p) => ({ ...p, siswa: bentrokMurid }));
    setMuridLama(bentrokMurid);
    onBentrokSelesai(bentrokMurid);
  };
  const dikeluarkan = form.siswa.filter((s) => muridDitolak.has(s.id) && !keluar.idLama.has(s.id)).length;
  const ubahMurid = (v) => set('siswa', [...v, ...form.siswa.filter((s) => muridDitolak.has(s.id) && keluar.idLama.has(s.id))]);
  const [error, setError] = useState('');
  const [dicoba, setDicoba] = useState(false);
  const hariIniSekolah = useMemo(() => parseTanggalYMD(hariIniYMD), [hariIniYMD]);
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamMulai = useMemo(() => hmKeTanggal(tampil.jam_mulai), [tampil.jam_mulai]);
  const jamSelesai = useMemo(() => hmKeTanggal(tampil.jam_selesai), [tampil.jam_selesai]);

  const set = (name, value) => setForm((p) => ({ ...p, [name]: value }));
  const handleChange = (e) => set(e.target.name, e.target.value);

  const butuhTindakLanjut = form.status !== STATUS_PENANGANAN.SELESAI;
  const salah = {
    siswa: siswa.length === 0,
    kategori: !form.kategori,
    judul: form.judul.trim().length < MIN_JUDUL,
    jam_mulai: !form.jam_mulai,
    rencana: form.status === STATUS_PENANGANAN.TINDAK_LANJUT && !form.rencana.trim(),
    // Di laci setiap galat tampil di bawah isiannya.
    ...(laci && {
      tanggal: !form.tanggal,
      jam_selesai: Boolean(form.jam_selesai) && Boolean(form.jam_mulai) && form.jam_selesai <= form.jam_mulai,
      uraian: !form.uraian.trim(),
    }),
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting || tahan || kunciSimpan || bentrokMurid || keluar.perluSetuju) return;
    setDicoba(true);
    if (Object.values(salah).some(Boolean) || !form.tanggal) {
      setError(laci ? '' : 'Lengkapi isian yang ditandai merah.');
      // Laci panjang: fokus ke isian pertama yang salah, sesudah pesannya terpasang.
      const bingkai = laci ? e.currentTarget : null;
      if (bingkai) setTimeout(() => bingkai.querySelector('[data-galat] :is(input, textarea, [role="combobox"])')?.focus(), 0);
      return;
    }
    // Validasi ulang terhadap hari sekolah SAAT KIRIM (formulir dapat terbuka melewati tengah malam atau memuat tanggal awal
    // dari sumber lain), bukan hasil render lama.
    const { ymd: tanggalYMD, galat: galatTanggal } = periksaTanggalJurnal(form.tanggal, hariIniDi(zonaSekolah));
    if (galatTanggal) {
      setError(galatTanggal);
      return;
    }
    // Tanggal tindak lanjut (opsional) dibentuk sekali dan dipakai apa adanya; yang diisi tetapi tidak sah ditolak.
    const tanggalTl = butuhTindakLanjut && form.tanggal_tl ? formatTanggalYMD(form.tanggal_tl) : null;
    if (butuhTindakLanjut && form.tanggal_tl && tanggalTl === null) {
      setError(PESAN_TANGGAL_TIDAK_SAH);
      return;
    }
    if (form.jam_selesai && form.jam_selesai <= form.jam_mulai) {
      setError('Jam selesai harus setelah jam mulai.');
      return;
    }
    setError('');
    onSubmit({
      tanggal: tanggalYMD,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai || null,
      siswa_ids: siswa.map((s) => s.id),
      jenis_layanan: form.jenis_layanan,
      kategori: form.kategori,
      judul: form.judul.trim(),
      uraian: form.uraian.trim() || null,
      tindakan: form.tindakan.trim() || null,
      hasil: form.hasil.trim() || null,
      status: form.status,
      tindak_lanjut: butuhTindakLanjut ? { rencana: form.rencana.trim() || null, tanggal: tanggalTl } : null,
      rahasia: form.rahasia,
    });
  };

  const tandai = (kunci) => dicoba && salah[kunci];
  const pesan = (kunci, teks) => (tandai(kunci) ? teks : null);
  const teksArea = (name, judulIsian, lain, galat) => (
    <Bidang galat={galat}>
      <CustomFormLabel htmlFor={name} sx={label}>{judulIsian}</CustomFormLabel>
      <CustomOutlinedInput
        id={name}
        name={name}
        value={form[name]}
        onChange={handleChange}
        multiline
        minRows={3}
        fullWidth
        error={Boolean(galat)}
        inputProps={{ maxLength: 5000 }}
        {...lain}
      />
    </Bidang>
  );

  const isianTanggal = (
    <Bidang galat={pesan('tanggal', 'Tanggal wajib diisi.')}>
      <CustomFormLabel htmlFor="tanggal" sx={label}>Tanggal</CustomFormLabel>
      <PemilihTanggal id="tanggal" name="tanggal" value={tampil.tanggal} onChange={(d) => set('tanggal', d)} maxDate={hariIniSekolah} disabled={tersembunyi('tanggal')} />
    </Bidang>
  );
  const isianJamMulai = (
    <Bidang galat={pesan('jam_mulai', 'Jam mulai wajib diisi.')}>
      <CustomFormLabel htmlFor="jam_mulai" sx={label}>Jam mulai</CustomFormLabel>
      <PemilihJam
        id="jam_mulai"
        name="jam_mulai"
        value={jamMulai}
        disabled={tersembunyi('jam_mulai')}
        onChange={(jam) => set('jam_mulai', jamKeHM(jam) ?? '')}
        error={tandai('jam_mulai')}
      />
    </Bidang>
  );
  const isianJamSelesai = (
    <Bidang galat={pesan('jam_selesai', 'Jam selesai harus setelah jam mulai.')}>
      <CustomFormLabel htmlFor="jam_selesai" sx={label}>Jam selesai{laci ? ' (opsional)' : <Opsional />}</CustomFormLabel>
      <PemilihJam
        id="jam_selesai"
        name="jam_selesai"
        value={jamSelesai}
        disabled={tersembunyi('jam_selesai')}
        onChange={(jam) => set('jam_selesai', jamKeHM(jam) ?? '')}
        error={tandai('jam_selesai')}
      />
    </Bidang>
  );
  const Terpilih = laci ? ChipMurid : DaftarTerpilih;
  const isianMurid = (
    <Bidang galat={tahan ? null : pesan('siswa', 'Pilih sedikitnya satu murid.')}>
      {laci ? (
        <CustomFormLabel sx={label}>Murid terlibat (bila sudah teridentifikasi)</CustomFormLabel>
      ) : (
        <CustomFormLabel sx={label}>Murid</CustomFormLabel>
      )}
      {tahan ? (
        <Alert severity="info">Murid disembunyikan sampai akses berhasil diperiksa.</Alert>
      ) : (
        <>
          <SiswaBinaanAutocomplete
            value={siswa}
            onChange={ubahMurid}
            error={tandai('siswa')}
            daftarTerpisah
            placeholder={laci ? 'Cari nama murid' : undefined}
          />
          <Terpilih siswa={siswa} onKeluarkan={(id) => ubahMurid(siswa.filter((s) => s.id !== id))} />
        </>
      )}
      {!tahan && dikeluarkan > 0 && (
        <Alert severity="warning" sx={{ mt: 1 }}>{dikeluarkan} murid dikeluarkan dari isian karena tidak lagi dapat dibuka.</Alert>
      )}
      {!tahan && siswa.length > 1 && !LAYANAN_KELOMPOK.includes(form.jenis_layanan) && (
        <Box sx={{ mt: '8px', fontSize: 14, color: t.t7 }}>
          Lebih dari satu murid: pertimbangkan jenis layanan Konseling Kelompok atau Mediasi.
        </Box>
      )}
    </Bidang>
  );
  const isianLayanan = (
    <Bidang>
      <CustomFormLabel htmlFor="jr-f-jenis_layanan" sx={label}>Jenis layanan</CustomFormLabel>
      <Pilih
        name="jenis_layanan"
        label="Jenis layanan"
        value={tampil.jenis_layanan}
        nonaktif={tersembunyi('jenis_layanan')}
        opsi={JENIS_LAYANAN}
        onChange={handleChange}
        sxTombol={laci ? GAYA_DROPDOWN_LACI : undefined}
      />
    </Bidang>
  );
  const isianKategori = (
    <Bidang galat={pesan('kategori', 'Pilih kategori masalah.')}>
      <CustomFormLabel htmlFor="jr-f-kategori" sx={label}>Kategori masalah</CustomFormLabel>
      <Pilih
        name="kategori"
        label="Kategori masalah"
        value={tampil.kategori}
        nonaktif={tersembunyi('kategori')}
        kosong="Pilih kategori"
        opsi={KATEGORI_MASALAH}
        galat={tandai('kategori')}
        onChange={handleChange}
        sxTombol={laci ? GAYA_DROPDOWN_LACI : undefined}
      />
    </Bidang>
  );
  const isianRencana = butuhTindakLanjut && (
    <Bidang galat={pesan('rencana', 'Rencana tindak lanjut wajib diisi.')}>
      <CustomFormLabel htmlFor="rencana" sx={label}>
        {form.status === STATUS_PENANGANAN.DIRUJUK ? 'Dirujuk ke' : 'Rencana tindak lanjut'}
      </CustomFormLabel>
      <CustomOutlinedInput
        id="rencana"
        name="rencana"
        value={form.rencana}
        onChange={handleChange}
        error={tandai('rencana')}
        placeholder={form.status === STATUS_PENANGANAN.DIRUJUK ? 'Mis. psikolog puskesmas' : 'Mis. sesi konseling lanjutan'}
        fullWidth
        inputProps={{ maxLength: 5000 }}
      />
    </Bidang>
  );
  const isianTanggalTl = butuhTindakLanjut && (
    <Bidang>
      <CustomFormLabel htmlFor="tanggal_tl" sx={label}>Tanggal{laci ? ' tindak lanjut (opsional)' : <Opsional />}</CustomFormLabel>
      <PemilihTanggal id="tanggal_tl" name="tanggal_tl" value={form.tanggal_tl} onChange={(d) => set('tanggal_tl', d)} />
    </Bidang>
  );
  const isianJudul = (
    <Bidang
      galat={pesan('judul', form.judul.trim() ? `Ringkasan masalah minimal ${MIN_JUDUL} karakter.` : laci ? 'Ringkasan wajib diisi.' : 'Ringkasan masalah wajib diisi.')}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', borderRadius: '0px' }}>
        <CustomFormLabel htmlFor="judul" sx={label}>Ringkasan masalah</CustomFormLabel>
        {!laci && <Box component="span" sx={{ fontSize: 14, color: t.t5 }}>{`${tampil.judul.length}/${MAKS_JUDUL}`}</Box>}
      </Box>
      <CustomOutlinedInput
        id="judul"
        name="judul"
        value={tampil.judul}
        onChange={handleChange}
        // Selagi tersembunyi tidak bisa diketik, supaya isian yang tersimpan tidak tertimpa.
        disabled={tersembunyi('judul')}
        placeholder="Mis. Alpa tiga kali dalam dua pekan"
        error={tandai('judul')}
        inputProps={{ maxLength: maksJudul }}
        fullWidth
      />
    </Bidang>
  );
  const isianUraian = (
    <>
      {teksArea(
        'uraian',
        'Uraian dan kronologi',
        { placeholder: keteranganUraian ? 'Tulis dengan kata-kata sendiri.' : 'Apa yang terjadi, sejak kapan, dan siapa saja yang terlibat' },
        pesan('uraian', 'Uraian wajib diisi.'),
      )}
      {keteranganUraian && (
        <Box sx={laci ? { mt: '-12px', mb: '20px', fontSize: 13, lineHeight: 1.6, color: t.t5 } : { mt: '-8px', mb: '16px', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
          {keteranganUraian}
        </Box>
      )}
    </>
  );

  const galatKaki = (error || galatKirim || (!tahan && bentrokMurid)) ? (
    <>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      {galatKirim && <Alert severity="error" sx={{ mt: 1 }}>{galatKirim}</Alert>}
      {!tahan && bentrokMurid && (
        <DaftarMuridBerubah
          terbaru={bentrokMurid.filter((s) => !muridDitolak.has(s.id))}
          dipilih={siswa}
          onMuat={() => pilihDaftar(true)}
          onPertahankan={() => pilihDaftar(false)}
        />
      )}
    </>
  ) : null;
  const tidakBisaSimpan = tahan || kunciSimpan || Boolean(bentrokMurid) || keluar.perluSetuju;

  if (laci) {
    return (
      <Box component="form" onSubmit={handleSubmit} noValidate sx={[{ borderRadius: '0px' }, gayaIsianLaci(t)]}>
        {isianTanggal}
        {isianJamMulai}
        {isianJamSelesai}
        {isianMurid}
        {isianLayanan}
        {isianKategori}
        {isianJudul}
        {isianUraian}
        {teksArea('tindakan', 'Tindakan atau layanan yang diberikan')}
        {teksArea('hasil', 'Hasil')}
        <Bidang>
          <CustomFormLabel htmlFor="jr-f-status" sx={label}>Status</CustomFormLabel>
          <Pilih
            name="status"
            label="Status"
            value={form.status}
            opsi={STATUS_PENANGANAN_OPTIONS}
            onChange={handleChange}
            sxTombol={GAYA_DROPDOWN_LACI}
          />
        </Bidang>
        {isianRencana}
        {isianTanggalTl}
        <RahasiaLaci
          aktif={form.rahasia}
          onUbah={(v) => set('rahasia', v)}
          keterangan="Isi catatan rahasia hanya dapat dibaca oleh penulisnya. BK lain hanya melihat ringkasan, kategori, dan status."
        />
        {galatKaki && <Box sx={{ mb: '12px', borderRadius: '0px' }}>{galatKaki}</Box>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px', mt: '8px', borderRadius: '0px' }}>
          <TombolUtama type="submit" disabled={tidakBisaSimpan || isSubmitting} sx={GAYA_TOMBOL_LACI}>
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </TombolUtama>
          <TombolGaris onClick={onCancel} disabled={isSubmitting} sx={GAYA_TOMBOL_LACI}>Batal</TombolGaris>
        </Box>
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={[{ borderRadius: '0px' }, gayaIsian(t)]}>
      <Bagian judul="Waktu dan murid" keterangan="Kapan penanganan berlangsung dan siapa yang ditemui.">
        <Box sx={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
          {isianTanggal}
          {isianJamMulai}
          {isianJamSelesai}
        </Box>
        {isianMurid}
      </Bagian>

      <Bagian judul="Jenis penanganan" keterangan="Pilih layanan dan kategori masalah yang paling dekat.">
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
          {isianLayanan}
          {isianKategori}
        </Box>
        <Isian>
          <Box sx={gayaLabel}>Status</Box>
          <PilihStatus value={form.status} opsi={STATUS_PENANGANAN_OPTIONS} onChange={handleChange} />
        </Isian>
        {butuhTindakLanjut && (
          <Box sx={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
            {isianRencana}
            {isianTanggalTl}
          </Box>
        )}
      </Bagian>

      <Bagian judul="Isi catatan" keterangan="Tulis seperlunya, cukup untuk guru BK lain memahami keadaan bila perlu melanjutkan.">
        {isianJudul}
        {isianUraian}
        {teksArea('tindakan', 'Tindakan dan layanan yang diberikan')}
        {teksArea('hasil', <>Hasil<Opsional /></>)}
      </Bagian>

      <Bagian judul="Privasi">
        <SakelarRahasia
          aktif={form.rahasia}
          onUbah={(v) => set('rahasia', v)}
          keterangan="Isi catatan rahasia hanya dapat dibaca oleh penulisnya. Guru BK lain hanya melihat ringkasan, kategori, dan status."
        />
      </Bagian>

      {!tahan && keluar.jumlah > 0 && (
        <PersetujuanKeluar jumlah={keluar.jumlah} objek="catatan" disetujui={keluar.disetujui} onSetuju={keluar.setSetuju} />
      )}

      <KakiFormulir galat={galatKaki}>
        <SubmitButton isLoading={isSubmitting} disabled={tidakBisaSimpan}>
          Simpan
        </SubmitButton>
        <CancelButton onClick={onCancel} disabled={isSubmitting}>Batal</CancelButton>
      </KakiFormulir>
    </Box>
  );
};

JurnalForm.propTypes = {
  entri: PropTypes.object,
  siswaAwal: PropTypes.array,
  nilaiAwal: PropTypes.object,
  keteranganUraian: PropTypes.string,
  tahan: PropTypes.bool,
  galatKirim: PropTypes.string,
  kunciSimpan: PropTypes.bool,
  bentrokMurid: PropTypes.array,
  onBentrokSelesai: PropTypes.func,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  isSubmitting: PropTypes.bool,
  varian: PropTypes.oneOf(['laci']),
};

export default JurnalForm;
