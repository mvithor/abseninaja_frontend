import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import { KolomCari } from "src/components/ui/Alat";
import BarisPerHalaman from "src/components/ui/BarisPerHalaman.jsx";
import { BARIS_AWAL, potongHalaman } from "src/components/ui/barisPerHalaman.js";
import GuruMapelTable from "src/apps/admin-sekolah/guru-mapel/List/GuruMapelTable";
import axiosInstance from "src/utils/axiosInstance";
import SemesterKosong from "src/components/semester-kosong/SemesterKosong";
import { adalahTanpaSemesterAktif } from "src/utils/semesterKosong";
import { PESAN_HAPUS_SEDANG_DIPROSES, sedangDiproses } from "src/apps/admin-sekolah/galatHapus";
import { useLayar } from 'src/portals/konteksLayar';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from 'src/apps/admin-sekolah/versiData';
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import { HalamanPenyusunan, Info, TombolUtama } from "src/apps/admin-sekolah/penyusunan-jadwal/Bagian";
import DialogGuru from "src/apps/admin-sekolah/penyusunan-jadwal/DialogGuru";
import DialogLepasGuru from "src/apps/admin-sekolah/penyusunan-jadwal/DialogLepasGuru";
import useSusunan from "src/apps/admin-sekolah/penyusunan-jadwal/useSusunan";

const fetchGuruMapelPaged = async ({ queryKey }) => {
  const [, params] = queryKey;
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", String(params.limit ?? 10));

  if (params.filters?.sort_by) qs.set("sort_by", params.filters.sort_by);
  if (params.filters?.sort_order) qs.set("sort_order", params.filters.sort_order);

  // kirim filter sesuai prioritas BE: offering_id -> mapel_id -> mapel (nama fuzzy)
  const f = params.filters || {};
  if (f.offering_id) {
    qs.set("offering_id", f.offering_id);
  } else if (f.mapel_id) {
    qs.set("mapel_id", f.mapel_id);
  } else if (f.mapel) {
    qs.set("mapel", f.mapel);
  }

  if (f.nama) qs.set("nama", f.nama);

  const url = `/api/v1/admin-sekolah/guru-mapel?${qs.toString()}`;
  const res = await axiosInstance.get(url);
  return {
    rows: Array.isArray(res.data?.data) ? res.data.data : [],
    meta: res.data?.meta || { page: 1, limit: params.limit ?? 10, total: 0, total_pages: 0 },
  };
};

const URUTAN = [
  { nilai: 'mapel-asc', teks: 'Urut mapel A-Z' },
  { nilai: 'mapel-desc', teks: 'Urut mapel Z-A' },
  { nilai: 'nama-asc', teks: 'Urut guru A-Z' },
  { nilai: 'nama-desc', teks: 'Urut guru Z-A' },
  { nilai: 'kode_offering-asc', teks: 'Urut kode A-Z' },
  { nilai: 'kode_offering-desc', teks: 'Urut kode Z-A' },
];

