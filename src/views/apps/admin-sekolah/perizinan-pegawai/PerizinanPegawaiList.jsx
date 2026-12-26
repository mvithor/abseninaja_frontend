import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import PageContainer from "src/components/container/PageContainer";
import PerizinanPegawaiTable from "src/apps/admin-sekolah/perizinan-pegawai/List/PerizinanPegawaiTable";
import RincianIzin from "src/apps/admin-sekolah/perizinan-pegawai/List/RincianIzin";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import SemesterKosong from "src/components/semester-kosong/SemesterKosong";
import { adalahTanpaSemesterAktif } from "src/utils/semesterKosong";
import { useLayar } from 'src/portals/konteksLayar';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { hariIniSekolah } from 'src/utils/waktuSekolah';
import BarisPerHalaman from 'src/components/ui/BarisPerHalaman.jsx';
import { BARIS_AWAL, potongHalaman } from 'src/components/ui/barisPerHalaman.js';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import KeteranganSumber from 'src/components/ui/KeteranganSumber';
import { KolomCari } from 'src/components/ui/Alat';
import KartuAngka from 'src/components/ui/KartuAngka';
import { KeadaanKosong, KeadaanMuat } from 'src/components/ui/Keadaan';
import PemilihBulan from 'src/components/forms/pemilih/PemilihBulan';
import { namaBulanTahun } from 'src/components/forms/pemilih/aturanPemilih';
import { BingkaiData } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import PilihSatu from 'src/apps/admin-sekolah/data-sekolah/PilihSatu';
import { unik } from 'src/apps/admin-sekolah/data-sekolah/aturan';
import {
    batasBulan, cocok, padaBulan, ringkasan, susunBaris, urutkanIzin,
} from 'src/apps/admin-sekolah/perizinan-pegawai/aturanIzin';

const fetchPerizinanPegawai = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/perizinan-pegawai');
        return response.data.data;
    } catch (error) {
        if (adalahTanpaSemesterAktif(error)) throw error;
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching perizinan pegawai:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data perizinan pegawai. Silakan coba lagi.'); 
    }
};

const STATUS = ['', 'Menunggu', 'Disetujui', 'Ditolak'];
const SARING_AWAL = Object.freeze({ status: '', q: '', jenis: '', kategori: '', bulan: '' });

