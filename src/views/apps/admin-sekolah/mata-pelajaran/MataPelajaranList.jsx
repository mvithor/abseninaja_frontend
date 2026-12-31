import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { KolomCari } from "src/components/ui/Alat";
import BarisPerHalaman from "src/components/ui/BarisPerHalaman.jsx";
import { BARIS_AWAL, potongHalaman } from "src/components/ui/barisPerHalaman.js";
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import MataPelajaranTable from "src/apps/admin-sekolah/mata-pelajaran/List/MataPelajaranTable";
import { HalamanPenyusunan, TombolUtama } from "src/apps/admin-sekolah/penyusunan-jadwal/Bagian";
import DialogMapel from "src/apps/admin-sekolah/penyusunan-jadwal/DialogMapel";
import DialogHapusMapel from "src/apps/admin-sekolah/penyusunan-jadwal/DialogHapusMapel";
import DialogRincian from "src/apps/admin-sekolah/penyusunan-jadwal/DialogRincian";
import DialogGuru from "src/apps/admin-sekolah/penyusunan-jadwal/DialogGuru";
import useSusunan from "src/apps/admin-sekolah/penyusunan-jadwal/useSusunan";

const fetchMataPelajaran = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/mata-pelajaran');
        return response.data.data;
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching mata pelajaran:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data mata pelajaran. Silakan coba lagi.');
    }
};

const MataPelajaranList = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(BARIS_AWAL);
    const [searchQuery, setSearchQuery] = useState("");
    const [kelas, setKelas] = useState("");
    // { jenis: 'isi' | 'hapus' | 'rinci' | 'guru', mapel?, offeringId? }
    const [dialog, setDialog] = useState(null);

    const { data, isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['mataPelajaran'],
        queryFn: fetchMataPelajaran
    });
    const d = useSusunan(['offering', 'guruMapel', 'kelas']);
    // Kelas terpilih yang sudah dihapus kembali ke "Semua kelas", supaya label dan isi daftar sama.
    if (kelas && d.kelas.data && !d.kelas.data.some((k) => String(k.id) === kelas)) setKelas('');

    const semua = Array.isArray(data) ? data : [];
    const offering = d.offering.data ?? [];
    const diKelas = new Set(offering.filter((o) => String(o.kelas_id) === kelas).map((o) => String(o.mata_pelajaran_id)));
    const cari = searchQuery.trim().toLowerCase();
    const tersaring = semua
        .filter((m) => !cari || `${m.kode_mapel} ${m.nama_mapel}`.toLowerCase().includes(cari))
        .filter((m) => !kelas || diKelas.has(String(m.id)))
        .sort((a, b) => String(a.kode_mapel).localeCompare(String(b.kode_mapel), 'id', { numeric: true }));
    const halaman = Math.min(page, Math.max(0, Math.ceil(tersaring.length / Math.max(1, rowsPerPage)) - 1));

    const berguru = new Set((d.guruMapel.data ?? []).map((g) => String(g.offering_id)));
    // `kelas_berguru` dari server bila ada; server lama: dihitung dari daftar kelas dan pengampu.
    const guruTerisi = (m) => {
        const n = Number(m.jumlah_kelas) || 0;
        if (typeof m.kelas_berguru === 'number') return { kelas: n, terisi: m.kelas_berguru };
        if (!d.offering.data || !d.guruMapel.data) return n ? null : { kelas: 0, terisi: 0 };
        const milik = offering.filter((o) => String(o.mata_pelajaran_id) === String(m.id));
        return { kelas: milik.length, terisi: milik.filter((o) => berguru.has(String(o.id))).length };
    };

    // Saringan kelas butuh mapel tiap kelas: belum ada = memuat atau gagal, bukan "tidak ada yang cocok".
    const tungguKelas = Boolean(kelas) && !d.offering.data;
    const gagalKelas = tungguKelas && Boolean(d.offering.galat);

    const tutup = () => setDialog(null);
    const namaKelas = d.kelas.data?.find((k) => String(k.id) === kelas)?.nama_kelas;

    return (
        <HalamanPenyusunan
            judul="Mata Pelajaran"
            keterangan="Daftar mata pelajaran dan kelas yang mempelajarinya"
            langkah="mata-pelajaran"
        >
            <section className="kt js-kt2">
                <div className="js-alat">
                    <KolomCari
                        nilai={searchQuery}
                        onUbah={(v) => { setSearchQuery(v); setPage(0); }}
                        petunjuk="Cari mata pelajaran"
                        label="Cari mata pelajaran"
                    />
                    <div className="js-sar">
                        <Dropdown abaikanPilihUlang
                            id="saring-kelas-mapel"
                            label="Saring kelas"
                            teks={namaKelas ? `Kelas ${namaKelas}` : 'Semua kelas'}
                            opsi={[
                                { nilai: 'semua', teks: 'Semua kelas', dipilih: !kelas },
                                ...(d.kelas.data ?? []).map((k) => ({ nilai: String(k.id), teks: `Kelas ${k.nama_kelas}`, dipilih: String(k.id) === kelas })),
                            ]}
                            onPilih={(v) => { setKelas(v === 'semua' ? '' : v); setPage(0); }}
                            tinggiOpsi={44}
                        />
                    </div>
                    <TombolUtama onClick={() => setDialog({ jenis: 'isi' })}>Tambah mapel</TombolUtama>
                </div>
                <MataPelajaranTable
                    mapel={potongHalaman(tersaring, halaman, rowsPerPage)}
                    adaData={semua.length > 0}
                    guruTerisi={guruTerisi}
                    onRinci={(mapel) => setDialog({ jenis: 'rinci', mapel })}
                    onUbah={(mapel) => setDialog({ jenis: 'isi', mapel })}
                    onHapus={(mapel) => setDialog({ jenis: 'hapus', mapel })}
                    isLoading={isLoading || (tungguKelas && !gagalKelas)}
                    isError={isError || gagalKelas}
                    errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
                    onUlang={() => { if (isError) refetch(); if (gagalKelas) d.offering.ulang(); }}
                />
                {tersaring.length > 0 && (
                    <BarisPerHalaman
                        total={tersaring.length}
                        halaman={halaman}
                        perHalaman={rowsPerPage}
                        onHalaman={setPage}
                        onPerHalaman={(n) => { setRowsPerPage(n); setPage(0); }}
                    />
                )}
            </section>

            {dialog?.jenis === 'isi' && <DialogMapel mapel={dialog.mapel ?? null} onTutup={tutup} />}
            {dialog?.jenis === 'hapus' && <DialogHapusMapel mapel={dialog.mapel} onTutup={tutup} />}
            {dialog?.jenis === 'rinci' && (
                <DialogRincian
                    mapel={dialog.mapel}
                    onTutup={tutup}
                    onUbah={() => setDialog({ jenis: 'isi', mapel: dialog.mapel })}
                    onPilihGuru={(offeringId) => setDialog({ jenis: 'guru', offeringId })}
                />
            )}
            {dialog?.jenis === 'guru' && <DialogGuru offeringAwal={String(dialog.offeringId)} onTutup={tutup} />}
        </HalamanPenyusunan>
    );
};

export default MataPelajaranList;
