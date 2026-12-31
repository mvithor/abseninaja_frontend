// Sekolah yang sudah berjalan: panel penyiapan diganti satu banner ke langkah berikutnya. Aturannya di
// aturan/penyiapan.js (`susunPengingat`).
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { IconAlertTriangle, IconListCheck } from '@tabler/icons-react';
import { PERINGATAN, langkahBelum, susunPengingat } from '../aturan/penyiapan.js';
import { RUTE, RUTE_TETAP } from '../aturan/tujuan.js';
import { bacaSembunyi, hapusSembunyi, kunciSembunyi, samaDaftar, simpanSembunyi } from '../sumber/sembunyiPengingat.js';
import useTujuanLangkah from '../useTujuanLangkah.js';
import { Spanduk } from './SpandukDasbor.jsx';

const Banner = ({ penyiapan, jamDiperingatkan, kunci }) => {
  const [tersimpan, setTersimpan] = useState(() => bacaSembunyi(kunci));
  const { buka, sibuk } = useTujuanLangkah();
  const belum = langkahBelum(penyiapan);
  // Daftarnya sudah berubah: tutupan lama dilupakan, jadi tidak berlaku lagi walau daftarnya kembali sama.
  const usang = Boolean(belum && tersimpan && !samaDaftar(tersimpan, belum));
  useEffect(() => {
    if (!usang) return;
    hapusSembunyi(kunci);
    setTersimpan(null);
  }, [usang, kunci]);

  const pengingat = susunPengingat(penyiapan, { jamDiperingatkan });
  if (!pengingat || (!pengingat.wajib && samaDaftar(tersimpan, pengingat.belum))) return null;
  const { wajib, jumlah, langkah } = pengingat;
  // Langkah 2 selalu ke tahun ajaran; langkah bertujuan tunggal berupa tautan; sisanya dibaca saat ditekan.
  const ke = langkah.n === 2 ? RUTE.tahunAjaran : RUTE_TETAP[langkah.n];
  const tutup = () => {
    simpanSembunyi(kunci, pengingat.belum);
    setTersimpan(pengingat.belum);
  };

  return (
    <Spanduk
      label="Pengingat penyiapan sekolah"
      ikon={wajib ? <IconAlertTriangle size={18} stroke={1.8} /> : <IconListCheck size={18} stroke={1.8} />}
      peringatan={wajib}
      ke={ke}
      onAksi={ke ? undefined : () => buka(langkah.n)}
      sibuk={sibuk}
      tautan={langkah.aksi}
      onTutup={wajib ? undefined : tutup}
      labelTutup="Sembunyikan pengingat"
    >
      <strong>{wajib ? 'Tahun ajaran dan semester belum diatur.' : `${jumlah} langkah penyiapan belum selesai.`}</strong>
      {wajib ? ` ${PERINGATAN.semester}` : ` Berikutnya: ${langkah.judul}.`}
    </Spanduk>
  );
};
Banner.propTypes = { penyiapan: PropTypes.object, jamDiperingatkan: PropTypes.bool, kunci: PropTypes.string };

const PengingatPenyiapan = ({ penyiapan, jamDiperingatkan }) => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const kunci = kunciSembunyi(userId, sekolahId);
  // Akun atau sekolah berganti: tutupan dibaca ulang.
  return <Banner key={kunci ?? 'tanpa-akun'} kunci={kunci} penyiapan={penyiapan} jamDiperingatkan={jamDiperingatkan} />;
};
PengingatPenyiapan.propTypes = { penyiapan: PropTypes.object, jamDiperingatkan: PropTypes.bool };

export default PengingatPenyiapan;
