import { useState } from 'react';
import { useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { usePrestasiDetail } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import useAnakPilihan from 'src/apps/wali/pantau/useAnakPilihan';
import { URL_WALI } from 'src/apps/wali/navWali';
import { DialogSertifikat, IsiRincian } from 'src/apps/wali/prestasi/RincianPrestasi';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/prestasi/prestasi.css';

const PrestasiDetailWali = () => {
  const { id } = useParams();
  const { status, pesan } = useSesiMobile();
  const { daftar, fitur, galat, param } = useAnakPilihan();
  // Tautan notifikasi tidak menyebut anak: server mencari di semua anak akun ini, bukan hanya anak pertama.
  const q = usePrestasiDetail(id, { ...param, siswaId: null });
  const [sertifikat, setSertifikat] = useState(null);
  return (
    <PageContainer title="Detail Prestasi · Orang Tua / Wali" description="Detail prestasi anak">
      <div className="bw hal" style={VARIABEL}>
        {status !== 'aktif' ? (
          <>
            <JudulHalaman judul="Detail prestasi" kembali={`${URL_WALI}/prestasi`} />
            <KartuSesiPantau sesi={status} pesan={pesan} />
          </>
        ) : galat ? (
          <>
            <JudulHalaman judul="Detail prestasi" kembali={`${URL_WALI}/prestasi`} />
            <KeadaanPantau query={galat}>{() => null}</KeadaanPantau>
          </>
        ) : (
          <KeadaanPantau query={q} tinggi={360} bingkai>
            {({ data: p }) => (
              <>
                <JudulHalaman
                  // Kembali ke daftar anak pemilik prestasi ini, bukan selalu anak pertama.
                  kembali={`${URL_WALI}/prestasi${fitur && p.anggota?.[0] ? `?anak=${p.anggota[0].siswa_id}` : ''}`}
                  judul={p.nama_prestasi}
                  sub={[p.penyelenggara, formatTanggal(p.tanggal_pencapaian, { panjang: true })].filter(ada).join(' · ')}
                />
                <div className="kt" style={{ maxWidth: 720, width: '100%' }}>
                  <IsiRincian p={p} daftarAnak={daftar.map((a) => a.asli)} onSertifikat={setSertifikat} />
                </div>
              </>
            )}
          </KeadaanPantau>
        )}
      </div>
      {sertifikat && <DialogSertifikat p={sertifikat} onTutup={() => setSertifikat(null)} />}
    </PageContainer>
  );
};

export default PrestasiDetailWali;
