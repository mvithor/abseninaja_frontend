import { useState } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import { KolomCari, Segmen } from "src/components/ui/Alat";
import { BARIS_AWAL } from "src/components/ui/barisPerHalaman.js";
import KerangkaDialog from "src/components/ui/Dialog";
import WaktuTable from "src/apps/admin-sekolah/waktu/List/WaktuTable";
import axiosInstance from "src/utils/axiosInstance";
import { useLayar } from 'src/portals/konteksLayar';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from 'src/apps/admin-sekolah/versiData';
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import { HalamanPenyusunan, TombolBatal, TombolUtama } from "src/apps/admin-sekolah/penyusunan-jadwal/Bagian";
import DialogJam from "src/apps/admin-sekolah/penyusunan-jadwal/DialogJam";
import { daftar, susunHari } from "src/apps/admin-sekolah/penyusunan-jadwal/susun";
import useSusunan from "src/apps/admin-sekolah/penyusunan-jadwal/useSusunan";

const fetchKategori = async () => daftar((await axiosInstance.get("/api/v1/admin-sekolah/dropdown/kategori-waktu")).data?.data);

const URUTAN = [
  { nilai: 'hari-asc', teks: 'Urut hari Senin dulu' },
  { nilai: 'hari-desc', teks: 'Urut hari terakhir dulu' },
  { nilai: 'kategori-asc', teks: 'Urut kategori A-Z' },
  { nilai: 'kategori-desc', teks: 'Urut kategori Z-A' },
  { nilai: 'jam_mulai-asc', teks: 'Urut jam mulai awal dulu' },
  { nilai: 'jam_mulai-desc', teks: 'Urut jam mulai akhir dulu' },
  { nilai: 'jam_selesai-asc', teks: 'Urut jam selesai awal dulu' },
  { nilai: 'jam_selesai-desc', teks: 'Urut jam selesai akhir dulu' },
];

const fetchWaktuPaged = async ({ queryKey }) => {
  const [, params] = queryKey;

  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", String(params.limit ?? 10));
  if (params.filters?.sort_by) qs.set("sort_by", params.filters.sort_by);
  if (params.filters?.sort_order) qs.set("sort_order", params.filters.sort_order);

  Object.entries(params.filters || {}).forEach(([k, v]) => {
    if (["q", "kategori_waktu_id", "hari_id"].includes(k)) {
      if (v !== undefined && v !== null && v !== "") qs.append(k, v);
    }
  });

  const url = `/api/v1/admin-sekolah/waktu?${qs.toString()}`;
  const res = await axiosInstance.get(url);
  return {
    rows: Array.isArray(res.data?.data) ? res.data.data : [],
    meta: res.data?.meta || { page: 1, limit: params.limit ?? 10, total: 0, total_pages: 0 },
  };
};

