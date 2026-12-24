// Halaman "Piket" guru. Dasbor hanya dibaca bila server menyatakan akun ini sedang piket; tanpa polling.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/isi-absensi/isiAbsensi.css';
import 'src/apps/guru-sekolah/piket/piket.css';
import { GalatKp, PESAN_TERSIMPAN } from 'src/apps/kepala-sekolah/desain/Kartu';
import DasborPiket from 'src/apps/guru-sekolah/piket/DasborPiket';
import { DialogBatal, DialogPilih } from 'src/apps/guru-sekolah/piket/DialogPiket';
import useStatusPiket from 'src/apps/guru-sekolah/piket/useStatusPiket';
import useTindakanPiket from 'src/apps/guru-sekolah/piket/useTindakanPiket';
import { hormatiJeda, useSisaJedaPiket } from 'src/apps/guru-sekolah/piket/jedaPiket';
import { ambilDasborPiket, kunciPiket } from 'src/apps/guru-sekolah/piket/apiPiket';
import { jamServer, teksTutup, ulangiPiket, uraiGalatPiket } from 'src/apps/guru-sekolah/piket/aturanPiket';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { useSekarang } from 'src/apps/admin-sekolah/dasbor/umum/layar';
import axiosInstance from 'src/utils/axiosInstance';

