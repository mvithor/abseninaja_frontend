// Admin Sekolah: daftar tahun ajaran. Portal Waka: halaman gabungan "Tahun Ajaran dan Semester" (hanya melihat, dengan
// pratinjau salin); menu Semester tidak berdiri sendiri di sana.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Box } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import PageContainer from "src/components/container/PageContainer";
import { KolomCari } from "src/components/ui/Alat";
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/components/ui/Keadaan";
import KepalaHalaman from "src/components/ui/KepalaHalaman";
import RingkasanAjaran from "src/apps/admin-sekolah/tahun-ajaran/List/RingkasanAjaran";
import TahunAjaranTable from "src/apps/admin-sekolah/tahun-ajaran/List/TahunAjaranTable";
import SemesterAjaranTable from "src/apps/admin-sekolah/semester-ajaran/List/SemesterAjaranTable";
import DialogPratinjauSalin from "src/apps/admin-sekolah/semester-ajaran/salin/DialogPratinjauSalin";
import { BingkaiData, SubInfo, TombolTambah } from "src/apps/admin-sekolah/data-sekolah/bagian";
import { ringkasanAjaran, susunAjaran, urutkanTahun } from "src/apps/admin-sekolah/kalender-waktu/aturan";
import { opsiSemesterAjaran, opsiTahunAjaran } from "src/apps/admin-sekolah/kalender-waktu/kueri";
import "src/apps/admin-sekolah/kalender-waktu/kalenderWaktu.css";
import { hariIniSekolah } from "src/utils/waktuSekolah";
import { useLayar } from 'src/portals/konteksLayar';

const INFO_ISTILAH = 'Aktif: sedang dipakai. Terkunci: datanya tidak bisa diubah lagi. Terbuka: masih bisa diubah.';
const INFO_WAKA = `Halaman ini hanya untuk melihat. Tahun ajaran dan semester diatur oleh admin sekolah. ${INFO_ISTILAH} Pratinjau salin: perkiraan isi yang disalin dari semester lain, tanpa mengubah data. Tersedia untuk semester yang belum terkunci.`;

const TahunAjaranList = () => {
    const [cari, setCari] = useState("");
    // Baris tujuan pratinjau (potret saat dibuka).
    const [target, setTarget] = useState(null);
    const navigate = useNavigate();
    const layar = useLayar('tahun-ajaran');
    const layarSemester = useLayar('semester-ajaran');
    const zona = useSelector((state) => state.user?.timezone_sekolah);
    const tahun = useQuery(opsiTahunAjaran);
    const semester = useQuery(opsiSemesterAjaran);

    const gabungan = layar.bacaSaja;
    const daftarTahun = Array.isArray(tahun.data) && !tahun.isError ? tahun.data : null;
    const daftarSemester = Array.isArray(semester.data) && !semester.isError ? semester.data : null;
    const hariIni = hariIniSekolah(zona);

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/tahun-ajaran/tambah')
    };

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/tahun-ajaran/edit/${id}`)
    };

    const bukaPratinjau = (id) => {
        const baris = daftarSemester?.find((s) => s.id === id);
        if (baris && layarSemester.boleh('pratinjau-salin')) setTarget(baris);
    };

    const gagal = gabungan && semester.isError ? semester : tahun;
    let isi;
    if (tahun.isLoading || semester.isLoading) {
        isi = <KeadaanMuat teks="Memuat tahun ajaran" />;
    } else if (gagal.isError) {
        isi = (
            <KeadaanGagal
                judul={gabungan ? 'Tahun ajaran dan semester gagal dimuat' : 'Daftar tahun ajaran gagal dimuat'}
                pesan={gagal.error?.message}
                onUlang={() => { tahun.refetch(); semester.refetch(); }}
            />
        );
    } else if (!daftarTahun?.length && !(gabungan && daftarSemester?.length)) {
        isi = (
            <section className="kt">
                <KeadaanKosong
                    ikon="klsk"
                    judul="Belum ada tahun ajaran"
                    teks={gabungan ? 'Tahun ajaran dan semester muncul setelah diisi oleh admin sekolah.' : 'Tahun ajaran yang ditambahkan tampil di sini.'}
                />
            </section>
        );
    } else {
        const kata = gabungan ? '' : cari.trim().toLowerCase();
        const tahunTampil = urutkanTahun(daftarTahun ?? [])
            .filter((t) => String(t.tahun_ajaran ?? '').toLowerCase().includes(kata));
        isi = (
            <>
                <RingkasanAjaran butir={ringkasanAjaran(daftarTahun, daftarSemester, hariIni)} />
                <section className="kt ds-daftar">
                    <div className="ds-judul">
                        <h2>{gabungan ? 'Daftar semester' : 'Daftar tahun ajaran'}</h2>
                    </div>
                    {gabungan ? (
                        <SemesterAjaranTable
                            kelompok={susunAjaran(daftarTahun, daftarSemester)}
                            hariIni={hariIni}
                            handleSalin={bukaPratinjau}
                            adaSemesterLain={(daftarSemester?.length ?? 0) > 1}
                            hanyaPratinjau
                        />
                    ) : (
                        <>
                            <div className="ds-alat"><KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari tahun ajaran" label="Cari tahun ajaran" /></div>
                            {tahunTampil.length
                                ? <TahunAjaranTable tahun={tahunTampil} handleEdit={handleEdit} />
                                : <KeadaanKosong ikon="cari" judul="Tidak ada tahun ajaran yang cocok" />}
                        </>
                    )}
                </section>
            </>
        );
    }

    const judul = gabungan ? 'Tahun Ajaran dan Semester' : 'Tahun Ajaran';
    return (
        <PageContainer title={judul} description={judul}>
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman
                        judul={judul}
                        sub={[(
                            <SubInfo
                                key="sub"
                                teks={gabungan ? 'Semester di tiap tahun ajaran' : 'Tahun ajaran sekolah'}
                                judul={gabungan ? 'Tahun ajaran dan semester' : 'Tahun ajaran'}
                                info={gabungan ? INFO_WAKA : INFO_ISTILAH}
                                sumber="Data tahun ajaran dan semester"
                            />
                        )]}
                    >
                        {layar.boleh('tambah') && <TombolTambah label="Tambah tahun" onClick={handleAdd} />}
                    </KepalaHalaman>
                    {isi}
                </BingkaiData>
            </Box>
            {target && (
                <DialogPratinjauSalin
                    key={target.id}
                    target={target}
                    daftarSemester={daftarSemester ?? []}
                    onTutup={() => setTarget(null)}
                />
            )}
        </PageContainer>
    );
};

export default TahunAjaranList;