const unik = (daftar) => [...new Set(daftar.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

const GuruMapelList = () => {
  const [page, setPage] = useState(0);       // zero-based UI
  const [rowsPerPage, setRowsPerPage] = useState(BARIS_AWAL);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cari, setCari] = useState("");
  const [kelas, setKelas] = useState("");
  const [mapel, setMapel] = useState("");
  const [urut, setUrut] = useState('mapel-asc');
  // { id } = ubah; {} = tambah
  const [dialog, setDialog] = useState(null);
  // Potret baris saat konfirmasi hapus dibuka: isi dan `versi`-nya tidak mengikuti daftar yang dibaca ulang.
  const [akanDihapus, setAkanDihapus] = useState(null);

  const navigate = useNavigate();
  const layar = useLayar('guru-mapel');
  const queryClient = useQueryClient();

  const [sortBy, sortOrder] = urut.split('-');
  // Semua baris sekaligus: server tidak menyaring menurut kelas, jadi disaring dan dipotong per halaman di sini.
  const { data, isLoading, isError, error: queryError, refetch } = useQuery({
    queryKey: ["guru-mapel-paged", { page: 1, limit: 'all', filters: { sort_by: sortBy, sort_order: sortOrder } }],
    queryFn: fetchGuruMapelPaged,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  // Libur semester: keadaan kosong, bukan galat.
  const semesterKosong = adalahTanpaSemesterAktif(queryError);
  const d = useSusunan(['offering', 'jadwal']);

  const rows = data?.rows ?? [];
  const kata = cari.trim().toLowerCase();
  const tersaring = rows.filter((r) => (!kata || String(r.nama_guru).toLowerCase().includes(kata))
    && (!kelas || r.nama_kelas === kelas)
    && (!mapel || r.nama_mapel === mapel));
  const halaman = Math.min(page, Math.max(0, Math.ceil(tersaring.length / Math.max(1, rowsPerPage)) - 1));
  const offering = d.offering.data ?? [];
  const berguru = new Set(rows.map((r) => `${r.nama_kelas}|${r.nama_mapel}`));
  const belum = data && d.offering.data
    ? offering.filter((o) => !berguru.has(`${o.nama_kelas}|${o.nama_mapel}`))
    : [];

  const pilihan = (nilai, daftar, semua, awalan = '') => [
    { nilai: 'semua', teks: semua, dipilih: !nilai },
    ...daftar.map((n) => ({ nilai: n, teks: `${awalan}${n}`, dipilih: n === nilai })),
  ];
  const saring = (atur) => (v) => { atur(v === 'semua' ? '' : v); setPage(0); };

  // Halaman tambah dan ubah lama tetap ada di alamatnya; dari daftar ini dipakai dialog rancangan.
  const handleAdd = () => setDialog({});
  const handleEdit = (id) => setDialog({ id: String(id) });

  // delete flow
  const deleteMutation = useMutation({
    // Tanpa jaringan permintaan gagal dengan pesan; bila ditunda, konfirmasi yang terkunci tidak bisa ditutup.
    networkMode: 'always',
    mutationFn: async (id) => {
      // Baris yang berubah sesudah konfirmasi dibuka ditolak server.
      const response = await axiosInstance.delete(denganVersi(`/api/v1/admin-sekolah/guru-mapel/${id}`, akanDihapus?.versi));
      return response.data;
    },
    onSuccess: (resp) => {
      // Jam di jadwal ikut kehilangan gurunya (Admin boleh menghapus pengampu yang masih punya jam).
      queryClient.invalidateQueries({ queryKey: ['jadwal-mapel-paged'] });
      setSuccess(resp?.msg || "Guru mata pelajaran berhasil dihapus");
      setTimeout(() => setSuccess(""), 2500);
      // Ditunggu: konfirmasi baru tertutup sesudah baris yang dihapus hilang dari daftar.
      return queryClient.invalidateQueries({ queryKey: ['guru-mapel-paged'] });
    },
    // Dikosongkan dulu supaya pesan yang sama muncul lagi pada percobaan berikutnya.
    onMutate: () => setError(""),
    onError: (error) => {
      if (sedangDiproses(error)) {
        setError(PESAN_HAPUS_SEDANG_DIPROSES);
        return;
      }
      if (dataBerubah(error)) {
        queryClient.invalidateQueries({ queryKey: ['guru-mapel-paged'] });
        setError(PESAN_DATA_BERUBAH);
        setTimeout(() => setError(""), 6000);
        return;
      }
      const details = error.response?.data?.errors || [];
      const msg = error.response?.data?.msg || 'Terjadi kesalahan saat menghapus data pegawai';
      setError(details.length ? details.join(', ') : msg);
      setTimeout(() => setError(""), 3000);
    },
    onSettled: () => setAkanDihapus(null),
  });

  const handleDelete = (id) => setAkanDihapus(rows.find((r) => r.id === id) ?? null);

  return (
    <HalamanPenyusunan judul="Guru Mata Pelajaran" keterangan="Siapa mengajar mapel apa di tiap kelas" langkah="guru-mapel">
      <Alerts error={error} success={success} />
      <section className="kt js-kt2">
        <div className="js-alat">
          <KolomCari nilai={cari} onUbah={(v) => { setCari(v); setPage(0); }} petunjuk="Cari nama guru" label="Cari nama guru" />
          <div className="js-sar">
            <Dropdown abaikanPilihUlang
              id="saring-kelas-guru" label="Saring kelas" teks={kelas ? `Kelas ${kelas}` : 'Semua kelas'}
              opsi={pilihan(kelas, unik(offering.map((o) => o.nama_kelas)), 'Semua kelas', 'Kelas ')}
              onPilih={saring(setKelas)} tinggiOpsi={44}
            />
          </div>
          <div className="js-sar">
            <Dropdown abaikanPilihUlang
              id="saring-mapel-guru" label="Saring mata pelajaran" teks={mapel || 'Semua mapel'}
              opsi={pilihan(mapel, unik(offering.map((o) => o.nama_mapel)), 'Semua mapel')}
              onPilih={saring(setMapel)} tinggiOpsi={44}
            />
          </div>
          <div className="js-sar">
            <Dropdown abaikanPilihUlang
              id="urut-guru" label="Urutan" teks={URUTAN.find((u) => u.nilai === urut).teks}
              opsi={URUTAN.map((u) => ({ ...u, dipilih: u.nilai === urut }))}
              onPilih={(v) => { setUrut(v); setPage(0); }} tinggiOpsi={44}
            />
          </div>
          <TombolUtama onClick={handleAdd}>Tambah guru</TombolUtama>
        </div>

        {belum.length > 0 && (
          <Info jenis="kurang">
            <b>{`${belum.length} mapel kelas belum punya guru.`}</b>{' '}Mapel itu belum bisa dimasukkan ke jadwal.{' '}
            <button type="button" className="js-ln" onClick={() => setDialog({ offeringId: String(belum[0].id) })}>Tambahkan</button>
          </Info>
        )}

        {semesterKosong ? (
          <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} />
        ) : (
          <GuruMapelTable
            guruMapel={potongHalaman(tersaring, halaman, rowsPerPage)}
            mulai={rowsPerPage < 0 ? 0 : halaman * rowsPerPage}
            adaData={rows.length > 0}
            handleEdit={handleEdit}
            handleDelete={handleDelete}
            isLoading={isLoading}
            isError={isError}
            errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
            onUlang={refetch}
          />
        )}
        {!semesterKosong && tersaring.length > 0 && (
          <BarisPerHalaman
            total={tersaring.length}
            halaman={halaman}
            perHalaman={rowsPerPage}
            onHalaman={setPage}
            onPerHalaman={(n) => { setRowsPerPage(n); setPage(0); }}
          />
        )}
      </section>

      {dialog && <DialogGuru id={dialog.id} offeringAwal={dialog.offeringId} onTutup={() => setDialog(null)} />}
      {akanDihapus && (
        <DialogLepasGuru
          baris={akanDihapus}
          jadwal={d.jadwal.data}
          waka={layar.waka}
          sibuk={deleteMutation.isPending}
          onTutup={() => setAkanDihapus(null)}
          onHapus={() => deleteMutation.mutate(akanDihapus.id)}
          onLihatJadwal={() => {
            const kelasId = d.offering.data?.find((o) => o.kode_offering === akanDihapus.kode_offering)?.kelas_id;
            navigate(`${layar.alamat('jadwal-mapel')}${kelasId ? `?kelas_id=${kelasId}` : ''}`);
          }}
        />
      )}
    </HalamanPenyusunan>
  );
};

export default GuruMapelList;