const WaktuList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(BARIS_AWAL);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tampilan, setTampilan] = useState('hari');
  // { id } = ubah; { hari } = tambah
  const [dialog, setDialog] = useState(null);
  const [deleteWaktu, setDeleteWaktu] = useState(null);

  const [filters, setFilters] = useState({
    q: "",
    kategori_waktu_id: "",
    hari_id: "",
    sort_by: "hari",
    sort_order: "asc",
  });
  const atur = (baru) => { setFilters((p) => ({ ...p, ...baru })); setPage(0); };

  const layar = useLayar('waktu');
  const queryClient = useQueryClient();

  const effectiveLimit = rowsPerPage === -1 ? "all" : rowsPerPage;

  const { data, isLoading, isError, error: queryError, refetch } = useQuery({
    queryKey: [
      "waktu-paged",
      {
        page: page + 1,
        limit: effectiveLimit,
        filters,
      },
    ],
    queryFn: fetchWaktuPaged,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    enabled: tampilan === 'daftar',
  });
  const d = useSusunan(['waktu', 'hari']);
  const kategori = useQuery({ queryKey: ['kategoriWaktuOptions', 'susun'], queryFn: fetchKategori, enabled: tampilan === 'daftar' });
  const kategoriOptions = Array.isArray(kategori.data) ? kategori.data : [];
  const hariOptions = d.hari.data ?? [];
  const kolom = d.waktu.data && d.hari.data ? susunHari(d.waktu.data, d.hari.data) : null;
  const perHari = tampilan === 'hari';

  const rows = data?.rows ?? [];
  const meta = data?.meta ?? { page: 1, limit: effectiveLimit, total: 0, total_pages: 0 };
  const totalCount = meta.total ?? rows.length;

  // pagination handlers
  const handleChangePage = (_e, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (e) => {
    const next = parseInt(e.target.value, 10);
    setRowsPerPage(next);
    setPage(0);
  };

  // Halaman tambah dan ubah lama tetap ada di alamatnya; dari sini dipakai dialog rancangan.
  const handleAdd = (hari) => setDialog({ hari });
  const handleEdit = (id) => {
    if (!id) return;
    setDialog({ id: String(id) });
  };

  // delete
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const versi = rows.find((r) => r.id === id)?.versi;
      const response = await axiosInstance.delete(denganVersi(`/api/v1/admin-sekolah/waktu/${id}`, versi));
      return response.data;
    },
    onSuccess: (resp) => {
      queryClient.invalidateQueries({ queryKey: ['waktu-paged'] });
      setSuccess(resp?.msg || "Waktu berhasil dihapus");
      setTimeout(() => setSuccess(""), 2500);
    },
    onError: (error) => {
      if (dataBerubah(error)) {
        queryClient.invalidateQueries({ queryKey: ['waktu-paged'] });
        setError(PESAN_DATA_BERUBAH);
        setTimeout(() => setError(""), 6000);
        return;
      }
      const errorDetails = error.response?.data?.errors || [];
      const errorMsg = error.response?.data?.msg || 'Terjadi kesalahan saat menghapus data waktu';
      setError(errorDetails.length ? errorDetails.join(', ') : errorMsg);
      setTimeout(() => setError(""), 3000);
    },
  });

  const handleDelete = () => {
    if (!deleteWaktu) { setError("Data jam tidak ditemukan"); return; }
    deleteMutation.mutate(deleteWaktu);
    setDeleteWaktu(null);
  };

  const urut = `${filters.sort_by}-${filters.sort_order}`;
  const pilihan = (nilai, semua, butir) => [
    { nilai: 'semua', teks: semua, dipilih: !nilai },
    ...butir.map((x) => ({ ...x, dipilih: x.nilai === String(nilai) })),
  ];
  const teksDipilih = (opsi) => opsi.find((o) => o.dipilih)?.teks ?? opsi[0].teks;
  const opsiKategori = pilihan(filters.kategori_waktu_id, 'Semua kategori', kategoriOptions.map((k) => ({ nilai: String(k.id), teks: k.nama_kategori })));
  const opsiHari = pilihan(filters.hari_id, 'Semua hari', hariOptions.map((h) => ({ nilai: String(h.id), teks: h.nama_hari })));

  return (
    <HalamanPenyusunan judul="Jam Pelajaran" keterangan="Pembagian waktu belajar dan istirahat tiap hari" langkah="waktu">
      <Alerts error={error} success={success} />
      <section className="kt js-kt2">
        <div className="js-alat">
          {perHari ? (
            <p className="js-pt">Ketuk satu jam untuk mengubahnya. Hanya jam KBM yang bisa diisi pelajaran.</p>
          ) : (
            <>
              <KolomCari nilai={filters.q} onUbah={(q) => atur({ q })} petunjuk="Cari kategori, hari, atau jam" label="Cari kategori, hari, atau jam" />
              <div className="js-sar">
                <Dropdown abaikanPilihUlang id="saring-kategori" label="Saring kategori" teks={teksDipilih(opsiKategori)} opsi={opsiKategori} onPilih={(v) => atur({ kategori_waktu_id: v === 'semua' ? '' : v })} tinggiOpsi={44} />
              </div>
              <div className="js-sar">
                <Dropdown abaikanPilihUlang id="saring-hari" label="Saring hari" teks={teksDipilih(opsiHari)} opsi={opsiHari} onPilih={(v) => atur({ hari_id: v === 'semua' ? '' : v })} tinggiOpsi={44} />
              </div>
              <div className="js-sar">
                <Dropdown abaikanPilihUlang
                  id="urut-jam" label="Urutan" teks={URUTAN.find((u) => u.nilai === urut).teks}
                  opsi={URUTAN.map((u) => ({ ...u, dipilih: u.nilai === urut }))}
                  onPilih={(v) => { const [sort_by, sort_order] = v.split('-'); atur({ sort_by, sort_order }); }}
                  tinggiOpsi={44}
                />
              </div>
            </>
          )}
          <Segmen
            label="Tampilan"
            opsi={[{ nilai: 'hari', label: 'Per hari' }, { nilai: 'daftar', label: 'Daftar' }]}
            nilai={tampilan}
            onPilih={setTampilan}
          />
          <TombolUtama onClick={() => handleAdd('')}>Tambah jam</TombolUtama>
        </div>

        <WaktuTable
          tampilan={tampilan}
          kolom={kolom}
          onTambah={handleAdd}
          waktu={rows}
          page={page}
          rowsPerPage={rowsPerPage}
          totalCount={totalCount}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleChangeRowsPerPage}
          handleEdit={handleEdit}
          handleDelete={setDeleteWaktu}
          bisaHapus={layar.boleh('hapus')}
          isLoading={perHari ? d.waktu.memuat || d.hari.memuat : isLoading}
          isError={perHari ? Boolean(d.waktu.galat || d.hari.galat) : isError}
          errorMessage={(perHari ? undefined : queryError?.message) || "Terjadi kesalahan saat memuat data"}
          onUlang={perHari ? () => { d.waktu.ulang(); d.hari.ulang(); } : refetch}
        />
      </section>

      {dialog && <DialogJam id={dialog.id} hariAwal={dialog.hari || undefined} onTutup={() => setDialog(null)} />}
      {deleteWaktu && (
        <KerangkaDialog
          buka
          judul="Hapus jam?"
          onTutup={() => setDeleteWaktu(null)}
          sibuk={deleteMutation.isPending}
          kelas="js-d"
          kaki={(
            <>
              <TombolBatal onClick={() => setDeleteWaktu(null)} disabled={deleteMutation.isPending} />
              <button type="button" className="dabt tg-bahaya" onClick={handleDelete} disabled={deleteMutation.isPending}>Hapus</button>
            </>
          )}
        >
          <p className="js-pt">Hapus data jam ini?</p>
        </KerangkaDialog>
      )}
    </HalamanPenyusunan>
  );
};

export default WaktuList;
