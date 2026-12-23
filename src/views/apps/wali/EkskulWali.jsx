import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { IconSearch, IconUsersGroup } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import { hariIni, labelSemester } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useEkskulAnak, useKatalogEkskul } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, Kosong, PilihAnak } from 'src/apps/wali/pantau/komponen';
import RincianEkskul from 'src/apps/wali/ekskul/RincianEkskul';
import SaringHari from 'src/apps/wali/ekskul/SaringHari';
import { KartuDiikuti, KartuJelajah } from 'src/apps/wali/ekskul/SampulEkskul';
import { bedaSekolah, jumlahPerHari, saringKatalog } from 'src/apps/wali/ekskul/dataEkskul';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/prestasi/prestasi.css';
import 'src/apps/wali/ekskul/ekskul.css';

const namaDepan = (nama) => String(nama || '').split(' ')[0];

const statusIkut = (disetujui, nama) => (disetujui ? `Diikuti ${namaDepan(nama)}` : 'Menunggu verifikasi');

/** Ekskul anak terpilih, digabung dengan data katalog (deskripsi dan prestasi) bila ada. */
const gabung = (anak, katalog = []) => {
  if (!anak?.terdaftar || !anak.ekskul) return null;
  const dariKatalog = katalog.find((e) => e.id === anak.ekskul.id);
  return {
    ...dariKatalog,
    ...anak.ekskul,
    logo_url: anak.ekskul.logo_url || dariKatalog?.logo_url,
    jadwal: anak.jadwal?.length ? anak.jadwal : dariKatalog?.jadwal || [],
    pembina: anak.pembina?.length ? anak.pembina : dariKatalog?.pembina || [],
  };
};

export const Jelajah = ({ daftar, anak, ikut, onBuka }) => {
  const [cari, setCari] = useState('');
  const [hari, setHari] = useState('');
  const saring = Boolean(cari.trim() || hari);
  // Tanpa saringan, ekskul yang sudah diikuti tidak diulang di sini.
  const hasil = saringKatalog(daftar, { cari, hariIni: hari }).filter((e) => saring || e.id !== ikut?.id);
  return (
    <>
      <div className="ekalat">
        <label className="prcari">
          <span className="vh">Cari ekskul atau pembina</span>
          <IconSearch size={18} aria-hidden="true" />
          <input type="search" placeholder="Cari ekskul atau pembina" value={cari} onChange={(e) => setCari(e.target.value)} autoComplete="off" />
        </label>
        <SaringHari nilai={hari} jumlah={jumlahPerHari(daftar)} onUbah={setHari} />
      </div>
      {hari && hasil.length > 0 && (
        <div className="ekinfo" role="status">
          <span><b>{hasil.length} ekskul</b> latihan hari {hari}</span>
          <button type="button" onClick={() => setHari('')}>Tampilkan semua</button>
        </div>
      )}
      {hasil.length > 0 ? (
        <ul className="ekgr">
          {hasil.map((e) => (
            <li key={e.id}>
              <KartuJelajah e={e} ikut={e.id === ikut?.id ? statusIkut(anak.is_approved, anak.siswa.nama) : ''} onBuka={() => onBuka(e)} />
            </li>
          ))}
        </ul>
      ) : (
        <KartuWali>
          {saring ? (
            <>
              <Kosong ikon={IconSearch} judul="Tidak ada yang cocok">Coba kata lain atau hari lain.</Kosong>
              <div className="prhal">
                <button type="button" className="btn-s" onClick={() => { setCari(''); setHari(''); }}>Hapus saringan</button>
              </div>
            </>
          ) : (
            <Kosong ikon={IconUsersGroup}>Belum ada ekskul lain di sekolah.</Kosong>
          )}
        </KartuWali>
      )}
    </>
  );
};
Jelajah.propTypes = { daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, ikut: PropTypes.object, onBuka: PropTypes.func.isRequired };

const EkskulWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const q = useEkskulAnak();
  const qKatalog = useKatalogEkskul();
  const [terbuka, setTerbuka] = useState(null);
  const daftar = q.data?.anak || [];
  const anak = daftar.find((a) => a.siswa.id === sp.get('anak')) || daftar[0] || null;
  const katalog = qKatalog.data?.daftar_ekskul || [];
  const lain = bedaSekolah(anak, daftar);
  const ikut = lain ? null : gabung(anak, katalog);
  const semester = labelSemester(qKatalog.data?.semester).trim();

  const pilih = (id) => {
    setTerbuka(null);
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.set('anak', id);
        return n;
      },
      { replace: true },
    );
  };

  // Status anak hanya ditempelkan pada ekskul yang memang diikutinya.
  const ikutTerbuka =
    terbuka && ikut && terbuka.id === ikut.id ? { nama: anak.siswa.nama, disetujui: anak.is_approved, anggota: anak.anggota } : undefined;

  return (
    <PageContainer title="Ekskul · Orang Tua / Wali" description="Ekstrakurikuler anak">
      <div className="bw hal" style={VARIABEL}>
        <JudulHalaman
          judul="Ekskul"
          sub={anak ? [anak.siswa.kelas, lain ? '' : semester].filter(Boolean).join(' · ') : 'Ekskul yang diikuti anak dan pilihan ekskul di sekolah.'}
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={q} kosong={(d) => !d?.anak?.length} pesanKosong="Belum ada anak yang terhubung." bingkai tinggi={300}>
            {() => (
              <>
                {daftar.length > 1 ? (
                  <PilihAnak
                    daftar={daftar.map((a) => ({ id: a.siswa.id, nama: a.siswa.nama, sub: bedaSekolah(a, daftar) ? a.siswa.sekolah : `${a.terdaftar ? 1 : 0} ekskul` }))}
                    terpilih={anak.siswa.id}
                    onPilih={pilih}
                  />
                ) : (
                  <div className="kidone">
                    <span className="avt" aria-hidden="true">{inisial(anak.siswa.nama)}</span>
                    <span>
                      <b>{anak.siswa.nama}</b>
                      <small>{anak.siswa.kelas}</small>
                    </span>
                  </div>
                )}
                {lain ? (
                  <KartuWali>
                    <Kosong ikon={IconUsersGroup} judul={`Ekskul ${namaDepan(anak.siswa.nama)} belum bisa ditampilkan`}>
                      Halaman ini baru bisa menampilkan ekskul dari satu sekolah. Untuk sementara, tanyakan ke {anak.siswa.sekolah}.
                    </Kosong>
                  </KartuWali>
                ) : (
                  <>
                    <section aria-labelledby="h-ekm">
                      <h2 className="ekjd" id="h-ekm">Diikuti {namaDepan(anak.siswa.nama)}</h2>
                      {ikut ? (
                        <div className="ekbigs">
                          <KartuDiikuti ekskul={ikut} disetujui={anak.status === 'disetujui'} jadwal={ikut.jadwal} pembina={ikut.pembina} hari={hariIni(timeZone)} onBuka={() => setTerbuka(ikut)} />
                        </div>
                      ) : (
                        <KartuWali>
                          <Kosong ikon={IconUsersGroup} judul={`${namaDepan(anak.siswa.nama)} belum ikut ekskul semester ini`}>
                            Lihat pilihan ekskul di sekolah. Pendaftaran dilakukan lewat sekolah.
                          </Kosong>
                        </KartuWali>
                      )}
                    </section>
                    <section aria-labelledby="h-eks">
                      <h2 className="ekjd" id="h-eks">Jelajahi ekskul sekolah</h2>
                      <KeadaanPantau query={qKatalog} kosong={(d) => !d?.daftar_ekskul?.length} pesanKosong="Sekolah belum memiliki ekskul." ikonKosong={IconUsersGroup} tinggi={300} bingkai>
                        {() => <Jelajah key={anak.siswa.id} daftar={katalog} anak={anak} ikut={ikut} onBuka={setTerbuka} />}
                      </KeadaanPantau>
                    </section>
                  </>
                )}
              </>
            )}
          </KeadaanPantau>
        )}
      </div>
      {terbuka && <RincianEkskul e={terbuka} ikut={ikutTerbuka} onTutup={() => setTerbuka(null)} />}
    </PageContainer>
  );
};

export default EkskulWali;
