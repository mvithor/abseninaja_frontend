import { useState } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { IconChartBar } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { KATEGORI_NILAI, PESAN_KEADAAN } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNilai, useOpsiNilai } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, Kosong, TabPil } from 'src/apps/wali/pantau/komponen';
import BilahPilihAnak from 'src/apps/wali/pantau/BilahPilihAnak';
import useAnakPilihan from 'src/apps/wali/pantau/useAnakPilihan';
import IsiNilai, { PilihanRancangan } from 'src/apps/wali/nilai/IsiNilai';
import { berjudul, judulPenilaian, semesterData } from 'src/apps/wali/nilai/dataNilai';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/nilai/nilai.css';

const NilaiWali = () => {
  const { status, pesan } = useSesiMobile();
  const { daftar, pilihan, pilih, fitur, tanpaAnak, galat, param } = useAnakPilihan();
  const qOpsi = useOpsiNilai(param);
  const opsi = qOpsi.data?.data;
  const [kategori, setKategori] = useState('TUGAS_HARIAN');
  const [urut, setUrut] = useState('mapel');
  // Semester dan urutan penilaian milik anak saat dipilih; anak lain mulai dari bawaan sekolahnya.
  const [pilihanNilai, setPilihanNilai] = useState({ anak: null, semester: null, posisi: 1 });
  const { semester, posisi } = pilihanNilai.anak === param.siswaId ? pilihanNilai : { semester: null, posisi: 1 };
  const ubahPilihan = (isi) => setPilihanNilai({ anak: param.siswaId, semester, posisi, ...isi });
  const semesterAktif = semester || opsi?.semester_aktif?.semester || 'ganjil';
  // Per anak: menunggu semester sekolahnya diketahui, supaya tidak meminta semester yang keliru lebih dulu.
  const q = useNilai({ kategori, semester: semesterAktif, posisi }, { ...param, aktif: param.aktif && (!fitur || Boolean(opsi)) });
  const meta = q.data?.meta;
  const jumlahAnak = daftar.length || 1;
  // Judul mengikuti DATA yang tampil: saat berpindah, data lama masih di layar (diredupkan).
  const labelKategori = KATEGORI_NILAI.find((k) => k.kode === (meta?.kategori || kategori))?.label || '';
  // Server lama belum mengenal Proyek dan susulan: diberi tahu, bukan galat dengan "Coba lagi" yang pasti gagal.
  const belumTersedia = berjudul(kategori) && q.isError && q.error?.response?.status === 400;

  const ubahKategori = (k) => {
    setKategori(k);
    ubahPilihan({ posisi: 1 });
  };

  return (
    <PageContainer title="Nilai · Orang Tua / Wali" description="Nilai anak per mata pelajaran">
      <div className="bw hal" style={VARIABEL}>
        <JudulHalaman
          judul="Nilai"
          sub={opsi ? [opsi.kelas?.nama_kelas, `Tahun ajaran ${opsi.tahun_ajaran?.tahun_ajaran || '-'}`].filter(Boolean).join(' · ') : 'Nilai anak per mata pelajaran.'}
          aksi={
            opsi ? (
              <PilihanRancangan
                label="Semester"
                nilai={semesterAktif}
                onUbah={(v) => ubahPilihan({ semester: v, posisi: 1 })}
                opsi={['ganjil', 'genap'].filter((s) => opsi.semester?.[s]).map((s) => ({ nilai: s, label: `Semester ${s}` }))}
              />
            ) : null
          }
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : galat ? (
          <KeadaanPantau query={galat}>{() => null}</KeadaanPantau>
        ) : tanpaAnak ? (
          <KartuWali><Kosong ikon={IconChartBar}>{PESAN_KEADAAN['tanpa-anak']}</Kosong></KartuWali>
        ) : (
          <>
            {fitur && <BilahPilihAnak daftar={pilihan} terpilih={param.siswaId} onPilih={pilih} kelas={opsi?.kelas?.nama_kelas} />}
            <KeadaanPantau query={qOpsi} tinggi={80}>
              {() => (
                <>
                  {!fitur && jumlahAnak > 1 && (
                    <Alert severity="info" variant="outlined" sx={{ borderRadius: '12px', bgcolor: 'background.paper' }}>
                      Nilai ini untuk anak di kelas <b>{opsi?.kelas?.nama_kelas}</b>. Nilai anak lain belum dapat ditampilkan di halaman ini. Untuk sementara, minta rekapnya ke wali kelas.
                    </Alert>
                  )}
                  <TabPil label="Kategori nilai" nilai={kategori} onUbah={ubahKategori} opsi={KATEGORI_NILAI.map((k) => ({ nilai: k.kode, label: k.label }))} />
                  {meta?.butuh_posisi && meta.max_posisi > 1 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', minWidth: 0 }}>
                      <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.secondary' }}>Penilaian ke-</Typography>
                      <TabPil label="Urutan penilaian" nilai={meta.posisi_dipilih || posisi} onUbah={(n) => ubahPilihan({ posisi: n })} opsi={Array.from({ length: meta.max_posisi }, (_, i) => ({ nilai: i + 1, label: String(i + 1) }))} />
                    </Box>
                  )}
                  {belumTersedia ? (
                    <KartuWali>
                      <Kosong ikon={IconChartBar} judul={`${labelKategori} belum dapat ditampilkan`}>Sekolah belum menyediakan nilai ini di halaman orang tua.</Kosong>
                    </KartuWali>
                  ) : (
                    <KeadaanPantau
                      query={q}
                      kosong={(d) => !d?.data?.some((r) => r.nilai != null)}
                      judulKosong={`Belum ada nilai ${meta?.max_posisi > 1 ? judulPenilaian(labelKategori, meta) : labelKategori} di semester ${semesterAktif}`}
                      pesanKosong="Nilai muncul setelah guru mengisinya."
                      ikonKosong={IconChartBar}
                      tinggi={360}
                      bingkai
                    >
                      {(d) => (
                        <IsiNilai
                          hasil={d}
                          kategori={labelKategori}
                          semester={semesterData(opsi, d.meta?.semester_ajaran_id, semesterAktif)}
                          urut={urut}
                          onUrut={setUrut}
                          redup={Boolean(q.isPlaceholderData)}
                        />
                      )}
                    </KeadaanPantau>
                  )}
                </>
              )}
            </KeadaanPantau>
          </>
        )}
      </div>
    </PageContainer>
  );
};

export default NilaiWali;
