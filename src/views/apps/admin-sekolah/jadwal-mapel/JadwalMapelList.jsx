import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { validate as isUUID } from "uuid";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import { KolomCari, Segmen } from "src/components/ui/Alat";
import Ikon from "src/components/ui/Ikon";
import { BARIS_AWAL } from "src/components/ui/barisPerHalaman.js";
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/components/ui/Keadaan";
import JadwalMapelTable from "src/apps/admin-sekolah/jadwal-mapel/List/JadwalMapelTable";
import axiosInstance from "src/utils/axiosInstance";
import { opsiKelasDropdown } from 'src/apps/admin-sekolah/opsiDropdown';
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { useLayar, useKonfigSemester } from 'src/portals/konteksLayar';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from 'src/apps/admin-sekolah/versiData';
import SemesterKosong from "src/components/semester-kosong/SemesterKosong";
import { adalahTanpaSemesterAktif } from "src/utils/semesterKosong";
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import { DialogJadwal, HalamanPenyusunan, KakiDialog, TombolUtama } from "src/apps/admin-sekolah/penyusunan-jadwal/Bagian";
import KisiJadwal, { Terisi } from "src/apps/admin-sekolah/penyusunan-jadwal/KisiJadwal";
import DialogIsiJam from "src/apps/admin-sekolah/penyusunan-jadwal/DialogIsiJam";
import DialogGuru from "src/apps/admin-sekolah/penyusunan-jadwal/DialogGuru";
import { susunHari, waktuTitik } from "src/apps/admin-sekolah/penyusunan-jadwal/susun";
import useSusunan from "src/apps/admin-sekolah/penyusunan-jadwal/useSusunan";

const URUTAN = [
  { nilai: 'hari-asc', teks: 'Urut hari Senin dulu' },
  { nilai: 'hari-desc', teks: 'Urut hari terakhir dulu' },
  { nilai: 'waktu-asc', teks: 'Urut jam awal dulu' },
  { nilai: 'waktu-desc', teks: 'Urut jam akhir dulu' },
  { nilai: 'kelas-asc', teks: 'Urut kelas A-Z' },
  { nilai: 'kelas-desc', teks: 'Urut kelas Z-A' },
  { nilai: 'mapel-asc', teks: 'Urut mapel A-Z' },
  { nilai: 'mapel-desc', teks: 'Urut mapel Z-A' },
  { nilai: 'guru-asc', teks: 'Urut guru A-Z' },
  { nilai: 'guru-desc', teks: 'Urut guru Z-A' },
  { nilai: 'kategori-asc', teks: 'Urut kategori A-Z' },
  { nilai: 'kategori-desc', teks: 'Urut kategori Z-A' },
];

const PERLU_KISI = ['offering', 'guruMapel', 'jadwal', 'waktu', 'hari', 'kelas'];

const fetchJadwalMapelPaged = async ({ queryKey }) => {
  const [, params] = queryKey;
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", String(params.limit ?? 10));
  // sorting
  if (params.filters?.sort_by) qs.set("sort_by", params.filters.sort_by);
  if (params.filters?.sort_order) qs.set("sort_order", params.filters.sort_order);
  // q & filters
  const f = params.filters || {};
  if (f.q) qs.append("q", f.q);
  if (f.kelas_id) qs.append("kelas_id", f.kelas_id);
  if (f.hari_id) qs.append("hari_id", f.hari_id);
  if (f.guru_id) qs.append("guru_id", f.guru_id);
  // dropdown mapel = offering_id (kirim fallback mapel_id jika backend lama masih pakai)
  if (f.offering_id) {
    qs.append("offering_id", f.offering_id);
    qs.append("mapel_id", f.offering_id);
  }

  const url = `/api/v1/admin-sekolah/jadwal-mapel?${qs.toString()}`;
  const res = await axiosInstance.get(url);
  return {
    rows: Array.isArray(res.data?.data) ? res.data.data : [],
    meta: res.data?.meta || { page: 1, limit: params.limit ?? 10, total: 0, total_pages: 0 },
  };
};