const PerizinanPegawaiList = () => {
    const [halaman, setHalaman] = useState(0);
    const [perHalaman, setPerHalaman] = useState(BARIS_AWAL);
    const [saring, setSaring] = useState(SARING_AWAL);
    const [rinci, setRinci] = useState(null);
    const navigate = useNavigate();
    const layar = useLayar('perizinan-pegawai');
    const zona = useSchoolTimezone();
    const hariIni = hariIniSekolah(zona);

    const { data: perizinan = [], isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['perizinanPegawai'],
        queryFn: fetchPerizinanPegawai,
        select: (data) => Array.isArray(data) ? data : [], 
    });
    // Libur semester: keadaan kosong, bukan galat.
    const semesterKosong = adalahTanpaSemesterAktif(queryError);

    const semua = (perizinan || []).map((b) => susunBaris(b, zona));
    const daftarJenis = unik(semua.map((b) => b.jenis));
    const daftarKategori = unik(semua.map((b) => b.kategori).filter(Boolean));
    // Pilihan yang sudah hilang dari data kembali ke "Semua", supaya label dan isi daftar sama.
    const jenisHilang = semua.length > 0 && saring.jenis !== '' && !daftarJenis.includes(saring.jenis);
    const kategoriHilang = semua.length > 0 && saring.kategori !== '' && !daftarKategori.includes(saring.kategori);
    if (jenisHilang || kategoriHilang) {
        setSaring((lama) => ({ ...lama, ...(jenisHilang && { jenis: '' }), ...(kategoriHilang && { kategori: '' }) }));
    }
    const tampil = urutkanIzin(semua.filter((b) => cocok(b, saring) && padaBulan(b, saring.bulan)));
    const halamanAman = perHalaman < 0 ? 0 : Math.min(halaman, Math.max(0, Math.ceil(tampil.length / perHalaman) - 1));
    const angka = ringkasan(semua, hariIni);
    // Jumlah per bulan mengikuti saringan lain yang sedang dipakai.
    const jumlahBulan = (ym) => semua.filter((b) => cocok(b, saring) && padaBulan(b, ym)).length;

    const ubahSaring = (ubah) => {
        setSaring((lama) => ({ ...lama, ...ubah }));
        setHalaman(0);
    };
    const handleEdit = (id) => {
        navigate(layar.alamat(`perizinan-pegawai/edit/${id}`))
    };

    const info = layar.disembunyikan('alasan')
        ? 'Halaman ini hanya untuk melihat. Izin disetujui atau ditolak oleh admin sekolah. Alasan, lampiran, dan catatan admin tidak ditampilkan untuk Waka.'
        : 'Alasan, lampiran, dan catatan admin ada di rincian izin.';

    const kosong = !isLoading && !isError && semua.length === 0;

    return (
        <PageContainer title="Izin Pegawai" description="Izin Pegawai">
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman judul="Izin Pegawai" sub={['Izin dan sakit guru serta staf pada semester ini']} />
                    {semesterKosong ? (
                        <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} />
                    ) : (
                        <>
                            {!isLoading && !isError && !kosong && (
                                <div className="bm-kpi">
                                    <KartuAngka label="Tidak hadir hari ini" angka={angka.hariIni} keterangan={angka.ketHariIni} />
                                    <KartuAngka
                                        label="Menunggu keputusan"
                                        angka={angka.menunggu}
                                        keterangan={layar.bacaSaja ? 'Diputuskan admin sekolah' : 'Belum diputuskan'}
                                    />
                                    <KartuAngka label="Akan datang" angka={angka.akanDatang} keterangan="Sudah disetujui" />
                                    <KartuAngka label="Disetujui bulan ini" angka={angka.bulanIni} keterangan={namaBulanTahun(hariIni.slice(0, 7))} />
                                </div>
                            )}
                            {isLoading && <KeadaanMuat teks="Memuat daftar izin" />}
                            {!isLoading && isError && (
                                <PerizinanPegawaiTable
                                    perizinan={[]}
                                    hariIni={hariIni}
                                    galat={queryError?.message || 'Terjadi kesalahan saat memuat data'}
                                    onUlang={() => refetch()}
                                    onRinci={setRinci}
                                    onTinjau={handleEdit}
                                />
                            )}
                            {kosong && (
                                <section className="kt">
                                    <KeadaanKosong
                                        ikon="ssiz"
                                        judul="Belum ada izin"
                                        teks="Belum ada pengajuan izin dari guru atau staf pada semester ini."
                                    />
                                </section>
                            )}
                            {!isLoading && !isError && !kosong && (
                                <section className="kt ds-daftar">
                                    <div className="ds-judul">
                                        <div className="ds-lbl">
                                            <h2>Daftar izin</h2>
                                            <KeteranganSumber judul="Izin pegawai" teks={info} sumber="Pengajuan izin guru dan staf, semester aktif" />
                                        </div>
                                    </div>
                                    <div className="ds-saring-izin">
                                        <KolomCari
                                            nilai={saring.q}
                                            onUbah={(q) => ubahSaring({ q })}
                                            petunjuk="Cari nama pegawai"
                                            label="Cari nama pegawai"
                                        />
                                        <PilihSatu
                                            id="izin-status"
                                            label="Status izin"
                                            nilai={saring.status}
                                            opsi={STATUS.map((st) => [
                                                st, st ? `${st} (${semua.filter((b) => b.status === st).length})` : 'Semua status',
                                            ])}
                                            onPilih={(status) => ubahSaring({ status })}
                                        />
                                        <PilihSatu
                                            id="izin-jenis"
                                            label="Jenis izin"
                                            nilai={saring.jenis}
                                            opsi={[['', 'Semua jenis'], ...daftarJenis.map((j) => [j, j])]}
                                            onPilih={(jenis) => ubahSaring({ jenis })}
                                        />
                                        <PilihSatu
                                            id="izin-kategori"
                                            label="Jabatan"
                                            nilai={saring.kategori}
                                            opsi={[['', 'Guru dan staf'], ...daftarKategori.map((k) => [k, k])]}
                                            onPilih={(kategori) => ubahSaring({ kategori })}
                                        />
                                        <PemilihBulan
                                            label="Bulan izin"
                                            nilai={saring.bulan}
                                            bisaSemua
                                            {...batasBulan(semua)}
                                            // Spasi tak terputus menjaga tinggi baris nama bulan tetap sejajar.
                                            keterangan={(ym) => { const n = jumlahBulan(ym); return n ? `${n} izin` : '\u00a0'; }}
                                            nonaktif={(ym) => ym !== saring.bulan && !jumlahBulan(ym)}
                                            onChange={(bulan) => ubahSaring({ bulan })}
                                        />
                                    </div>
                                    {tampil.length ? (
                                        <>
                                            <PerizinanPegawaiTable
                                                perizinan={potongHalaman(tampil, halamanAman, perHalaman)}
                                                hariIni={hariIni}
                                                bacaSaja={layar.bacaSaja}
                                                onRinci={setRinci}
                                                onTinjau={handleEdit}
                                            />
                                            <BarisPerHalaman
                                                total={tampil.length}
                                                halaman={halamanAman}
                                                perHalaman={perHalaman}
                                                onHalaman={setHalaman}
                                                onPerHalaman={(n) => { setPerHalaman(n); setHalaman(0); }}
                                            />
                                        </>
                                    ) : (
                                        <KeadaanKosong ikon="cari" judul="Tidak ada izin yang cocok" teks="Coba nama lain atau atur ulang saringan.">
                                            <button type="button" className="dabt lunak" onClick={() => ubahSaring(SARING_AWAL)}>Atur ulang saringan</button>
                                        </KeadaanKosong>
                                    )}
                                </section>
                            )}
                        </>
                    )}
                    <RincianIzin
                        izin={rinci}
                        hariIni={hariIni}
                        bacaSaja={layar.bacaSaja}
                        tanpaAlasan={layar.disembunyikan('alasan')}
                        tanpaLampiran={layar.disembunyikan('lampiran')}
                        tanpaCatatan={layar.disembunyikan('catatan-admin')}
                        onTutup={() => setRinci(null)}
                        onTinjau={handleEdit}
                        onPengganti={layar.ada('guru-pengganti') ? () => navigate(layar.alamat('guru-pengganti')) : undefined}
                    />
                </BingkaiData>
            </Box>
        </PageContainer>
    );
};

export default PerizinanPegawaiList;