const Rangka = () => (
  <div className="gr-sk" aria-busy="true">
    <span className="sk" style={{ height: 100, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
  </div>
);

const Kosong = ({ judul, teks }) => <section className="kt gr-card"><div className="kx-ok"><b>{judul}</b><span>{teks}</span></div></section>;
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

/** Galat muat dengan hitung mundur jeda server; server tanpa fitur ini diberi keterangan. */
const GalatMuat = ({ judul, galat, sisa, onUlang }) => {
  const g = uraiGalatPiket(galat);
  if (g.jenis === 'belum_ada') return <div className="gp-note mute" role="status"><p>{g.pesan}</p></div>;
  return <section className="kt gr-card"><GalatKp judul={judul} pesan={g.pesan} onUlang={onUlang} ulangDikunci={sisa} /></section>;
};
GalatMuat.propTypes = {
  judul: PropTypes.string.isRequired, galat: PropTypes.object.isRequired, sisa: PropTypes.number.isRequired, onUlang: PropTypes.func.isRequired,
};

const PiketPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const status = useStatusPiket();
  const bertugas = status.data?.sedang_piket === true;
  const dasbor = useQuery({
    queryKey: kunciPiket.dasbor(userId, hariIni),
    // Tanggal menurut perangkat saat dibaca: tulisan ditahan bila hari sudah berganti.
    queryFn: hormatiJeda('baca', () => ambilDasborPiket(axiosInstance).then((d) => d && { ...d, hariKlien: hariIniDiZona(zona) })),
    enabled: bertugas,
    retry: ulangiPiket,
    staleTime: 30_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const data = bertugas ? dasbor.data : null;
  // Digambar ulang tiap menit selagi dasbor tampil, supaya tombol yang batasnya lewat hilang tanpa memuat ulang.
  useSekarang(Boolean(data));
  const tindakan = useTindakanPiket({ zona, hariKlien: data?.hariKlien, muatUlang: () => dasbor.refetch() });
  const { sisa } = tindakan;
  const sisaBaca = useSisaJedaPiket('baca');
  const [aksi, setAksi] = useState(null); // { jenis, baris }
  // Server menyatakan bukan piket lagi: status dibaca ulang, sehingga menu dan halaman mengikuti.
  const bukanPiket = dasbor.isError && uraiGalatPiket(dasbor.error).jenis === 'bukan_piket';
  useEffect(() => { if (bukanPiket) status.refetch(); }, [bukanPiket, dasbor.errorUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const rekan = (data?.piket?.rekan ?? status.data?.rekan ?? []).map((r) => r.nama).filter(Boolean);
  const hasil = tindakan.hasil?.tempat === 'halaman' ? tindakan.hasil : null;
  const tutup = () => { setAksi(null); tindakan.tutupDialog(); };
  // Pesan hasil ada di puncak halaman, jauh dari baris yang ditekan. Digulirkan sesudah dialog tertutup, karena penutupan
  // mengembalikan fokus ke tombol pembuka dan menggulir kembali ke sana.
  const petakHasil = useRef(null);
  const sudahDigulirkan = useRef(null);
  const dialogTampil = Boolean(aksi && data);
  useEffect(() => {
    if (!hasil || dialogTampil || !petakHasil.current || sudahDigulirkan.current === hasil) return;
    sudahDigulirkan.current = hasil;
    petakHasil.current.scrollIntoView?.({ block: 'center' });
  }, [hasil, dialogTampil]);
  // Keadaan tertutup juga dapat dibaca ulang: status disimpan beberapa menit.
  const memuat = bertugas ? dasbor.isFetching : status.isFetching;
  const muatUlang = () => (bertugas ? dasbor.refetch() : status.refetch());

  let isi;
  if (status.isPending) {
    isi = <Rangka />;
  } else if (!status.data) {
    isi = status.isError
      ? <GalatMuat judul="Status piket belum bisa dimuat" galat={status.error} sisa={sisaBaca} onUlang={() => status.refetch()} />
      : <Kosong judul="Status piket belum tersedia" teks="Muat ulang halaman ini sebentar lagi." />;
  } else if (!bertugas) {
    const [judul, teks] = teksTutup(status.data.alasan_tutup);
    isi = <Kosong judul={judul} teks={teks} />;
  } else if (data) {
    isi = (
      <>
        {dasbor.isError && <div className="kx-er" role="alert">{`${PESAN_TERSIMPAN} ${uraiGalatPiket(dasbor.error).pesan}`}</div>}
        <DasborPiket
          dasbor={data} onAksi={(jenis, baris) => setAksi({ jenis, baris })} sekarang={jamServer(data, dasbor.dataUpdatedAt)}
          terkunci={dasbor.isError || dasbor.isFetching || tindakan.mengirim || sisa > 0}
        />
      </>
    );
  } else if (dasbor.isError) {
    isi = <GalatMuat judul="Dasbor piket belum bisa dimuat" galat={dasbor.error} sisa={sisaBaca} onUlang={() => dasbor.refetch()} />;
  } else if (dasbor.isPending) {
    isi = <Rangka />;
  } else {
    isi = <Kosong judul="Dasbor piket belum tersedia" teks="Muat ulang halaman ini sebentar lagi." />;
  }

  return (
    <HalamanKepsek judul="Piket" keterangan="Dasbor guru piket hari ini">
      <div className="ct kx pk">
        <div className="kepala">
          <div>
            <h1 className="ju">Piket</h1>
            <div className="kx-sub">
              <span>{tanggalPanjang(data?.tanggal ?? status.data?.tanggal ?? hariIni)}</span>
              {bertugas && <span style={{ whiteSpace: 'normal' }}>{`Rekan piket: ${rekan.join(', ') || '-'}`}</span>}
            </div>
          </div>
          {status.data && (
            <button type="button" className="btn-s" disabled={memuat || tindakan.mengirim || sisaBaca > 0} onClick={muatUlang}>
              {memuat ? 'Memuat...' : sisaBaca > 0 ? `Coba lagi dalam ${sisaBaca} detik` : 'Muat ulang'}
            </button>
          )}
        </div>
        {hasil?.jenis === 'berhasil' && (
          <div ref={petakHasil} className="gp-note strong" role="status"><p>{hasil.pesan}{hasil.catatan ? ` ${hasil.catatan}` : ''}</p></div>
        )}
        {hasil?.jenis === 'galat' && (
          <div ref={petakHasil} className="kx-er" role="alert">{`${hasil.pesan}${sisa > 0 ? ` Coba lagi dalam ${sisa} detik.` : ''}`}</div>
        )}
        {/* Dialog sudah ditutup selagi jeda berjalan: alasan tombol terkunci tetap terbaca. */}
        {sisa > 0 && !aksi && hasil?.jenis !== 'galat' && (
          <div className="kx-er" role="alert">{`Perubahan penggantian ditahan server. Coba lagi dalam ${sisa} detik.`}</div>
        )}
        {isi}
      </div>
      {aksi && data && aksi.jenis !== 'batal' && (
        <DialogPilih key={`${aksi.jenis}-${aksi.baris.kunci}`} jenis={aksi.jenis} baris={aksi.baris} userId={userId} tindakan={tindakan} onTutup={tutup} />
      )}
      {aksi && data && aksi.jenis === 'batal' && <DialogBatal key={aksi.baris.kunci} baris={aksi.baris} tindakan={tindakan} onTutup={tutup} />}
    </HalamanKepsek>
  );
};

export default PiketPage;