const JadwalMapelList = () => {
  const [page, setPage] = useState(0);          // zero-based UI
  const [rowsPerPage, setRowsPerPage] = useState(BARIS_AWAL);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tampilan, setTampilan] = useState('kisi');
  const [searchParams, setSearchParams] = useSearchParams();
  // { hari, jam, isi } = isi jam; { offeringId } = pilih guru
  const [dialog, setDialog] = useState(null);
  // Baris Daftar yang menunggu persetujuan hapus.
  const [akanDihapus, setAkanDihapus] = useState(null);

  const [filters, setFilters] = useState({
    q: "",
    kelas_id: null,         // null = belum dipilih di sini, ikut tautan
    hari_id: "",
    offering_id: "",        // dropdown mapel = offering
    guru_id: "",
    sort_by: "hari",        // hari | waktu | kelas | mapel | guru | kategori
    sort_order: "asc",
  });
  const atur = (baru) => { setFilters((p) => ({ ...p, ...baru })); setPage(0); };

  const navigate = useNavigate();
  const layar = useLayar('jadwal-mapel');
  const konfigSemester = useKonfigSemester();
  const queryClient = useQueryClient();

  const effectiveLimit = rowsPerPage === -1 ? "all" : rowsPerPage;
  const daftarBuka = tampilan === 'daftar';
  const d = useSusunan(PERLU_KISI);
  const daftarKelas = d.kelas.data ?? [];
  // `?kelas_id=` (mis. dari tombol Lihat jadwal di halaman Kelas): kisi menampilkan kelas itu dan saringan daftar
  // mengikutinya, juga sesudah kelas di kisi diganti (alamat ikut berubah). Nilai yang tidak ada di daftar kelas diabaikan.
  const [dariTautan] = useState(() => searchParams.get('kelas_id') !== null);
  const kelasAlamat = dariTautan ? searchParams.get('kelas_id') : null;
  const kelasSaring = filters.kelas_id ?? (daftarKelas.some((k) => String(k.id) === kelasAlamat) ? kelasAlamat : '');
  const saringan = { ...filters, kelas_id: kelasSaring };

  const { data, isLoading, isError, error: queryError, refetch } = useQuery({
    queryKey: [
      "jadwal-mapel-paged",
      {
        page: page + 1,              // server expects 1-based
        limit: effectiveLimit,
        filters: saringan,
      },
    ],
    queryFn: fetchJadwalMapelPaged,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    enabled: daftarBuka,
  });
  // Daftar kelas dimuat sejak halaman dibuka lewat pembuat opsi bersama (simpanan yang sama dengan kisi).
  useEffect(() => { queryClient.prefetchQuery?.(opsiKelasDropdown(axiosInstance)); }, [queryClient]);
  const guru = useQuery({
    queryKey: ['guruOptions', 'susun'],
    queryFn: async () => {
      const res = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/guru");
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
    enabled: daftarBuka,
  });

  // Pilihan yang sudah hilang dari opsinya kembali ke "Semua", supaya label dan isi daftar sama.
  const hilang = [['kelas_id', d.kelas.data], ['hari_id', d.hari.data], ['offering_id', d.offering.data], ['guru_id', guru.data]]
    .filter(([kunci, opsi]) => filters[kunci] && Array.isArray(opsi) && !opsi.some((x) => String(x.id) === String(filters[kunci])));
  if (hilang.length) atur(Object.fromEntries(hilang.map(([kunci]) => [kunci, ''])));

  const rows = data?.rows ?? [];
  const meta = data?.meta ?? { page: 1, limit: effectiveLimit, total: 0, total_pages: 0 };
  const totalCount = meta.total ?? rows.length;

  // delete
  const deleteMutation = useMutation({
    // Tanpa jaringan permintaan gagal dengan pesan; bila ditunda, konfirmasi yang terkunci tidak bisa ditutup.
    networkMode: 'always',
    mutationFn: async (id) => {
      // `versi` dari potret baris saat konfirmasi dibuka: baris yang berubah sesudahnya ditolak server.
      const versi = (akanDihapus ?? rows.find((r) => r.id === id))?.versi;
      const res = await axiosInstance.delete(denganVersi(`/api/v1/admin-sekolah/jadwal-mapel/${id}`, versi), konfigSemester);
      return res.data;
    },
    onSuccess: (resp) => {
      muatUlangAngkaDasbor(queryClient);
      setSuccess(resp?.msg || "Jadwal Mapel berhasil dihapus");
      setTimeout(() => setSuccess(""), 2500);
      // Ditunggu: konfirmasi baru tertutup sesudah baris yang dihapus hilang dari daftar.
      return queryClient.invalidateQueries({ queryKey: ["jadwal-mapel-paged"] });
    },
    onError: (err) => {
      if (dataBerubah(err)) {
        queryClient.invalidateQueries({ queryKey: ["jadwal-mapel-paged"] });
        setError(PESAN_DATA_BERUBAH);
        setTimeout(() => setError(""), 6000);
        return;
      }
      const errorDetails = err?.response?.data?.errors || [];
      const errorMsg = err?.response?.data?.msg || "Terjadi kesalahan saat menghapus data jadwal mapel";
      setError(errorDetails.length ? errorDetails.join(", ") : errorMsg);
      setTimeout(() => setError(""), 3000);
    },
    onSettled: () => setAkanDihapus(null),
  });

  const handleDelete = (id) => {
    if (!id || !isUUID(id)) {
      setError("Jadwal mata pelajaran tidak ditemukan");
      return;
    }
    setAkanDihapus(rows.find((r) => r.id === id) ?? { id });
  };

  // pagination handlers
  const handleChangePage = (_e, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (e) => {
    const next = parseInt(e.target.value, 10);
    setRowsPerPage(next);
    setPage(0);
  };

  // navigations
  const handleAdd = () => navigate(layar.alamat('jadwal-mapel/tambah-jadwal'));
  const handleEdit = (id) => {
    if (!id || !isUUID(id)) return;
    navigate(layar.alamat(`jadwal-mapel/edit/${id}`));
  };

  const hari = d.waktu.data && d.hari.data ? susunHari(d.waktu.data, d.hari.data) : null;
  const semua = PERLU_KISI.map((n) => d[n]);
  const gagalKisi = semua.find((x) => x.galat);
  const semesterKosong = semua.some((x) => adalahTanpaSemesterAktif(x.galat));
  const diminta = searchParams.get('kelas_id');
  const urutanKelas = daftarKelas.findIndex((k) => String(k.id) === diminta);
  const posisi = urutanKelas < 0 ? 0 : urutanKelas;
  const kelas = daftarKelas[posisi]?.nama_kelas ?? '';
  const pilihKelas = (id) => setSearchParams({ kelas_id: String(id) }, { replace: true });
  const siap = Boolean(hari && d.jadwal.data && d.offering.data && d.guruMapel.data && d.kelas.data);

  const pilihan = (nilai, semuaTeks, butir) => [
    { nilai: 'semua', teks: semuaTeks, dipilih: !nilai },
    ...butir.map((x) => ({ ...x, dipilih: x.nilai === String(nilai) })),
  ];
  const saring = (id, label, kunci, opsi) => (
    <div className="js-sar">
      <Dropdown abaikanPilihUlang
        id={id} label={label} teks={opsi.find((o) => o.dipilih)?.teks ?? opsi[0].teks} opsi={opsi}
        onPilih={(v) => atur({ [kunci]: v === 'semua' ? '' : v })} tinggiOpsi={44}
      />
    </div>
  );
  const urut = `${filters.sort_by}-${filters.sort_order}`;

  let kisi;
  if (semesterKosong) kisi = <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} />;
  else if (gagalKisi) {
    kisi = <KeadaanGagal judul="Jadwal pelajaran belum dapat dimuat" onUlang={() => semua.filter((x) => x.galat).forEach((x) => x.ulang())} />;
  } else if (!siap) kisi = <KeadaanMuat teks="Memuat jadwal pelajaran" />;
  else if (!daftarKelas.length) kisi = <KeadaanKosong ikon="users" judul="Belum ada kelas" teks="Jadwal disusun per kelas." />;
  else if (!hari.length) {
    kisi = (
      <KeadaanKosong ikon="jam" judul="Belum ada jam pelajaran" teks="Atur jam pelajaran dulu, lalu isi jadwal tiap kelas.">
        <button type="button" className="dabt utama" onClick={() => navigate(layar.alamat('waktu'))}>Atur jam pelajaran</button>
      </KeadaanKosong>
    );
  } else {
    kisi = (
      <KisiJadwal
        kelas={kelas}
        hari={hari}
        jadwal={d.jadwal.data}
        offering={d.offering.data}
        guruMapel={d.guruMapel.data}
        onPilih={(h, jam, isi) => setDialog({ hari: h, jam, isi })}
        onPilihGuru={(offeringId) => setDialog({ offeringId })}
        onGanda={() => { atur({ kelas_id: String(daftarKelas[posisi].id) }); setTampilan('daftar'); }}
      />
    );
  }

  return (
    <HalamanPenyusunan judul="Jadwal Pelajaran" keterangan="Isi jam tiap kelas dengan mata pelajaran" langkah="jadwal-mapel">
      <Alerts error={error} success={success} />
      <section className="kt js-kt2">
        <div className="js-alat">
          {daftarBuka ? (
            <>
              <KolomCari nilai={filters.q} onUbah={(q) => atur({ q })} petunjuk="Cari kelas, mapel, guru, atau kategori" label="Cari kelas, mapel, guru, atau kategori" />
              {saring('saring-kelas-jadwal', 'Saring kelas', 'kelas_id', pilihan(kelasSaring, 'Semua kelas', daftarKelas.map((k) => ({ nilai: String(k.id), teks: `Kelas ${k.nama_kelas}` }))))}
              {saring('saring-hari-jadwal', 'Saring hari', 'hari_id', pilihan(filters.hari_id, 'Semua hari', (d.hari.data ?? []).map((h) => ({ nilai: String(h.id), teks: h.nama_hari }))))}
              {saring('saring-mapel-jadwal', 'Saring mata pelajaran', 'offering_id', pilihan(filters.offering_id, 'Semua mapel', (d.offering.data ?? []).map((o) => ({ nilai: String(o.id), teks: o.label || `${o.nama_mapel} ${o.nama_kelas}` }))))}
              {saring('saring-guru-jadwal', 'Saring guru', 'guru_id', pilihan(filters.guru_id, 'Semua guru', (Array.isArray(guru.data) ? guru.data : []).map((g) => ({ nilai: String(g.id), teks: g.name || g.nama || g.nama_guru }))))}
              <div className="js-sar">
                <Dropdown abaikanPilihUlang
                  id="urut-jadwal" label="Urutan" teks={URUTAN.find((u) => u.nilai === urut).teks}
                  opsi={URUTAN.map((u) => ({ ...u, dipilih: u.nilai === urut }))}
                  onPilih={(v) => { const [sort_by, sort_order] = v.split('-'); atur({ sort_by, sort_order }); }}
                  tinggiOpsi={44}
                />
              </div>
            </>
          ) : (
            <p className="js-pt">Ketuk satu jam untuk mengisi atau mengubahnya.</p>
          )}
          <Segmen
            label="Tampilan"
            opsi={[{ nilai: 'kisi', label: 'Per kelas' }, { nilai: 'daftar', label: 'Daftar' }]}
            nilai={tampilan}
            onPilih={setTampilan}
          />
          <TombolUtama onClick={handleAdd}>Tambah jadwal</TombolUtama>
        </div>

        {daftarBuka ? (
          <JadwalMapelTable
            jadwalMapel={rows}
            page={page}
            rowsPerPage={rowsPerPage}
            totalCount={totalCount}
            handleChangePage={handleChangePage}
            handleChangeRowsPerPage={handleChangeRowsPerPage}
            handleEdit={handleEdit}
            handleDelete={handleDelete}
            isLoading={isLoading}
            isError={isError}
            errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
            onUlang={refetch}
          />
        ) : (
          <>
            {siap && daftarKelas.length > 0 && hari.length > 0 && (
              <div className="js-bar">
                <div className="js-pk">
                  <button type="button" className="js-ab" aria-label="Kelas sebelumnya" disabled={posisi === 0} onClick={() => pilihKelas(daftarKelas[posisi - 1].id)}>
                    <Ikon nama="sblm" w={1.8} />
                  </button>
                  <Dropdown abaikanPilihUlang
                    id="kelas-jadwal" label="Kelas" teks={`Kelas ${kelas}`} cari={daftarKelas.length > 12}
                    opsi={daftarKelas.map((k) => ({ nilai: String(k.id), teks: `Kelas ${k.nama_kelas}`, dipilih: k.nama_kelas === kelas }))}
                    onPilih={pilihKelas} tinggiOpsi={44}
                  />
                  <button type="button" className="js-ab" aria-label="Kelas berikutnya" disabled={posisi >= daftarKelas.length - 1} onClick={() => pilihKelas(daftarKelas[posisi + 1].id)}>
                    <Ikon nama="kanan" w={1.8} />
                  </button>
                </div>
                <Terisi kelas={kelas} hari={hari} jadwal={d.jadwal.data} />
              </div>
            )}
            {kisi}
          </>
        )}
      </section>

      {dialog?.jam && (
        <DialogIsiJam
          kelas={kelas}
          hari={dialog.hari}
          jam={dialog.jam}
          isi={dialog.isi}
          jadwal={d.jadwal.data}
          offering={d.offering.data}
          guruMapel={d.guruMapel.data}
          onTutup={() => setDialog(null)}
        />
      )}
      {dialog?.offeringId && <DialogGuru offeringAwal={dialog.offeringId} onTutup={() => setDialog(null)} />}
      {akanDihapus && (
        <DialogJadwal
          onTutup={() => setAkanDihapus(null)}
          sibuk={deleteMutation.isPending}
          judul="Hapus jadwal ini?"
          sub="Jam ini menjadi kosong"
          kaki={(
            <KakiDialog
              onBatal={() => setAkanDihapus(null)}
              onSimpan={() => deleteMutation.mutate(akanDihapus.id)}
              teks="Hapus"
              bahaya
              sibuk={deleteMutation.isPending}
            />
          )}
        >
          <p className="js-pt">
            {`${akanDihapus.mata_pelajaran || 'Mata pelajaran'} di kelas ${akanDihapus.kelas || '-'}, ${akanDihapus.hari || '-'} ${waktuTitik(akanDihapus.waktu)}, dihapus dari jadwal. Tindakan ini tidak bisa dibatalkan.`}
          </p>
        </DialogJadwal>
      )}
    </HalamanPenyusunan>
  );
};

export default JadwalMapelList;
