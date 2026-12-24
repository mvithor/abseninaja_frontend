import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem } from '@mui/material';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import FilterButton from 'src/components/button-group/FilterButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { useSemesterTerpilih, labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { useJenisPerangkat } from 'src/components/perangkat-ajar/useJenisPerangkat';
import { pesanGalatFile, unduhFile } from 'src/components/perangkat-ajar/perangkatAjarApi';
import {
  pesanGalat,
  STATUS_CONFIG,
  STATUS_PERANGKAT,
  WAKA_API,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { PONSEL } from 'src/apps/admin-sekolah/dasbor/umum/layar';
import { useToast } from 'src/apps/admin-sekolah/dasbor/umum/konteksToast';
import HalamanWaka from 'src/apps/waka-kurikulum/tampilan/HalamanWaka';
import KepalaHalaman from 'src/apps/waka-kurikulum/tampilan/KepalaHalaman';
import { KolomCari } from 'src/apps/waka-kurikulum/tampilan/Alat';
import IkonWaka from 'src/apps/waka-kurikulum/tampilan/IkonWaka';
import { KeadaanGagal, KeadaanKosong, Rangka } from 'src/apps/waka-kurikulum/tampilan/Keadaan';
import {
  dukungWord,
  folderGuru,
  folderJenis,
  formatUkuran,
  hitungan,
  isiZip,
  opsiLingkup,
  paramLingkup,
  SARINGAN_BAWAAN,
  statusZip,
  zipTerlaluBesar,
} from 'src/apps/waka-kurikulum/arsip/aturanArsip';
import DaftarBerkas from 'src/apps/waka-kurikulum/arsip/DaftarBerkas';
import DaftarFolder from 'src/apps/waka-kurikulum/arsip/DaftarFolder';
import DialogDokumen from 'src/apps/waka-kurikulum/arsip/DialogDokumen';
import MenuUnduh from 'src/apps/waka-kurikulum/arsip/MenuUnduh';
import 'src/apps/waka-kurikulum/arsip/arsip.css';

const JUDUL = 'Arsip Perangkat Ajar';
const KETERANGAN = 'Cari, lihat, dan unduh dokumen dari semester mana pun';
const TERLALU_BESAR = 'Ukuran arsip melebihi 500MB. Persempit filter (pilih satu semester atau jenis).';

const STATUS_ARSIP_OPTIONS = [
  { value: '', label: 'Semua Status' },
  ...[STATUS_PERANGKAT.DISETUJUI, STATUS_PERANGKAT.MENUNGGU_VALIDASI, STATUS_PERANGKAT.PERLU_REVISI].map((value) => ({
    value,
    label: STATUS_CONFIG[value].label,
  })),
];

const gayaSemester = (t) => ({ '&:hover': { background: t.admin.warna.kertas }, [PONSEL]: { minHeight: 44 } });

// Seluruh hasil saringan diambil sekali (tanpa `limit`): folder dan hitungannya disusun dari daftar ini.
const fetchArsip = async (params) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/arsip`, { params });
  return {
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    ringkasan: res.data?.meta?.ringkasan || null,
  };
};

const IsiArsip = () => {
  const zona = useSchoolTimezone();
  const toast = useToast();
  const [lingkupDipilih, setLingkupDipilih] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(SARINGAN_BAWAAN);
  const [draft, setDraft] = useState(SARINGAN_BAWAAN);
  const [filterOpen, setFilterOpen] = useState(false);
  const [kelompok, setKelompok] = useState('jenis');
  const [folder, setFolder] = useState('');
  const [dibuka, setDibuka] = useState(null);
  const [sedang, setSedang] = useState(false);
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu unduhan.
  const mengunduhRef = useRef(false);
  const isiRef = useRef(null);
  const fokusRef = useRef('');

  const semester = useSemesterTerpilih(WAKA_API);
  const { data: jenisList = [] } = useJenisPerangkat(WAKA_API);

  // Bawaan: semester dari alamat, atau semester aktif.
  const lingkup = lingkupDipilih || (semester.semesterId ? `s:${semester.semesterId}` : '');
  const opsi = useMemo(() => opsiLingkup(semester.options, labelSemester), [semester.options]);
  const teksLingkup = opsi.find((o) => o.nilai === lingkup)?.teks
    ?? (semester.isLoading ? 'Memuat semester...' : 'Pilih semester');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Parameter saringan dipakai bersama daftar dan unduhan, supaya isi unduhan = yang terlihat.
  const filterParams = useMemo(
    () => ({
      ...paramLingkup(lingkup),
      jenis: filters.jenis || undefined,
      status: filters.status || undefined,
      q: search || undefined,
    }),
    [lingkup, filters, search],
  );

  const arsip = useQuery({
    queryKey: ['waka-arsip', filterParams],
    queryFn: () => fetchArsip(filterParams),
    enabled: !!lingkup,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const dokumen = useMemo(() => arsip.data?.list ?? [], [arsip.data]);
  // Selama saringan baru dimuat, daftar masih milik saringan sebelumnya.
  const usang = arsip.isPlaceholderData;
  // Luring: kueri ditahan tanpa galat. Tanpa ini arsip terbaca kosong, atau masih menampilkan hasil saringan lama.
  const luring = arsip.fetchStatus === 'paused' && (!arsip.data || usang);
  const disaring = Boolean(filters.jenis || filters.status);
  // Server dengan Word: ZIP memuat PDF dan lampirannya, dan bisa disaring per guru.
  const adaWord = useMemo(() => dukungWord(dokumen), [dokumen]);
  const berkasZip = adaWord ? { berkas: 'semua' } : {};
  const semuaSemester = lingkup.startsWith('t:');
  const daftarFolder = useMemo(() => {
    if (kelompok === 'guru') return folderGuru(dokumen);
    return folderJenis(dokumen, filters.jenis ? jenisList.filter((j) => j.kode === filters.jenis) : jenisList, disaring);
  }, [kelompok, dokumen, jenisList, filters.jenis, disaring]);
  const folderTerbuka = daftarFolder.find((f) => f.kunci === folder);

  // Sesudah masuk atau keluar folder, fokus ikut ke tombol yang sepadan.
  useEffect(() => {
    if (!fokusRef.current) return;
    isiRef.current?.querySelector(`[data-fokus="${fokusRef.current}"]`)?.focus();
    fokusRef.current = '';
  }, [folder]);

  const bukaFolder = (kunci) => {
    fokusRef.current = 'naik';
    setFolder(kunci);
  };
  const naik = () => {
    fokusRef.current = folder;
    setFolder('');
  };

  const unduh = async (path, params, nama, judulBerhasil) => {
    if (mengunduhRef.current) return;
    mengunduhRef.current = true;
    setSedang(true);
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    ).toString();
    try {
      await unduhFile(`${WAKA_API}/perangkat-ajar/arsip/${path}${query ? `?${query}` : ''}`, nama);
      toast({ judul: judulBerhasil });
    } catch (err) {
      toast({ judul: 'Ekspor gagal', teks: await pesanGalatFile(err, 'Silakan coba lagi.'), jenis: 'galat' });
    } finally {
      mengunduhRef.current = false;
      setSedang(false);
    }
  };
  const unduhZip = (params) =>
    unduh('unduh-zip', { ...params, ...berkasZip }, 'arsip-perangkat-ajar.zip', 'Unduhan disiapkan');
  const unduhRekap = (format) =>
    unduh('rekap', { ...filterParams, format }, `rekap-perangkat-ajar.${format}`, 'Rekap disiapkan');

  const butirZip = (kunci, judul, isi, params) => ({
    kunci,
    judul,
    ket: zipTerlaluBesar(isi) ? TERLALU_BESAR : hitungan(isi),
    nonaktif: !lingkup || usang || isi.length === 0 || zipTerlaluBesar(isi),
    jalankan: () => unduhZip(params),
  });
  const butirRekap = (kunci, judul, ket) => ({
    kunci,
    judul,
    ket,
    nonaktif: !lingkup || usang || dokumen.length === 0,
    jalankan: () => unduhRekap(kunci),
  });
  const butir = [
    butirZip('zip', 'Semua berkas (ZIP)', isiZip(dokumen, filters.status), { ...filterParams, status: statusZip(filters.status) }),
    !filters.status && butirZip('zip-semua', 'Termasuk belum disetujui (ZIP)', dokumen, filterParams),
    butirRekap('xlsx', 'Rekap Excel', 'Rekap per guru, lembar kerja'),
    butirRekap('pdf', 'Rekap PDF', 'Rekap per guru, siap cetak'),
  ].filter(Boolean);
  const labelZip = STATUS_CONFIG[statusZip(filters.status)].label.toLowerCase();

  const pilihKelompok = (nilai) => {
    setKelompok(nilai);
    setFolder('');
  };
  const pilihLingkup = (nilai) => {
    setLingkupDipilih(nilai);
    setFolder('');
  };
  const hapusPencarian = () => {
    setSearchInput('');
    setSearch('');
  };
  const openFilter = () => {
    setDraft(filters);
    setFilterOpen(true);
  };
  const applyFilter = () => {
    setFilters(draft);
    setFolder('');
    setFilterOpen(false);
  };

  const labelStatusAktif = filters.status && STATUS_CONFIG[filters.status].label;
  const labelJenisAktif = jenisList.find((j) => j.kode === filters.jenis)?.label;

  const kosong = () => (
    <KeadaanKosong
      ikon="arsip"
      judul={search || disaring ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen di arsip ini'}
      teks={search || disaring
        ? 'Coba kata lain atau ganti semester.'
        : 'Dokumen muncul setelah guru mengunggah dan Waka Kurikulum memvalidasi.'}
    >
      {search && <button type="button" className="dabt lunak" onClick={hapusPencarian}>Hapus pencarian</button>}
    </KeadaanKosong>
  );

  const daftar = (isi, lain) => (
    <DaftarBerkas dokumen={isi} zona={zona} denganSemester={semuaSemester} onLihat={setDibuka} {...lain} />
  );

  const isi = () => {
    if (semester.isError || semester.luring) {
      return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => semester.refetch()} />;
    }
    if (semester.isLoading || arsip.isLoading) {
      return (
        <div className="wskl ar-muat">
          <Rangka /><Rangka /><Rangka />
          <span className="vh" role="status">Memuat arsip</span>
        </div>
      );
    }
    if (arsip.isError || luring) {
      return (
        <div className="ar-muat">
          <KeadaanGagal
            judul="Arsip belum bisa dimuat"
            pesan={pesanGalat(arsip.error, 'Koneksi ke server terputus. Coba lagi beberapa saat.')}
            onUlang={() => arsip.refetch()}
          />
        </div>
      );
    }
    if (search) {
      return dokumen.length ? (
        <>
          <p className="ar-jdl" role="status">{usang ? 'Mencari...' : `${dokumen.length} dokumen cocok dengan pencarian`}</p>
          {daftar(dokumen, { denganJenis: true })}
        </>
      ) : kosong();
    }
    if (dokumen.length === 0) return kosong();
    if (folderTerbuka) {
      const besar = zipTerlaluBesar(folderTerbuka.dokumen);
      return (
        <>
          <div className="ar-fh">
            <nav aria-label="Jejak folder">
              <button type="button" className="wln" data-fokus="naik" onClick={naik}>Semua folder</button>
              <span aria-hidden="true">/</span>
              <b aria-current="page">{folderTerbuka.judul}</b>
            </nav>
            <span>{hitungan(folderTerbuka.dokumen)}</span>
            {/* Server lama tidak menyaring ZIP per guru, jadi di folder guru tombolnya hanya ada pada server baru. */}
            {(!folderTerbuka.guru || adaWord) && (
              <button
                type="button"
                className="dabt lunak"
                disabled={sedang || usang || besar || folderTerbuka.dokumen.length === 0}
                title={besar ? TERLALU_BESAR : undefined}
                onClick={() => unduhZip({
                  ...filterParams,
                  ...(folderTerbuka.guru ? { guru_id: folderTerbuka.kunci.slice(2) } : { jenis: folderTerbuka.kode }),
                })}
              >
                <IkonWaka nama="unduh" s={16} />
                Unduh folder (ZIP)
              </button>
            )}
          </div>
          {folderTerbuka.dokumen.length ? daftar(folderTerbuka.dokumen, { denganJenis: folderTerbuka.guru }) : kosong()}
        </>
      );
    }
    const ringkasan = arsip.data?.ringkasan;
    return (
      <>
        <DaftarFolder folder={daftarFolder} denganKemajuan={!filters.status} onBuka={bukaFolder} />
        {ringkasan && (
          <p className="ar-jdl">
            {`${dokumen.length} dokumen · ${ringkasan.jumlah_guru} guru · ${ringkasan.disetujui} disetujui · total ${formatUkuran(ringkasan.ukuran_total)}`}
          </p>
        )}
      </>
    );
  };

  return (
    <>
      <KepalaHalaman judul={JUDUL} sub={[KETERANGAN]}>
        <MenuUnduh
          butir={butir}
          sedang={sedang}
          catatan={`ZIP berisi ${adaWord ? 'PDF dan lampiran Word' : 'PDF'} dari dokumen berstatus ${labelZip}, sesuai semester dan pencarian.`}
        />
      </KepalaHalaman>

      <section className="kt ar-kt">
        <div className="walat">
          <div className="wsm">
            <Dropdown
              id="waka-arsip-semester"
              label="Pilih semester"
              teks={teksLingkup}
              opsi={opsi.map((o) => ({ ...o, dipilih: o.nilai === lingkup }))}
              onPilih={pilihLingkup}
              abaikanPilihUlang
              nonaktif={semester.isLoading || opsi.length === 0}
              sxTombol={gayaSemester}
              tinggiOpsi={44}
            />
          </div>
          <KolomCari
            nilai={searchInput}
            onUbah={(v) => setSearchInput(v.slice(0, 100))}
            petunjuk="Cari nama berkas, guru, atau kelas"
            label="Cari nama berkas, guru, atau kelas"
          />
          <div className="ar-saring">
            <FilterButton onClick={openFilter} sx={{ width: 44, height: 44 }} />
            {labelJenisAktif && <Chip size="small" label={labelJenisAktif} onDelete={() => setFilters((f) => ({ ...f, jenis: '' }))} />}
            {labelStatusAktif && (
              <Chip size="small" color="primary" variant="outlined" label={labelStatusAktif} onDelete={() => setFilters((f) => ({ ...f, status: '' }))} />
            )}
          </div>
          <span className="wsp" />
          <div className="ar-tab" role="group" aria-label="Kelompokkan folder">
            {[['jenis', 'Per jenis'], ['guru', 'Per guru']].map(([nilai, teks]) => (
              <button type="button" key={nilai} aria-pressed={kelompok === nilai} onClick={() => pilihKelompok(nilai)}>
                {teks}
              </button>
            ))}
          </div>
        </div>
        <div ref={isiRef}>{isi()}</div>
      </section>

      <Dialog open={filterOpen} onClose={() => setFilterOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Filter Arsip</DialogTitle>
        <DialogContent>
          <CustomFormLabel htmlFor="jenis" sx={{ mt: 1.85 }}>Jenis Perangkat Ajar</CustomFormLabel>
          <CustomSelect
            id="jenis"
            value={draft.jenis}
            onChange={(e) => setDraft((p) => ({ ...p, jenis: e.target.value }))}
            fullWidth
            displayEmpty
          >
            <MenuItem value="">Semua Jenis</MenuItem>
            {jenisList.map((j) => (
              <MenuItem key={j.kode} value={j.kode}>{j.label}</MenuItem>
            ))}
          </CustomSelect>

          <CustomFormLabel htmlFor="status" sx={{ mt: 1.85 }}>Status Dokumen</CustomFormLabel>
          <CustomSelect
            id="status"
            value={draft.status}
            onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value }))}
            fullWidth
            displayEmpty
          >
            {STATUS_ARSIP_OPTIONS.map((opt) => (
              <MenuItem key={opt.value || 'semua'} value={opt.value}>{opt.label}</MenuItem>
            ))}
          </CustomSelect>

          <Box sx={{ mt: 3, mb: -2, display: 'flex', gap: 1 }}>
            <Button onClick={() => setFilterOpen(false)}>Batal</Button>
            <Button onClick={() => setDraft(SARINGAN_BAWAAN)} color="secondary" variant="outlined">Reset</Button>
            <Button onClick={applyFilter} variant="contained">Terapkan</Button>
          </Box>
        </DialogContent>
        <DialogActions />
      </Dialog>

      {dibuka && <DialogDokumen key={dibuka.dokumen_id} dokumen={dibuka} zona={zona} onTutup={() => setDibuka(null)} />}
    </>
  );
};

const ArsipPerangkatAjarList = () => (
  <HalamanWaka judul={JUDUL} keterangan="Arsip Perangkat Ajar per Semester / Tahun Ajaran" kelas="wk-arsip">
    <IsiArsip />
  </HalamanWaka>
);

export default ArsipPerangkatAjarList;
