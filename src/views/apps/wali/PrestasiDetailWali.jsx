import { useState } from 'react';
import { useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNamaAnak, usePrestasiDetail } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';
import { DialogSertifikat, IsiRincian } from 'src/apps/wali/prestasi/RincianPrestasi';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/prestasi/prestasi.css';

const PrestasiDetailWali = () => {
  const { id } = useParams();
  const { status, pesan } = useSesiMobile();
  const q = usePrestasiDetail(id);
  const qAnak = useNamaAnak();
  const [sertifikat, setSertifikat] = useState(null);
  return (
    <PageContainer title="Detail Prestasi · Orang Tua / Wali" description="Detail prestasi anak">
      <div className="bw hal" style={VARIABEL}>
        {status !== 'aktif' ? (
          <>
            <JudulHalaman judul="Detail prestasi" kembali={`${URL_WALI}/prestasi`} />
            <KartuSesiPantau sesi={status} pesan={pesan} />
          </>
        ) : (
          <KeadaanPantau query={q} tinggi={360} bingkai>
            {({ data: p }) => (
              <>
                <JudulHalaman
                  kembali={`${URL_WALI}/prestasi`}
                  judul={p.nama_prestasi}
                  sub={[p.penyelenggara, formatTanggal(p.tanggal_pencapaian, { panjang: true })].filter(ada).join(' · ')}
                />
                <div className="kt" style={{ maxWidth: 720, width: '100%' }}>
                  <IsiRincian p={p} daftarAnak={qAnak.data?.data || []} onSertifikat={setSertifikat} />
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
